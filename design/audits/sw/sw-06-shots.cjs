// SW-06 Part 5: pictures of the Session progression and the build page's session window, both themes, into design/audits/sw/sw-06/.
//
// Run the dev server first (`npx vite --host 127.0.0.1 --port 8080`), then `node design/audits/sw/sw-06-shots.cjs`.
// Prints one line per picture, and any page error; exits 1 if a page threw.
//
//   the Session progression on the sandbox build, each question and the review     1440, 390
//   the goal question with its text box focused, in the room a phone's keyboard leaves   390 by 520
//   the build page's session window, read by a reader (the grouped build's Session 2)    1180, 900

const path = require("path");
const fs = require("fs");
const { chromium } = require("playwright");

const KIT = process.env.BASE ?? "http://127.0.0.1:8080/dev/kit/pages";
const OUT = path.join(__dirname, "sw-06");
const SCREENS = ["harness", "model", "where", "approvals", "setup", "goal", "cost", "review"];

const jobs = [
  ...SCREENS.flatMap((question) => [1440, 390].map((width) => ({ name: `session-${question}`, url: `${KIT}/sandbox?build=ca28&window=session&question=${question}`, width }))),
  { name: "session-goal-keyboard", url: `${KIT}/sandbox?build=ca28&window=session&question=goal`, width: 390, height: 520, focus: "The condition" },
  ...[1180, 900].map((width) => ({ name: "reader-session", url: `${KIT}/connected?shot=windows&window=part-session`, width })),
];

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
  let failed = false;
  const queue = ["noon", "dusk"].flatMap((theme) => jobs.map((job) => ({ ...job, theme })));
  const worker = async () => {
    for (let job = queue.shift(); job; job = queue.shift()) {
      const page = await browser.newPage({ viewport: { width: job.width, height: job.height ?? 900 }, deviceScaleFactor: 1 });
      const errors = [];
      page.on("pageerror", (error) => errors.push(String(error)));
      await page.goto(`${job.url}&theme=${job.theme}`, { waitUntil: "networkidle", timeout: 120000 });
      await page.waitForTimeout(600);
      if (job.focus) {
        await page.getByRole("textbox", { name: job.focus, exact: true }).focus();
        await page.waitForTimeout(300);
      }
      const file = path.join(OUT, `${job.name}-${job.theme}-${job.width}.png`);
      await page.screenshot({ path: file });
      if (errors.length) failed = true;
      console.log(path.basename(file), errors.length ? `ERRORS: ${errors.join(" | ")}` : "");
      await page.close();
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  await browser.close();
  process.exit(failed ? 1 : 0);
})();
