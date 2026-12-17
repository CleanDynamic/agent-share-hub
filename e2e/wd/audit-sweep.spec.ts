// WD-15 Part 0 and Part 4: every window, every A-check, at 1440 and 1180 in Dusk. Appends to `design/audits/wd/wd-15/checks.jsonl`.
//   E2E_BASE_URL=http://127.0.0.1:8080 npx playwright test -c e2e/wd/playwright.wd.config.ts audit-sweep
import { appendFileSync, mkdirSync } from "node:fs";
import { test } from "@playwright/test";

import { judge, measure } from "./measure";
import { openWindow } from "./open";
import { WD_WINDOWS } from "./windows";

const OUT = process.env.WD15_OUT ?? "design/audits/wd/wd-15";
mkdirSync(OUT, { recursive: true });

for (const width of [1440, 1180]) {
  for (const entry of WD_WINDOWS) {
    test(`${entry.stem} ${width}`, async ({ page }) => {
      try {
        await openWindow(page, entry.path, "dusk", width);
        appendFileSync(`${OUT}/checks.jsonl`, JSON.stringify(judge(await measure(page), width, entry.stem)) + "\n");
      } catch (e) {
        appendFileSync(`${OUT}/checks.jsonl`, JSON.stringify({ window: entry.stem, width, checks: { error: { status: "open", detail: String(e).slice(0, 160) } } }) + "\n");
      }
    });
  }
}
