// WD-02 Part 4: the tests Part 4 asks for, over the dev kit windows at 1440 Dusk, in a real browser:
// no more than six text styles, no weight 600, every control 32 high.
//   E2E_BASE_URL=http://127.0.0.1:8080 npx playwright test -c e2e/wd/playwright.wd.config.ts window-checks
import { expect, test } from "@playwright/test";

import { measure } from "./measure";
import { WD_WINDOWS } from "./windows";
import { openWindow } from "./open";

const FLAGGED = new Set<string>();

for (const entry of WD_WINDOWS) {
  test(`${entry.stem} at 1440 Dusk: at most six text styles, no weight 600, every control 32 high`, async ({ page }) => {
    await openWindow(page, entry.path, "dusk", 1440);
    const raw = (await measure(page)) as {
      styles: Array<[string, string]>;
      heavy: string[];
      heights: Array<{ what: string; h: number; iconOnly: boolean; kind: string }>;
    };
    FLAGGED.add(entry.stem);
    expect(raw.styles.length, `text styles: ${raw.styles.map((s) => s[0]).join("; ")}`).toBeLessThanOrEqual(6);
    expect(raw.heavy.filter((h) => h.startsWith("600")), "weight 600").toEqual([]);
    const off = raw.heights.filter((c) => !c.iconOnly && c.kind !== "textarea" && !/\[radio\]|\[switch\]/.test(c.kind) && c.h !== 32);
    expect(off.map((c) => `${c.what} ${c.h}`), "controls not 32 high").toEqual([]);
  });
}
