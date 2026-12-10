// SW-11a Part 6: the pictures taken from the dev pages, into design/audits/sw/sw-11a/. The ones that need the in-memory database
// (the count line, the session note, the reply suggestion) come from `e2e/audit/sw-11a-shots.spec.ts`.
//
// Run the dev server first (`npx vite --host 127.0.0.1 --port 8080`), then `node design/audits/sw/sw-11a-shots.cjs`.
// Every picture is exactly the window's width (1440 or 390), in noon and dusk. Exits 1 if a page threw or scrolled sideways.
//
//   line-up-system-prompt     Line up steps with a System prompt row (a phone has no Line up, so 1440 only)
//   rebuild-draft             the composer's tiles with their rebuild marks
//   suggestion-adds-tile      a suggestion that adds a tile and takes one out
//   everywhere-900, -1440     the whole "everywhere" page, at the window's width, with no sideways scroll

const path = require("path");
const fs = require("fs");
const { chromium } = require("playwright");

const KIT = process.env.BASE ?? "http://127.0.0.1:8080/dev/kit/pages";
const OUT = path.join(__dirname, "sw-11a");
const EVERYWHERE = `${KIT}/connected?shot=everywhere&build=grouped&attach=closed`;

const places = [
  { name: "line-up-system-prompt", place: "Line up steps", widths: [1440] },
  { name: "rebuild-draft", place: "Rebuild draft, the composer's tiles with their marks", widths: [1440, 390] },
  { name: "suggestion-adds-tile", place: "Suggestion, adds a tile and takes one out", widths: [1440, 390] },
];

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM, args: ["--no-sandbox"] } : {});
  let failed = false;
  const shoot = async ({ name, width, theme, place, full }) => {
    const page = await browser.newPage({ viewport: { width, height: width > 600 ? 900 : 844 }, deviceScaleFactor: 1 });
    const errors = [];
    page.on("pageerror", (error) => errors.push(String(error)));
    await page.goto(`${EVERYWHERE}&theme=${theme}`, { waitUntil: "networkidle", timeout: 120000 });
    await page.waitForTimeout(600);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (place) {
      const target = page.locator(`[data-testid="grouped-place"][data-place="${place}"]`);
      await target.scrollIntoViewIfNeeded();
      await target.evaluate((el) => el.scrollIntoView({ block: "start" }));
      // Line up steps scrolls inside its own frame: bring its System prompt column into view, as a reader would.
      if (name.startsWith("line-up")) await target.evaluate((el) => el.querySelectorAll("*").forEach((node) => { if (node.scrollWidth > node.clientWidth + 1 && getComputedStyle(node).overflowX !== "visible") node.scrollLeft = node.scrollWidth; }));
      await page.waitForTimeout(200);
    }
    const file = path.join(OUT, `${name}-${theme}-${width}.png`);
    await page.screenshot({ path: file, fullPage: !!full });
    if (errors.length || over > 1) failed = true;
    console.log(path.basename(file), over > 1 ? `SIDEWAYS +${over}` : "", errors.length ? `ERRORS: ${errors.join(" | ")}` : "");
    await page.close();
  };
  for (const theme of ["noon", "dusk"]) {
    for (const p of places) for (const width of p.widths) await shoot({ name: p.name, width, theme, place: p.place });
    for (const width of [900, 1440]) await shoot({ name: `everywhere-${width}`, width, theme, full: true });
  }
  await browser.close();
  process.exit(failed ? 1 : 0);
})();
