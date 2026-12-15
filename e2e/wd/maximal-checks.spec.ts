// WD-03 Part 3: A-08 and A-24 on every window at maximal content, 1440 x 900 Dusk. Each window is opened, its optional rows opened,
// every text box filled with 2,000 characters, then measured. Writes design/audits/wd/wd-03/checks.json.
//   E2E_BASE_URL=http://127.0.0.1:5173 npx playwright test -c e2e/wd/playwright.wd.config.ts maximal-checks
import { mkdirSync, writeFileSync } from "node:fs";

import { test } from "@playwright/test";

import { openWindow } from "./open";
import { WD_WINDOWS } from "./windows";

type Status = "holds" | "partly" | "open";
interface Row {
  window: string;
  "A-08": { status: Status; detail: string };
  "A-24": { status: Status; detail: string };
}

const FILL = "A line of text a person could check by reading one ticket. ".repeat(40).slice(0, 2000);
const rows: Row[] = [];

/** Runs in the page: the walk over the dialog. */
function measure(): { a08: { status: string; detail: string }; a24: { status: string; detail: string } } {
  const dialog = document.querySelector<HTMLElement>('[role="dialog"]');
  if (!dialog) return { a08: { status: "open", detail: "no dialog" }, a24: { status: "open", detail: "no dialog" } };
  const name = (el: Element) => `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""}${el.getAttribute("data-testid") ? `[${el.getAttribute("data-testid")}]` : ""}`;
  const all = Array.from(dialog.querySelectorAll<HTMLElement>("*"));
  const vertical = all.filter((el) => ["auto", "scroll"].includes(getComputedStyle(el).overflowY));
  const scrolling = vertical.filter((el) => el.scrollHeight > el.clientHeight + 1);
  // The body is the one that scrolls the window: the first vertical scroller (a window with short content has none that scrolls).
  const body = vertical[0] ?? null;
  const others = vertical.filter((el) => el !== body && !body?.contains(el) === false ? el !== body : true).filter((el) => el !== body);
  const areas = all.filter((el): el is HTMLTextAreaElement => el instanceof HTMLTextAreaElement);
  const badAreas = areas.filter((el) => el.scrollHeight > el.clientHeight + 1 || getComputedStyle(el).resize !== "none");
  const a08Problems = [...badAreas.map((el) => `${name(el)} scrolls or resizes`), ...others.map((el) => `${name(el)} has overflow-y ${getComputedStyle(el).overflowY}`)];
  const a08 = badAreas.length ? { status: "open", detail: a08Problems.join("; ") } : others.length ? { status: "partly", detail: a08Problems.join("; ") } : { status: "holds", detail: `${areas.length} text boxes, ${scrolling.length} scrolling element(s): ${scrolling.map(name).join(", ") || "none"}` };

  // A-24: tables keep every cell on one line (or scroll sideways); code and logs scroll sideways only.
  const problems: string[] = [];
  const tables = all.filter((el) => el.tagName === "TABLE" || el.getAttribute("role") === "table");
  for (const table of tables) {
    const wrapper = table.closest<HTMLElement>("*:not(table)");
    const scrollsSideways = (() => {
      for (let el: HTMLElement | null = table.parentElement; el && el !== dialog; el = el.parentElement) if (["auto", "scroll"].includes(getComputedStyle(el).overflowX)) return true;
      return false;
    })();
    void wrapper;
    if (!table.querySelector("th, [role=columnheader]")) problems.push(`${name(table)} has no headers`);
    if (!scrollsSideways) {
      const wrapped = Array.from(table.querySelectorAll<HTMLElement>("td, th, [role=cell]")).filter((c) => getComputedStyle(c).whiteSpace !== "nowrap" && c.getBoundingClientRect().height > parseFloat(getComputedStyle(c).lineHeight || "20") * 1.6);
      if (wrapped.length) problems.push(`${wrapped.length} wrapped cell(s) in ${name(table)}`);
    }
  }
  const viewers = all.filter((el) => ["auto", "scroll"].includes(getComputedStyle(el).overflowX));
  const viewerDown = viewers.filter((el) => ["auto", "scroll"].includes(getComputedStyle(el).overflowY) && el.scrollHeight > el.clientHeight + 1 && /mono|code|log/i.test(`${getComputedStyle(el).fontFamily} ${el.getAttribute("data-testid") ?? ""}`));
  for (const el of viewerDown) problems.push(`${name(el)} scrolls down`);
  const a24 = problems.length ? { status: viewerDown.length ? "open" : "partly", detail: problems.join("; ") } : { status: "holds", detail: `${tables.length} table(s), ${viewers.length} sideways viewer(s)` };
  return { a08, a24 };
}

for (const entry of WD_WINDOWS) {
  test(`${entry.stem}: A-08 and A-24 at maximal content`, async ({ page }) => {
    await openWindow(page, entry.path, "dusk", 1440);
    // Open optional rows, a few rounds (an opened row can show another).
    for (let round = 0; round < 3; round++) {
      const closed = page.locator('[role="dialog"] [aria-expanded="false"]:not([aria-haspopup]):not([role="combobox"])');
      const count = await closed.count();
      for (let i = 0; i < Math.min(count, 12); i++) await closed.nth(i).click({ timeout: 1500 }).catch(() => undefined);
      await page.waitForTimeout(200);
    }
    const areas = page.locator('[role="dialog"] textarea');
    const n = await areas.count();
    for (let i = 0; i < n; i++) await areas.nth(i).fill(FILL, { timeout: 2000 }).catch(() => undefined);
    await page.waitForTimeout(300);
    if ((await page.locator('[role="dialog"]').count()) === 0) {
      rows.push({ window: entry.stem, "A-08": { status: "open", detail: "the window closed while opening its rows" }, "A-24": { status: "open", detail: "the window closed while opening its rows" } });
      return;
    }
    const m = await page.evaluate(measure);
    rows.push({ window: entry.stem, "A-08": m.a08 as Row["A-08"], "A-24": m.a24 as Row["A-24"] });
  });
}

test.afterAll(() => {
  mkdirSync("design/audits/wd/wd-03", { recursive: true });
  writeFileSync("design/audits/wd/wd-03/checks.json", JSON.stringify(rows, null, 2));
});
