// SW-07 Parts 5 and 6: pictures of the Tool and Agent progressions and their edit windows, both themes, into design/audits/sw/sw-07/.
//
// Run the dev server first (`npx vite --host 127.0.0.1 --port 8080`), then `node design/audits/sw/sw-07-shots.cjs`.
// Prints one line per picture, and any page error; exits 1 if a page threw.
//
//   the Tool progression, each question and the review                        1440, 390
//   the Agent progression, each question and the review                       1440, 390
//   the connection grid after Show all 9, the five start checkboxes ticked     390
//   At most with its number focused, in the room a phone's keyboard leaves     390 by 520
//   an old tool and an old agent in the edit window, on their review           1440, 390

const path = require("path");
const fs = require("fs");
const { chromium } = require("playwright");

const KIT = process.env.BASE ?? "http://127.0.0.1:8080/dev/kit/pages";
const OUT = path.join(__dirname, "sw-07");
const TOOL = ["app", "connection", "did", "account", "needs", "review"];
const AGENT = ["name", "starts", "finishes", "uses", "approvals", "produced", "review"];
const STARTS = ["When I asked", "On a schedule", "When something happened", "From a script or GitHub", "All the time, in the background"];

const jobs = [
  ...TOOL.flatMap((question) => [1440, 390].map((width) => ({ name: `tool-${question}`, url: `${KIT}/sandbox?build=ca28&window=tool&question=${question}`, width }))),
  ...AGENT.flatMap((question) => [1440, 390].map((width) => ({ name: `agent-${question}`, url: `${KIT}/sandbox?build=ca28&window=agent&question=${question}`, width }))),
  { name: "tool-show-all", url: `${KIT}/sandbox?build=ca28&window=tool&question=connection`, width: 390, click: ["Show all 9"] },
  { name: "agent-starts-all", url: `${KIT}/sandbox?build=ca28&window=agent&question=starts`, width: 390, check: STARTS },
  { name: "agent-at-most-keyboard", url: `${KIT}/sandbox?build=ca28&window=agent&question=finishes`, width: 390, height: 520, radio: "When a condition is met", focus: "At most" },
  ...["edit-tool", "edit-agent"].flatMap((window) => [1440, 390].map((width) => ({ name: window, url: `${KIT}/sandbox?build=ca28&window=${window}`, width }))),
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
      for (const name of job.click ?? []) await page.getByRole("button", { name, exact: true }).click();
      for (const name of job.check ?? []) await page.getByRole("checkbox", { name, exact: true }).check({ force: true });
      if (job.radio) await page.getByRole("radio", { name: job.radio, exact: true }).check({ force: true });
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
