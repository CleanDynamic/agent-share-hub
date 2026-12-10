// SW-11a — nothing scrolls sideways: every SW dev page shot, at the four widths the site's tiers use (1440, 1180, 900, 390).
// SW-03b Part 3's rule: find the widest element and fix it at its cause; never hide the overflow. A wide table or code block may
// scroll inside its own box; the page itself never does.

import { expect, test, type Page } from "@playwright/test";

const KIT = "/dev/kit/pages";
const WIDTHS = [1440, 1180, 900, 390];

/** The SW dev page shots: the grouped build everywhere, the progressions and the list windows. */
const SHOTS: [string, string][] = [
  ["grouped list", `${KIT}/connected?shot=list&build=grouped`],
  ["grouped build page", `${KIT}/connected?shot=page&build=grouped`],
  ["everywhere", `${KIT}/connected?shot=everywhere&build=grouped`],
  ["composer (sandbox build)", `${KIT}/sandbox?build=ca28&fluid=1`],
  ["comments, quote", `${KIT}/connected?shot=comments&box=quote&build=grouped`],
  ["comments, suggestion", `${KIT}/connected?shot=comments&box=suggest&build=grouped`],
  ["everywhere step 1", `${KIT}/connected?shot=everywhere&build=grouped&step=1`],
  ...["session:harness", "session:review", "tool:app", "agent:name", "team:agents", "manual:who", "check:tests"].map((w): [string, string] => [`window ${w}`, `${KIT}/sandbox?build=ca28&window=${w.split(":")[0]}&question=${w.split(":")[1]}`]),
  ...["code", "system-prompt", "dataset", "retrieval", "repo", "result", "decision", "prompt"].map((w): [string, string] => [`window ${w}`, `${KIT}/sandbox?build=ca28&window=${w}`]),
];

/** How far the page is wider than the window, and the widest element sticking out of it (not inside a box that scrolls itself). */
async function overflow(page: Page) {
  return page.evaluate(() => {
    const view = document.documentElement.clientWidth;
    let widest: { tag: string; test: string | null; right: number } | null = null;
    for (const el of Array.from(document.querySelectorAll("body *"))) {
      const box = el.getBoundingClientRect();
      if (box.width === 0 || box.right <= view + 1) continue;
      let boxed = false;
      for (let up = el.parentElement; up && up !== document.body; up = up.parentElement) {
        const style = getComputedStyle(up);
        if (/(auto|scroll|clip)/.test(style.overflowX) && up.getBoundingClientRect().right <= view + 1) boxed = true;
      }
      if (!boxed && (!widest || box.right > widest.right)) widest = { tag: el.tagName, test: el.getAttribute("data-testid"), right: Math.round(box.right) };
    }
    return { extra: document.documentElement.scrollWidth - view, widest };
  });
}

for (const width of WIDTHS) {
  test.describe(`at ${width} wide`, () => {
    test.use({ viewport: { width, height: 900 } });
    for (const [name, url] of SHOTS) {
      test(`${name} does not scroll sideways`, async ({ page }) => {
        await page.goto(url);
        await page.waitForLoadState("networkidle");
        const found = await overflow(page);
        expect(found.extra, `widest: ${JSON.stringify(found.widest)}`).toBeLessThanOrEqual(1);
      });
    }
  });
}
