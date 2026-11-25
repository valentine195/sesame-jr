import { test, expect } from "@playwright/test";
import { placeBlock, openBlockActions } from "./placement";
async function blank(page: import("@playwright/test").Page) {
  await page.goto("/");
  await expect(page.getByLabel("Program name")).toHaveValue(/.+/);
  await page.getByRole("button", { name: "My programs" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "New program", exact: false })
    .click();
}
test("palette taps do nothing, drag places, and settings have only parameter choices", async ({
  page,
}) => {
  await blank(page);
  await page.getByRole("button", { name: "Add Forward", exact: true }).click();
  await expect(page.locator(".workspace .block")).toHaveCount(0);
  await page.getByRole("tab", { name: "Faces" }).click();
  await page
    .getByRole("button", { name: "Add love face", exact: true })
    .click();
  await expect(page.locator(".workspace .block")).toHaveCount(0);
  await placeBlock(page, "Add love face");
  const settings = page.getByRole("region", {
    name: "Selected block settings",
  });
  await expect(
    settings.getByRole("button", { name: /Copy|Remove|Duplicate|Delete|More/ }),
  ).toHaveCount(0);
  await expect(
    settings.getByRole("button", { name: /Choose .* face/ }),
  ).toHaveCount(9);
  await openBlockActions(page);
  await page.getByRole("button", { name: "Copy block", exact: true }).click();
  await expect(page.locator(".workspace .block")).toHaveCount(2);
  await openBlockActions(page);
  await page
    .locator(".placed-block.is-selected")
    .getByRole("button", { name: "Remove block", exact: true })
    .click();
  await expect(page.locator(".workspace .block")).toHaveCount(1);
  await page.getByRole("button", { name: "Undo last change" }).click();
  await expect(page.locator(".workspace .block")).toHaveCount(2);
  await page
    .getByRole("button", { name: /^Set face, love, step 1 of 2/ })
    .click();
  await page.screenshot({
    path: `test-results/drag-only-${test.info().project.name}.png`,
    fullPage: true,
  });
});
test("dragging a placed block to Remove is undoable and cancellation preserves it", async ({
  page,
}) => {
  await blank(page);
  await placeBlock(page, "Add Forward");
  let a = (await page.locator(".workspace .block").first().boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2 + 15, a.y + a.height / 2 + 15);
  await expect(page.getByText("Drop here to remove")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect(page.locator(".workspace .block")).toHaveCount(1);
  await expect(page.getByText("Drop here to remove")).toHaveCount(0);
  a = (await page.locator(".workspace .block").first().boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2 + 15, a.y + a.height / 2 + 15);
  await expect(page.getByText("Drop here to remove")).toBeVisible();
  const target = (await page.getByText("Drop here to remove").boundingBox())!;
  await page.mouse.move(
    target.x + target.width / 2,
    target.y + target.height / 2,
    { steps: 12 },
  );
  await page.mouse.up();
  await expect(page.locator(".workspace .block")).toHaveCount(0);
  await page.waitForTimeout(80);
  await page.getByRole("button", { name: "Undo last change" }).click();
  await expect(page.locator(".workspace .block")).toHaveCount(1);
});
test("Space and arrow keys place a block without a click shortcut", async ({
  page,
}) => {
  await blank(page);
  const source = page.getByRole("button", { name: "Add Forward", exact: true });
  await source.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".workspace .block")).toHaveCount(0);
  const a = (await source.boundingBox())!,
    b = (await page.locator(".workspace .empty-drop").boundingBox())!;
  await page.keyboard.press("Space");
  const dx = Math.round((b.x + b.width / 2 - a.x - a.width / 2) / 25),
    dy = Math.round((b.y + b.height / 2 - a.y - a.height / 2) / 25);
  for (let i = 0; i < Math.abs(dy); i++)
    await page.keyboard.press(dy < 0 ? "ArrowUp" : "ArrowDown");
  for (let i = 0; i < Math.abs(dx); i++)
    await page.keyboard.press(dx < 0 ? "ArrowLeft" : "ArrowRight");
  await page.keyboard.press("Space");
  await expect(page.locator(".workspace .block")).toHaveCount(1);
});

test("touch placement is drag-only and a cancelled touch leaves the program intact", async ({
  page,
}) => {
  test.skip(
    test.info().project.name !== "ipad",
    "Synthesized touch is checked in the Chromium iPad project.",
  );
  await blank(page);
  const source = page.getByRole("button", { name: "Add Forward", exact: true });
  await source.tap();
  await expect(page.locator(".workspace .block")).toHaveCount(0);
  const a = (await source.boundingBox())!,
    b = (await page.locator(".workspace .empty-drop").boundingBox())!;
  const session = await page.context().newCDPSession(page);
  const start = { x: a.x + a.width / 2, y: a.y + a.height / 2, id: 0 };
  await session.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [start],
  });
  for (let step = 1; step <= 12; step++)
    await session.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [
        {
          x: start.x + ((b.x + b.width / 2 - start.x) * step) / 12,
          y: start.y + ((b.y + b.height / 2 - start.y) * step) / 12,
          id: 0,
        },
      ],
    });
  await session.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await expect(page.locator(".workspace .block")).toHaveCount(1);
  const tile = (await page.locator(".workspace .block").first().boundingBox())!;
  await session.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [
      { x: tile.x + tile.width / 2, y: tile.y + tile.height / 2, id: 0 },
    ],
  });
  await session.send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: [
      {
        x: tile.x + tile.width / 2 + 20,
        y: tile.y + tile.height / 2 + 20,
        id: 0,
      },
    ],
  });
  await session.send("Input.dispatchTouchEvent", {
    type: "touchCancel",
    touchPoints: [],
  });
  await expect(page.locator(".workspace .block")).toHaveCount(1);
  await expect(page.getByText("Drop here to remove")).toHaveCount(0);
  await session.detach();
});
