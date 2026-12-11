// SW-10 Parts 4 and 5: pictures of the list windows on the dev page, both themes, into design/audits/sw/sw-10/.
//
// Run the dev server first (`npx vite --host 127.0.0.1 --port 8080`), then `node design/audits/sw/sw-10-shots.cjs`.
// Prints one line per picture, and any page error; exits 1 if a page threw, focus was not in the main input, or a row on a
// phone was under 44 high.
//
//   each list window as it opens: code, system-prompt, dataset, retrieval, repo, result, decision, prompt   1440, 390
//   one row open (the first)                                                                                1440, 390
//   the repository with an address typed: worked out from the link                                         1440, 390
//   the decision with "ver" in Add a detail                                                                 1440, 390
//   each saved tile in the edit window: edit-<kind>                                                         1440

const path = require("path");
const fs = require("fs");
const { chromium } = require("playwright");

const KIT = process.env.BASE ?? "http://127.0.0.1:8080/dev/kit/pages";
const OUT = path.join(__dirname, "sw-10");
const url = (window) => `${KIT}/sandbox?build=ca28&window=${window}`;
const WINDOWS = ["code", "system-prompt", "dataset", "retrieval", "repo", "result", "decision", "prompt"];
const EDITS = ["code", "system_prompt", "dataset", "retrieval", "repo", "result", "decision", "prompt"];

const firstRow = async (page) => page.locator("[data-testid=detail-rows] [data-testid=optional-field] > button[aria-expanded]").first().click();
const repoTyped = async (page) => {
  await page.locator("[data-main-input] input").first().fill("https://github.com/acme/bakery");
  await page.getByTestId("repo-branch").waitFor();
};
const searched = async (page) => page.getByTestId("detail-search").fill("ver");

const both = (name, window, steps) => [1440, 390].map((width) => ({ name, window, width, steps }));
const jobs = [
  ...WINDOWS.flatMap((window) => both(window, window)),
  ...WINDOWS.flatMap((window) => both(`${window}-row-open`, window, firstRow)),
  ...both("repo-worked-out", "repo", repoTyped),
  ...both("decision-search", "decision", searched),
  ...EDITS.map((kind) => ({ name: `edit-${kind}`, window: `edit-${kind}`, width: 1440 })),
];

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
  let broke = false;
  const queue = ["noon", "dusk"].flatMap((theme) => jobs.map((job) => ({ ...job, theme })));
  const worker = async () => {
    for (let job = queue.shift(); job; job = queue.shift()) {
      const page = await browser.newPage({ viewport: { width: job.width, height: 900 }, deviceScaleFactor: 2 });
      const errors = [];
      const notes = [];
      page.on("pageerror", (error) => errors.push(String(error)));
      await page.goto(`${url(job.window)}&theme=${job.theme}`, { waitUntil: "networkidle", timeout: 120000 });
      await page.waitForTimeout(600);
      if (!job.steps && !job.window.startsWith("edit-") && job.window !== "prompt") {
        const inMain = await page.evaluate(() => Boolean(document.querySelector("[data-main-input]")?.contains(document.activeElement)));
        if (!inMain) broke = true;
        notes.push(`focus in the main input: ${inMain ? "yes" : "NO"}`);
      }
      if (!job.steps && job.width === 390) {
        const heights = await page.$$eval("[data-testid=detail-rows] [data-testid=optional-field] > button[aria-expanded]", (heads) => heads.map((head) => head.getBoundingClientRect().height));
        const short = heights.filter((height) => height < 44);
        if (short.length) broke = true;
        notes.push(`${heights.length} rows, ${short.length ? `${short.length} under 44` : "all 44 or more"}`);
      }
      if (job.steps) {
        await job.steps(page);
        await page.waitForTimeout(400);
      }
      const file = path.join(OUT, `${job.name}-${job.theme}-${job.width}.png`);
      await page.screenshot({ path: file });
      if (errors.length) broke = true;
      console.log(path.basename(file), notes.join(" · "), errors.length ? `ERRORS: ${errors.join(" | ")}` : "");
      await page.close();
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  await browser.close();
  process.exit(broke ? 1 : 0);
})();
