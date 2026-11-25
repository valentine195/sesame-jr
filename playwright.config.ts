import { resolve } from "node:path";
import { defineConfig, devices } from "@playwright/test";
export default defineConfig({
  testDir: "tests/ui",
  fullyParallel: false,
  timeout: 60000,
  workers: 1,
  use: { baseURL: "http://127.0.0.1:3001", trace: "retain-on-failure" },
  projects: [
    {
      name: "desktop",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1440, height: 1100 },
      },
    },
    {
      name: "ipad",
      use: {
        ...devices["iPad Pro 11"],
        viewport: { width: 1194, height: 834 },
        screen: { width: 1194, height: 834 },
        defaultBrowserType: "chromium",
      },
    },
    {
      name: "webkit",
      use: {
        ...devices["Desktop Safari"],
        viewport: { width: 1194, height: 900 },
      },
    },
  ],
  webServer: {
    command: "npm run dev",
    url: "http://127.0.0.1:3001",
    reuseExistingServer: false,
    env: { PORT: "3001", SESAME_DB: resolve("data/ui-tests.sqlite") },
  },
});
