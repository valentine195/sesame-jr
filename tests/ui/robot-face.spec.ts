import { test, expect } from "@playwright/test";
import { placeBlock } from "./placement";

async function faceEditor(page: import("@playwright/test").Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "New program", exact: true }).click();
  await expect(page.locator(".workspace .block")).toHaveCount(0);
  await page.getByRole("tab", { name: "Faces" }).click();
  await placeBlock(page, "Add love face");
}

test("face editing sends nothing until requested, reports failures and confirms a retry", async ({ page }) => {
  await page.route("**/api/robot", route => route.fulfill({ json: { connected: true, hostname: "sesame-robot.local", currentCommand: "", capabilities: { faceControl: true } } }));
  const sent: unknown[] = [];
  let fail = true;
  await page.route("**/api/robot/face", async route => {
    sent.push(route.request().postDataJSON());
    await new Promise(resolve => setTimeout(resolve, 400));
    await route.fulfill(fail ? { status: 503, json: { error: "Robot unavailable. Please try again." } } : { json: { emotion: "happy", currentFace: "happy" } });
  });
  await faceEditor(page);
  await page.getByRole("button", { name: "Choose happy face", exact: true }).click();
  expect(sent).toHaveLength(0);
  await page.getByRole("button", { name: "Show on robot", exact: true }).click();
  await expect(page.getByRole("button", { name: "Sending…", exact: true })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Choose love face", exact: true })).toBeDisabled();
  await expect(page.getByRole("alert").filter({ hasText: "Robot unavailable" })).toBeVisible();
  await expect(page.getByText("Robot reports happy.")).toHaveCount(0);
  fail = false;
  await page.getByRole("button", { name: "Show on robot", exact: true }).click();
  await expect(page.getByText("Robot reports happy.", { exact: true })).toBeVisible();
  expect(sent).toEqual([{ emotion: "happy" }, { emotion: "happy" }]);
  await page.getByRole("button", { name: "Choose thinking face", exact: true }).click();
  await expect(page.getByText("Robot reports happy.", { exact: true })).toHaveCount(0);
  expect(sent).toHaveLength(2);
  await page.getByRole("button", { name: "Choose happy face", exact: true }).click();
  await expect(page.getByText("Robot reports happy.", { exact: true })).toHaveCount(0);
});

test("offline faces stay editable, sending recovers when the robot reconnects and fits phones", async ({ page }) => {
  let connected = false;
  await page.route("**/api/robot", route => route.fulfill({ json: { connected, hostname: "sesame-robot.local", currentCommand: "", capabilities: { faceControl: true } } }));
  await faceEditor(page);
  const send = page.getByRole("button", { name: "Show on robot", exact: true });
  await expect(send).toBeDisabled();
  await expect(page.getByRole("button", { name: "Choose thinking face", exact: true })).toBeEnabled();
  connected = true;
  await expect(send).toBeEnabled({ timeout: 8000 });
  for (const width of [1194, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 834 });
    const panel = (await page.getByRole("region", { name: "Selected block settings" }).boundingBox())!;
    const button = (await send.boundingBox())!;
    expect(button.y + button.height).toBeLessThanOrEqual(panel.y + panel.height);
    expect(button.height).toBeGreaterThanOrEqual(48);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});


test("Play includes robot faces when connected and stays simulator-only offline", async ({ page }) => {
  let connected = true;
  await page.route("**/api/robot", route => route.fulfill({ json: { connected, hostname: "sesame-robot.local", currentCommand: "", capabilities: { faceControl: true } } }));
  const runs: unknown[] = [];
  await page.route("**/api/execution", async route => {
    if (route.request().method() !== "POST") return route.continue();
    runs.push(route.request().postDataJSON());
    await route.fulfill({ status: 202, json: { accepted: true } });
  });
  await faceEditor(page);
  await expect(page.getByText("Play: faces on robot · movement simulated", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect.poll(() => runs.length).toBe(1);
  expect(runs[0]).toMatchObject({ target: "simulator-with-faces" });
  connected = false;
  await expect(page.getByText("Robot offline", { exact: true })).toBeVisible({ timeout: 8000 });
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect.poll(() => runs.length).toBe(2);
  expect(runs[1]).toMatchObject({ target: "simulator" });
});
