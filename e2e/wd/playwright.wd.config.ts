// WD-02: the config for the two filming specs. No web server of its own: the specs read the servers already running
// (`E2E_BASE_URL` for this branch, `E2E_BEFORE_URL` for the worktree before WD-02's 6px change).
import { defineConfig, devices } from "@playwright/test";

const CHROMIUM = process.env.PW_CHROMIUM_PATH;

export default defineConfig({
  testDir: "./",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  timeout: 10 * 60_000,
  expect: { timeout: 15_000 },
  use: {
    ...devices["Desktop Chrome"],
    viewport: { width: 1440, height: 900 },
    navigationTimeout: 90_000,
    actionTimeout: 15_000,
    launchOptions: CHROMIUM ? { executablePath: CHROMIUM } : {},
  },
});
