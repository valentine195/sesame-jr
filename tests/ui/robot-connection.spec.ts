import { expect, test } from "@playwright/test";

test("shows the live robot connection separately from the simulator", async ({ page }) => {
  let connected = true;
  await page.route("**/api/robot", (route) =>
    route.fulfill({ json: { connected, hostname: "192.168.4.25" } }),
  );
  await page.goto("/");

  const preview = page.getByRole("region", { name: "Preview and block settings" });
  const indicator = preview.getByRole("status");
  await expect(indicator).toHaveText("Robot connected");
  await expect(preview.getByText("Simulator", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Parent information" }).click();
  await expect(page.getByText("192.168.4.25", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Close parent information" }).click();

  connected = false;
  await expect(indicator).toHaveText("Robot offline", { timeout: 8000 });
  await expect(preview.getByText("Simulator", { exact: true })).toBeVisible();
});

test("recovers when the status endpoint becomes available", async ({ page }) => {
  let available = false;
  await page.route("**/api/robot", (route) =>
    available
      ? route.fulfill({ json: { connected: true, hostname: "sesame-robot.local" } })
      : route.fulfill({ status: 503, json: { error: "Unavailable" } }),
  );
  await page.goto("/");
  const indicator = page
    .getByRole("region", { name: "Preview and block settings" })
    .getByRole("status");
  await expect(indicator).toHaveText("Robot status unavailable");
  available = true;
  await expect(indicator).toHaveText("Robot connected", { timeout: 8000 });
  await page.screenshot({
    path: `test-results/${test.info().project.name}-robot-connected.png`,
  });
});
