// RP-09: every state of a repost on the site itself, for a step, a session and a build, and what the answers behind it hold. The states are
// `everyState` (src/dev/fixtures/reposts/states.ts); the database's own answers are tested in supabase/tests/rp09-states.sql. Its pictures go
// to design/audits/rp/rp-09/.
import { expect, test, type Locator, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";

import { readSample } from "./sample";
import { SCENES, drawAll } from "./scenes";
import { DESKTOP, SIZES, arrows, noSideways, openCommunity, openFollowing, pressRepost, repostWindow, said, send, sizeOf, words, type Community, type Theme } from "./shared";

const OUT = "design/audits/rp/rp-09";
test.beforeAll(() => mkdirSync(OUT, { recursive: true }));

const THINGS = ["step", "session", "build"] as const;
const cardOf = (page: Page, id: string): Locator => page.getByTestId("words-card").filter({ has: page.locator(`a[href$="/openbuilds/topics/${id}"]`) }).first();
const openHome = async (page: Page) => {
  await page.goto("/?tab=following", { waitUntil: "load" });
  await expect(page.getByTestId("words-card").first()).toBeVisible({ timeout: 60_000 });
};
const openPost = async (page: Page, id: string) => {
  await page.goto(`/openbuilds/topics/${id}`, { waitUntil: "load" });
  await expect(page.getByTestId("words-card").first()).toBeVisible({ timeout: 60_000 });
};
/** What came over the wire from the reads a repost is drawn from. */
const answers = ({ sent }: Community, path: RegExp) => sent.filter((one) => path.test(one.url)).map((one) => one.answer).join("\n");
/** The page comes back to the front. */
const comeBack = (page: Page) => page.evaluate(() => window.dispatchEvent(new Event("visibilitychange")));

test.describe("every state in Following", () => {
  for (const of of THINGS) {
    for (const size of SIZES) {
      for (const theme of ["dusk", "noon"] as const satisfies readonly Theme[]) {
        test(`${of}, ${size.name}, ${theme}`, async ({ browser }) => {
          test.setTimeout(120_000);
          const { ANA, LEE, SAYS, TOM, WITHHELD, everyState, statePost } = await readSample();
          const start = everyState(of);
          const community = await openCommunity(browser, size, { theme, scale: 2, start });
          const { ctx, page, errors } = community;
          await openHome(page);

          for (const name of Object.keys(SAYS) as (keyof typeof SAYS)[]) {
            const says = SAYS[name](of);
            const id = statePost(of, name);
            if (says === null && name !== "changed") continue;
            const one = cardOf(page, id);
            await one.evaluate((node) => node.scrollIntoView({ block: "center" }));
            // The words, and what can be done with them, stay whatever went.
            await expect(one.getByTestId("card-words"), name).toHaveText(start.posts.find((post) => post.id === id)!.body);
            await expect(arrows(one).first(), name).toBeVisible();
            if (name === "changed") {
              await expect(one.getByTestId(`original-${of}`)).toBeVisible();
              if (says) await expect(one.getByTestId("card-original")).toContainText(says);
              else await expect(one.getByTestId("card-original")).not.toContainText(/since|now/);
              if (of === "step") await expect(one.getByRole("link", { name: "See Step 4 now" })).toHaveAttribute("href", /\/b2\/iht-desk-calculator#node-/);
            } else if (name === "thread") {
              await one.getByRole("button", { name: /^Show more/ }).click();
              await expect(one.getByTestId("later-post")).toHaveCount(2);
              await expect(one.getByTestId("later-post").first().getByTestId("original-gone")).toHaveText(says!);
              await expect(one.getByTestId("later-post").last()).toContainText("The third of three.");
              await expect(one.getByTestId("card-original").getByTestId(`original-${of}`)).toBeVisible();
            } else if (name === "further-removed") {
              await expect(one.getByTestId("earlier-words")).toHaveText([/Maya Chen/]);
              await one.getByRole("button", { name: says! }).click();
              await expect(one.getByTestId("earlier-words")).toHaveText([/Maya Chen/, /^Post removed$/]);
            } else if (/^post-|all-gone/.test(name)) {
              await expect(one.getByTestId("earlier-words").first(), name).toHaveText(new RegExp(`^${says}$`));
              await expect(one.getByTestId("earlier-words").first().getByRole("link")).toHaveCount(0);
              // A post that was deleted has nothing behind it; one that is only kept from Kit does.
              await expect(one.getByRole("button", { name: "1 earlier post" }), name).toHaveCount(["post-removed", "all-gone"].includes(name) ? 0 : 1);
            }
            if (["removed", "builder", "draft", "hidden-work", "all-gone"].includes(name)) {
              const box = one.getByTestId("card-original").getByTestId("original-gone");
              await expect(box, name).toHaveText(name === "all-gone" ? SAYS.removed(of)! : says!);
              await expect(box.getByRole("link")).toHaveCount(0);
              await expect(box.getByRole("button")).toHaveCount(0);
              await expect(one.getByTestId("repost-by")).toHaveCount(0);
            }
          }
          await noSideways(page);

          // None of what is withheld reached the browser: the words anywhere, and the people in anything a feed or a card is drawn from.
          const all = answers(community, /./);
          for (const held of Object.values(WITHHELD)) expect(all).not.toContain(held.slice(0, 24));
          const cards = answers(community, /rpc\/(get_repost_cards|get_build_feed)/);
          expect(cards).toContain("Priya Shah");
          for (const person of [ANA, TOM, LEE]) for (const said of [person.id, person.display_name, `"${person.username}"`]) expect(cards, said).not.toContain(said);
          expect(cards).not.toContain("Sort the inbox into four piles");

          await drawAll(page);
          await page.screenshot({ path: `${OUT}/every-${of}-${size.width}-${theme}.jpg`, type: "jpeg", quality: 80, fullPage: true });
          expect(errors).toEqual([]);
          await ctx.close();
        });
      }
    }
  }
});

test("people who are blocked, and work that goes, leave the lines over the feed", async ({ browser }) => {
  test.setTimeout(120_000);
  const { ANA, CALCULATOR_ID, KIT, STEP, TOM, plainReposts } = await readSample();
  const community = await openCommunity(browser, DESKTOP, { start: { reposts: plainReposts(), posts: [], attachments: [] } });
  const { ctx, page, sample, errors } = community;
  const lines = page.getByTestId("repost-line");
  const again = async () => {
    community.sent.length = 0;
    await page.reload({ waitUntil: "load" });
  };
  await openFollowing(page);
  await expect(lines).toHaveText([/^Tom Okafor and 2 others reposted/, /^Lee Park reposted/, /^Lee Park reposted/]);

  // Kit blocked Ana, and Tom blocked Kit: neither is named or counted, and neither is in the answer.
  sample.tables.blocks.push({ id: "b1", blocker_id: KIT.id, blocked_id: ANA.id }, { id: "b2", blocker_id: TOM.id, blocked_id: KIT.id });
  await again();
  await expect(lines).toHaveText([/^Lee Park reposted/, /^Lee Park reposted/, /^Lee Park reposted/]);
  const feed = answers(community, /rpc\/get_build_feed/);
  for (const person of [ANA, TOM]) expect(feed).not.toContain(person.id);

  // The step is hidden: its line goes, and comes back with it.
  sample.happens.stepHidden(STEP[11], true);
  await again();
  await expect(lines).toHaveCount(2);
  sample.happens.stepHidden(STEP[11], false);
  await again();
  await expect(lines).toHaveCount(3);

  // The build is a draft again: all three go, and come back when it is posted again.
  const build = sample.tables.builds.find((one) => one.id === CALCULATOR_ID)!;
  build.status = "draft";
  await again();
  await expect(page.getByText("Inheritance tax calculator for Scottish estates").first()).toBeVisible();
  await expect(lines).toHaveCount(0);
  build.status = "published";
  await again();
  await expect(lines).toHaveCount(3);

  // The step is deleted: nothing stands where its repost was.
  sample.happens.stepDeleted(STEP[11]);
  await again();
  await expect(lines).toHaveCount(2);
  await expect(page.getByTestId("original-gone")).toHaveCount(0);
  expect(errors).toEqual([]);
  await ctx.close();
});

for (const size of SIZES) {
  test(`the step is edited, then goes, while the window is open on it, ${size.name}`, async ({ browser }) => {
    test.setTimeout(120_000);
    const { STEP } = await readSample();
    const { ctx, page, sample, errors } = await openCommunity(browser, size);
    await openFollowing(page);
    const what = repostWindow(page);
    await pressRepost(page.locator('[data-testid="reposted-piece"][data-piece="step"]').first());
    await expect(what.getByTestId("original-step")).toContainText("Engine matches 40 worked cases");
    await words(page).fill("Property tests next.");

    const node = sample.tables.nodes.find((one) => one.id === STEP[11])! as unknown as { title: string; payload: { text?: string }; updated_at?: string };
    node.title = "Engine matches 60 worked cases";
    node.updated_at = "2026-12-24T14:31:00Z";
    await comeBack(page);
    await expect(what.getByTestId("repost-notice")).toHaveText("This step changed.");
    await expect(what.getByTestId("original-step")).toContainText("Engine matches 60 worked cases");
    await expect(words(page)).toHaveValue("Property tests next.");
    await expect(send(page)).toBeEnabled();
    await page.screenshot({ path: `${OUT}/window-step-changed-${size.width}.jpg`, type: "jpeg", quality: 80 });

    sample.happens.stepDeleted(STEP[11]);
    await comeBack(page);
    await expect(what.getByTestId("original-gone")).toContainText("Step removed");
    await expect(send(page)).toBeDisabled();
    await expect(words(page)).toHaveValue("Property tests next.");
    await noSideways(page);
    expect(errors).toEqual([]);
    await ctx.close();
  });
}

test("a card whose build has lost the step since offers the nearest one", async ({ browser }) => {
  test.setTimeout(120_000);
  const { CALCULATOR_ID, NODES, POST, STEP } = await readSample();
  // The card was answered before the step went; the build is read after.
  const nodes = NODES.filter((node) => node.id !== STEP[9] && node.parent_id !== STEP[9]);
  const { ctx, page, errors } = await openCommunity(browser, DESKTOP, { start: { nodes }, seed: { removed_steps: [{ build_id: CALCULATOR_ID, node_id: STEP[9], nearest_id: STEP[11] }] } });
  await openPost(page, POST.priyaOnStep);
  const box = page.getByTestId("card-original").getByTestId("original-gone");
  await expect(box).toHaveText(/^Step removed · .*Step 4/);
  await expect(box.getByRole("link")).toHaveAttribute("href", new RegExp(`#node-${STEP[11]}$`));
  expect(errors).toEqual([]);
  await ctx.close();
});

test("a step a site admin hid is in no answer, and comes back when it is shown again", async ({ browser }) => {
  test.setTimeout(120_000);
  const { POST, STEP } = await readSample();
  const community = await openCommunity(browser, DESKTOP);
  const { ctx, page, sample } = community;
  sample.happens.stepHidden(STEP[9], true);
  await openPost(page, POST.priyaOnStep);
  const original = page.getByTestId("card-original").first();
  await expect(original.getByTestId("original-gone")).toHaveText("Step hidden");
  await expect(page.getByTestId("card-words")).toContainText("We did the residence band taper by hand");
  const held = answers(community, /rpc\/get_repost_cards|openbuild_posts/);
  for (const one of ["Write the engine from the rules table", "iht-rules-2026", STEP[9], "Amara Bennett"]) expect(held).not.toContain(one);
  sample.happens.stepHidden(STEP[9], false);
  await page.reload({ waitUntil: "load" });
  await expect(original.getByTestId("original-step")).toContainText("Write the engine from the rules table");
  await ctx.close();
});

test.describe("the builder takes their work out", () => {
  const ROW = "Remove my work from this post";
  for (const of of THINGS) {
    for (const size of SIZES) {
      test(`${of}, ${size.name}`, async ({ browser }) => {
        test.setTimeout(120_000);
        const { AMARA, KIT, WORDS, chain } = await readSample();
        const { ids, ...start } = chain(of);
        const community = await openCommunity(browser, size, { reader: AMARA.id, start });
        const { ctx, page, sample, errors } = community;
        await openPost(page, ids.priya);
        const original = page.getByTestId("card-original").first();
        await expect(original.getByTestId(`original-${of}`)).toBeVisible();
        const more = page.getByTestId("words-card").first().getByRole("button", { name: "More", exact: true }).first();
        const row = size.phone ? page.getByRole("dialog").getByRole("button", { name: ROW }) : page.getByRole("menuitem", { name: ROW });
        // By keyboard, but on a phone, where it is pressed.
        if (size.phone) await more.click();
        else {
          await more.focus();
          await page.keyboard.press("Enter");
        }
        await expect(row).toBeVisible();
        await page.waitForTimeout(300);
        await page.screenshot({ path: `${OUT}/remove-menu-${of}-${size.width}.jpg`, type: "jpeg", quality: 80 });
        if (size.phone) await row.click();
        else {
          await row.focus();
          await page.keyboard.press("Enter");
        }
        const ask = page.getByRole(size.phone ? "dialog" : "alertdialog", { name: "Remove your work from this post?" });
        await expect(ask).toContainText("The words stay. You can't put it back in this post.");
        await page.waitForTimeout(300);
        await page.screenshot({ path: `${OUT}/remove-ask-${of}-${size.width}.jpg`, type: "jpeg", quality: 80 });
        community.sent.length = 0;
        await ask.getByRole("button", { name: "Remove", exact: true }).click();
        await said(page, "Your work is out of that post.");
        await expect(original.getByTestId("original-gone")).toHaveText("Removed by the builder");
        await expect(page.getByTestId("card-words").first()).toHaveText(WORDS.priya);
        expect(sample.tables.attachments.filter((one) => one.removed === "builder").map((one) => one.post_id)).toEqual([ids.priya]);
        // Nothing of it is in what the site has read since, and it isn't offered twice.
        const since = answers(community, /rpc\/get_repost_cards|openbuild_posts/);
        expect(since).toContain(WORDS.priya.slice(0, 20));
        expect(since).not.toContain("Write the engine from the rules table");
        await more.click();
        await expect(size.phone ? page.getByRole("dialog") : page.getByRole("menu")).toBeVisible();
        await expect(row).toHaveCount(0);
        await noSideways(page);
        expect(errors).toEqual([]);
        await ctx.close();

        // Another post that carries it has it still, and nobody else is asked about it.
        const other = await openCommunity(browser, size, { reader: KIT.id, start: { ...start, attachments: sample.tables.attachments } });
        await openPost(other.page, ids.ana);
        await expect(other.page.getByTestId("card-original").first().getByTestId(`original-${of}`)).toBeVisible();
        await other.page.getByTestId("words-card").first().getByRole("button", { name: "More", exact: true }).first().click();
        await expect(size.phone ? other.page.getByRole("dialog") : other.page.getByRole("menu")).toBeVisible();
        await expect(size.phone ? other.page.getByRole("dialog").getByRole("button", { name: ROW }) : other.page.getByRole("menuitem", { name: ROW })).toHaveCount(0);
        await other.ctx.close();
      });
    }
  }

  test("from a reply that carries it, where it says so in its place", async ({ browser }) => {
    test.setTimeout(120_000);
    const { POST, PRIYA } = await readSample();
    const community = await openCommunity(browser, DESKTOP, { reader: PRIYA.id });
    const { ctx, page, errors } = community;
    await openPost(page, POST.thread);
    await expect(page.getByTestId("own-session")).toBeVisible();
    await page.getByRole("button", { name: "More for this reply" }).first().click();
    await page.getByRole("menuitem", { name: ROW }).click();
    community.sent.length = 0;
    await page.getByRole("alertdialog").getByRole("button", { name: "Remove", exact: true }).click();
    await said(page, "Your work is out of that post.");
    await expect(page.getByTestId("own-session")).toHaveCount(0);
    await expect(page.getByTestId("original-gone")).toHaveText("Removed by the builder");
    await expect(page.getByText("We keep the worked cases where the engine never sees them.", { exact: false })).toBeVisible();
    expect(answers(community, /openbuild_posts/)).not.toContain("Keep the worked cases out of the engine's sight");
    expect(errors).toEqual([]);
    await ctx.close();
  });
});

test("a post a moderator hid is at no address for a reader, and no answer has its words", async ({ browser }) => {
  test.setTimeout(120_000);
  const { AMARA, POST, POSTS } = await readSample();
  const posts = POSTS.map((post) => (post.id === POST.priyaOnStep ? { ...post, hidden_by: AMARA.id, hidden_reason: "Rude" } : post));
  const community = await openCommunity(browser, DESKTOP, { start: { posts } });
  await community.page.goto(`/openbuilds/topics/${POST.priyaOnStep}`, { waitUntil: "load" });
  await expect(community.page.getByText("Nothing at this address.")).toBeVisible({ timeout: 60_000 });
  expect(answers(community, /./)).not.toContain("We did the residence band taper by hand");
  await community.ctx.close();
});

for (const theme of ["dusk", "noon"] as const) {
  for (const width of [1440, 1180, 900, 390]) {
    test(`the picture, ${width}, ${theme}`, async ({ browser }) => {
      test.setTimeout(120_000);
      const size = sizeOf(width);
      const community = await openCommunity(browser, size, { theme, scale: 2, ...(await SCENES["25-states"].start?.()) });
      const { ctx, page, errors } = community;
      await SCENES["25-states"].go(page, community, size);
      await noSideways(page);
      await page.screenshot({ path: `${OUT}/states-${width}-${theme}.jpg`, type: "jpeg", quality: 80, fullPage: true });
      expect(errors).toEqual([]);
      await ctx.close();
    });
  }
}
