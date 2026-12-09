// SW-07a Part 4: pictures into design/audits/sw/sw-07a/, at 1440 and 390, both themes, each exactly the window's width.
//
// Run the dev server first (`npx vite --host 127.0.0.1 --port 8080`), then `node design/audits/sw/sw-07a-shots.cjs`.
// Prints one line per picture, and any page error; exits 1 if a page threw.
//
//   team-agent-starts    Agent 3.1 inside Team 3, only when it starts made its own, on that question
//   team-agent-review    the same agent on its review: its own start, "From the team: …" for its finish and how many at once
//   agent-no-session     an agent with no session on its review: approvals read Not recorded
//   check-rounds         Add a check, which said Runs: Rounds now

const path = require("path");
const fs = require("fs");
const { chromium } = require("playwright");

const KIT = process.env.BASE ?? "http://127.0.0.1:8080/dev/kit/pages";
const OUT = path.join(__dirname, "sw-07a");

const shots = [
  { name: "team-agent-starts", url: `${KIT}/sandbox?build=ca28&window=team-agent`, edit: "When does it start?" },
  { name: "team-agent-review", url: `${KIT}/sandbox?build=ca28&window=team-agent` },
  { name: "agent-no-session", url: `${KIT}/sandbox?build=ca28&window=edit-agent`, scrollTo: "What could it do without asking?" },
  { name: "check-rounds", url: `${KIT}/sandbox?build=ca28&window=check`, scrollTo: "Rounds" },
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
      if (job.edit) {
        await page.getByRole("button", { name: `Edit: ${job.edit}` }).click();
        await page.getByTestId("progression-title").waitFor();
      }
      if (job.scrollTo) {
        await page.getByText(job.scrollTo, { exact: true }).first().scrollIntoViewIfNeeded();
        await page.waitForTimeout(200);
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
