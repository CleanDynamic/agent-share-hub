// SW-03 Part 6: pictures of what SW-03 changes, both themes, into design/audits/sw/sw-03/.
//
// Run the dev server first (`npx vite --host 127.0.0.1 --port 8080`), then `node design/audits/sw/sw-03-shots.cjs`.
// Prints one line per picture, and any page error; exits 1 if a page threw.
//
//   Step 2 of the grouped build in every place inventory table 5 lists                 1440, 1180, 900, 390
//   Step 1 in the same places                                                         1440, 390
//   the build page's List of the grouped build (each tile inside a step has its menu)  1440, 1180, 900, 390

const path = require("path");
const fs = require("fs");
const { chromium } = require("playwright");

const BASE = process.env.BASE ?? "http://127.0.0.1:8080/dev/kit/pages/connected";
const OUT = path.join(__dirname, "sw-03");
const ALL = [1440, 1180, 900, 390];

const jobs = [
  ...ALL.map((width) => ({ name: "everywhere-step2", query: "shot=everywhere&build=grouped", width, full: true })),
  ...[1440, 390].map((width) => ({ name: "everywhere-step1", query: "shot=everywhere&build=grouped&step=1", width, full: true })),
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
