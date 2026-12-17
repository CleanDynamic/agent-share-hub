// WD-15: the config for `e2e/step-windows`. Reads the dev server already running (`E2E_BASE_URL`).
import { defineConfig, devices } from "@playwright/test";

const CHROMIUM = process.env.PW_CHROMIUM_PATH;

export default defineConfig({
  testDir: "./",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  timeout: 120_000,
  expect: { timeout: 15_000 },
  use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 }, navigationTimeout: 90_000, actionTimeout: 15_000, launchOptions: CHROMIUM ? { executablePath: CHROMIUM } : {} },
});
