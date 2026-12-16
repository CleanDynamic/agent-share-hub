// WD-04 Part 4: Step 1 and its dataset, each window beside its tile, at 1440, 1180, 900 and 390 in both themes, into design/audits/wd/wd-04/.
//   E2E_BASE_URL=http://127.0.0.1:5173 npx playwright test -c e2e/wd/playwright.wd.config.ts film-edges
import { test } from "@playwright/test";

import { openWindow } from "./open";

const OUT = "design/audits/wd/wd-04";
const BASE = process.env.E2E_BASE_URL ?? "http://127.0.0.1:8080";
const WIDTHS = [1440, 1180, 900, 390];
const PIECES: Array<[string, string]> = [["step1", "w1"], ["dataset", "w2"]];

for (const theme of ["dusk", "exhibition"]) {
  for (const width of WIDTHS) {
    for (const [piece, id] of PIECES) {
      test(`${piece} ${theme} ${width}`, async ({ page }) => {
        const height = width === 390 ? 844 : 900;
        // The tile, as the List draws it, with the tabs on its edges.
        await page.setViewportSize({ width, height });
        await page.goto(`${BASE}/dev/kit/pages/sandbox?build=wd&theme=${theme === "exhibition" ? "noon" : "dusk"}&viewport=${width === 390 ? "mobile" : "desktop"}`, { waitUntil: "load" });
        // Step 1's wrapper carries the tabs on its edges; a tile sent with it (the dataset) is drawn inside its group.
        const wrap = page.locator(piece === "step1" ? `[data-edge-step="${id}"]` : `[data-tile-id="${id}"], [data-node-id="${id}"]`).first();
        await wrap.waitFor({ timeout: 60_000 });
        await page.waitForTimeout(500);
        const box = (await wrap.boundingBox()) as { x: number; y: number; width: number; height: number };
        await page.screenshot({ path: `${OUT}/${piece}-tile-${theme}-${width}.png`, clip: { x: Math.max(0, box.x - 8), y: Math.max(0, box.y - 28), width: Math.min(width - Math.max(0, box.x - 8), box.width + 16), height: box.height + 56 }, fullPage: true });
        // The window, as a reader opens it.
        await openWindow(page, `/dev/kit/pages/sandbox?build=wd&window=${piece === "step1" ? "prompt" : "dataset"}-reader`, theme, width);
        await page.screenshot({ path: `${OUT}/${piece}-window-${theme}-${width}.png` });
      });
    }
  }
}
