// SW-04a Part 3: pictures of the import's groups, both themes, at 1440 and 390, into design/audits/sw/sw-04/.
//
// Run the dev server first (`npx vite --host 127.0.0.1 --port 8080`), then `node design/audits/sw/sw-04a-shots.cjs`.
// Prints one line per picture with the page's width; exits 1 if a page threw or scrolls sideways.
//
//   before            the ticket router before the export lands (composer List, build page List)
//   after             the export landed as Session 4: menu.md sent again (From Step n), notes.txt under Not sent with a step
//   after-sent        after Send with Step n
//   after-undo        after Send with Step n, then Undo
//   after-own         after Leave as its own step
//   review            the export on /compose/start's review
//   phone-menu        390 only: the phone menu of the unplaced file, open

const path = require("path");
const fs = require("fs");
const { chromium } = require("playwright");

const BASE = process.env.BASE ?? "http://127.0.0.1:8080/dev/kit/pages/connected";
const OUT = path.join(__dirname, "sw-04");
const WIDTHS = [1440, 390];

const section = (page) => page.getByTestId("unplaced-files").first();
const sendButton = (page) => section(page).getByRole("button", { name: /^Send with Step/ });

const jobs = [
  ...WIDTHS.map((width) => ({ name: "before", query: "shot=imports&build=grouped&import=before", width })),
  ...WIDTHS.map((width) => ({ name: "after", query: "shot=imports&build=grouped&import=after", width })),
  ...WIDTHS.map((width) => ({
    name: "after-sent",
    query: "shot=imports&build=grouped&import=after",
    width,
    act: async (page) => {
      if (width < 600) {
        await section(page).getByRole("button", { name: /options$/ }).click();
        await page.getByRole("menuitem", { name: /^Send with Step/ }).first().click();
      } else await sendButton(page).click();
    },
  })),
  ...WIDTHS.map((width) => ({
    name: "after-undo",
    query: "shot=imports&build=grouped&import=after",
    width,
    act: async (page) => {
      if (width < 600) {
        await section(page).getByRole("button", { name: /options$/ }).click();
        await page.getByRole("menuitem", { name: /^Send with Step/ }).first().click();
      } else await sendButton(page).click();
      await page.getByRole("button", { name: "Undo" }).click();
    },
  })),
  ...WIDTHS.map((width) => ({
    name: "after-own",
    query: "shot=imports&build=grouped&import=after",
    width,
    act: async (page) => {
      if (width < 600) {
        await section(page).getByRole("button", { name: /options$/ }).click();
        await page.getByRole("menuitem", { name: "Leave as its own step" }).click();
      } else await section(page).getByRole("button", { name: "Leave as its own step" }).click();
    },
  })),
  ...WIDTHS.map((width) => ({ name: "review", query: "shot=imports&build=grouped&import=review", width })),
  { name: "phone-menu", query: "shot=imports&build=grouped&import=after", width: 390, full: false, act: async (page) => {
    await section(page).scrollIntoViewIfNeeded();
    await section(page).getByRole("button", { name: /options$/ }).click();
  } },
];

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
      try {
        await page.goto(`${BASE}?${job.query}&theme=${job.theme}`, { waitUntil: "networkidle", timeout: 120000 });
        await page.waitForTimeout(400);
        if (job.act) await job.act(page);
        await page.waitForTimeout(400);
      } catch (error) {
        errors.push(String(error));
      }
      // No sideways scroll: the page is exactly the window's width.
      const wide = await page.evaluate(() => document.documentElement.scrollWidth);
      if (wide > job.width) errors.push(`scrolls sideways: ${wide} > ${job.width}`);
      const file = path.join(OUT, `${job.name}-${job.theme}-${job.width}.png`);
      await page.screenshot({ path: file, fullPage: job.full !== false });
      if (errors.length) failed = true;
      console.log(path.basename(file), `width ${wide}`, errors.length ? `ERRORS: ${errors.join(" | ")}` : "");
      await page.close();
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  await browser.close();
  process.exit(failed ? 1 : 0);
})();
