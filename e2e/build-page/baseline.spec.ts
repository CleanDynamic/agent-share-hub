// BP-00 Part 3: the build page before the BP series touches it, filmed with the example build at four widths in both themes.
// Five states, as design/reference/build-page/desktop and phone: the top, the sessions as they open today, Session 3, Step 9, and
// everything open as far as today's page allows. Pictures go to design/audits/bp/bp-00/.
import { expect, test, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { installFakeDb } from "../a11y/fakeDb";
import { signIn } from "../pagestate/network";
import { servePictures } from "./storage";
import { AMARA, COMMENTS, PRIYA, TOM, N, buildSessions, media, nodeTypes, nodes, posted } from "./build";

const OUT = "design/audits/bp/bp-00";
const WIDTHS = [
  { name: "1440", width: 1440, height: 900, phone: false },
  { name: "1180", width: 1180, height: 900, phone: false },
  { name: "900", width: 900, height: 900, phone: false },
  { name: "390", width: 390, height: 844, phone: true },
] as const;
const THEMES = ["light", "dark"] as const;

async function scrollTo(page: Page, selector: string, back = 150) {
  await page.locator(selector).first().evaluate((el) => el.scrollIntoView({ block: "start" }));
  await page.evaluate((by) => window.scrollBy(0, -by), back);
  await page.waitForTimeout(500);
}

for (const size of WIDTHS) {
  for (const theme of THEMES) {
    test(`baseline ${size.name} ${theme}`, async ({ browser }) => {
      test.setTimeout(180_000);
      mkdirSync(OUT, { recursive: true });
      const ctx = await browser.newContext({ viewport: { width: size.width, height: size.height }, colorScheme: theme, isMobile: size.phone, hasTouch: size.phone, deviceScaleFactor: 1 });
      const page = await ctx.newPage();
      // The site's own choice (`THEME_STORAGE_KEY`): noon is the light theme, dusk the dark one.
      await page.addInitScript((choice) => window.localStorage.setItem("bg-theme", choice), theme === "dark" ? "dusk" : "noon");
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message.slice(0, 200)));
      await installFakeDb(page, { node_types: nodeTypes, profiles: [AMARA, PRIYA, TOM], builds: [posted], build_nodes: nodes, build_sessions: buildSessions, build_media: media, build_comments: COMMENTS });
      await servePictures(page);
      await signIn(page);
      await page.goto(`/b2/${posted.slug}`, { waitUntil: "load" });
      await page.waitForSelector('[data-testid="build-title-block"], [data-testid="build-phone-head"]', { timeout: 60_000 });
      await page.waitForSelector('[data-testid="session-head"]', { timeout: 60_000 });
      await page.waitForTimeout(1500);
      const shot = (state: string) => page.screenshot({ path: `${OUT}/${size.name}-${theme}-${state}.png` });

      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(400);
      await shot("0-top");

      await scrollTo(page, '[data-testid="session-head"]');
      await shot("1-sessions");

      await scrollTo(page, '[data-testid="session-head"] >> nth=2');
      await shot("2-session-3");

      await page.locator(`[data-node-id="${N[9]}"]`).first().evaluate((el) => el.scrollIntoView({ block: "start" }));
      await page.evaluate(() => window.scrollBy(0, -150));
      await page.waitForTimeout(400);
      await shot("3-step-9");

      // Everything open as far as today's page allows: every session head open (the page has no Expand all), then the whole List.
      const folded = page.getByRole("button", { name: /^Expand Session \d/ });
      for (let n = await folded.count(); n > 0; n = await folded.count()) {
        await folded.first().click();
        await page.waitForTimeout(150);
      }
      await scrollTo(page, '[data-testid="session-head"]');
      await shot("4-all-open");

      expect(errors).toEqual([]);
      await ctx.close();
    });
  }
}
