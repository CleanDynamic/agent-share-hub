// SW-06a Part 4: pictures of the Session progression's follow-up and the build page's session window, both themes, at 1440 and
// 390, into design/audits/sw/sw-06a/. Each picture is the window alone, exactly its width.
//
// Run the dev server first (`npx vite --host 127.0.0.1 --port 8080`), then `node design/audits/sw/sw-06a-shots.cjs`.
// Prints one line per picture, and any page error; exits 1 if a page threw.
//
//   session-model          question 2: the model is a choice, then Model ID and effort
//   session-approvals-note question 4 in Claude Code's reviewer mode: the one label, the harness's note under it
//   session-add-access     a new build's question 4 with "Add access details" open on the grid
//   session-review         the review
//   reader-session         the build page's session window: the label, the note under it, and the access

const path = require("path");
const fs = require("fs");
const { chromium } = require("playwright");

const KIT = process.env.BASE ?? "http://127.0.0.1:8080/dev/kit/pages";
const OUT = path.join(__dirname, "sw-06a");
const SESSION = `${KIT}/sandbox?build=ca28&window=session`;
const DIALOG = '[role="dialog"]';

const shots = [
  { name: "session-model", url: `${SESSION}&question=model`, window: DIALOG },
  { name: "session-approvals-note", url: `${SESSION}&question=approvals&approvals=reviewer`, window: DIALOG },
  { name: "session-add-access", url: `${SESSION}&fresh=1&question=approvals`, window: DIALOG, click: "Add access details" },
  { name: "session-review", url: `${SESSION}&question=review`, window: DIALOG },
  { name: "reader-session", url: `${KIT}/connected?shot=windows&window=part-session-sw06a`, window: '[data-testid="part-window"]' },
];
const jobs = shots.flatMap((shot) => [1440, 390].map((width) => ({ ...shot, width })));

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
      await page.goto(`${job.url}&theme=${job.theme}`, { waitUntil: "networkidle", timeout: 120000 });
      await page.waitForTimeout(600);
      if (job.click) {
        await page.getByRole("button", { name: job.click }).click();
        await page.waitForTimeout(700);
      }
      const window = page.locator(job.window).first();
      const box = await window.boundingBox();
      const file = path.join(OUT, `${job.name}-${job.theme}-${job.width}.png`);
      await window.screenshot({ path: file });
      if (errors.length) failed = true;
      console.log(path.basename(file), `${Math.round(box?.width ?? 0)}px`, errors.length ? `ERRORS: ${errors.join(" | ")}` : "");
      await page.close();
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  await browser.close();
  process.exit(failed ? 1 : 0);
})();
