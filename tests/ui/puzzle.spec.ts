import { test, expect } from "@playwright/test";
import { placeBlock } from "./placement";
test("pieces join at rest and only an explicit tap opens the local editor", async ({
  page,
}, info) => {
  await page.goto("/");
  await expect(page.getByLabel("Program name")).toHaveValue(/.+/);
  await page
    .locator("header")
    .getByRole("button", { name: "New program", exact: true })
    .click();
  await expect(page.locator(".workspace .block")).toHaveCount(0);
  await placeBlock(page, "Add Forward", false);
  await placeBlock(page, "Add Backward", false);
  await expect(
    page.getByRole("region", { name: "Selected block settings" }),
  ).toHaveCount(0);
  const blocks = page.locator(".workspace .block");
  const a = (await blocks.nth(0).boundingBox())!,
    b = (await blocks.nth(1).boundingBox())!;
  expect(Math.abs(b.x - (a.x + a.width - 14))).toBeLessThan(2);
  const palette = (await page
    .getByRole("region", { name: "Block palette" })
    .boundingBox())!;
  await blocks.first().click();
  const editor = page.getByRole("region", { name: "Selected block settings" });
  await expect(editor.getByText("Change seconds")).toBeVisible();
  const popup = (await editor.boundingBox())!;
  expect(popup.x).toBeGreaterThanOrEqual(0);
  expect(popup.y).toBeGreaterThanOrEqual(0);
  expect(
    Math.min(
      Math.abs(popup.y + popup.height - a.y),
      Math.abs(popup.y - a.y - a.height),
    ),
  ).toBeLessThan(60);
  expect(
    (await page.getByRole("region", { name: "Block palette" }).boundingBox())!
      .y,
  ).toBe(palette.y);
  await editor.getByRole("button", { name: "2s", exact: true }).click();
  await expect(blocks.first()).toHaveAccessibleName(/^Forward, 2 seconds/);
  await editor.getByRole("button", { name: "Close block settings" }).click();
  await page.getByRole("tab", { name: "Faces" }).click();
  await placeBlock(page, "Add love face", false);
  await blocks.last().focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("button", { name: "Choose happy face" }),
  ).toBeFocused();
  await expect(page.getByText("Change this face")).toBeVisible();
  await expect(page.getByText("Add pieces", { exact: true })).toBeVisible();
  await page.screenshot({
    path: `test-results/puzzle-${info.project.name}.png`,
    fullPage: true,
  });
  await page.keyboard.press("Escape");
  await expect(blocks.last()).toBeFocused();
});

test("a released piece starts its landing at the drag preview and can be interrupted", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (...args) {
      const animation = animate.apply(this, args);
      if (this.matches("body > .drag-preview")) {
        animation.pause();
        animation.currentTime = 0;
      }
      return animation;
    };
  });
  await page.goto("/");
  await page.getByRole("button", { name: "New program", exact: true }).click();
  const source = page.getByRole("button", { name: "Add Forward", exact: true });
  const target = page.locator(".workspace .empty-drop");
  await source.scrollIntoViewIfNeeded();
  const a = (await source.boundingBox())!;
  const b = (await target.boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width * 0.8, b.y + b.height / 2, { steps: 14 });
  const held = page.locator(".drag-preview");
  await expect(held).toBeVisible();
  const release = (await held.boundingBox())!;
  await page.mouse.up();

  const landing = page.locator("body > .drag-preview");
  await expect(landing).toBeVisible();
  const start = (await landing.boundingBox())!;
  expect(Math.abs(start.x - release.x)).toBeLessThan(2);
  expect(Math.abs(start.y - release.y)).toBeLessThan(2);
  await page.keyboard.press("Tab");
  await expect(landing).toHaveCount(0);
  await expect(page.locator(".workspace .block")).toHaveCSS("opacity", "1");
});
