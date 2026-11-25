import { test, expect } from "@playwright/test";
import { placeBlock, setPlacementTarget } from "./placement";

for (const reduced of [false, true]) {
  test(`magnetic gaps keep insertion targets still and settle after reorder${reduced ? " with reduced motion" : ""}`, async ({ page }, info) => {
    await page.emulateMedia({ reducedMotion: reduced ? "reduce" : "no-preference" });
    await page.goto("/");
    await page.getByRole("button", { name: "New program", exact: true }).click();
    await expect(page.locator(".workspace .block")).toHaveCount(0);
    await placeBlock(page, "Add Forward", false);
    await placeBlock(page, "Add Backward", false);
    const pieces = page.locator(".workspace .block");
    const firstBefore = (await pieces.first().boundingBox())!;
    const source = page.getByRole("button", { name: "Add Move left", exact: true });
    const slot = page.locator(".workspace-track > .sequence > .sequence-item").nth(1).locator(":scope > .drop-point");
    const a = (await source.boundingBox())!, b = (await slot.boundingBox())!;
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 14 });
    await expect(slot).toHaveClass(/over/);
    await expect(page.locator(".magnet-before")).toHaveCount(1);
    await expect(page.locator(".magnet-after")).toHaveCount(1);
    const art = page.locator(".magnetic-art");
    await expect(art.locator(".block-label")).toHaveCSS("position", "relative");
    if (reduced) await expect(art).toHaveCSS("transform", "none");
    else await expect(art).not.toHaveCSS("transform", "none");
    await page.waitForTimeout(220);
    const firstHeld = (await pieces.first().boundingBox())!;
    expect(firstHeld.x).toBeCloseTo(firstBefore.x, 0);
    const held = (await slot.boundingBox())!;
    expect(held.x).toBeCloseTo(b.x, 0);
    expect(held.width).toBeCloseTo(b.width, 0);
    if (!reduced) await page.screenshot({ path: `test-results/magnetic-held-${info.project.name}.png` });
    await page.mouse.up();
    await expect(pieces).toHaveCount(3);
    await expect(page.locator(".drag-preview")).toHaveCount(0);
    await expect(pieces.nth(1)).toHaveAccessibleName(/^Move left/);
    // Move the last piece to the front using the same fixed hit area.
    const last = (await pieces.last().boundingBox())!;
    const firstSlot = page.locator(".workspace-track > .sequence > .sequence-item > .drop-point").first();
    const front = (await firstSlot.boundingBox())!;
    await page.mouse.move(last.x + last.width / 2, last.y + last.height / 2);
    await page.mouse.down();
    await page.mouse.move(front.x + front.width / 2, front.y + front.height / 2, { steps: 14 });
    await page.mouse.up();
    await expect(pieces.first()).toHaveAccessibleName(/^Backward/);
    await expect(pieces.first()).toBeFocused();
    await expect(page.locator(".drag-preview")).toHaveCount(0);
    await expect(pieces).toHaveCount(3);
    await expect.poll(async () => {
      const first = (await pieces.nth(0).boundingBox())!, second = (await pieces.nth(1).boundingBox())!;
      return Math.abs(second.x - first.x - first.width + 14);
    }).toBeLessThan(0.5);
    await expect(page.locator(".magnet-before, .magnet-after")).toHaveCount(0);
  });
}

test("Repeat opens only its own chain, and cancel removes the magnetic gap", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "New program", exact: true }).click();
    await expect(page.locator(".workspace .block")).toHaveCount(0);
  await page.getByRole("tab", { name: "Control" }).click();
  await placeBlock(page, "Add Repeat", false);
  await page.getByRole("tab", { name: "Movement" }).click();
  setPlacementTarget(page, true);
  await placeBlock(page, "Add Forward", false);
  const target = page.locator(".child-sequence > .sequence-item > .drop-point").first();
  const source = page.getByRole("button", { name: "Add Backward", exact: true });
  const a = (await source.boundingBox())!, b = (await target.boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 14 });
  await expect(page.locator(".child-sequence .magnet-after")).toHaveCount(1);
  await expect(page.locator(".workspace-track > .sequence > .magnet-after")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect(page.locator(".magnet-after, .drag-preview")).toHaveCount(0);
  await expect(page.locator(".child-sequence .block")).toHaveCount(1);
});
