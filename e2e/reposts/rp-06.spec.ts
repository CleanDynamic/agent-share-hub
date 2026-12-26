// RP-06: threads, on the site itself, on the sample community (shared.ts): written in the window, unfolded, added to, passed on one post
// at a time and deleted, by hand and by keyboard. Its pictures go to design/audits/rp/rp-06/.
import { expect, test, type Locator, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";

import { readSample } from "./sample";
import { LATER, SCENES, closeMenu, openDraft, replyBox, thread, threadCard, tick } from "./scenes";
import { DESKTOP, PHONE, SIZES, arrows, card, noSideways, openCommunity, openFollowing, pressRepost, repostWindow, said, send, sizeOf, words, type Community } from "./shared";

const OUT = "design/audits/rp/rp-06";
test.beforeAll(() => mkdirSync(OUT, { recursive: true }));

const later = (within: Page | Locator) => within.getByTestId("later-post");
const threadOf = ({ sample }: Community, first: string) => sample.tables.posts.filter((post) => post.root_id === first && post.thread_position).sort((a, b) => a.thread_position! - b.thread_position!);
const kitsFirst = async ({ sample }: Community) => {
  const { KIT, POSTS } = await readSample();
  const before = new Set(POSTS.map((post) => post.id));
  return sample.tables.posts.filter((post) => post.is_repost && post.author_id === KIT.id && !before.has(post.id) && !post.deleted_at);
};
const middle = (node: Locator) => node.evaluate((one) => one.scrollIntoView({ block: "center" }));
/** "Post 2 of 3" and its words, in the order they are read aloud. */
const readAloud = (within: Page | Locator) => within.locator("[data-post-thread] > [data-post], [data-post-thread] [data-post]").evaluateAll((posts) => posts.map((post) => post.getAttribute("aria-label")));
/** In the menu from 768, in the sheet below it. */
const inMenu = (page: Page, item: string) => page.getByRole("menuitem", { name: item }).or(page.getByRole("dialog", { name: "More" }).getByRole("button", { name: item }));
const deleteFrom = async (page: Page, post: Locator, item: string) => {
  await middle(post);
  await post.getByRole("button", { name: "More" }).first().click();
  await inMenu(page, item).click();
  await expect(page.getByTestId("delete-post")).toBeVisible();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
};

for (const size of SIZES) {
  test(`three posts written with a draft's step in the second, unfolded, a fourth added, the third passed on, then deleted, ${size.name}`, async ({ browser }) => {
    test.setTimeout(180_000);
    const community = await openCommunity(browser, size);
    const { ctx, page, sample, errors } = community;
    const { DRAFT_STEP, KIT } = await readSample();

    // Written: the cursor goes to each new post, and the work goes in the one being written.
    await openFollowing(page);
    await pressRepost(page.locator('[data-testid="reposted-piece"][data-piece="step"]').first());
    await expect(repostWindow(page).getByTestId("original-step")).toBeVisible();
    await expect(page.getByTestId("add-post")).toHaveCount(0);
    await words(page).fill("One");
    await page.getByTestId("add-post").click();
    await expect(page.getByRole("textbox", { name: "Post 2" })).toBeFocused();
    await page.keyboard.type("Two");
    const choices = await openDraft(page);
    await tick(choices, "Step 2 · Write the payslip engine");
    await closeMenu(page, size);
    await page.getByTestId("add-post").click();
    await expect(page.getByRole("textbox", { name: "Post 3" })).toBeFocused();
    await page.keyboard.type("Three");
    await expect(repostWindow(page).getByTestId("own-step")).toHaveCount(1);
    await expect(repostWindow(page).getByTestId("original-step")).toHaveCount(1);
    await send(page).click();
    await said(page, "Posted");

    // One card, folded; one thread in the database, its work on the second.
    const [first] = await kitsFirst(community);
    expect(threadOf(community, first.id).map((post) => [post.body, post.thread_position])).toEqual([["Two", 2], ["Three", 3]]);
    const on = (id: string) => sample.tables.attachments.filter((row) => row.post_id === id).map((row) => [row.role, row.kind, row.node_id]);
    expect(on(threadOf(community, first.id)[0].id)).toEqual([["own", "step", DRAFT_STEP.d1n2]]);
    expect(on(first.id).map(([role]) => role)).toEqual(["original"]);
    const own = card(page, "Kit Ward");
    await expect(own).toHaveCount(1);
    await own.getByRole("button", { name: "Show more · 2 more posts" }).click();
    await expect(later(own)).toHaveCount(2);
    // On the post, or on its words: the post just sent is drawn again under its own id once it is saved, and FocusRescue then keeps the place.
    await expect(own.locator("[data-post='2']:focus-within")).toHaveCount(1);
    await expect(own.getByTestId("engagement-row")).toHaveCount(1);
    await noSideways(page);
    await own.getByRole("button", { name: "Show less" }).click();
    await expect(own.getByRole("button", { name: "Show more · 2 more posts" })).toBeFocused();

    // Its page: every post open, each with its own row. Another is added at the end.
    await page.goto(`/openbuilds/topics/${first.id}`, { waitUntil: "load" });
    await expect(later(page)).toHaveCount(2, { timeout: 60_000 });
    await expect(page.getByRole("heading", { level: 1, name: "Kit's thread" })).toHaveCount(1);
    await expect(page.getByTestId("words-card").getByTestId("engagement-row")).toHaveCount(3);
    const was = first.created_at;
    await page.getByRole("button", { name: "Add to the thread" }).click();
    await expect(page.getByRole("textbox", { name: "Next post" })).toBeFocused();
    await page.keyboard.type(LATER);
    await page.getByRole("button", { name: "Post", exact: true }).click();
    await said(page, "Posted");
    await expect(later(page)).toHaveCount(3);
    await expect(later(page).last()).toContainText(LATER);
    expect(threadOf(community, first.id)).toHaveLength(3);
    expect(sample.tables.posts.find((post) => post.id === first.id)!.created_at).toBe(was);
    // Undo takes it out and puts the words back.
    await page.getByRole("button", { name: "Undo", exact: true }).click();
    await expect(later(page)).toHaveCount(2);
    await expect(page.getByRole("textbox", { name: "Next post" })).toHaveValue(LATER);
    await page.getByRole("button", { name: "Post", exact: true }).click();
    await expect(later(page)).toHaveCount(3);
    await expect.poll(() => threadOf(community, first.id).length).toBe(3);

    // The third alone is passed on, and says which it is.
    const third = threadOf(community, first.id)[1];
    await expect(later(page).nth(1).getByTestId("engagement-row")).toBeVisible();
    await pressRepost(later(page).nth(1));
    await expect(repostWindow(page).getByTestId("post-place")).toHaveText("Post 3 of 4");
    await send(page).click();
    await said(page, "Reposted");
    expect(sample.tables.reposts.filter((row) => row.user_id === KIT.id && !row.undone_at).map((row) => [row.target_kind, row.post_id])).toContainEqual(["post", third.id]);
    await openFollowing(page);
    // Home holds what is new since it was last looked at behind its own pill.
    const newer = page.getByRole("button", { name: /new since you looked/ });
    const over = card(page, "Kit Ward").filter({ has: page.getByTestId("post-place") });
    await expect(over.or(newer).first()).toBeVisible();
    if (await newer.isVisible()) await newer.click();
    await expect(over.getByTestId("post-place")).toHaveText("Post 3 of 4");
    await middle(over);
    await over.getByRole("link", { name: "Post 3 of 4" }).click();
    await expect(page).toHaveURL(new RegExp(`/openbuilds/topics/${first.id}#reply-${third.id}$`));
    await expect(later(page).nth(1)).toBeInViewport();

    // Deleted: it goes, the numbers close up, and the rest stay.
    await deleteFrom(page, later(page).nth(1), "Delete post");
    await said(page, "Post deleted.");
    await expect(later(page)).toHaveCount(2);
    expect(await readAloud(page)).toEqual(["Post 1 of 3", "Post 2 of 3", "Post 3 of 3"]);
    expect(threadOf(community, first.id).map((post) => post.thread_position)).toEqual([2, 3]);

    // The first takes the thread with it.
    await deleteFrom(page, page.getByTestId("words-card"), "Delete thread");
    await said(page, "Thread deleted.");
    await expect(page).toHaveURL(/\?tab=following/);
    expect(await kitsFirst(community)).toHaveLength(0);
    expect(errors).toEqual([]);
    await ctx.close();
  });
}

test("by keyboard: every post of a thread is reached, in order, in the feed and on its page", async ({ browser }) => {
  test.setTimeout(120_000);
  const { ctx, page, errors } = await openCommunity(browser, DESKTOP);
  const { POST, WORDS } = await readSample();
  await openFollowing(page);
  const ana = await threadCard(page);
  const toggle = ana.getByRole("button", { name: /^Show more/ });
  /** Tab from the card's first link to past its row: what is reached, by the post it is in. */
  const walk = async (within: Locator) => {
    await within.getByRole("link", { name: "Ana Reyes" }).first().focus();
    const seen: string[] = [];
    for (let i = 0; i < 60; i++) {
      const at = await within.evaluate((node) => (node.contains(document.activeElement) ? ((document.activeElement!.closest("[data-post]") as HTMLElement | null)?.dataset.post ?? "row") : null));
      if (at === null) break;
      if (seen[seen.length - 1] !== at) seen.push(at);
      await page.keyboard.press("Tab");
    }
    return seen;
  };
  // Closed, the later posts are out of the way of Tab and of a screen reader.
  expect(await walk(ana)).toEqual(["1", "row"]);
  await toggle.focus();
  await page.keyboard.press("Enter");
  await expect(ana.locator("[data-post='2']")).toBeFocused();
  expect(await walk(ana)).toEqual(["1", "2", "3", "row"]);
  expect(await readAloud(ana)).toEqual(["Post 1 of 3", "Post 2 of 3", "Post 3 of 3"]);

  await thread(page);
  const page_ = page.getByTestId("words-card").first();
  await expect(later(page_)).toHaveCount(2);
  expect((await walk(page_)).filter((at) => at !== "row")).toEqual(["1", "2", "3"]);
  expect(await readAloud(page_)).toEqual(["Post 1 of 3", "Post 2 of 3", "Post 3 of 3"]);
  // A reply to a later post says so, and is under it in the database.
  await later(page_).first().getByRole("button", { name: /^Reply/ }).focus();
  await page.keyboard.press("Enter");
  const box = page.getByRole("textbox", { name: "Reply to post 2" });
  await expect(box).toBeFocused();
  await page.keyboard.type("Which two days?");
  const sending = page.waitForRequest((request) => /\/rpc\/create_post/.test(request.url()) && request.method() === "POST");
  await page.locator("#reply-box").getByRole("button", { name: "Reply", exact: true }).click();
  expect(JSON.stringify((await sending).postDataJSON())).toContain(POST.thread2);
  await expect(page.getByTestId("reply").filter({ hasText: "Which two days?" }).getByTestId("reply-answering")).toHaveText("Replying to post 2");
  expect(WORDS.thread2).toContain("two days");
  expect(errors).toEqual([]);
  await ctx.close();
});

test("opened at a later post, it stays where it was put while the pictures and tiles above it arrive", async ({ browser }) => {
  test.setTimeout(120_000);
  const { ctx, page, errors } = await openCommunity(browser, PHONE);
  const { POST } = await readSample();
  await page.goto(`/openbuilds/topics/${POST.thread}#reply-${POST.thread3}`, { waitUntil: "commit" });
  const third = page.locator(`#reply-${POST.thread3}`);
  await expect(third).toBeInViewport({ timeout: 60_000 });
  const tops = await third.evaluate(async (node) => {
    const seen: number[] = [];
    for (let i = 0; i < 90; i++) {
      await new Promise((done) => requestAnimationFrame(done));
      seen.push(Math.round(node.getBoundingClientRect().top));
    }
    return seen;
  });
  // A step above it opens after that: what is being read does not move.
  const before = await third.evaluate((node) => node.getBoundingClientRect().top);
  await page.locator("[data-post='1']").evaluate((node) => (node.style.paddingBottom = "300px"));
  await page.waitForTimeout(200);
  expect(Math.abs((await third.evaluate((node) => node.getBoundingClientRect().top)) - before)).toBeLessThanOrEqual(1);
  expect(Math.abs(tops[tops.length - 1] - tops[45])).toBeLessThanOrEqual(1);
  // The post's own address opens the thread at it.
  await page.goto(`/openbuilds/topics/${POST.thread2}`, { waitUntil: "load" });
  await expect(page).toHaveURL(new RegExp(`/openbuilds/topics/${POST.thread}#reply-${POST.thread2}$`));
  await expect(page.locator(`#reply-${POST.thread2}`)).toBeInViewport({ timeout: 60_000 });
  expect(errors).toEqual([]);
  await ctx.close();
});

test("posts that were removed keep their replies: the second, then the first", async ({ browser }) => {
  test.setTimeout(120_000);
  const { ANA, POST, POSTS } = await readSample();
  const reply = { ...POSTS.find((post) => post.id === POST.replyTable)!, id: "c2000000-0000-4000-8000-000000000099", parent_id: POST.thread2, body: "Two whole days?" };
  const community = await openCommunity(browser, DESKTOP, { reader: ANA.id, start: { posts: [...POSTS, reply] } });
  const { ctx, page, errors } = community;
  await thread(page);
  await deleteFrom(page, later(page).first(), "Delete post");
  await said(page, "Post deleted.");
  await expect(later(page).first()).toHaveText("Post removed");
  expect(await readAloud(page)).toEqual(["Post 1 of 2", "Post removed", "Post 2 of 2"]);
  await expect(page.getByTestId("reply").filter({ hasText: "Two whole days?" }).getByTestId("reply-answering")).toHaveText("Replying to a post that was removed");
  await page.screenshot({ path: `${OUT}/one-removed-desktop.jpg`, type: "jpeg", quality: 80, fullPage: true });
  await deleteFrom(page, page.getByTestId("words-card").first(), "Delete thread");
  await said(page, "Thread deleted.");
  // Its page stays for the replies, with nobody's name on the post and nothing to press on it.
  await expect(page.getByTestId("words-card").first()).toContainText("Post removed");
  await expect(page.getByTestId("words-card").first().getByRole("button")).toHaveCount(0);
  await expect(page.getByTestId("reply").filter({ hasText: "Two whole days?" })).toBeVisible();
  await expect(replyBox(page)).toHaveCount(0);
  await page.screenshot({ path: `${OUT}/thread-removed-desktop.jpg`, type: "jpeg", quality: 80, fullPage: true });
  expect(errors).toEqual([]);
  await ctx.close();
});

test("the connection drops while posting: tried again, there is one thread", async ({ browser }) => {
  test.setTimeout(120_000);
  const community = await openCommunity(browser, DESKTOP);
  const { ctx, page } = community;
  await openFollowing(page);
  await pressRepost(page.locator('[data-testid="reposted-piece"][data-piece="step"]').first());
  await words(page).fill("One");
  await page.getByTestId("add-post").click();
  await page.keyboard.type("Two");
  // The database has written it, and the answer never arrives.
  let dropped = 0;
  await page.route("**/rest/v1/rpc/create_repost", async (route) => {
    if (dropped++ > 0) return route.fallback();
    community.sample.rpcs.create_repost(route.request().postDataJSON());
    await route.abort("connectionreset");
  });
  await send(page).click();
  await expect(page.getByTestId("repost-notice")).toBeVisible();
  await expect(words(page)).toHaveValue("One");
  await expect(page.getByRole("textbox", { name: "Post 2" })).toHaveValue("Two");
  await send(page).click();
  await said(page, "Posted");
  const posted = await kitsFirst(community);
  expect(posted).toHaveLength(1);
  expect(threadOf(community, posted[0].id).map((post) => post.body)).toEqual(["Two"]);
  await expect(card(page, "Kit Ward")).toHaveCount(1);
  await ctx.close();
});

for (const [who, reader] of [["another person", "ANA"], ["nobody signed in", null]] as const) {
  test(`a draft's step on a later post is read as its copy by ${who}, and nothing else of the draft is`, async ({ browser }) => {
    test.setTimeout(120_000);
    const sample = await readSample();
    const { BUILDS, DRAFT_STEP, NODES, kitsThread, payroll } = sample;
    const { posts, attachments } = kitsThread();
    const first = attachments.find((row) => row.node_id === DRAFT_STEP.d1n2 && row.role === "own")!.post_id;
    const root = posts.find((post) => post.id === first)!.root_id;
    const open = BUILDS.filter((build) => build.status !== "draft");
    const seed = { builds: open as never[], build_nodes: NODES.filter((node) => open.some((build) => build.id === node.build_id)) as never[] };
    const { ctx, page, sent, errors } = await openCommunity(browser, DESKTOP, { reader: reader ? sample[reader].id : null, start: { posts, attachments }, seed });
    await page.goto(`/openbuilds/topics/${root}`, { waitUntil: "load" });
    await expect(later(page)).toContainText("In src/payslip.ts, write one pure function", { timeout: 60_000 });
    await page.waitForTimeout(500);
    const all = sent.map((one) => one.answer).join("\n");
    for (const kept of [payroll.build.slug, "Lay out the payslip on one A4 page", "Put this year's payroll rules in one table"]) expect(all, kept).not.toContain(kept);
    expect(sent.filter((one) => /\/build_nodes/.test(one.url) && one.url.includes(payroll.build.id))).toEqual([]);
    await expect(page.getByRole("button", { name: "Add to the thread" })).toHaveCount(0);
    expect(errors).toEqual([]);
    await ctx.close();
  });
}

/* The pictures: 11, 13 to 16 and 19 at every width and in both themes, and the ask. */
const PICTURES = { "11-writing": "11-thread-writing", "13-open-in-feed": "13-thread-open-in-feed", "14-add-later": "14-thread-add-later", "15-page": "15-thread-page", "19-one-post": "19-repost-one-post" } as const;
for (const width of [1440, 1180, 900, 390]) {
  for (const theme of ["dusk", "noon"] as const) {
    test(`pictures at ${width}, ${theme}`, async ({ browser }) => {
      test.setTimeout(240_000);
      for (const [name, picture] of Object.entries(PICTURES)) {
        const size = sizeOf(width);
        const scene = SCENES[picture];
        const community = await openCommunity(browser, size, { theme, scale: 2, ...(await scene.start?.()) });
        const { ctx, page, errors } = community;
        await scene.go(page, community, size);
        await page.waitForTimeout(400);
        await noSideways(page);
        await page.screenshot({ path: `${OUT}/${width}-${theme}-${name}.jpg`, type: "jpeg", quality: 80, fullPage: scene.long });
        if (name === "14-add-later") {
          const own = page.getByTestId("words-card").first();
          await middle(own);
          await own.getByRole("button", { name: "More" }).first().click();
          await inMenu(page, "Delete thread").click();
          await expect(page.getByTestId("delete-post")).toBeVisible();
          await page.waitForTimeout(400);
          await page.screenshot({ path: `${OUT}/${width}-${theme}-delete.jpg`, type: "jpeg", quality: 80 });
        }
        expect(errors, name).toEqual([]);
        await ctx.close();
      }
    });
  }
}
