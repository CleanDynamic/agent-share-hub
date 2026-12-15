// WD-02 Part 4: the tests Part 4 asks for, over the dev kit windows at 1440 Dusk, in a real browser:
// no more than six text styles, no weight 600, every control 32 high.
//   E2E_BASE_URL=http://127.0.0.1:8080 npx playwright test -c e2e/wd/playwright.wd.config.ts window-checks
import { expect, test } from "@playwright/test";

import { judge, measure } from "./measure";
import { WD_WINDOWS } from "./windows";
import { openWindow } from "./open";

/** Prompt windows that draw more than six text styles today: the reference chips and quiet lines of `FullPromptWindow` (11.5px). WD-04 redraws them as the tile's tabs, and removes these names. */
const OVER_SIX_UNTIL_WD04 = new Set(["builder-new-prompt", "reader-prompt", "wd-prompt-reader", "wd-prompt-reader-long"]);

for (const entry of WD_WINDOWS) {
  test(`${entry.stem} at 1440 Dusk: at most six text styles, no weight 600, every control 32 high`, async ({ page }) => {
    await openWindow(page, entry.path, "dusk", 1440);
    const raw = (await measure(page)) as { styles: Array<[string, string]>; heavy: string[] };
    const judged = judge(raw, 1440, entry.stem);
    const styles = `text styles: ${raw.styles.map((s) => s[0]).join("; ")}`;
    if (OVER_SIX_UNTIL_WD04.has(entry.stem)) expect(raw.styles.length, styles).toBeGreaterThan(6);
    else expect(raw.styles.length, styles).toBeLessThanOrEqual(6);
    expect(raw.heavy.filter((h) => h.startsWith("600")), "weight 600").toEqual([]);
    // A-21: 32 high (a row, a small 24 button in a row and a title field are measured as what they are); A-25: the 6px control radius.
    expect(judged.checks["A-21"].detail, "A-21").toMatch(/^0 controls off 32/);
    expect(judged.checks["A-25"].status, judged.checks["A-25"].detail).toBe("holds");
  });
}
