// RP-00 Part 3: the reposts walk. It opens the dev state of each picture in design/reference/reposts/pictures/ at 390 and 1440 in both
// themes, and lays a frame of every one that is drawn beside its picture on a contact sheet. A picture whose prompt has not run yet has
// no frame, and its sheet says "Not taken yet". Frames go to test-results/reposts/, sheets to test-results/reposts/sheets/.
//
// Each later prompt has its own step below, empty until that prompt fills it and turns it on. Those steps use the site itself, on
// `REPOSTS_SEED` (src/dev/fixtures/reposts/), signed in as Kit, and take the frames (RP-03): scenes.ts says how each is reached.
import { expect, test } from "@playwright/test";
import { existsSync, mkdirSync, readdirSync } from "node:fs";

import { REPOSTS_SHOTS } from "../../src/pages/dev/repostsShots";
import { contactSheet } from "../tile-rule/sheet";
import { takeFrame } from "./scenes";

const OUT = "test-results/reposts";
const SHEETS = `${OUT}/sheets`;
const PICTURES = "design/reference/reposts/pictures";
const SIZES = [
  { name: "desktop", width: 1440, height: 1000, phone: false },
  { name: "phone", width: 390, height: 844, phone: true },
] as const;

test.describe("the reposts walk", () => {
  // The sheets read the frames the steps before them take.
  test.describe.configure({ mode: "serial" });
  test.beforeAll(() => mkdirSync(SHEETS, { recursive: true }));

  for (const size of SIZES) {
    for (const theme of ["dusk", "noon"] as const) {
      test(`RP-00: every picture's state opens, ${size.name}, ${theme}`, async ({ browser }) => {
        test.setTimeout(300_000);
        const ctx = await browser.newContext({ viewport: { width: size.width, height: size.height }, deviceScaleFactor: 2, isMobile: size.phone, hasTouch: size.phone, reducedMotion: "reduce" });
        const page = await ctx.newPage();
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message.slice(0, 200)));
        for (const shot of REPOSTS_SHOTS) {
          await page.goto(`/dev/kit/pages/reposts?shot=${shot.picture}&theme=${theme}`, { waitUntil: "load" });
          const state = page.locator(`[data-reposts-shot="${shot.picture}"]`);
          await expect(state).toBeVisible({ timeout: 60_000 });
          await expect(state).toHaveAttribute("data-reposts-drawn", String(shot.drawn));
          expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${shot.picture} is wider than the window`).toBe(0);
        }
        expect(errors).toEqual([]);
        await ctx.close();
      });
    }
  }

  for (const { prompt, name, pictures } of [
    { prompt: "RP-03", name: "the line in Following, and the window", pictures: ["01-feed", "02-feed-light", "06-window"] },
    { prompt: "RP-04", name: "words, stacking and what is reposted", pictures: ["03-stacking-step", "04-stacking-session", "05-stacking-build", "07-window-switch", "08-window-session", "09-window-to", "10-window-leave"] },
    { prompt: "RP-05", name: "your own work, and opening a copy", pictures: ["12-attach-menu", "17-reply-with-draft-step", "18-copy-open"] },
    { prompt: "RP-06", name: "threads", pictures: ["11-thread-writing", "13-thread-open-in-feed", "14-thread-add-later", "15-thread-page", "16-thread-page-light", "19-repost-one-post"] },
    { prompt: "RP-07", name: "a whole session in the viewer", pictures: ["21-session-top", "22-session-jump", "24-session-end"] },
    { prompt: "RP-08", name: "steps, sessions and comments", pictures: ["20-step-viewer", "23-session-step-comments"] },
    { prompt: "RP-09", name: "every state", pictures: ["25-states"] },
  ]) {
    for (const size of SIZES) {
      test(`${prompt}: ${name}, ${size.name}`, async ({ browser }) => {
        test.setTimeout(300_000);
        for (const picture of pictures) await takeFrame(browser, size, REPOSTS_SHOTS.find((shot) => shot.picture === picture)!, OUT);
      });
    }
  }
  test.fixme("RP-10: the whole walk", () => {});

  test("contact sheets: each frame beside its picture", async ({ browser }) => {
    test.setTimeout(300_000);
    const pictures = readdirSync(PICTURES).filter((name) => name.endsWith(".jpg")).sort();
    expect(pictures).toEqual(REPOSTS_SHOTS.flatMap((shot) => SIZES.map((size) => `${shot.picture}-${size.name}.jpg`)).sort());
    for (const picture of pictures) {
      const stem = picture.replace(/\.jpg$/, "");
      const taken = `${OUT}/${stem}.png`;
      await contactSheet(browser, { frame: existsSync(taken) ? taken : null, picture: `${PICTURES}/${picture}`, out: `${SHEETS}/${stem}.jpg`, label: stem, width: stem.endsWith("-phone") ? 390 : 720 });
    }
  });
});
