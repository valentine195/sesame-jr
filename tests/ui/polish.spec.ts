import { test, expect } from "@playwright/test";
import { placeBlock } from "./placement";
test("visible New program preserves the previous adventure and fits small screens", async ({
  page,
}, info) => {
  await page.goto("/");
  await expect(page.getByLabel("Program name")).toHaveValue(/.+/);
  const create = page
    .locator("header")
    .getByRole("button", { name: "New program", exact: true });
  await create.click();
  await expect(page.locator(".workspace .block")).toHaveCount(0);
  const title = `Polished ${info.project.name} ${Date.now()}`;
  await page.getByLabel("Program name").fill(title);
  await placeBlock(page, "Add Turn right", false);
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect(page.getByText(/Ta-da!/)).toBeVisible();
  await expect(page.getByLabel(/^Simulator:/)).toHaveAttribute(
    "aria-label",
    /heading [1-9]\d* degrees/,
  );
  await create.click();
  await expect(page.getByLabel(/^Simulator:/)).toHaveAttribute(
    "aria-label",
    "Simulator: standing, happy, heading 0 degrees",
  );
  await expect(page.getByText("Hi! What shall we do today?")).toBeVisible();
  await expect(page.locator(".workspace .block")).toHaveCount(0);
  await expect(page.getByLabel("Program name")).not.toHaveValue(title);
  await page.getByRole("button", { name: "My programs", exact: true }).click();
  await page
    .getByRole("article")
    .filter({ has: page.getByRole("heading", { name: title, exact: true }) })
    .getByRole("button", { name: "Open", exact: true })
    .click();
  await expect(page.locator(".workspace .block")).toHaveCount(1);
  await expect(page.getByLabel("Program name")).toHaveValue(title);
  for (const [width, height] of [
    [1024, 768],
    [768, 1024],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    await expect(create).toBeVisible();
    const box = (await create.boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(48);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: `test-results/polish-${info.project.name}-${width}.png`,
      fullPage: true,
    });
  }
});
test("a failed save prevents New program from switching away and offers retry", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByLabel("Program name")).toHaveValue(/.+/);
  await page
    .locator("header")
    .getByRole("button", { name: "New program", exact: true })
    .click();
  const original = await page.getByLabel("Program name").inputValue();
  await page.route("**/api/programs/*", (route) =>
    route.request().method() === "PUT"
      ? route.fulfill({ status: 500, json: { error: "Saving is unavailable" } })
      : route.continue(),
  );
  await page.getByLabel("Program name").fill(`${original} changed`);
  await expect(page.getByRole("button", { name: /Not saved/ })).toBeVisible();
  await page
    .locator("header")
    .getByRole("button", { name: "New program", exact: true })
    .click();
  await expect(page.getByLabel("Program name")).toHaveValue(
    `${original} changed`,
  );
  await expect(
    page.getByRole("alert").filter({ hasText: "Saving is unavailable" }),
  ).toBeVisible();
  await page.unroute("**/api/programs/*");
  await page
    .getByRole("alert")
    .filter({ hasText: "Saving is unavailable" })
    .getByRole("button", { name: "Try again" })
    .click();
  await expect(page.getByLabel("Program name")).not.toHaveValue(
    `${original} changed`,
  );
});

test("gallery preserves the chosen face and controls keep clear keyboard focus", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "New program", exact: true }).click();
  await expect(page.locator(".workspace .block")).toHaveCount(0);
  const title = `Face preview ${Date.now()}`;
  await page.getByLabel("Program name").fill(title);
  await page.getByRole("tab", { name: "Faces" }).click();
  await placeBlock(page, "Add happy face");
  await page.getByRole("button", { name: "Choose love face", exact: true }).click();
  await page.keyboard.press("Escape");
  const piece = page.locator(".workspace .block.faces");
  await expect(piece).toBeFocused();
  await expect(piece).toHaveCSS("outline-style", "solid");
  await expect(piece).toHaveCSS("outline-width", "3px");
  await page.getByRole("button", { name: "My programs", exact: true }).click();
  const card = page.getByRole("article").filter({ has: page.getByRole("heading", { name: title, exact: true }) });
  await expect(card.locator(".thumbnail")).toContainText("♥ ♥");
  await card.getByRole("button", { name: "Open", exact: true }).click();
  await expect(piece).toHaveAccessibleName(/love/);
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect(page.getByRole("button", { name: "Stop program", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Play", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Stop program", exact: true }).click();
  await expect(page.getByRole("button", { name: "Play", exact: true })).toBeVisible();
});
