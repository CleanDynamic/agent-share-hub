// RP-00 Part 3: the reposts walk. It opens the dev state of each picture in design/reference/reposts/pictures/ at 390 and 1440 in both
// themes, takes every one on the site itself, on the sample community (src/dev/fixtures/reposts/) signed in as Kit (scenes.ts says how each
// is reached), and lays the frame beside its picture on a contact sheet. Frames go to test-results/reposts/, sheets to
// test-results/reposts/sheets/. RP-10: then five journeys, each as a reader makes it, from the feed to what comes of it.
import { expect, test } from "@playwright/test";
import { mkdirSync, readdirSync } from "node:fs";

import { REPOSTS_SHOTS } from "../../src/pages/dev/repostsShots";
import { contactSheet } from "../tile-rule/sheet";
import { readSample } from "./sample";
import { allDrawn, closeMenu, openDraft, replyBox, session, stepSays, stepViewer, takeFrame, thread, tick } from "./scenes";
import { DESKTOP, PHONE, arrows, card, noSideways, openCommunity, openFollowing, pressRepost, repostWindow, said, send, words, type Community } from "./shared";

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
  test("contact sheets: each frame beside its picture", async ({ browser }) => {
    test.setTimeout(300_000);
    const pictures = readdirSync(PICTURES).filter((name) => name.endsWith(".jpg")).sort();
    expect(pictures).toEqual(REPOSTS_SHOTS.flatMap((shot) => SIZES.map((size) => `${shot.picture}-${size.name}.jpg`)).sort());
    for (const picture of pictures) {
      const stem = picture.replace(/\.jpg$/, "");
      const taken = `${OUT}/${stem}.png`;
      await contactSheet(browser, { frame: taken, picture: `${PICTURES}/${picture}`, out: `${SHEETS}/${stem}.jpg`, label: stem, width: stem.endsWith("-phone") ? 390 : 720 });
    }
  });
});

/** The reader's own posts since the sample's. */
const written = async ({ sample }: Community) => {
  const { KIT, POSTS } = await readSample();
  return sample.tables.posts.filter((post) => post.author_id === KIT.id && !POSTS.some((one) => one.id === post.id));
};
const carried = ({ sample }: Community, post: string) => sample.tables.attachments.filter((row) => row.post_id === post).map((row) => [row.role, row.kind, row.node_id ?? row.session_key ?? row.ref_post_id]);

