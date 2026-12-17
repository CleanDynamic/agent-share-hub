// The frames for design/reference/community. Copy to e2e/community/frames.spec.ts (CM-00 Part 3), with ob.js.txt and
// wd.js.txt beside it as ob.js and wd.js, and world.ts.txt as support/world.ts. Skipped unless CM_FRAMES=1.
//
// With the overlays: the proposed pictures as drawn on 16 December 2026. CM_OVERLAY=0 takes the real screens only, to read
// beside the reference once the series has run. CM_ONLY=landing,post,... takes some of them.
import { test, type Browser, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ME } from "../tier2/support/supabaseStub";
import { installWorld, type World } from "../tier3/support/openbuildsWorld";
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
  test.skip(!OVERLAY, "CM_OVERLAY=0 takes the real screens (the next test).");
  test.setTimeout(600_000);
  if (want("landing")) { const p = await open(browser, "/openbuilds"); await shot(p, "01-today-landing"); await run(p, "landing"); await shot(p, "01-proposed-landing"); await p.context().close(); }
  if (want("newpost")) { const p = await open(browser, "/openbuilds", 2050); await p.getByRole("button", { name: /^(Post|Start a post)$/ }).first().click(); await p.waitForTimeout(2500); await shot(p, "02-today-new-post", false); await run(p, "newpost"); await shot(p, "02-proposed-start-a-post", false); await p.context().close(); }
  if (want("post")) { const p = await open(browser, "/openbuilds/topics/p1"); await shot(p, "03-today-post"); await run(p, "post"); await shot(p, "03-proposed-post"); await p.context().close(); }
  if (want("shared")) { const p = await open(browser, "/openbuilds/topics/p1?view=wall"); await shot(p, "04-today-wall"); await run(p, "post"); await run(p, "shared"); await shot(p, "04-proposed-shared-work"); await p.context().close(); }
  if (want("reply")) { const p = await open(browser, "/openbuilds/topics/p1", 1200); await run(p, "post"); await run(p, "replyAttach"); await shot(p, "05-proposed-reply"); await p.context().close(); }
  if (want("answered")) { const p = await open(browser, "/openbuilds/topics/p1", 1300); await run(p, "post"); await run(p, "answered"); await shot(p, "06-proposed-mark-answered", false); await p.context().close(); }
  if (want("compare")) { const p = await open(browser, "/openbuilds/topics/p1", 1300); await run(p, "post"); await run(p, "compare"); await shot(p, "07-proposed-compare", false); await p.context().close(); }
  if (want("help")) { const p = await open(browser, "/openbuilds/topics/p1", 1100); await run(p, "post"); await run(p, "askHelp"); await shot(p, "08-proposed-ask-for-help", false); await p.context().close(); }
  if (want("space")) { const p = await open(browser, "/openbuilds/spaces/apps-and-coding"); await shot(p, "09-today-space"); await run(p, "space"); await shot(p, "09-proposed-space"); await p.context().close(); }
  if (want("find")) { const p = await open(browser, "/openbuilds", 1300); await run(p, "landing"); await run(p, "findSpaces"); await shot(p, "10-proposed-find-spaces", false); await p.context().close(); }
});

/* CM-11 Part 3: the walk. With CM_OVERLAY=0, every frame on the real screens, driven the way a reader gets there, at each width in
   CM_WIDTHS (1440, 1180, 900 and 390 unless set). Pictures go to test-results/community/walk/<frame>-<width>.png, to read beside
   design/reference/community/<n>-proposed-*.jpg. */
const WIDTHS = (process.env.CM_WIDTHS || "1440,1180,900,390").split(",").map(Number).filter(Boolean);
const me = { id: ME.id, username: ME.username, display_name: ME.display_name, avatar_url: null };

