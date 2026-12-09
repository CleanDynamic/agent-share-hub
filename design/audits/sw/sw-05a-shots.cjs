// SW-05a Part 6: pictures of what SW-05a changes, both themes, at 1440, 900 and 390, into design/audits/sw/sw-05a/.
//
// Run the dev server first (`npx vite --host 127.0.0.1 --port 8080`), then `node design/audits/sw/sw-05a-shots.cjs`.
// Every picture is of the grouped build (`&build=grouped`); `&extra=sw05a` adds a model-context repository not yet answered,
// a step started by an event and a SKILL.md of its own (`groupedSw05aTree`). Each picture is the window, exactly its width.
// Prints one line per picture, and any page error; exits 1 if a page threw or a picture could not be set up.
//
//   drop-menu       the composer's List: SKILL.md (just after Step 2) dragged onto Step 2 and let go, the menu open over Step 2
//   map             the build page's map: Session 2's box, with the agent it built at its end
//   delta           a rebuild's credit box: the Δ line naming the built agent by pieceLabel
//   line-up         Line up steps scrolled to the built agent's column (offered 760 wide and up, so no 390 picture)
//   setup-window    the build page: CLAUDE.md in Session 2's Setup row, opened
//   trigger-step    the build page: Step 4, a Trigger called by its event
//   trigger-window  the composer's Prompt window on Step 4, "Started by an event" open
//   unsent          the composer's List: owner/routing-notes under "Not sent with a step" in Session 2

const path = require("path");
const fs = require("fs");
const { chromium } = require("playwright");

const BASE = process.env.BASE ?? "http://127.0.0.1:8080/dev/kit/pages/connected";
const OUT = path.join(__dirname, "sw-05a");
const WIDTHS = [1440, 900, 390];
const X = "build=grouped&extra=sw05a";

const center = (locator) => locator.first().evaluate((el) => el.scrollIntoView({ block: "center" }));
const top = (locator, by = 80) => locator.first().evaluate((el, by) => (el.scrollIntoView({ block: "start" }), window.scrollBy(0, -by)), by);
const tile = (page, id) => page.locator(`[data-skel-kind="tile"][data-skel-id="${id}"]`);

const jobs = [
  {
    name: "drop-menu",
    query: `shot=list&${X}`,
    async run(page) {
      // SKILL.md stands just after Step 2. It comes in from below and settles just under Step 2's middle, so its place stays put
      // and Step 2 does not move from under the pointer, then is held there past the half second and let go.
      await top(tile(page, "g8"), 40);
      await page.waitForTimeout(300);
      const from = await tile(page, "g22").getByTestId("drag-handle").first().boundingBox();
      const onto = await tile(page, "g8").boundingBox();
      if (!from || !onto) throw new Error("no grip or no Step 2 in view");
      await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
      await page.mouse.down();
      await page.mouse.move(from.x + 10, from.y - 10, { steps: 5 });
      await page.mouse.move(onto.x + onto.width / 2, onto.y + onto.height + 40, { steps: 10 });
      await page.mouse.move(onto.x + onto.width / 2, onto.y + onto.height * 0.5, { steps: 10 });
      await page.waitForTimeout(800);
      await page.mouse.up();
      await page.getByTestId("drop-menu").waitFor({ timeout: 3000 });
      await page.waitForTimeout(300);
    },
  },
  {
    name: "map",
    query: `shot=page&${X}`,
    async run(page) {
      await page.getByRole("button", { name: "Map", exact: true }).first().click();
      await page.waitForTimeout(800);
      await center(page.getByTestId("built-tile"));
    },
  },
  { name: "delta", query: "shot=delta&build=grouped", async run() {} },
  {
    name: "line-up",
    query: "shot=everywhere&build=grouped",
    widths: [1440, 900],
    async run(page) {
      const table = page.locator('section[aria-label="Where the builds differ"]');
      await top(table, 24);
      // The table scrolls sideways in its box: it is scrolled to the built agent's column, "Built in Session 2".
      await table.getByText("Built in Session 2").first().evaluate((el) => el.scrollIntoView({ block: "nearest", inline: "center" }));
      await top(table, 24);
    },
  },
  {
    name: "setup-window",
    query: `shot=page&${X}`,
    async run(page) {
      const sheet = page.getByTestId("setup-row-open");
      if (await sheet.first().isVisible().catch(() => false)) {
        await sheet.first().click();
        await page.waitForTimeout(400);
      }
      await page.getByRole("button", { name: "CLAUDE.md" }).last().click();
      await page.getByText("Back to Session 2").first().waitFor({ timeout: 3000 });
      await page.waitForTimeout(300);
    },
  },
  {
    name: "trigger-step",
    query: `shot=page&${X}`,
    async run(page) {
      await center(page.getByText("A new ticket arrives in the inbox"));
    },
  },
  {
    name: "trigger-window",
    query: `shot=editor&${X}&open=g21`,
    async run(page) {
      await page.getByText("Started by an event").first().click();
      await page.waitForTimeout(300);
      await page.locator("#trigger-g21").evaluate((el) => el.scrollIntoView({ block: "center" }));
    },
  },
  {
    name: "unsent",
    query: `shot=list&${X}`,
    async run(page) {
      await top(page.getByText("Not sent with a step"), 120);
    },
  },
];

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
  let failed = false;
  const only = process.env.ONLY ? process.env.ONLY.split(",") : null;
  const queue = ["noon", "dusk"].flatMap((theme) => jobs.filter((job) => !only || only.includes(job.name)).flatMap((job) => (job.widths ?? WIDTHS).map((width) => ({ job, width, theme }))));
  const worker = async () => {
    for (let item = queue.shift(); item; item = queue.shift()) {
      const { job, width, theme } = item;
      const page = await browser.newPage({ viewport: { width, height: job.height ?? 900 }, deviceScaleFactor: 1 });
      const errors = [];
      page.on("pageerror", (error) => errors.push(String(error)));
      await page.goto(`${BASE}?${job.query}&theme=${theme}`, { waitUntil: "networkidle", timeout: 120000 });
      await page.waitForTimeout(500);
      try {
        await job.run(page);
      } catch (error) {
        errors.push(`setup: ${String(error).split("\n")[0]}`);
      }
      await page.waitForTimeout(200);
      const file = path.join(OUT, `${job.name}-${theme}-${width}.png`);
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
