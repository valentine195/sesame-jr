import { placeBlock, setPlacementTarget, openBlockActions } from "./placement";
import { test, expect, type Page } from "@playwright/test";
async function newAdventure(page: Page, prefix: string) {
  await page.goto("/");
  await expect(page.getByLabel("Program name")).toHaveValue(/.+/);
  await page.getByRole("button", { name: "My programs" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "New program" }).click();
  const title = `${prefix} ${test.info().project.name} ${Date.now()}`;
  await page.getByLabel("Program name").fill(title);
  return title;
}
function card(page: Page, title: string) {
  return page
    .getByRole("article")
    .filter({ has: page.getByRole("heading", { name: title, exact: true }) });
}
async function removeAdventure(page: Page, title: string) {
  await card(page, title).getByText("More", { exact: true }).click();
  await card(page, title)
    .getByRole("button", { name: "Delete", exact: true })
    .click();
}

test("Undo and persistent Trash restore a complete saved creation after reload", async ({
  page,
}) => {
  const title = await newAdventure(page, "Recoverable 🦊");
  await placeBlock(page, "Add Forward");
  await page.getByRole("button", { name: "2s", exact: true }).click();
  await page.getByRole("button", { name: "My programs" }).click();
  await removeAdventure(page, title);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByLabel("Program name")).not.toHaveValue(title);
  await expect(page.getByRole("button", { name: "New program", exact: true })).toBeEnabled();
  await expect(page.getByRole("button", { name: "Undo deletion" })).toBeEnabled();
  await page.screenshot({
    path: `test-results/hardened-recovery-${test.info().project.name}.png`,
    fullPage: true,
  });
  await page.getByRole("button", { name: "Undo deletion" }).click();
  await page.getByRole("button", { name: "My programs" }).click();
  await card(page, title).getByRole("button", { name: "Open", exact: true }).click();
  await page.getByRole("button", { name: "My programs" }).click();
  await removeAdventure(page, title);
  await expect(card(page, title)).toHaveCount(0);
  await page.reload();
  await expect(page.getByLabel("Program name")).toHaveValue(/.+/);
  await page.getByRole("button", { name: "My programs" }).click();
  await page.getByRole("button", { name: /^Trash \(/ }).click();
  await expect(card(page, title)).toHaveCount(1);
  await card(page, title)
    .getByRole("button", { name: "Restore", exact: true })
    .click();
  await expect(card(page, title)).toHaveCount(0);
  await page.getByRole("dialog").getByRole("button", { name: "My programs", exact: true }).click();
  await card(page, title)
    .getByRole("button", { name: "Open", exact: true })
    .click();
  await expect(page.getByLabel("Program name")).toHaveValue(title);
  await expect(
    page.getByRole("button", {
      name: "Forward, 2 seconds, step 1 of 1, select block",
      exact: true,
    }),
  ).toBeVisible();
});

test("failed delete and restore stay visible and retry without losing the program", async ({
  page,
}) => {
  const title = await newAdventure(page, "Retry");
  await placeBlock(page, "Add Forward");
  await page.getByRole("button", { name: "My programs" }).click();
  let failDelete = true,
    failRestore = true;
  await page.route("**/api/programs/*", (route) =>
    route.request().method() === "DELETE" && failDelete
      ? route.fulfill({
          status: 500,
          json: { error: "Could not move this program to Trash. Try again." },
        })
      : route.continue(),
  );
  await page.route("**/api/programs/*/restore", (route) =>
    failRestore
      ? route.fulfill({
          status: 500,
          json: { error: "Could not restore this program. Try again." },
        })
      : route.continue(),
  );
  await removeAdventure(page, title);
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText(
    "Could not move",
  );
  await expect(card(page, title)).toHaveCount(1);
  failDelete = false;
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Try again" })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Undo deletion" }).click();
  await expect(page.getByRole("alert")).toContainText(
    "Could not restore",
  );
  await expect(
    page.getByRole("button", { name: "Undo deletion" }),
  ).toBeEnabled();
  failRestore = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("button", { name: "Undo deletion" })).toHaveCount(0);
  await page.getByRole("button", { name: "My programs" }).click();
  await expect(card(page, title)).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Undo deletion" })).toHaveCount(
    0,
  );
});

