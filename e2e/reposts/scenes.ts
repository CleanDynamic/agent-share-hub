// RP-03: how the walk reaches each picture in design/reference/reposts/pictures/ on the site itself, one scene to a picture.
import { expect, type Browser, type Page } from "@playwright/test";

import type { RepostsShot } from "../../src/pages/dev/repostsShots";
import { noSideways, openCommunity, openFollowing, type Community, type Size } from "./shared";

type Start = Parameters<typeof openCommunity>[2];
interface Scene {
  start?: () => Promise<NonNullable<Start>>;
  go: (page: Page, community: Community, size: Size) => Promise<void>;
  /** The whole page, for a picture that is longer than a window. */
  long?: boolean;
}

/** Everything on the page drawn, for a picture of all of it: what is off the screen is left out until it is near. */
async function drawAll(page: Page): Promise<void> {
  // Drawn, and still clipped to its own card, as it is on the screen.
  await page.addStyleTag({ content: '[style*="content-visibility"]{content-visibility:visible!important;contain:paint!important}' });
  for (let at = 0; at < 6; at++) {
    await page.evaluate((n) => window.scrollTo(0, n * innerHeight), at);
    await page.waitForTimeout(250);
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(500);
}
const feed: Scene = {
  long: true,
  go: async (page) => {
    await openFollowing(page);
    await drawAll(page);
  },
};

export const SCENES: Record<string, Scene> = {
  "01-feed": feed,
  "02-feed-light": feed,
  "06-window": {
    go: async (page) => {
      await openFollowing(page);
      const step = page.locator('[data-testid="reposted-piece"][data-piece="step"]').first();
      await step.evaluate((node) => node.scrollIntoView({ block: "center" }));
      await step.locator('[data-engagement-action="repost"]').click();
      await expect(page.getByTestId("repost-window").getByTestId("original-step")).toBeVisible();
    },
  },
};

/** One picture's frame at one size, in its theme. */
export async function takeFrame(browser: Browser, size: Size, shot: RepostsShot, out: string): Promise<void> {
  const scene = SCENES[shot.picture];
  const community = await openCommunity(browser, size, { theme: shot.theme, scale: 2, ...(await scene.start?.()) });
  const { page, ctx, errors } = community;
  await scene.go(page, community, size);
  await page.waitForTimeout(400);
  await noSideways(page);
  await page.screenshot({ path: `${out}/${shot.picture}-${size.name}.png`, fullPage: scene.long });
  expect(errors, shot.picture).toEqual([]);
  await ctx.close();
}
