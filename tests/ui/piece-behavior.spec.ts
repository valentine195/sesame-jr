import { test, expect } from "@playwright/test";
import { placeBlock, setPlacementTarget } from "./placement";

async function fresh(page: import("@playwright/test").Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "New program", exact: true }).click();
  await expect(page.locator(".workspace .block")).toHaveCount(0);
}

test("lift leaves the source in its slot, and cancellation restores it", async ({ page }) => {
  await fresh(page);
  const source = page.getByRole("button", { name: "Add Forward", exact: true });
  const start = (await source.boundingBox())!;
  await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
  await page.mouse.down();
  await page.mouse.move(start.x + 190, start.y - 90, { steps: 12 });
  await expect(page.locator(".drag-preview")).toBeVisible();
  const held = (await source.boundingBox())!;
  expect(held.x).toBeCloseTo(start.x, 0);
  expect(held.y).toBeCloseTo(start.y, 0);
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect(source).toHaveCSS("opacity", "1");
  await expect(page.locator(".drag-preview, .is-drag-source")).toHaveCount(0);
  await expect(page.locator(".workspace .block")).toHaveCount(0);
});

test("selected puzzle tab stays clickable and returning to the same slot saves nothing", async ({ page }) => {
  await fresh(page);
  await placeBlock(page, "Add Forward", false);
  await placeBlock(page, "Add Backward", false);
  const first = page.locator(".workspace .block").first();
  await first.click();
  const box = (await first.boundingBox())!;
  await page.mouse.click(box.x + box.width - 5, box.y + box.height / 2);
  await expect(page.getByRole("region", { name: "Selected block settings" })).toBeVisible();
  await expect(first).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Close block settings" }).click();
  await expect(page.getByRole("button", { name: "All changes saved", exact: true })).toBeVisible();
  let writes = 0;
  page.on("request", request => { if (request.method() === "PUT" && request.url().includes("/api/programs/")) writes++; });
  const slot = (await page.locator(".workspace-track > .sequence > .sequence-item > .drop-point").first().boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(slot.x + slot.width / 2, slot.y + slot.height / 2, { steps: 12 });
  await page.mouse.up();
  await expect(page.locator(".drag-preview")).toHaveCount(0);
  await expect(page.locator(".workspace .block").first()).toHaveAccessibleName(/^Forward/);
  // The drag sensor briefly suppresses clicks after release.
  await page.waitForTimeout(80);
  expect(writes).toBe(0);
  await page.getByRole("button", { name: "Undo last change" }).click();
  await expect(page.locator(".workspace .block")).toHaveCount(1);
});

test("Repeat previews its contents and moves them as one group", async ({ page }) => {
  await fresh(page);
  await page.getByRole("tab", { name: "Control" }).click();
  await placeBlock(page, "Add Repeat", false);
  await page.getByRole("tab", { name: "Movement" }).click();
  setPlacementTarget(page, true);
  await placeBlock(page, "Add Forward", false);
  setPlacementTarget(page, false);
  await placeBlock(page, "Add Backward", false);
  const childId = await page.locator(".child-sequence .block").getAttribute("data-block-id");
  const repeat = page.locator(".repeat-top .block");
  const start = (await repeat.boundingBox())!;
  const end = (await page.locator(".workspace-track > .sequence > .drop-point").boundingBox())!;
  await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
  await page.mouse.down();
  await page.mouse.move(end.x + end.width / 2, end.y + end.height / 2, { steps: 14 });
  await expect(page.locator(".repeat-drag-caption")).toHaveText("1 piece inside");
  await expect(page.locator(".child-sequence")).toHaveCSS("opacity", "0.22");
  await expect(page.locator(".workspace .block-tools").first()).toHaveCSS("opacity", "0");
  await page.mouse.up();
  await expect(page.locator(".drag-preview")).toHaveCount(0);
  await expect(page.locator(".workspace-track > .sequence > .sequence-item").first().locator(".block")).toHaveAccessibleName(/^Backward/);
  await expect(page.locator(".child-sequence .block")).toHaveAttribute("data-block-id", childId!);
  await expect(page.locator(".child-sequence")).toHaveCSS("opacity", "1");
});

test("switching to reduced motion interrupts a landing cleanly", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.addInitScript(() => {
    const original = Element.prototype.animate;
    Element.prototype.animate = function(...args) {
      const animation = original.apply(this, args);
      if (this.matches("body > .drag-preview")) { animation.pause(); animation.currentTime = 0; }
      return animation;
    };
  });
  await fresh(page);
  const a = (await page.getByRole("button", { name: "Add Forward", exact: true }).boundingBox())!;
  const b = (await page.locator(".workspace .empty-drop").boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 12 });
  await page.mouse.up();
  await expect(page.locator("body > .drag-preview")).toBeVisible();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator("body > .drag-preview")).toHaveCount(0);
  await expect(page.locator(".workspace .block")).toHaveCSS("opacity", "1");
});
