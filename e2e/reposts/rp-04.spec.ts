// RP-04: reposts with words on the site itself, on the sample community (shared.ts): the five ways one thing is passed on, writing, leaving
// and coming back, what is stopped, who it goes to, and replies. Its pictures go to design/audits/rp/rp-04/.
import { expect, test, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";

import { signIn } from "../pagestate/network";
import { readSample } from "./sample";
import { WRITTEN } from "./scenes";
import { DESKTOP, PHONE, SIZES, arrows, card, noSideways, openCommunity, openFollowing, pressRepost, repostWindow, said, send, sizeOf, words, type Community } from "./shared";

const OUT = "design/audits/rp/rp-04";
test.beforeAll(() => mkdirSync(OUT, { recursive: true }));

const chainStart = async (size: "step" | "session" | "build") => {
  const { chain } = await readSample();
  const { ids, ...start } = chain(size);
  return { ids, start };
};
/** The reader's own posts, as the database has them. */
const mine = async ({ sample }: Community) => {
  const { KIT, POSTS } = await readSample();
  const before = new Set(POSTS.map((post) => post.id));
  return sample.tables.posts.filter((post) => post.author_id === KIT.id && !before.has(post.id));
};
const pieces = ({ sample }: Community, postId: string) => sample.tables.attachments.filter((row) => row.post_id === postId).sort((a, b) => a.position - b.position).map((row) => ({ role: row.role, kind: row.kind, ref: row.ref_post_id, node: row.node_id, session: row.session_key, seen: row.seen_steps }));
const pick = async (page: Page, menu: string, name: string) => {
  await page.getByTestId(menu).click();
  await page.getByRole("menuitemradio", { name: new RegExp(`^${name}`) }).click();
};
const stepCard = (page: Page) => page.locator('[data-testid="reposted-piece"][data-piece="step"]').first();
const openOnStep = async (page: Page) => {
  await openFollowing(page);
  await pressRepost(stepCard(page));
  await expect(repostWindow(page).getByTestId("original-step")).toBeVisible();
};

test.describe("one thing, passed on five ways", () => {
  for (const kind of ["step", "session", "build"] as const) {
    for (const size of SIZES) {
      test(`${kind}, ${size.name}`, async ({ browser }) => {
        test.setTimeout(120_000);
        const { ids, start } = await chainStart(kind);
        const { ctx, page, errors } = await openCommunity(browser, size, { start });
        const { CALCULATOR_ID, SESSION, calculator } = await readSample();
        await openFollowing(page);

        // Tom's and Ana's plain reposts are one line; Tom's of Priya's words is over her card.
        await expect(page.getByTestId("repost-line")).toHaveText([/^Tom Okafor reposted · 12m$/, /^Ana Reyes and Tom Okafor reposted/]);
        // Priya: her words, then the thing, with nobody between.
        const priya = card(page, "Priya Shah");
        await expect(priya.getByTestId("earlier-words")).toHaveCount(0);
        await expect(priya.getByTestId(`original-${kind}`)).toHaveCount(1);
        // Ana, then Priya, then the thing.
        const ana = card(page, "Ana Reyes");
        await expect(ana.getByTestId("earlier-words")).toHaveText([/Priya Shah@priyaWe did the residence band/]);
        await expect(ana.getByTestId("earlier-toggle")).toHaveCount(0);
        // Kit, then Ana, one more behind a press, then the thing, once.
        const kit = card(page, "Kit Ward");
        await expect(kit.getByTestId("earlier-words")).toHaveText([/Ana Reyes@anaSame rule for benefits/]);
        await kit.getByRole("button", { name: "1 earlier post" }).click();
        await expect(kit.getByTestId("earlier-words")).toHaveText([/Ana Reyes@ana/, /Priya Shah@priya/]);
        await expect(kit.getByTestId(`original-${kind}`)).toHaveCount(1);
        await kit.getByRole("button", { name: "Hide earlier posts" }).click();
        await expect(kit.getByTestId("earlier-words")).toHaveCount(1);
        await noSideways(page);

        // Everyone's words are on one left edge, whoever they are.
        const edges = await kit.evaluate((node) => ["card-words", "earlier-words", "card-original"].map((id) => Math.round(node.querySelector(`[data-testid="${id}"]`)!.getBoundingClientRect().left)));
        expect(new Set(edges).size).toBe(1);

        // A name opens the profile, words open that person's post, and each goes back to the feed.
        await kit.getByRole("link", { name: "Ana Reyes" }).click();
        await expect(page).toHaveURL(/\/profile\/ana$/);
        await page.goBack();
        await card(page, "Kit Ward").getByRole("link", { name: /^Same rule for benefits/ }).click();
        await expect(page).toHaveURL(new RegExp(`/openbuilds/topics/${ids.ana}$`));
        await page.goBack();

        // The thing opens itself.
        const original = card(page, "Kit Ward").getByTestId(`original-${kind}`);
        await expect(original).toBeVisible();
        if (kind === "step") {
          await original.getByText("Write the engine from the rules table").first().click();
          await expect(page.getByTestId("step-viewer")).toBeVisible();
          await expect(page).toHaveURL(/tab=following/);
        } else if (kind === "session") {
          // RP-07: it is read whole, over the feed.
          await original.getByText("The engine").first().click();
          await expect(page.getByTestId("session-viewer")).toHaveAttribute("data-session-key", SESSION.engine);
          await expect(page).toHaveURL(/tab=following/);
        } else {
          await original.getByText("Inheritance tax desk calculator").first().click();
          await expect(page).toHaveURL(new RegExp(`/b2/${calculator.slug}`));
        }
        expect(CALCULATOR_ID).toBeTruthy();
        expect(errors).toEqual([]);
        await ctx.close();
      });
    }
  }
});

test.describe("writing", () => {
  for (const size of SIZES) {
    test(`words make a post, Checking until it is in, and Undo brings everything back, ${size.name}`, async ({ browser }) => {
      test.setTimeout(120_000);
      let pass: () => void = () => undefined;
      const checked = new Promise<void>((resolve) => (pass = resolve));
      const community = await openCommunity(browser, size, { functions: { "check-post": () => checked.then(() => ({ ok: true, found: [], unchecked: [] })) } });
      const { ctx, page, errors } = community;
      const { CALCULATOR_ID, SESSION } = await readSample();
      await openOnStep(page);
      // A phone waits for a press before its keyboard opens; elsewhere the words are ready to write.
      await expect(size.phone ? send(page) : words(page)).toBeFocused();
      await words(page).fill(WRITTEN);
      // Changing what is reposted changes the tile and keeps the words.
      await pick(page, "repost-what", "This session");
      await expect(repostWindow(page).getByTestId("original-session")).toBeVisible();
      await expect(words(page)).toHaveValue(WRITTEN);
      await noSideways(page);
      await send(page).click();

      await expect(repostWindow(page)).toHaveCount(0);
      const own = card(page, "Kit Ward");
      await expect(own.getByTestId("post-checking")).toHaveText("Checking");
      await expect(own.getByTestId("original-session")).toBeVisible();
      await expect(own.getByTestId("engagement-row")).toHaveCount(0);
      expect(await mine(community)).toHaveLength(0);
      await own.evaluate((node) => node.scrollIntoView({ block: "start" }));
      await page.evaluate(() => window.scrollBy(0, -120));
      await page.screenshot({ path: `${OUT}/checking-${size.name}.jpg`, type: "jpeg", quality: 80 });
      pass();
      await said(page, "Posted");
      await expect(own.getByTestId("engagement-row")).toBeVisible();
      const [post] = await mine(community);
      expect(post).toMatchObject({ is_repost: true, body: WRITTEN });
      expect(pieces(community, post.id)).toEqual([{ role: "original", kind: "session", ref: null, node: null, session: SESSION.engine, seen: 3 }]);

      await page.getByRole("button", { name: "Undo", exact: true }).click();
      await expect(words(page)).toHaveValue(WRITTEN);
      await expect(page.getByTestId("repost-what")).toHaveAccessibleName("What to repost: This session");
      expect(await mine(community)).toHaveLength(0);
      await expect(own).toHaveCount(0);
      expect(CALCULATOR_ID).toBeTruthy();
      expect(errors).toEqual([]);
      await ctx.close();
    });
  }

  test("leaving, and coming back to a kept draft, by keyboard", async ({ browser }) => {
    test.setTimeout(120_000);
    const community = await openCommunity(browser, DESKTOP);
    const { ctx, page } = community;
    await openFollowing(page);
    await arrows(stepCard(page)).focus();
    await page.keyboard.press("Enter");
    await expect(words(page)).toBeFocused();
    await page.keyboard.type("Half a thought");
    await page.keyboard.press("Escape");
    const ask = page.getByRole("alertdialog", { name: "Keep these words?" });
    await expect(ask.getByRole("button")).toHaveText(["Keep draft", "Discard", "Continue writing"]);
    await expect(ask.getByRole("button", { name: "Keep draft" })).toBeFocused();
    // Tab stays with the question.
    for (let i = 0; i < 4; i++) await page.keyboard.press("Tab");
    expect(await page.evaluate(() => document.activeElement?.closest('[role="alertdialog"]') !== null)).toBe(true);
    await page.keyboard.press("Escape");
    await expect(ask).toHaveCount(0);
    await expect(words(page)).toBeFocused();
    await page.keyboard.press("Escape");
    await page.keyboard.press("Enter");
    await expect(repostWindow(page)).toHaveCount(0);
    await expect(arrows(stepCard(page))).toBeFocused();

    // Another visit: the words are there for this thing, and for nothing else.
    await openOnStep(page);
    await expect(words(page)).toHaveValue("Half a thought");
    await page.keyboard.press("Escape");
    await expect(repostWindow(page)).toHaveCount(0);
    await pressRepost(page);
    await expect(repostWindow(page).getByTestId("original-build")).toBeVisible();
    await expect(words(page)).toHaveValue("");
    await page.keyboard.press("Escape");
    expect(await mine(community)).toHaveLength(0);
    await ctx.close();
  });

  test("a key in the words stops it, and the words stay in the window", async ({ browser }) => {
    test.setTimeout(120_000);
    const community = await openCommunity(browser, PHONE, { functions: { "check-post": () => ({ ok: false, found: [{ message: "An Anthropic key in your post" }], unchecked: [] }) } });
    const { ctx, page } = community;
    await openOnStep(page);
    await words(page).fill("Here is my key");
    await send(page).click();
    await expect(page.getByTestId("repost-notice")).toHaveText("Your post hasn't been shared. We found:\nAn Anthropic key in your post.");
    await expect(words(page)).toHaveValue("Here is my key");
    await expect(card(page, "Kit Ward")).toHaveCount(0);
    expect(await mine(community)).toHaveLength(0);
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${OUT}/key-found-phone.jpg`, type: "jpeg", quality: 80 });
    await ctx.close();
  });

  test("trying again never posts twice", async ({ browser }) => {
    test.setTimeout(120_000);
    const community = await openCommunity(browser, DESKTOP);
    const { ctx, page } = community;
    // The first answer is lost on the way back: the post was written, and the window is told it failed.
    let lost = true;
    await page.route(/\/rpc\/create_repost/, async (route) => {
      if (!lost || route.request().method() !== "POST") return route.fallback();
      lost = false;
      community.sample.rpcs.create_repost(route.request().postDataJSON());
      return route.abort("connectionreset");
    });
    await openOnStep(page);
    await words(page).fill(WRITTEN);
    await send(page).click();
    await expect(page.getByTestId("repost-notice")).toHaveText("Couldn't repost. Your words are still here.");
    await expect(words(page)).toHaveValue(WRITTEN);
    await send(page).click();
    await said(page, "Posted");
    expect(await mine(community)).toHaveLength(1);
    await ctx.close();
  });

  test("words over someone's words: they are the earlier post, and the step stays the one original", async ({ browser }) => {
    test.setTimeout(120_000);
    const community = await openCommunity(browser, DESKTOP);
    const { ctx, page, errors } = community;
    const { POST, STEP } = await readSample();
    await openFollowing(page);
    await pressRepost(card(page, "Priya Shah"));
    await expect(repostWindow(page).getByTestId("words-card")).toHaveAccessibleName(/^Priya Shah: We did/);
    await expect(page.getByTestId("repost-what")).toHaveAccessibleName("What to repost: Their post");
    await words(page).fill("Same here.");
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${OUT}/window-over-words-desktop.jpg`, type: "jpeg", quality: 80 });
    await send(page).click();
    await said(page, "Posted");
    const own = card(page, "Kit Ward");
    await expect(own.getByTestId("earlier-words")).toHaveText([/Priya Shah@priya/]);
    await expect(own.getByTestId("original-step")).toHaveCount(1);
    const [post] = await mine(community);
    expect(pieces(community, post.id)).toEqual([
      { role: "earlier", kind: "post", ref: POST.priyaOnStep, node: null, session: null, seen: null },
      { role: "original", kind: "step", ref: null, node: STEP[9], session: null, seen: null },
    ]);
    expect(errors).toEqual([]);
    await ctx.close();
  });

  test("a space opens Start a post with the words and the piece in it, and posts nothing", async ({ browser }) => {
    test.setTimeout(120_000);
    const community = await openCommunity(browser, DESKTOP);
    const { ctx, page } = community;
    await openOnStep(page);
    await words(page).fill(WRITTEN);
    await pick(page, "repost-who", "Apps and coding");
    await expect(repostWindow(page)).toHaveCount(0);
    const start = page.getByRole("dialog", { name: "Start a post" });
    await expect(start).toBeVisible({ timeout: 30_000 });
    await expect(start).toContainText("Apps and coding");
    expect(await start.evaluate((node) => [...node.querySelectorAll("input, textarea")].map((field) => (field as HTMLInputElement).value).join("\n"))).toContain("Adding this to our payroll engine today.");
    await expect(start).toContainText(/Step 5|Engine matches 40 worked cases/);
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${OUT}/start-a-post-desktop.jpg`, type: "jpeg", quality: 80 });
    expect(await mine(community)).toHaveLength(0);
    await ctx.close();
  });

  test("signed out, the words are back after signing in", async ({ browser }) => {
    test.setTimeout(120_000);
    const { ctx, page } = await openCommunity(browser, PHONE, { reader: null });
    await page.goto("/?tab=everyone", { waitUntil: "load" });
    await expect(arrows(page).first()).toBeVisible({ timeout: 60_000 });
    await arrows(page).first().click();
    await words(page).fill(WRITTEN);
    await expect(send(page)).toHaveText("Sign in to repost");
    await send(page).click();
    await expect(page).toHaveURL(/redirect=/);
    await signIn(page);
    await page.goto(new URL(page.url()).searchParams.get("redirect") ?? "/", { waitUntil: "load" });
    await expect(words(page)).toHaveValue(WRITTEN, { timeout: 60_000 });
    await expect(send(page)).toHaveText("Repost");
    await ctx.close();
  });
});

test.describe("replies and the rest of the site", () => {
  for (const size of SIZES) {
    test(`Comment opens the post at its reply box, headed Post, ${size.name}`, async ({ browser }) => {
      test.setTimeout(120_000);
      const { ctx, page, errors } = await openCommunity(browser, size);
      const { POST } = await readSample();
      await openFollowing(page);
      const priya = card(page, "Priya Shah");
      await priya.evaluate((node) => node.scrollIntoView({ block: "center" }));
      await priya.locator('[data-engagement-action="comment"]').click();
      await expect(page).toHaveURL(new RegExp(`/openbuilds/topics/${POST.priyaOnStep}#reply-box$`));
      await expect(page.locator("#reply-box textarea")).toBeFocused({ timeout: 30_000 });
      await expect(page.getByRole("heading", { level: 1, name: "Post" })).toHaveCount(1);
      const shown = card(page, "Priya Shah");
      await expect(shown.getByTestId("original-step")).toBeVisible();
      await expect(shown.locator('[data-engagement-action="like"]')).toHaveAccessibleName("Like, 18 likes");
      await expect(shown.locator('[data-engagement-action="repost"]')).toHaveAccessibleName("Repost, 3 reposts");
      // What it is about is under its words already.
      await expect(page.getByText(/^Shared work/)).toHaveCount(0);
      await noSideways(page);
      await page.waitForTimeout(400);
      await page.screenshot({ path: `${OUT}/post-page-${size.name}.jpg`, type: "jpeg", quality: 80 });
      expect(errors).toEqual([]);
      await ctx.close();
    });

    test(`under words about Maya's question the reply goes to the question, ${size.name}`, async ({ browser }) => {
      test.setTimeout(120_000);
      const { POST, POSTS, ATTACHMENTS, PRIYA } = await readSample();
      const over = { ...POSTS.find((post) => post.id === POST.priyaOnStep)!, id: "c8000000-0000-4000-8000-000000000001", root_id: "c8000000-0000-4000-8000-000000000001", author_id: PRIYA.id, body: "We hit this last month.", reply_count: 0, client_id: null };
      const under = { ...ATTACHMENTS[0], post_id: over.id, kind: "post" as const, build_id: null, node_id: null, snapshot: null, ref_post_id: POST.help };
      const { ctx, page } = await openCommunity(browser, size, { start: { posts: [...POSTS, over], attachments: [...ATTACHMENTS, under] } });
      await openFollowing(page);
      const one = page.locator('[data-testid="words-card"]', { hasText: "We hit this last month." });
      await expect(one.getByTestId("original-post")).toContainText("Ask for help");
      await expect(one.locator('[data-engagement-action="comment"]')).toHaveAccessibleName("Reply, 5 replies");
      await one.locator('[data-engagement-action="comment"]').click();
      const box = page.locator("#reply-box").getByRole("textbox", { name: "Reply to Maya's question" });
      await expect(box).toBeVisible({ timeout: 30_000 });
      await box.fill("Change the Site URL first.");
      await page.waitForTimeout(300);
      await page.screenshot({ path: `${OUT}/reply-to-question-${size.name}.jpg`, type: "jpeg", quality: 80 });
      const sent = page.waitForRequest((request) => /\/rpc\/create_post/.test(request.url()) && request.method() === "POST");
      await page.locator("#reply-box").getByRole("button", { name: "Reply", exact: true }).click();
      expect(JSON.stringify((await sent).postDataJSON())).toContain(POST.help);
      expect(JSON.stringify((await sent).postDataJSON())).not.toContain(over.id);
      await said(page, "Replied.");
      await ctx.close();
    });
  }

  test("OpenBuilds' own list leaves reposts out, and the build's discussions have them", async ({ browser }) => {
    test.setTimeout(120_000);
    const { ctx, page, errors } = await openCommunity(browser, DESKTOP);
    const { calculator } = await readSample();
    await page.goto("/openbuilds", { waitUntil: "load" });
    await expect(page.getByText("My Lovable app signs in locally but not after deployment").first()).toBeVisible({ timeout: 60_000 });
    await expect(page.getByText("We did the residence band taper by hand", { exact: false })).toHaveCount(0);
    await page.goto(`/b2/${calculator.slug}`, { waitUntil: "load" });
    const discussed = page.getByTestId("build-discussed-posts");
    await discussed.scrollIntoViewIfNeeded({ timeout: 60_000 });
    await expect(discussed).toContainText("We did the residence band taper by hand for two years.");
    expect(errors).toEqual([]);
    await ctx.close();
  });
});

