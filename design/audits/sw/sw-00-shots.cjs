// SW-00 Part 4: pictures of the grouped build's dev page states, both themes, into design/audits/sw/sw-00/.
//
// Run the dev server first (`npx vite --host 127.0.0.1 --port 8080`), then `node design/audits/sw/sw-00-shots.cjs`.
// Prints one line per picture, and any page error; exits 1 if a page threw.
//
//   groups, everywhere                       1440, 1180, 900, 390   full page
//   windows: the reader's windows            1440, 1180, 900, 390   the window
//   windows: the composer's windows          1440, 390              the window (README: composer windows check at 1440 and 390)
//   the existing shots with &build=grouped   1440, 390              full page

const path = require("path");
const fs = require("fs");
const { chromium } = require("playwright");

const BASE = process.env.BASE ?? "http://127.0.0.1:8080/dev/kit/pages/connected";
const OUT = path.join(__dirname, "sw-00");
const ALL = [1440, 1180, 900, 390];
const ENDS = [1440, 390];
const READER_WINDOWS = ["prompt-reader", "part-dataset", "part-repo", "part-code", "part-agent", "part-check", "part-session"];
const COMPOSER_WINDOWS = ["prompt-maker", "session", "edit-tool", "edit-agent", "edit-team", "edit-check", "edit-code", "edit-dataset", "edit-decision", "edit-manual", "edit-repo", "edit-result", "edit-retrieval", "edit-system_prompt"];
const EXISTING = ["list", "post", "prompt", "editor", "part", "notepad", "page&fluid=1", "menus", "comments"];

const jobs = [
  ...["groups", "everywhere"].flatMap((shot) => ALL.map((width) => ({ name: shot, query: `shot=${shot}`, width, full: true }))),
  ...READER_WINDOWS.flatMap((key) => ALL.map((width) => ({ name: `window-${key}`, query: `shot=windows&window=${key}`, width, full: false }))),
  ...COMPOSER_WINDOWS.flatMap((key) => ENDS.map((width) => ({ name: `window-${key}`, query: `shot=windows&window=${key}`, width, full: false }))),
  ...EXISTING.flatMap((shot) => ENDS.map((width) => ({ name: `grouped-${shot.split("&")[0]}`, query: `shot=${shot}&build=grouped`, width, full: !["prompt", "editor", "part", "notepad"].includes(shot) }))),
];

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  // The project pins a Playwright whose browser may not be installed; CHROMIUM names another (CS-00 used /opt/pw-browsers/chromium).
  const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
  let failed = false;
  // Four pages at a time: a page waits on requests the dev page cannot answer, so most of its time is idle.
  // WIDTHS=390 (or 390,900) retakes only those widths.
  const only = process.env.WIDTHS ? process.env.WIDTHS.split(",").map(Number) : null;
  const queue = ["noon", "dusk"].flatMap((theme) => jobs.filter((job) => !only || only.includes(job.width)).map((job) => ({ ...job, theme })));
  const worker = async () => {
    for (let job = queue.shift(); job; job = queue.shift()) {
      const page = await browser.newPage({ viewport: { width: job.width, height: 900 }, deviceScaleFactor: 1 });
      const errors = [];
      page.on("pageerror", (error) => errors.push(String(error)));
      await page.goto(`${BASE}?${job.query}&theme=${job.theme}`, { waitUntil: "networkidle", timeout: 120000 });
      await page.waitForTimeout(500);
      const file = path.join(OUT, `${job.name}-${job.theme}-${job.width}.png`);
      await page.screenshot({ path: file, fullPage: job.full });
      if (errors.length) failed = true;
      console.log(path.basename(file), errors.length ? `ERRORS: ${errors.join(" | ")}` : "");
      await page.close();
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  await browser.close();
  process.exit(failed ? 1 : 0);
})();
