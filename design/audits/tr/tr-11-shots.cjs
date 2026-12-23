// TR-11 (from TR-09): a step with its pieces, the Check, Contents and a piece's window, on the CS dev page, both themes,
// into design/audits/tr/tr-11/, at the four widths.
//
// Run the dev server first (`npx vite --host 127.0.0.1 --port 8080`), then `node design/audits/tr/tr-11-shots.cjs`.
// Prints one line per picture, and any page error; exits 1 if a page threw or a state did not draw.
//
//   page&fluid=1   Step 5 with its pieces, the Check, Contents open, and 5.4's window (the sheet at 390); the workflow's window
//
// A page that scrolls sideways is an error.

const path = require("path");
const fs = require("fs");
const { chromium } = require("playwright");

const BASE = process.env.BASE ?? "http://127.0.0.1:8080/dev/kit/pages/connected";
const OUT = path.join(__dirname, "tr-11");
const WIDTHS = [1440, 1180, 900, 390];
const CLI = { build: "cli", step: "Add the migration from v1 files" };
const NEWS = { build: "newsletter", step: "Send the approved issue with its cover" };
const SHOTS = [
  { ...CLI, name: "step" },
  { ...CLI, name: "check", step: "Every v1 fixture loads" },
  { ...CLI, name: "contents" },
  { ...CLI, name: "window", tile: "Exit code 1", open: "Open command", part: "command-output" },
  { ...NEWS, name: "workflow", tile: "Send the issue", open: "Open workflow", part: "workflow-nodes" },
];
const jobs = SHOTS.flatMap((one) => WIDTHS.map((width) => ({ ...one, width })));

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  // CHROMIUM names a browser other than the one the pinned Playwright expects (this container: /opt/pw-browsers/chromium).
  const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
  let failed = false;
  // ONLY takes the pictures whose name holds it: ONLY=cli-list-noon.
  const queue = ["noon", "dusk"].flatMap((theme) => jobs.map((job) => ({ ...job, theme }))).filter((job) => !process.env.ONLY || `${job.build}-${job.name}-${job.theme}-${job.width}`.includes(process.env.ONLY));
  const worker = async () => {
    for (let job = queue.shift(); job; job = queue.shift()) {
      const page = await browser.newPage({ viewport: { width: job.width, height: 900 }, deviceScaleFactor: 1, reducedMotion: "reduce" });
      const errors = [];
      page.on("pageerror", (error) => errors.push(String(error)));
      const base = `${job.build}-${job.name}-${job.theme}-${job.width}`;
      await page.goto(`${BASE}?shot=page&fluid=1&build=${job.build}&theme=${job.theme}`, { waitUntil: "networkidle", timeout: 120000 });
      await page.getByText(/Session \d/).first().waitFor({ timeout: 30000 }).catch(() => undefined);
      await page.waitForTimeout(1200);
      if (job.name === "contents") {
        const control = page.getByTestId(job.width < 768 ? "session-list" : "contents").first();
        await control.scrollIntoViewIfNeeded();
        await control.click();
        if (!(await page.getByTestId("contents-step").count())) errors.push("Contents lists no step");
      } else {
        await page.getByRole("button", { name: "Expand all" }).first().click();
        await page.waitForTimeout(300);
        const step = page.locator('[data-testid="step-card"]', { hasText: job.step }).first();
        if (!(await step.count())) errors.push(`"${job.step}" is not on the page`);
        else await step.evaluate((card) => window.scrollBy(0, card.getBoundingClientRect().top - 100));
        const across = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        if (across > 0) errors.push(`the page scrolls sideways by ${across}`);
      }
      if (job.tile) {
        const tile = page.locator('[data-testid="output-tile"]', { hasText: job.tile }).first();
        await tile.scrollIntoViewIfNeeded();
        const link = tile.getByRole("button", { name: job.open });
        if (await link.isVisible().catch(() => false)) await link.click();
        else {
          await tile.focus();
          await tile.press("Enter");
        }
        await page.getByRole("dialog").first().getByTestId(job.part).first().waitFor({ timeout: 20000 }).catch(() => errors.push("the window did not open"));
      }
      await page.waitForTimeout(400);
      await page.screenshot({ path: path.join(OUT, `${base}.png`) });
      if (errors.length) failed = true;
      console.log(base, errors.length ? `ERRORS: ${errors.join(" | ")}` : "");
      await page.close();
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  await browser.close();
  process.exit(failed ? 1 : 0);
})();
