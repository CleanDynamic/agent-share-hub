// SW-09 Parts 4 and 5: pictures of Describe it on the dev page's Session progression, both themes, into design/audits/sw/sw-09/.
//
// Run the dev server with the flag on first (`VITE_DESCRIBE_IT=on npx vite --host 127.0.0.1 --port 8080`), then
// `node design/audits/sw/sw-09-shots.cjs`. Prints one line per picture, and any page error; exits 1 if a page threw.
//
//   Describe it, empty                                                    1440, 390
//   Describe it, a description typed                                      1440, 390
//   Fill in from this, while it waits                                     1440, 390
//   what was found, with the required questions still to answer           1440, 390
//   the review, marked From your description                              1440, 390
//   the error line, a deployment with no key                              1440, 390
//   a key taken out before sending, the line shown                        1440, 390
//   a phone with its keyboard open, the privacy line above the footer     390 by 480

const path = require("path");
const fs = require("fs");
const { chromium } = require("playwright");

const KIT = process.env.BASE ?? "http://127.0.0.1:8080/dev/kit/pages";
const OUT = path.join(__dirname, "sw-09");
const SAMPLE = "Claude Code in a git worktree on my machine, asked before risky edits, Sonnet on high, to move the checkout to Stripe.";
const url = (how = "1") => `${KIT}/sandbox?build=ca28&window=session&describe=${how}`;

const typed = async (page) => page.getByTestId("describe-text").fill(SAMPLE);
const fill = async (page) => {
  await typed(page);
  await page.getByTestId("describe-fill").click();
};
const found = async (page) => {
  await fill(page);
  await page.getByTestId("describe-found").waitFor();
};
const review = async (page) => {
  await found(page);
  for (let i = 0; i < 12 && (await page.getByTestId("progression-title").textContent()) !== "Review"; i++) await page.getByTestId("progression-next").click();
};
const failed = async (page) => {
  await fill(page);
  await page.getByTestId("describe-it").getByRole("alert").waitFor();
};
const keyRemoved = async (page) => {
  await page.getByTestId("describe-text").fill(`${SAMPLE} My key is ${"sk-" + "ant-api03-abcdefghijklmnopqrstuvwxyz0123456789"}.`);
  await page.getByTestId("describe-fill").click();
  await page.getByTestId("describe-found").waitFor();
  await page.getByTestId("progression-back").click();
};

const both = (name, steps, how) => [1440, 390].map((width) => ({ name, url: url(how), width, steps }));
const jobs = [
  ...both("describe-empty"),
  ...both("describe-typed", typed),
  ...both("describe-busy", fill),
  ...both("describe-found", found),
  ...both("describe-review", review),
  ...both("describe-error", failed, "fail"),
  ...both("describe-key-removed", keyRemoved),
  { name: "describe-keyboard", url: url(), width: 390, height: 480, steps: async (page) => { await page.getByTestId("describe-text").focus(); await page.keyboard.type("Claude Code in a worktree"); } },
];

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
  let broke = false;
  const queue = ["noon", "dusk"].flatMap((theme) => jobs.map((job) => ({ ...job, theme })));
  const worker = async () => {
    for (let job = queue.shift(); job; job = queue.shift()) {
      const page = await browser.newPage({ viewport: { width: job.width, height: job.height ?? 900 }, deviceScaleFactor: 2 });
      const errors = [];
      page.on("pageerror", (error) => errors.push(String(error)));
      await page.goto(`${job.url}&theme=${job.theme}`, { waitUntil: "networkidle", timeout: 120000 });
      await page.waitForTimeout(600);
      if (job.steps) {
        await job.steps(page);
        await page.waitForTimeout(job.name === "describe-busy" ? 100 : 300);
      }
      const file = path.join(OUT, `${job.name}-${job.theme}-${job.width}.png`);
      await page.screenshot({ path: file });
      if (job.name === "describe-keyboard") {
        const note = await page.getByTestId("describe-privacy").boundingBox();
        const foot = await page.getByTestId("describe-fill").boundingBox();
        const shown = note && foot && note.y >= 0 && note.y + note.height <= foot.y && foot.y + foot.height <= job.height;
        if (!shown) broke = true;
        console.log(`  privacy line above the footer at 390 by ${job.height}: ${shown ? "yes" : "NO"}`);
      }
      if (errors.length) broke = true;
      console.log(path.basename(file), errors.length ? `ERRORS: ${errors.join(" | ")}` : "");
      await page.close();
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  await browser.close();
  process.exit(broke ? 1 : 0);
})();
