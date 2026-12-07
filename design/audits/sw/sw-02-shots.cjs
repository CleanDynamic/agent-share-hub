// SW-02 Part 7: pictures of what SW-02 changes, both themes, into design/audits/sw/sw-02/.
//
// Run the dev server first (`npx vite --host 127.0.0.1 --port 8080`), then `node design/audits/sw/sw-02-shots.cjs`.
// Prints one line per picture, and any page error; exits 1 if a page threw.
//
//   the grouped build's List, composer and build page, before and after Sent together   1440, 1180, 900, 390
//   the reader's prompt window on Step 1 (Sent with it)                                  1440, 1180, 900, 390
//   the build page's List of the grouped build                                           1440, 1180, 900, 390

const path = require("path");
const fs = require("fs");
const { chromium } = require("playwright");

const BASE = process.env.BASE ?? "http://127.0.0.1:8080/dev/kit/pages/connected";
const OUT = path.join(__dirname, "sw-02");
const ALL = [1440, 1180, 900, 390];

const jobs = [
  ...ALL.map((width) => ({ name: "groups-before", query: "shot=groups&build=grouped&together=before", width, full: true })),
  ...ALL.map((width) => ({ name: "groups-after", query: "shot=groups&build=grouped", width, full: true })),
  ...ALL.map((width) => ({ name: "window-prompt-reader", query: "shot=windows&window=prompt-reader", width, full: false })),
  ...ALL.map((width) => ({ name: "grouped-list", query: "shot=list&build=grouped", width, full: true })),
];

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
  let failed = false;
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