/** The CM-00 world, with p1 started by the reader (so Mark answered is theirs), b1 theirs (so Ask for help with this piece is), r4 a suggested edit, and CM-10 applied. */
function walkWorld(): World {
  const world = obWorld();
  const p1 = world.posts.find((post) => post.id === "p1");
  if (p1) Object.assign(p1, { author_id: ME.id, author: me, kind: "ask_for_help", answered_at: null, title: "My Lovable app signs in locally but not after deployment", body: String(p1.body).split("\n").slice(1).join("\n") });
  const b1 = world.builds.find((build) => build.id === "b1");
  if (b1) Object.assign(b1, { creator_id: ME.id, status: "published" });
  const r4 = world.posts.find((post) => post.id === "r4");
  if (r4) {
    r4.attachments = [{ position: 0, kind: "step", build_id: "b1", node_id: "n2", part_key: null, session_key: null, media_path: null, media_kind: null, snapshot: { suggestion: true, type: "prompt", title: "Add the redirect URL", payload: { text: "After sign-in, send people back to SITE_URL + /bookings." }, was: { title: "Add the redirect URL", payload: { text: "After sign-in, send people back to /bookings." } } } }];
  }
  world.cm10 = true;
  const apps = world.spaces.find((space) => space.id === "s-apps");
  if (apps) Object.assign(apps, { space_info: [{ text: "Share the step you're stuck on. Remove keys before posting." }, { text: "Bug reports for a tool go to its own support." }] });
  world.members = world.members.map((member) => (member.space_id === "s-apps" && member.role === "moderator" ? { ...member, role: "runner" } : member));
  for (const id of ["s-claude", "s-design", "s-evals"]) world.members.push({ space_id: id, user_id: world.members[0].user_id, role: "runner" });
  return world;
}

async function walkPage(browser: Browser, width: number, url: string) {
  const ctx = await browser.newContext({ viewport: { width, height: width <= 430 ? 844 : 1000 }, colorScheme: "dark", reducedMotion: "reduce" });
  const page = await ctx.newPage();
  await page.addInitScript(() => window.localStorage.setItem("bg-theme", "dusk"));
  await installWorld(page, walkWorld(), { signedIn: true });
  await page.goto(url);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(2500);
  return page;
}

const STEPS: { name: string; url: string; act?: (page: Page) => Promise<unknown>; full?: boolean }[] = [
  { name: "01-landing", url: "/openbuilds" },
  { name: "02-start-a-post", url: "/openbuilds", full: false, act: (page) => page.getByRole("button", { name: "Start a post" }).first().click() },
  { name: "03-post", url: "/openbuilds/topics/p1" },
  { name: "04-shared-work", url: "/openbuilds/topics/p1?view=wall" },
  { name: "05-reply", url: "/openbuilds/topics/p1#reply-box", full: false },
  { name: "06-mark-answered", url: "/openbuilds/topics/p1", full: false, act: (page) => page.getByRole("button", { name: "Mark answered", exact: true }).first().click() },
  { name: "07-compare", url: "/openbuilds/topics/p1", full: false, act: (page) => page.getByRole("button", { name: "Compare with the original" }).first().click() },
  {
    name: "08-ask-for-help",
    url: "/b2/dance-studio-bookings",
    full: false,
    act: async (page) => {
      await page.locator('[aria-label="Step 2 options"]').first().click();
      await page.getByRole("menuitem", { name: /Ask for help with this piece/ }).first().click();
    },
  },
  { name: "09-space", url: "/openbuilds/spaces/apps-and-coding" },
  {
    name: "10-find-spaces",
    url: "/openbuilds",
    full: false,
    act: async (page) => {
      // From 761 to 1100 the spaces are a menu above the feed, with Find spaces in it.
      const menu = page.getByRole("button", { name: "All my spaces" });
      if (await menu.isVisible()) {
        await menu.click();
        await page.getByRole("menuitem", { name: "Find spaces" }).click();
      } else await page.getByRole("button", { name: "Find spaces" }).last().click();
    },
  },
];

test("community frames, the real screens (the walk)", async ({ browser }) => {
  test.skip(OVERLAY, "Set CM_OVERLAY=0 for the walk.");
  test.setTimeout(900_000);
  for (const width of WIDTHS) {
    for (const step of STEPS.filter((entry) => want(entry.name.slice(3)))) {
      const page = await walkPage(browser, width, step.url);
      try {
        if (step.act) {
          await step.act(page);
          await page.waitForTimeout(1500);
        }
      } catch (error) {
        // A frame that cannot be reached at this width is still taken, so the walk shows what is there.
        console.log(`walk: ${step.name} at ${width}: ${(error as Error).message.split("\n")[0]}`);
      }
      await page.screenshot({ path: `${OUT}/walk/${step.name}-${width}.png`, fullPage: step.full ?? true });
      await page.context().close();
    }
  }
});
