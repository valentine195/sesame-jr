import { expect, type Page } from "@playwright/test";
const nested = new WeakMap<Page, boolean>();
export function setPlacementTarget(page: Page, inRepeat: boolean) {
  nested.set(page, inRepeat);
}
export async function placeBlock(page: Page, name: string, edit = true) {
  const source = page.getByRole("button", { name, exact: true });
  const target = nested.get(page)
    ? page
        .locator(".child-sequence")
        .last()
        .locator(":scope > .drop-point")
        .last()
    : page.locator(".workspace-track > .sequence > .drop-point").last();
  const before = await page.locator(".workspace .block").count();
  await target.scrollIntoViewIfNeeded();
  await source.scrollIntoViewIfNeeded();
  const a = (await source.boundingBox())!,
    b = (await target.boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 14 });
  await page.mouse.up();
  await expect(page.locator(".workspace .block")).toHaveCount(before + 1);
  // Focus is set in the frame that starts the landing animation.
  await expect(page.locator(".workspace .block.selected")).toBeFocused();
  // Wait for the drop animation before the next interaction.
  await expect(page.locator(".drag-preview")).toHaveCount(0);
  await page.waitForTimeout(80);
  // Parameter editing is an explicit tap on the newly placed piece.
  if (edit) await page.locator(".workspace .block.selected").click();
}
export async function openBlockActions(page: Page) {
  await page
    .locator(".placed-block.is-selected")
    .getByLabel(/^Block actions for /)
    .click();
}
