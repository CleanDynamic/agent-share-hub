// SW-08 Parts 5 and 6: pictures of the Team, Manual step and Check progressions and their edit windows, both themes, into
// design/audits/sw/sw-08/.
//
// Run the dev server first (`npx vite --host 127.0.0.1 --port 8080`), then `node design/audits/sw/sw-08-shots.cjs`.
// Prints one line per picture, and any page error; exits 1 if a page threw.
//
//   the Team progression, each question and the review                       1440, 390
//   the Manual step progression, each question and the review                1440, 390
//   the Check progression, each question and the review                       1440, 390
//   the team's agent list with its numbers, two agents added                  1440, 390
//   the manual step's lines, with a phone's keyboard open                     390 by 520
//   the check's passed and total, side by side                                390
//   a team, a manual step and a check in the edit window, on their review     1440, 390

const path = require("path");
const fs = require("fs");
const { chromium } = require("playwright");

const KIT = process.env.BASE ?? "http://127.0.0.1:8080/dev/kit/pages";
const OUT = path.join(__dirname, "sw-08");
const TEAM = ["agents", "together", "where", "when", "finish", "review"];
const MANUAL = ["who", "where", "what", "came", "review"];
const CHECK = ["tests", "how", "happened", "where", "model", "review"];
const url = (window, question) => `${KIT}/sandbox?build=ca28&window=${window}${question ? `&question=${question}` : ""}`;

/** Two agents added through the Agent progression, back on the team's first question. */
async function twoAgents(page) {
  for (const name of ["Planner", "Writer"]) {
    await page.getByRole("button", { name: "Add an agent", exact: true }).click();
    await page.getByRole("textbox", { name: "Name", exact: true }).fill(name);
    for (let i = 0; i < 10 && (await page.getByTestId("progression-title").textContent()) !== "Review"; i++) await page.getByTestId("progression-next").click();
    await page.getByRole("button", { name: "Save", exact: true }).click();
  }
}

const jobs = [
  ...TEAM.flatMap((question) => [1440, 390].map((width) => ({ name: `team-${question}`, url: url("team", question), width }))),
  ...MANUAL.flatMap((question) => [1440, 390].map((width) => ({ name: `manual-${question}`, url: url("manual", question), width }))),
  ...CHECK.flatMap((question) => [1440, 390].map((width) => ({ name: `check-${question}`, url: url("check", question), width }))),
  ...[1440, 390].map((width) => ({ name: "team-agent-list", url: url("team"), width, steps: twoAgents })),
  {
    name: "manual-lines-keyboard",
    url: url("manual", "what"),
    width: 390,
    height: 520,
    steps: async (page) => {
      const line = page.getByRole("textbox", { name: "Line 1", exact: true });
      await line.fill("Checked the copy");
      await line.press("Enter");
      await page.keyboard.type("Approved it");
    },
  },
  {
    name: "check-passed-total",
    url: url("check", "happened"),
    width: 390,
    steps: async (page) => {
      await page.getByRole("textbox", { name: "Passed", exact: true }).fill("38");
      await page.getByRole("textbox", { name: "Total", exact: true }).fill("40");
    },
  },
  ...["edit-team", "edit-manual", "edit-check"].flatMap((window) => [1440, 390].map((width) => ({ name: window, url: url(window), width }))),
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
      if (job.steps) {
        await job.steps(page);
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