for (const size of [DESKTOP, PHONE]) {
  test.describe(`RP-10: the journeys, ${size.name}`, () => {
    test("1: a reposted step, opened, its session opened from it, and the session passed on with words", async ({ browser }) => {
      test.setTimeout(150_000);
      const community = await openCommunity(browser, size);
      const { ctx, page, errors } = community;
      const { SESSION } = await readSample();
      await openFollowing(page);
      const piece = page.locator('[data-testid="reposted-piece"][data-piece="step"]').first();
      const title = "Engine matches 40 worked cases";
      await expect(piece).toContainText(title);
      await piece.evaluate((node) => node.scrollIntoView({ block: "center" }));
      await piece.getByText(title).first().click();
      await expect(stepViewer(page)).toBeVisible();
      await expect(stepViewer(page)).toContainText(title);

      await stepSays(page, size).getByRole("link", { name: "Session 3" }).click();
      await expect(session(page)).toHaveAttribute("data-session-key", SESSION.engine);
      await allDrawn(page);
      await expect(page.getByTestId("session-reading")).toHaveText("Step 5 · 2 of 3");

      await session(page).getByTestId("session-repost").click();
      await expect(repostWindow(page).getByTestId("original-session")).toBeVisible();
      await expect(page.getByTestId("repost-what")).toHaveAccessibleName("What to repost: This session");
      await words(page).fill("The whole session is worth your ten minutes.");
      await send(page).click();
      await said(page, "Posted");
      // Where it was opened: the session, over the feed.
      await expect(session(page)).toBeVisible();
      const [post] = await written(community);
      expect(post.body).toBe("The whole session is worth your ten minutes.");
      expect(carried(community, post.id)).toEqual([["original", "session", SESSION.engine]]);
      // Home holds what is new since it was last looked at behind its own pill.
      await openFollowing(page);
      const newer = page.getByRole("button", { name: /new since you looked/ });
      const own = card(page, "Kit Ward").first().getByTestId("original-session");
      await expect(own.or(newer).first()).toBeVisible();
      if (await newer.isVisible()) await newer.click();
      await expect(own).toContainText("3 steps");
      await noSideways(page);
      expect(errors).toEqual([]);
      await ctx.close();
    });

    test("2: Ana's words about Priya's words about Amara's step, passed on, and the step opened from it in one press", async ({ browser }) => {
      test.setTimeout(150_000);
      const { STEP, chain } = await readSample();
      const { reposts, posts, attachments } = chain("step");
      const community = await openCommunity(browser, size, { start: { reposts, posts, attachments } });
      const { ctx, page, errors } = community;
      await openFollowing(page);
      await expect(card(page, "Ana Reyes").first().getByTestId("earlier-words")).toHaveCount(1);
      await pressRepost(card(page, "Ana Reyes").first());
      await expect(repostWindow(page).getByTestId("words-card")).toHaveAccessibleName(/^Ana Reyes:/);
      await words(page).fill("Both of them are right.");
      await send(page).click();
      await said(page, "Posted");

      const [post] = await written(community);
      const [, original] = carried(community, post.id);
      expect(original).toEqual(["original", "step", STEP[9]]);
      expect(carried(community, post.id)[0][0]).toBe("earlier");
      const own = card(page, "Kit Ward").first();
      // The newest words before it are Ana's; Priya's are one press further back; the one original is Amara's step.
      await expect(own.getByTestId("earlier-words")).toHaveText([/Ana Reyes@ana/]);
      await expect(own.getByTestId("earlier-toggle")).toHaveText("1 earlier post");
      const step = own.getByTestId("original-step");
      await expect(step).toHaveCount(1);
      await step.evaluate((node) => node.scrollIntoView({ block: "center" }));
      await step.getByText("Write the engine from the rules table").first().click();
      await expect(stepViewer(page).locator("[data-viewer-current]")).toHaveAttribute("data-step-id", STEP[9]);
      expect(errors).toEqual([]);
      await ctx.close();
    });

    test("3: a thread of three with a session from a draft in the second, read by nobody signed in", async ({ browser }) => {
      test.setTimeout(180_000);
      const community = await openCommunity(browser, size);
      const { DRAFT_SESSION, payroll } = await readSample();
      const { page } = community;
      await openFollowing(page);
      await pressRepost(page.locator('[data-testid="reposted-piece"][data-piece="step"]').first());
      await words(page).fill("First, the step this comes from.");
      await page.getByTestId("add-post").click();
      await page.keyboard.type("Second, our own engine, written the same way.");
      const choices = await openDraft(page);
      await tick(choices, "Session 2 · The engine");
      await closeMenu(page, size);
      await page.getByTestId("add-post").click();
      await expect(page.getByRole("textbox", { name: "Post 3" })).toBeFocused();
      await page.keyboard.type("Third, what is left to do.");
      await send(page).click();
      await said(page, "Posted");
      const mine = (await written(community)).sort((a, b) => (a.thread_position ?? 1) - (b.thread_position ?? 1));
      expect(mine.map((post) => post.body)).toEqual(["First, the step this comes from.", "Second, our own engine, written the same way.", "Third, what is left to do."]);
      expect(carried(community, mine[1].id)).toEqual([["own", "session", DRAFT_SESSION.d1s2]]);
      expect(community.errors).toEqual([]);
      const { reposts, posts, attachments } = community.sample.tables;
      await community.ctx.close();

      // Signed out, on what was written: the thread whole, the session as its copy, and nothing else of the draft.
      const reader = await openCommunity(browser, size, { reader: null, start: { reposts, posts, attachments } });
      await reader.page.goto(`/openbuilds/topics/${mine[0].id}`, { waitUntil: "load" });
      const later = reader.page.getByTestId("later-post");
      await expect(later).toHaveCount(2, { timeout: 60_000 });
      await expect(reader.page.getByTestId("words-card").first()).toContainText("First, the step this comes from.");
      await expect(later.first().getByTestId("own-session")).toContainText("The engine");
      await expect(later.last()).toContainText("Third, what is left to do.");
      await expect(reader.page.getByRole("button", { name: "Add to the thread" })).toHaveCount(0);
      await later.first().getByTestId("own-session").getByRole("button", { name: /The engine/ }).first().click();
      await expect(reader.page.getByTestId("copy-reader")).toBeVisible();
      await noSideways(reader.page);
      const answers = reader.sent.map((one) => one.answer).join("\n");
      for (const kept of [payroll.build.slug, "Lay out the payslip on one A4 page"]) expect(answers, kept).not.toContain(kept);
      expect(reader.errors).toEqual([]);
      await reader.ctx.close();
    });

    test("4: a reply to a thread, with a step from a draft", async ({ browser }) => {
      test.setTimeout(150_000);
      const { ctx, page, errors } = await openCommunity(browser, size);
      const { DRAFT_STEP, POST } = await readSample();
      await thread(page);
      await replyBox(page).fill("Same order, on payslips.");
      await tick(await openDraft(page), "Step 2 · Write the payslip engine");
      if (size.phone) await page.getByRole("button", { name: "Close Attach work" }).click();
      else await page.keyboard.press("Escape");
      await expect(page.getByTestId("draft-stays-private")).toBeVisible();
      const sending = page.waitForRequest((request) => /\/rpc\/create_post/.test(request.url()) && request.method() === "POST");
      await page.locator("#reply-box").getByRole("button", { name: "Reply", exact: true }).click();
      const { p } = (await sending).postDataJSON() as { p: { body: string; parent_id: string; attachments: { kind: string; node_id: string | null }[] } };
      expect([p.body, p.parent_id]).toEqual(["Same order, on payslips.", POST.thread]);
      expect(p.attachments.map((one) => [one.kind, one.node_id])).toEqual([["step", DRAFT_STEP.d1n2]]);
      const reply = page.getByTestId("own-work").filter({ hasText: "Write the payslip engine" });
      await expect(reply.getByTestId("own-from")).toContainText("Draft, 24 Dec");
      await noSideways(page);
      expect(errors).toEqual([]);
      await ctx.close();
    });

    test("5: a repost taken back and made again, and the feed as it was", async ({ browser }) => {
      test.setTimeout(150_000);
      const { CALCULATOR_ID, KIT, REPOSTS, ago } = await readSample();
      const mine = { ...REPOSTS.find((row) => row.target_key === `build:${CALCULATOR_ID}`)!, id: "kits", user_id: KIT.id, created_at: ago(30), first_at: ago(30), undone_at: null };
      const { ctx, page, sample, errors } = await openCommunity(browser, size, { start: { reposts: [...REPOSTS, mine] } });
      /** Every item of the feed in order, with what it says, on the screen or below it. Ages and counts are in the words. */
      const feed = async () => {
        await openFollowing(page);
        const said = () => page.getByTestId("home-feed-item").evaluateAll((items) => items.map((item) => (item.textContent ?? "").replace(/\s+/g, " ").trim()));
        // A repost with words is a post until the read of what is under it lands: wait for that, then for a second with nothing changing.
        await expect(page.getByTestId("words-card").first()).toBeAttached();
        let last: string[] = [];
        await expect(async () => {
          const now = await said();
          const same = JSON.stringify(now) === JSON.stringify(last);
          last = now;
          expect(same).toBe(true);
        }).toPass({ intervals: [1_000], timeout: 30_000 });
        return last;
      };
      const before = await feed();
      expect(before.length).toBeGreaterThan(4);
      const button = arrows(page).first();
      await expect(button).toHaveAccessibleName(/^Undo repost, \d+ reposts$/);
      const name = await button.getAttribute("aria-label");
      await button.click();
      await expect(button).toHaveAccessibleName(/^Repost, /);
      await expect.poll(() => sample.tables.reposts.find((row) => row.id === "kits")!.undone_at).not.toBeNull();
      await button.click();
      await send(page).click();
      await expect(button).toHaveAccessibleName(name!);
      await expect.poll(() => sample.tables.reposts.find((row) => row.id === "kits")!.undone_at).toBeNull();
      expect(sample.tables.reposts.find((row) => row.id === "kits")!.first_at).toBe(mine.first_at);
      expect(await feed()).toEqual(before);
      expect(errors).toEqual([]);
      await ctx.close();
    });
  });
}
