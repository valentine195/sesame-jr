import { expect, test } from "@playwright/test";

test("controller tabs, motion controls, firmware fallback, and mobile fit", async ({ page }, info) => {
  let robotOnline = true;
  await page.route("**/api/robot", route => route.fulfill({ json: {
    connected: robotOnline,
    hostname: "sesame-robot.local",
    capabilities: { physicalExecution: robotOnline },
    motionCommands: ["forward", "backward", "left", "right", "rest", "stand", "wave", "dance"],
  } }));
  let sent: unknown;
  await page.route("**/api/robot/control", async route => {
    sent = route.request().postDataJSON();
    await route.fulfill({ status: 202, json: { accepted: true } });
  });
  await page.goto("/");
  const programs = page.getByRole("tab", { name: "Programs", exact: true });
  const controller = page.getByRole("tab", { name: "Controller" });
  await expect(programs).toHaveAttribute("aria-selected", "true");
  await programs.focus();
  await page.keyboard.press("ArrowRight");
  await expect(controller).toBeFocused();
  const panel = page.getByRole("tabpanel", { name: "Controller" });
  await expect(panel.getByRole("heading", { name: "Sesame Controller" })).toBeVisible();
  await expect(panel.getByRole("button")).toHaveCount(20);
  await expect(panel.getByRole("button", { name: "Crab" })).toBeDisabled();
  await expect(panel.getByRole("button", { name: "Stop All" })).toBeDisabled();
  await panel.getByRole("button", { name: "Forward" }).click();
  await expect.poll(() => sent).toEqual({ type: "move.forward" });
  await page.screenshot({ path: `test-results/${info.project.name}-controller.png` });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.screenshot({ path: `test-results/${info.project.name}-controller-mobile.png`, fullPage: true });
  robotOnline = false;
  await expect(panel.getByRole("status")).toHaveText("Robot offline", { timeout: 10000 });
  await expect(panel.getByRole("button", { name: "Forward" })).toBeDisabled();
  await expect(panel.getByRole("link", { name: "Open the robot’s built-in controller" })).toHaveAttribute("href", "http://sesame-robot.local/");
  await controller.focus();
  await page.keyboard.press("ArrowLeft");
  await expect(programs).toHaveAttribute("aria-selected", "true");
  await expect(panel).toBeHidden();
});
