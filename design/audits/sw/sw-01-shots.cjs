// SW-01 Part 7: pictures of what SW-01 changes, both themes, into design/audits/sw/sw-01/.
//
// Run the dev server first (`npx vite --host 127.0.0.1 --port 8080`), then `node design/audits/sw/sw-01-shots.cjs`.
// Prints one line per picture, and any page error; exits 1 if a page threw.
//
//   the session window and the prompt windows (maker: Session 1's and Session 2's step)   1440, 1180, 900, 390
//   the reader's prompt window and the build page's session window                       1440, 1180, 900, 390
//   the build page's List (the place line, reader mode)                                    1440, 1180, 900, 390

const path = require("path");
const fs = require("fs");
const { chromium } = require("playwright");

const BASE = process.env.BASE ?? "http://127.0.0.1:8080/dev/kit/pages/connected";
const OUT = path.join(__dirname, "sw-01");
const ALL = [1440, 1180, 900, 390];
const WINDOWS = ["session", "prompt-maker", "prompt-maker-s2", "prompt-reader", "part-session"];

const jobs = [
  ...WINDOWS.flatMap((key) => ALL.map((width) => ({ name: `window-${key}`, query: `shot=windows&window=${key}`, width, full: false }))),
  ...ALL.map((width) => ({ name: "grouped-list", query: "shot=list&build=grouped", width, full: true })),
];

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
  let failed = false;
  const queue = ["noon", "dusk"].flatMap((theme) => jobs.map((job) => ({ ...job, theme })));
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
