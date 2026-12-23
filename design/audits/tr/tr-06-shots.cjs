// TR-06 (from TR-05): the plan and its revision in the CLI build on the CS dev page, both themes, into design/audits/tr/tr-06/, at the four widths.
//
// Run the dev server first (`npx vite --host 127.0.0.1 --port 8080`), then `node design/audits/tr/tr-06-shots.cjs`.
// Prints one line per picture, and any page error; exits 1 if a page threw or a state did not draw.
//
//   page&fluid=1   Step 4, and the window of its plan, 4.1, opened from its tile, as tall as the window goes
//   list           the composer's List, full page

const path = require("path");
const fs = require("fs");
const { chromium } = require("playwright");

const BASE = process.env.BASE ?? "http://127.0.0.1:8080/dev/kit/pages/connected";
const OUT = path.join(__dirname, "tr-06");
const WIDTHS = [1440, 1180, 900, 390];
/** Each build, and the words its state is found by on the page. */
const BUILDS = { cli: { session: "The schema", step: "Write the schema from the audit" } };
const SHOTS = [
  { shot: "page&fluid=1", name: "page", full: false },
  { shot: "list", name: "list", full: true },
  { shot: "page&fluid=1", name: "window", full: false },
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
      if (job.name === "window") {
        // 4.1: its link where the tile has one, the tile itself on a phone.
        const tile = page.getByTestId("output-tile").filter({ hasText: "One typed schema" }).first();
        const link = tile.getByRole("button", { name: "Open plan" });
        if (await link.isVisible().catch(() => false)) await link.click();
        else await tile.click();
        const dialog = page.getByRole("dialog").first();
        await dialog.getByTestId("plan-items").waitFor({ timeout: 20000 }).catch(() => errors.push("the plan's window did not open"));
        if (job.width >= 768) await page.setViewportSize({ width: job.width, height: 1900 });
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
