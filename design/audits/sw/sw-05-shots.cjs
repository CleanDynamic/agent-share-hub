// SW-05 Part 7: pictures of what SW-05 changes, both themes, into design/audits/sw/sw-05/.
//
// Run the dev server first (`npx vite --host 127.0.0.1 --port 8080`), then `node design/audits/sw/sw-05-shots.cjs`.
// Prints one line per picture, and any page error; exits 1 if a page threw.
//
//   the build page of the grouped build: Session 2's Setup row and Built in this session   1440, 1180, 900, 390
//   the composer's List of the same build                                                  1440, 390
//   the phone's Setup sheet, opened from Session 2's Setup row on the build page          390

const path = require("path");
const fs = require("fs");
const { chromium } = require("playwright");

const BASE = process.env.BASE ?? "http://127.0.0.1:8080/dev/kit/pages/connected";
const OUT = path.join(__dirname, "sw-05");
const ALL = [1440, 1180, 900, 390];

const jobs = [
  ...ALL.map((width) => ({ name: "build-page", query: "shot=page&build=grouped", width, full: true })),
  ...[1440, 390].map((width) => ({ name: "composer", query: "shot=list&build=grouped", width, full: true })),
  { name: "setup-sheet", query: "shot=page&build=grouped", width: 390, full: false, open: "setup-row-open" },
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
      await page.waitForTimeout(500);
      if (job.open) {
        await page.getByTestId(job.open).first().click();
        await page.waitForTimeout(500);
      } else {
        await page.getByTestId("built-in-session").first().scrollIntoViewIfNeeded().catch(() => undefined);
      }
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
