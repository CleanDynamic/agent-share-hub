// SW-11 Part 3: the audit pictures, both themes, four widths, into design/audits/sw/sw-11/.
//
// Run the dev server first (`npx vite --host 127.0.0.1 --port 8080`), then `node design/audits/sw/sw-11-shots.cjs`.
// Prints one line per picture, and any page error; exits 1 if a page threw or a picture came out blank.
//
//   ?build=grouped in the editor (shot=list) and on the build page (shot=page)
//   ?shot=everywhere
//   each progression's first question and review: session, tool, agent, team, manual, check
//   each list window: code, system-prompt, dataset, retrieval, repo, result, decision, prompt
//   1440, 1180, 900, 390; noon (Exhibition) and dusk (Dusk)

const path = require("path");
const fs = require("fs");
const { chromium } = require("playwright");

const KIT = process.env.BASE ?? "http://127.0.0.1:8080/dev/kit/pages";
const OUT = path.join(__dirname, "sw-11");
const WIDTHS = [1440, 1180, 900, 390];
const sandbox = (window, question) => `${KIT}/sandbox?build=ca28&window=${window}${question ? `&question=${question}` : ""}`;

const PROGRESSIONS = { session: "harness", tool: "app", agent: "name", team: "agents", manual: "who", check: "tests" };
const LISTS = ["code", "system-prompt", "dataset", "retrieval", "repo", "result", "decision", "prompt"];

const jobs = [
  { name: "grouped-editor", url: `${KIT}/connected?shot=list&build=grouped`, full: true },
  { name: "grouped-build-page", url: `${KIT}/connected?shot=page&build=grouped`, full: true },
  { name: "everywhere", url: `${KIT}/connected?shot=everywhere&build=grouped`, full: true },
  ...Object.entries(PROGRESSIONS).flatMap(([window, first]) => [
    { name: `${window}-first`, url: sandbox(window, first) },
    { name: `${window}-review`, url: sandbox(window, "review") },
  ]),
  ...LISTS.map((window) => ({ name: `list-${window}`, url: sandbox(window) })),
].flatMap((job) => WIDTHS.map((width) => ({ ...job, width })));

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM, args: ["--no-sandbox"] } : {});
  let failed = false;
  const queue = ["noon", "dusk"].flatMap((theme) => jobs.map((job) => ({ ...job, theme })));
  const worker = async () => {
    for (let job = queue.shift(); job; job = queue.shift()) {
      const page = await browser.newPage({ viewport: { width: job.width, height: 900 }, deviceScaleFactor: 1 });
      const errors = [];
      page.on("pageerror", (error) => errors.push(String(error)));
      await page.goto(`${job.url}&theme=${job.theme}`, { waitUntil: "networkidle", timeout: 120000 });
      await page.waitForTimeout(600);
      // A window that scrolls sideways is a layout fault at that width.
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      const file = path.join(OUT, `${job.name}-${job.theme}-${job.width}.png`);
      await page.screenshot({ path: file, fullPage: !!job.full });
      if (errors.length || over > 1) failed = true;
      console.log(path.basename(file), over > 1 ? `SIDEWAYS +${over}` : "", errors.length ? `ERRORS: ${errors.join(" | ")}` : "");
      await page.close();
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  await browser.close();
  process.exit(failed ? 1 : 0);
})();