test("keyboard navigation includes More, traps modal focus and restores the selected block", async ({
  page,
}) => {
  const title = await newAdventure(page, "Keyboard");
  await placeBlock(page, "Add Forward");
  await page.getByRole("button", { name: "2s", exact: true }).click();
  const forward = page.getByRole("button", {
    name: /^Forward, 2 seconds, step 1 of 1/,
  });
  await expect(forward).toBeVisible();
  await page
    .locator(".placed-block.is-selected")
    .getByLabel(/^Block actions for /)
    .focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("button", { name: "Move selected block earlier" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(
    page.locator(".placed-block.is-selected").getByLabel(/^Block actions for /),
  ).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(forward).toBeFocused();
  await page.getByRole("tab", { name: "Movement" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: "Actions" })).toBeFocused();
  await expect(page.getByRole("tab", { name: "Actions" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await page.keyboard.press("End");
  await expect(page.getByRole("tab", { name: "Control" })).toBeFocused();
  await page.getByRole("button", { name: "My programs" }).focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("button", { name: "Close programs" }),
  ).toBeFocused();
  await expect(
    card(page, title).getByRole("button", { name: "Open", exact: true }),
  ).toBeEnabled();
  const summary = card(page, title).getByLabel(`More actions for ${title}`);
  await summary.focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await expect(
    card(page, title).getByRole("button", { name: "Duplicate", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(summary).toBeFocused();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("button", { name: "Close programs" }).focus();
  await page.keyboard.press("Shift+Tab");
  await expect(
    page.getByRole("dialog").locator("summary").last(),
  ).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "My programs" })).toBeFocused();
});

test("block names announce parameters and positions inside Repeat", async ({
  page,
}) => {
  await newAdventure(page, "Announcements");
  await page.getByRole("tab", { name: "Control" }).click();
  await placeBlock(page, "Add Repeat");
  setPlacementTarget(page, true);
  await page.getByRole("tab", { name: "Movement" }).click();
  await placeBlock(page, "Add Forward");
  await page.getByRole("button", { name: "2s", exact: true }).click();
  await page.getByRole("tab", { name: "Faces" }).click();
  await placeBlock(page, "Add happy face");
  await page.getByRole("button", { name: "Choose love face" }).click();
  await expect(
    page.getByRole("button", {
      name: "Repeat, 2 times, step 1 of 1, select block",
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", {
      name: "Forward, 2 seconds, step 1 of 2, inside Repeat at step 1, select block",
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", {
      name: "Set face, love, step 2 of 2, inside Repeat at step 1, select block",
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("status").filter({ hasText: "Selected Set face, love" }),
  ).toBeVisible();
});

test("initial server errors offer a working retry", async ({ page }) => {
  let fail = true;
  await page.route("**/api/programs", (route) =>
    fail
      ? route.fulfill({
          status: 500,
          json: { error: "The local server could not load programs." },
        })
      : route.continue(),
  );
  await page.goto("/");
  await expect(page.getByRole("alert")).toContainText(
    "Could not open your programs",
  );
  fail = false;
  await page.getByRole("button", { name: "Try again", exact: true }).click();
  await expect(page.getByLabel("Program name")).toHaveValue(/.+/);
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Play", exact: true }),
  ).toBeEnabled();
});

test("rapid duplicate input makes one copy and long multilingual names reflow", async ({
  page,
}) => {
  const title = await newAdventure(page, "Multilingual");
  await page
    .getByLabel("Program name")
    .fill(
      `${test.info().project.name} ${Date.now()} ${"中文 🦊 می‌رقصد שלום ".repeat(4)}`.slice(
        0,
        79,
      ),
    );
  const actualTitle = await page.getByLabel("Program name").inputValue();
  await page.getByRole("button", { name: "My programs" }).click();
  let requests = 0;
  await page.route("**/duplicate", async (route) => {
    requests++;
    await new Promise((resolve) => setTimeout(resolve, 120));
    await route.continue();
  });
  await card(page, actualTitle.trim())
    .getByText("More", { exact: true })
    .click();
  await card(page, actualTitle.trim())
    .getByRole("button", { name: "Duplicate", exact: true })
    .click({ clickCount: 2 });
  await expect.poll(() => requests).toBe(1);
  await expect(
    page.getByRole("heading", {
      name: `${actualTitle.trim().slice(0, 70)} copy`,
      exact: true,
    }),
  ).toHaveCount(1);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: `test-results/hardened-gallery-${test.info().project.name}.png`,
    fullPage: true,
  });
});

test("the first drop starts a program, including after deleting the last one", async ({
  page,
}) => {
  let onlyProgramName: string | undefined;
  await page.route("**/api/programs", async (route) => {
    if (route.request().method() !== "GET") return route.continue();
    if (!onlyProgramName) return route.fulfill({ json: [] });
    const response = await route.fetch();
    const programs: { name: string }[] = await response.json();
    return route.fulfill({
      response,
      json: programs.filter((program) => program.name === onlyProgramName),
    });
  });
  await page.route("**/api/trash", (route) => route.fulfill({ json: [] }));
  await page.goto("/");
  await expect(page.getByText("Drag a piece in to start a new program")).toBeVisible();
  await page.getByRole("button", { name: "My programs" }).click();
  await expect(
    page.getByText("No programs yet. Choose New program to begin."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Close programs" }).click();

  await placeBlock(page, "Add Forward", false);
  const name = page.getByLabel("Program name");
  await expect(name).toHaveValue(/Adventure/);
  await page.getByRole("button", { name: "Rename", exact: true }).click();
  await expect(name).toBeFocused();
  onlyProgramName = `First drop ${test.info().project.name} ${Date.now()}`;
  await name.fill(onlyProgramName);
  await page.getByRole("button", { name: "My programs" }).click();
  await removeAdventure(page, onlyProgramName);

  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(name).toHaveValue("");
  await expect(page.getByRole("button", { name: "New program", exact: true })).toBeEnabled();
  await expect(page.getByRole("button", { name: "Undo deletion" })).toBeEnabled();
  await placeBlock(page, "Add Backward", false);
  await expect(name).toHaveValue(/Adventure/);
  await expect(page.getByRole("button", { name: "Play", exact: true })).toBeEnabled();
});

test("Stop stays keyboard-accessible while parent information is open", async ({
  page,
}) => {
  await newAdventure(page, "Stop in dialog");
  await page.getByRole("tab", { name: "Control" }).click();
  await placeBlock(page, "Add Repeat");
  await page.getByRole("button", { name: "3×", exact: true }).click();
  setPlacementTarget(page, true);
  await placeBlock(page, "Add Wait");
  await page.getByRole("button", { name: "5s", exact: true }).click();
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect(page.getByRole("button", { name: "Stop program", exact: true })).toBeEnabled();
  await page.getByRole("button", { name: "Parent information" }).click();
  const stop = page
    .getByRole("dialog")
    .getByRole("button", { name: "Stop running program", exact: true });
  await expect(stop).toBeVisible();
  await stop.focus();
  await page.keyboard.press("Enter");
  await expect(
    page
      .getByRole("dialog")
      .getByRole("status")
      .filter({ hasText: "Program stopped." }),
  ).toHaveCount(1);
  await page.getByRole("button", { name: "Close parent information" }).click();
  await expect(
    page.getByRole("button", { name: "Play", exact: true }),
  ).toBeEnabled();
});
