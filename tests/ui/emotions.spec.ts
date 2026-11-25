import { placeBlock, setPlacementTarget, openBlockActions } from "./placement";
import { test, expect } from "@playwright/test";
const emotions = [
  "happy",
  "sad",
  "angry",
  "surprised",
  "love",
  "sleepy",
  "excited",
  "confused",
  "thinking",
  "asleep",
];
test("all ten face presets add, edit, save and simulate the chosen emotion", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByLabel("Program name")).toHaveValue(/.+/);
  await page.getByRole("button", { name: "My programs" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "New program", exact: false })
    .click();
  await page.getByLabel("Program name").fill("A face for every feeling");
  await page.getByRole("tab", { name: "Faces" }).click();
  await expect(page.getByRole("tabpanel").getByRole("button")).toHaveCount(10);
  for (const emotion of emotions) await placeBlock(page, `Add ${emotion} face`);
  for (let index = 0; index < emotions.length; index++)
    await expect(
      page.getByRole("button", {
        name: `Set face, ${emotions[index]}, step ${index + 1} of 10, select block`,
        exact: true,
      }),
    ).toHaveCount(1);
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect(page.getByLabel(/Simulator: standing, asleep/)).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Play", exact: true }),
  ).toBeEnabled();
  await page.reload();
  await expect(page.getByLabel("Program name")).toHaveValue(
    "A face for every feeling",
  );
  await expect(page.locator(".workspace .block")).toHaveCount(10);
  await page
    .getByRole("button", {
      name: "Set face, sad, step 2 of 10, select block",
      exact: true,
    })
    .click();
  await page.getByRole("button", { name: "Choose love face" }).click();
  await expect(
    page.getByRole("button", {
      name: "Set face, love, step 2 of 10, select block",
      exact: true,
    }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Close block settings" }).click();
  await page.getByRole("tab", { name: "Faces" }).click();
  await page.screenshot({
    path: `test-results/emotions-${test.info().project.name}.png`,
    fullPage: true,
  });
});
test("dragging a face preset preserves its emotion", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByLabel("Program name")).toHaveValue(/.+/);
  await page.getByRole("button", { name: "My programs" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "New program", exact: false })
    .click();
  await page.getByRole("tab", { name: "Faces" }).click();
  const source = (await page
      .getByRole("button", { name: "Add love face", exact: true })
      .boundingBox())!,
    gap = (await page.locator(".workspace .drop-point").first().boundingBox())!;
  await page.mouse.move(
    source.x + source.width / 2,
    source.y + source.height / 2,
  );
  await page.mouse.down();
  await page.waitForTimeout(220);
  await page.mouse.move(gap.x + gap.width / 2, gap.y + gap.height / 2, {
    steps: 12,
  });
  await page.mouse.up();
  await expect(
    page.getByRole("button", {
      name: "Set face, love, step 1 of 1, select block",
      exact: true,
    }),
  ).toBeVisible();
});
