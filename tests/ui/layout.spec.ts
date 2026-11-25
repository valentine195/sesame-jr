import { test, expect } from "@playwright/test";
import { placeBlock } from "./placement";
import { emotions } from "../../shared/model";

test("naming and playback stay grouped, aligned and usable across widths", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "New program", exact: true }).click();
    await expect(page.locator(".workspace .block")).toHaveCount(0);
  const name = page.getByLabel("Program name");
  for (const [width, height] of [[1920, 1080], [1194, 834], [768, 1024], [650, 900], [390, 844], [320, 700]]) {
    await page.setViewportSize({ width, height });
    await name.fill("A very long adventure name with dance and faces for Sesame and all our friends");
    const rename = page.getByRole("button", { name: "Rename", exact: true });
    await rename.click();
    await expect(name).toBeFocused();
    for (const control of [rename, page.getByRole("button", { name: "Play", exact: true }), page.getByRole("button", { name: "Undo last change" })]) {
      const box = (await control.boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(48);
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
    }
    const title = (await name.boundingBox())!, play = (await page.getByRole("button", { name: "Play", exact: true }).boundingBox())!;
    if (width >= 380) expect(Math.abs(title.y + title.height / 2 - play.y - play.height / 2)).toBeLessThan(2);
    expect(await page.evaluate(() => ({
      viewport: innerWidth,
      overflow: document.documentElement.scrollWidth - innerWidth,
      outside: [...document.querySelectorAll("header, main, nav, .category-tabs, .program-toolbar")]
        .filter(el => el.getBoundingClientRect().right > innerWidth)
        .map(el => el.className || el.tagName),
    }))).toEqual({ viewport: width, overflow: 0, outside: [] });
    const brand = (await page.locator(".brand").boundingBox())!, stage = (await page.locator(".stage").boundingBox())!;
    expect(brand.x).toBeCloseTo(stage.x, 0);
  }
});

test("face editing, empty board and preview remain separate at responsive boundaries", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "New program", exact: true }).click();
    await expect(page.locator(".workspace .block")).toHaveCount(0);
  await expect(page.locator(".empty-drop")).toBeVisible();
  await page.getByRole("tab", { name: "Faces" }).click();
  await placeBlock(page, "Add happy face");
  for (const [width, height] of [[1920, 1080], [1194, 834], [768, 1024], [650, 900], [390, 844], [320, 700]]) {
    await page.setViewportSize({ width, height });
    const editor = page.getByRole("region", { name: "Selected block settings" });
    const panel = (await editor.boundingBox())!;
    const options = editor.getByRole("button", { name: /^Choose .* face$/ });
    await expect(options).toHaveCount(emotions.length);
    for (const option of await options.all()) {
      const box = (await option.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(panel.x);
      expect(box.x + box.width).toBeLessThanOrEqual(panel.x + panel.width + 1);
      expect(box.y + box.height).toBeLessThanOrEqual(panel.y + panel.height + 1);
    }
    expect(await page.evaluate(() => ({
      viewport: innerWidth,
      overflow: document.documentElement.scrollWidth - innerWidth,
      outside: [...document.querySelectorAll("header, main, nav, .category-tabs, .program-toolbar")]
        .filter(el => el.getBoundingClientRect().right > innerWidth)
        .map(el => el.className || el.tagName),
    }))).toEqual({ viewport: width, overflow: 0, outside: [] });
  }
  await page.getByRole("button", { name: "Close block settings" }).click();
  await page.setViewportSize({ width: 1194, height: 834 });
  const robot = (await page.locator(".robot-body").boundingBox())!, caption = (await page.locator(".stage-ground").boundingBox())!;
  expect(robot.y + robot.height).toBeLessThan(caption.y);
});
