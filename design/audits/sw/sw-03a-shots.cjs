// SW-03a Part 7: pictures of what SW-03a adds, both themes, into design/audits/sw/sw-03a/.
//
// Run the dev server first (`npx vite --host 127.0.0.1 --port 8080`), then `node design/audits/sw/sw-03a-shots.cjs`.
// Prints one line per picture, and any page error; exits 1 if a page threw.
//
//   the everywhere page of the grouped build, SW-03a's places at its end      1440, 900, 390
//     (a suggestion that adds and takes out a tile, Use this with one change left, a moved tile in a rebuild draft,
//      a group's summed counts, the attach picker open)
//   Step 1.3's address (`&link=g3`) on the build page                         900, 390, 1440

const path = require("path");
const fs = require("fs");
const { chromium } = require("playwright");

const BASE = process.env.BASE ?? "http://127.0.0.1:8080/dev/kit/pages/connected";
const OUT = path.join(__dirname, "sw-03a");
const ALL = [1440, 900, 390];

const jobs = [
  ...ALL.map((width) => ({ name: "everywhere-follow-up", query: "shot=everywhere&build=grouped", width, full: true })),
  ...ALL.map((width) => ({ name: "tile-link", query: "shot=everywhere&build=grouped&link=g3", width, full: false })),
];

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
  let failed = false;
  const only = process.env.WIDTHS ? process.env.WIDTHS.split(",").map(Number) : null;
  const queue = ["noon", "dusk"].flatMap((theme) => jobs.filter((job) => !only || only.includes(job.width)).map((job) => ({ ...job, theme })));
  const worker = async () => {
    for (let job = queue.shift(); job; job = queue.shift()) {
      const page = await browser.newPage({ viewport: { width: job.width, height: 900 }, deviceScaleFactor: 1 });
      const errors = [];
      page.on("pageerror", (error) => errors.push(String(error)));
      await page.goto(`${BASE}?${job.query}&theme=${job.theme}`, { waitUntil: "networkidle", timeout: 120000 });
      await page.waitForTimeout(800);
      const file = path.join(OUT, `${job.name}-${job.theme}-${job.width}.png`);
      await page.screenshot({ path: file, fullPage: job.full });
      if (errors.length) failed = true;
      console.log(path.basename(file), errors.length ? `ERRORS: ${errors.join(" | ")}` : "");
      await page.close();
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  await browser.close();
  process.exit(failed ? 1 : 0);
})();
