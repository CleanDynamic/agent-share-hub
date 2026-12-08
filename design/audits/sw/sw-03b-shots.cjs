// SW-03b Part 4: every `?shot=everywhere&build=grouped` picture, both themes, into design/audits/sw/sw-03b/.
//
// Run the dev server first (`npx vite --host 127.0.0.1 --port 8080`), then `node design/audits/sw/sw-03b-shots.cjs`.
// Prints one line per picture; exits 1 if a page threw or failed a check.
//
//   the whole page, the attach picker closed (`&attach=closed`)                         1440, 1180, 900, 390
//     at 1440, 1180 and 900 the picker is open too, as a popover, on a second picture of its place
//   at 390, the rebuild draft scrolled into view and the picker opened as a phone does:   390
//     the sheet at the foot of the window, the view's top visible above it, its last row reachable
//   Step 1.3's address (`&link=g3`)                                                     1440, 1180, 900, 390
//
// CHECKS on every picture: the page is no wider than the window (`scrollWidth <= innerWidth`), else it fails naming the widest
// element that crosses the window's right edge unclipped. At 390 with the picker open: the rebuild draft's heading is above the
// sheet's top, and the sheet's last row scrolls into view inside it.

const path = require("path");
const fs = require("fs");
const { chromium } = require("playwright");

const BASE = process.env.BASE ?? "http://127.0.0.1:8080/dev/kit/pages/connected";
const OUT = path.join(__dirname, "sw-03b");
const ALL = [1440, 1180, 900, 390];
const GROUPED = "shot=everywhere&build=grouped";

const jobs = [
  ...ALL.map((width) => ({ name: "everywhere", query: `${GROUPED}&attach=closed`, width, full: true })),
  ...ALL.filter((width) => width >= 768).map((width) => ({ name: "attach-open", query: GROUPED, width, place: "Attach picker, open at Step" })),
  { name: "attach-open", query: `${GROUPED}&attach=closed`, width: 390, phoneSheet: true },
  ...ALL.map((width) => ({ name: "tile-link", query: `${GROUPED}&link=g3`, width })),
];

/** The page's width against the window's, and the widest element crossing the window's right edge that no ancestor clips. */
const widthCheck = () => {
  const inner = window.innerWidth;
  const scroll = document.documentElement.scrollWidth;
  if (scroll <= inner) return null;
  // An ancestor's overflow clips an element only from the element's containing block up: an absolute element skips every
  // unpositioned ancestor below its nearest positioned one (which is how Line up steps' hidden words once escaped their scroller).
  const clipped = (el) => {
    let e = el.parentElement;
    for (let at = el; e && e !== document.body; ) {
      if (getComputedStyle(at).position === "absolute") while (e && e !== document.body && getComputedStyle(e).position === "static") e = e.parentElement;
      if (!e || e === document.body) return false;
      if (getComputedStyle(e).overflowX !== "visible") return true;
      at = e;
      e = e.parentElement;
    }
    return false;
  };
  const name = (e) => e.tagName.toLowerCase() + (e.dataset?.testid ? `[data-testid="${e.dataset.testid}"]` : "") + (e.dataset?.place ? `{${e.dataset.place}}` : "");
  let widest = null;
  for (const el of document.querySelectorAll("body *")) {
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.right <= inner + 0.5 || getComputedStyle(el).position === "fixed" || clipped(el)) continue;
    if (!widest || rect.right > widest.right) widest = { right: rect.right, el };
  }
  const where = [];
  for (let e = widest?.el, i = 0; e && i < 10; i++, e = e.parentElement) where.push(name(e));
  return `page ${scroll} wide in a ${inner} window; widest: ${widest ? `${where.join(" < ")} (right edge ${Math.round(widest.right)})` : "an element out of reach of this check (absolute, or clipped by body)"}`;
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
  let failed = false;
  const only = process.env.WIDTHS ? process.env.WIDTHS.split(",").map(Number) : null;
  const queue = ["noon", "dusk"].flatMap((theme) => jobs.filter((job) => !only || only.includes(job.width)).map((job) => ({ ...job, theme })));
  const worker = async () => {
    for (let job = queue.shift(); job; job = queue.shift()) {
      const page = await browser.newPage({ viewport: { width: job.width, height: 900 }, deviceScaleFactor: 1 });
      const problems = [];
      page.on("pageerror", (error) => problems.push(String(error)));
      await page.goto(`${BASE}?${job.query}&theme=${job.theme}`, { waitUntil: "networkidle", timeout: 120000 });
      await page.waitForTimeout(500);
      const wide = await page.evaluate(widthCheck);
      if (wide) problems.push(wide);
      const file = path.join(OUT, `${job.name}-${job.theme}-${job.width}.png`);
      if (job.phoneSheet) {
        // The rebuild draft at the top of the window, then the picker opened without scrolling (a script's click does not scroll).
        await page.locator('[data-place^="Rebuild draft"]').evaluate((el) => el.scrollIntoView({ block: "start" }));
        await page.locator('[data-testid="attach-place"] button', { hasText: "Attach work" }).evaluate((el) => el.click());
        const sheet = page.getByTestId("bottom-sheet");
        await sheet.waitFor();
        await page.waitForTimeout(600);
        const seen = await page.evaluate(() => {
          const top = document.querySelector('[data-testid="bottom-sheet"]').getBoundingClientRect().top;
          const head = document.querySelector('[data-place^="Rebuild draft"] h2').getBoundingClientRect();
          return { top, head: head.bottom, headTop: head.top };
        });
        if (!(seen.headTop >= 0 && seen.head < seen.top && seen.top > 0)) problems.push(`the view's top is not visible above the sheet (heading ${Math.round(seen.headTop)} to ${Math.round(seen.head)}, sheet top ${Math.round(seen.top)})`);
        await page.screenshot({ path: file });
        const last = await page.evaluate(() => {
          const body = document.querySelector('[data-testid="bottom-sheet"] [data-sheet-body]');
          body.scrollTop = body.scrollHeight;
          const rows = [...body.querySelectorAll('[data-testid="attach-row"]')];
          const row = rows.at(-1).getBoundingClientRect();
          const box = body.getBoundingClientRect();
          return { inside: row.top >= box.top - 0.5 && row.bottom <= box.bottom + 0.5, rows: rows.length };
        });
        if (!last.inside) problems.push(`the sheet's last row (of ${last.rows}) does not scroll into view`);
      } else if (job.place) {
        await page.locator(`[data-place="${job.place}"]`).evaluate((el) => el.scrollIntoView({ block: "end" }));
        await page.waitForTimeout(300);
        await page.screenshot({ path: file });
      } else {
        await page.screenshot({ path: file, fullPage: Boolean(job.full) });
      }
      const size = await page.evaluate(() => window.innerWidth);
      if (size !== job.width) problems.push(`window ${size}, asked ${job.width}`);
      if (problems.length) failed = true;
      console.log(path.basename(file), problems.length ? `FAILED: ${problems.join(" | ")}` : "");
      await page.close();
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  await browser.close();
  process.exit(failed ? 1 : 0);
})();
