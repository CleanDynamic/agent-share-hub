// WD-02: open one dev kit window and wait until it has settled.
import type { Page } from "@playwright/test";

const BASE = process.env.E2E_BASE_URL ?? "http://127.0.0.1:8080";

/** Open a window and wait until its dialog, its fonts and its lazy parts are in. */
export async function openWindow(page: Page, path: string, theme: string, width: number): Promise<void> {
  await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
  const sep = path.includes("?") ? "&" : "?";
  const theme_ = theme === "exhibition" ? "noon" : "dusk";
  await page.goto(`${BASE}${path}${sep}theme=${theme_}&viewport=${width === 390 ? "mobile" : "desktop"}`, { waitUntil: "load" });
  await page.locator('[role="dialog"]').first().waitFor({ timeout: 60_000 });
  await page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => undefined);
  await page.evaluate(() => document.fonts?.ready);
  await page.waitForTimeout(700);
}

