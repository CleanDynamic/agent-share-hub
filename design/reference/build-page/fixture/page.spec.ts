import { test, type Page } from "@playwright/test";
import { installFakeDb } from "../a11y/fakeDb";
import { signIn } from "../pagestate/network";
import { servePictures } from "./storage";
import { ME, N, build, buildSessions, media, nodeTypes, nodes } from "./build";

const OUT = "design/audits/bp/fixture-shots";
const posted = { ...build, status: "published", published_at: "2026-12-02T10:00:00Z" };
async function toList(page: Page) {
  await page.getByText("8 sessions ·", { exact: false }).first().evaluate((el) => el.scrollIntoView({ block: "start" }));
  await page.evaluate(() => window.scrollBy(0, -100));
  await page.waitForTimeout(600);
}
for (const [name, vp, mobile] of [["desk", { width: 1440, height: 900 }, false], ["phone", { width: 390, height: 844 }, true]] as const) {
  test(`page ${name}`, async ({ browser }) => {
    test.setTimeout(240_000);
    const ctx = await browser.newContext({ viewport: vp, colorScheme: "dark", isMobile: mobile, hasTouch: mobile, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    page.on("pageerror", (e) => console.log("PAGEERROR", e.message.slice(0, 200)));
    await installFakeDb(page, { node_types: nodeTypes, profiles: [{ id: ME, username: "amara", display_name: "Amara Bennett", avatar_url: null }], builds: [posted], build_nodes: nodes, build_sessions: buildSessions, build_media: media });
    await servePictures(page);
    await signIn(page);
    await page.goto(`/b2/${posted.slug}`, { waitUntil: "load" });
    await page.waitForSelector('[data-testid="expand-all"]', { timeout: 60_000 }).catch(() => console.log("NO BUTTON"));
    await page.waitForTimeout(2000);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${OUT}/${name}-0-top.jpg`, type: "jpeg", quality: 90 });
    const need = page.locator('[data-testid="build-need"]').first();
    if (await need.count()) {
      await need.scrollIntoViewIfNeeded();
      await page.waitForTimeout(600);
      await need.screenshot({ path: `${OUT}/${name}-need.jpg`, type: "jpeg", quality: 92 });
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(400);
    } else console.log("NO NEED PANEL");
    await toList(page);
    await page.screenshot({ path: `${OUT}/${name}-1-folded.jpg`, type: "jpeg", quality: 90 });
    await page.screenshot({ path: `${OUT}/${name}-1-folded-full.jpg`, type: "jpeg", quality: 80, fullPage: true });
    // Open Session 3, then show step 9 in full.
    await page.getByRole("button", { name: "Expand Session 3" }).click();
    await page.waitForTimeout(900);
    const tile = page.locator(`[data-stepfull]:has([data-node-id="${N[9]}"])`).first();
    await tile.locator("button", { hasText: "Show all" }).first().click();
    await page.waitForTimeout(700);
    await page.locator('[data-testid="session-head"]').nth(2).evaluate((el) => el.scrollIntoView({ block: "start" }));
    await page.evaluate(() => window.scrollBy(0, -100));
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${OUT}/${name}-2-session.jpg`, type: "jpeg", quality: 90 });
    await tile.evaluate((el) => el.scrollIntoView({ block: "start" }));
    await page.evaluate(() => window.scrollBy(0, -90));
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${OUT}/${name}-3-step.jpg`, type: "jpeg", quality: 90 });
    // Expand all.
    await toList(page);
    await page.locator('[data-testid="expand-all"]').click();
    await page.waitForTimeout(1500);
    await toList(page);
    await page.screenshot({ path: `${OUT}/${name}-4-all.jpg`, type: "jpeg", quality: 90 });
    await ctx.close();
  });
}