/* The pictures: 03 (the cards), 07 (what), 10 (leaving), at every width and in both themes. */
for (const width of [1440, 1180, 900, 390]) {
  for (const theme of ["dusk", "noon"] as const) {
    test(`pictures at ${width}, ${theme}`, async ({ browser }) => {
      test.setTimeout(120_000);
      const { start } = await chainStart("step");
      const { ctx, page, errors } = await openCommunity(browser, sizeOf(width), { theme, scale: 2, start });
      const shot = (name: string) => page.screenshot({ path: `${OUT}/${width}-${theme}-${name}.jpg`, type: "jpeg", quality: 80 });
      await openFollowing(page);
      await expect(card(page, "Kit Ward").getByTestId("original-step")).toBeVisible();
      await page.waitForTimeout(700);
      await noSideways(page);
      await shot("stacking");
      await pressRepost(card(page, "Ana Reyes"));
      await expect(repostWindow(page).getByTestId("words-card").getByTestId("original-step")).toBeVisible();
      await words(page).fill(WRITTEN);
      await page.waitForTimeout(400);
      await noSideways(page);
      await shot("window");
      await page.getByTestId("repost-what").click();
      await page.waitForTimeout(300);
      await shot("window-what");
      await page.keyboard.press("Escape");
      await expect(page.getByRole("menu")).toHaveCount(0);
      await page.keyboard.press("Escape");
      await expect(page.getByRole("alertdialog")).toBeVisible();
      await shot("window-leave");
      expect(errors).toEqual([]);
      await ctx.close();
    });
  }
}
