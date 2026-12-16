// The frames for design/reference/community. Copy to e2e/community/frames.spec.ts (CM-00 Part 3), with ob.js.txt and
// wd.js.txt beside it as ob.js and wd.js, and world.ts.txt as support/world.ts. Skipped unless CM_FRAMES=1.
//
// With the overlays: the proposed pictures as drawn on 16 December 2026. CM_OVERLAY=0 takes the real screens only, to read
// beside the reference once the series has run. CM_ONLY=landing,post,... takes some of them.
import { test, type Browser, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { installWorld } from "../tier3/support/openbuildsWorld";
import { obWorld } from "./support/world";

test.skip(process.env.CM_FRAMES !== "1", "Set CM_FRAMES=1 to take the community frames.");

const HERE = join(process.cwd(), "e2e/community");
const OUT = "test-results/community";
const OVERLAY = process.env.CM_OVERLAY !== "0";
const JS = () => readFileSync(join(HERE, "wd.js"), "utf8") + "\n" + readFileSync(join(HERE, "ob.js"), "utf8");
const shot = (page: Page, n: string, full = true) => page.screenshot({ path: `${OUT}/${n}.png`, fullPage: full });
const only = (process.env.CM_ONLY || "").split(",").filter(Boolean);
const want = (n: string) => only.length === 0 || only.includes(n);

async function open(browser: Browser, url: string, h = 1000) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: h }, colorScheme: "dark", reducedMotion: "reduce" });
  const page = await ctx.newPage();
  await page.addInitScript(() => window.localStorage.setItem("bg-theme", "dusk"));
  await installWorld(page, obWorld(), { signedIn: true });
  await page.goto(url);
  await page.getByText("My Lovable app").first().waitFor({ timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(4500);
  return page;
}
const run = async (page: Page, fn: string) => {
  if (!OVERLAY) return;
  await page.addScriptTag({ content: JS() });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await page.evaluate((f) => (window as any).OB[f](), fn);
  await page.waitForTimeout(700);
};

test("community frames", async ({ browser }) => {
  test.setTimeout(600_000);
  if (want("landing")) { const p = await open(browser, "/openbuilds"); await shot(p, "01-today-landing"); await run(p, "landing"); await shot(p, "01-proposed-landing"); await p.context().close(); }
  if (want("newpost")) { const p = await open(browser, "/openbuilds", 2050); await p.getByRole("button", { name: /^Post$/ }).first().click(); await p.waitForTimeout(2500); await shot(p, "02-today-new-post", false); await run(p, "newpost"); await shot(p, "02-proposed-start-a-post", false); await p.context().close(); }
  if (want("post")) { const p = await open(browser, "/openbuilds/topics/p1"); await shot(p, "03-today-post"); await run(p, "post"); await shot(p, "03-proposed-post"); await p.context().close(); }
  if (want("shared")) { const p = await open(browser, "/openbuilds/topics/p1?view=wall"); await shot(p, "04-today-wall"); await run(p, "post"); await run(p, "shared"); await shot(p, "04-proposed-shared-work"); await p.context().close(); }
  if (want("reply")) { const p = await open(browser, "/openbuilds/topics/p1", 1200); await run(p, "post"); await run(p, "replyAttach"); await shot(p, "05-proposed-reply"); await p.context().close(); }
  if (want("answered")) { const p = await open(browser, "/openbuilds/topics/p1", 1300); await run(p, "post"); await run(p, "answered"); await shot(p, "06-proposed-mark-answered", false); await p.context().close(); }
  if (want("compare")) { const p = await open(browser, "/openbuilds/topics/p1", 1300); await run(p, "post"); await run(p, "compare"); await shot(p, "07-proposed-compare", false); await p.context().close(); }
  if (want("help")) { const p = await open(browser, "/openbuilds/topics/p1", 1100); await run(p, "post"); await run(p, "askHelp"); await shot(p, "08-proposed-ask-for-help", false); await p.context().close(); }
  if (want("space")) { const p = await open(browser, "/openbuilds/spaces/apps-and-coding"); await shot(p, "09-today-space"); await run(p, "space"); await shot(p, "09-proposed-space"); await p.context().close(); }
  if (want("find")) { const p = await open(browser, "/openbuilds", 1300); await run(p, "landing"); await run(p, "findSpaces"); await shot(p, "10-proposed-find-spaces", false); await p.context().close(); }
});
