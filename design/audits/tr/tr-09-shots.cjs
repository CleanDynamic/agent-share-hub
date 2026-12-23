// TR-09 (from TR-08): what is missing and where it came from, in the CLI build as an import can leave it, on the CS dev page, both themes,
// into design/audits/tr/tr-09/, at the four widths.
//
// Run the dev server first (`npx vite --host 127.0.0.1 --port 8080`), then `node design/audits/tr/tr-09-shots.cjs`.
// Prints one line per picture, and any page error; exits 1 if a page threw or a state did not draw.
//
//   page&fluid=1   the end of Session 3, "Producing step not recorded", and three windows opened from their tiles: the command its
//                  source cut, the code with two secrets out that the builder edited, and the piece with no recorded step
//   list           the composer's List, full page

const path = require("path");
const fs = require("fs");
const { chromium } = require("playwright");

const BASE = process.env.BASE ?? "http://127.0.0.1:8080/dev/kit/pages/connected";
const OUT = path.join(__dirname, "tr-09");
const WIDTHS = [1440, 1180, 900, 390];
/** Each build, and the words its state is found by on the page. */
const BUILDS = { missing: { session: "The schema", step: "Producing step not recorded" } };
const SHOTS = [
  { shot: "page&fluid=1", name: "page", full: false },
  { shot: "list", name: "list", full: true },
  { shot: "page&fluid=1", name: "cut", full: false, window: { tile: "vitest run", open: "Open command", part: "command-missing" } },
  { shot: "page&fluid=1", name: "secrets", full: false, window: { tile: "src/config/schema.ts", open: "Open code", part: "piece-source", more: true } },
  { shot: "page&fluid=1", name: "unplaced", full: false, window: { tile: "scripts/check-config.sh", open: "Open code", part: "piece-source" } },
];

const jobs = Object.entries(BUILDS).flatMap(([build, find]) => SHOTS.flatMap((one) => WIDTHS.map((width) => ({ ...one, build, find, width }))));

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
      await page.goto(`${BASE}?shot=${job.shot}&build=${job.build}&theme=${job.theme}`, { waitUntil: "networkidle", timeout: 120000 });
      // The page draws after its data does, and its cards settle into place: wait for the first, then for the second.
      await page.getByText(/Session \d/).first().waitFor({ timeout: 30000 }).catch(() => undefined);
      await page.waitForTimeout(1200);
      // The build page folds every session: open them, as a reader would to reach Session 3 or Session 7.
      if (job.name !== "list") {
        const expand = page.getByRole("button", { name: "Expand all" }).first();
        if (await expand.count()) await expand.click();
        await page.waitForTimeout(300);
      }
      // The state drew: the step it opens on is on the page.
      const step = page.getByText(job.find.step, { exact: false }).first();
      if (!(await step.count())) errors.push(`"${job.find.step}" is not on the page`);
      const base = `${job.build}-${job.name}-${job.theme}-${job.width}`;
      if (job.window) {
        const tile = page.locator('[data-testid="output-tile"]', { hasText: job.window.tile }).first();
        await tile.scrollIntoViewIfNeeded();
        const link = tile.getByRole("button", { name: job.window.open });
        if (await link.isVisible().catch(() => false)) await link.click();
        else {
          await tile.focus();
          await tile.press("Enter");
        }
        const dialog = page.getByRole("dialog").first();
        await dialog.getByTestId(job.window.part).first().waitFor({ timeout: 20000 }).catch(() => errors.push("the window did not open"));
        if (job.window.more) await dialog.getByRole("button", { name: "More details" }).click();
        if (job.width >= 768) await page.setViewportSize({ width: job.width, height: 1300 });
        await dialog.getByTestId(job.window.part).first().scrollIntoViewIfNeeded().catch(() => undefined);
        await page.waitForTimeout(400);
        await page.screenshot({ path: path.join(OUT, `${base}.png`) });
        if (errors.length) failed = true;
        console.log(base, errors.length ? `ERRORS: ${errors.join(" | ")}` : "");
        await page.close();
        continue;
      }
      if (job.full) await page.screenshot({ path: path.join(OUT, `${base}.png`), fullPage: true });
      if (job.name === "page" && (await step.count())) {
        await step.scrollIntoViewIfNeeded();
        await page.waitForTimeout(200);
        await page.screenshot({ path: path.join(OUT, `${base}.png`) });
      }
      if (errors.length) failed = true;
      console.log(base, errors.length ? `ERRORS: ${errors.join(" | ")}` : "");
      await page.close();
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  await browser.close();
  process.exit(failed ? 1 : 0);
})();
