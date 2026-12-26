// RP-03: how the walk reaches each picture in design/reference/reposts/pictures/ on the site itself, one scene to a picture.
import { expect, type Browser, type Locator, type Page } from "@playwright/test";

import type { RepostsShot } from "../../src/pages/dev/repostsShots";
import { readSample } from "./sample";
import { card, noSideways, openCommunity, openFollowing, pressRepost, repostWindow, said, words, type Community, type Size } from "./shared";

type Start = Parameters<typeof openCommunity>[2];
interface Scene {
  start?: () => Promise<NonNullable<Start>>;
  go: (page: Page, community: Community, size: Size) => Promise<void>;
  /** The whole page, for a picture that is longer than a window. */
  long?: boolean;
}

/** Everything on the page drawn, for a picture of all of it: what is off the screen is left out until it is near. */
export async function drawAll(page: Page): Promise<void> {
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

/** One thing passed on five ways, and nothing else in Following. */
const stacking = (size: "step" | "session" | "build"): Scene => ({
  long: true,
  start: async () => {
    const { chain } = await readSample();
    const { reposts, posts, attachments } = chain(size);
    return { start: { reposts, posts, attachments } };
  },
  go: async (page) => {
    await openFollowing(page);
    await expect(page.getByTestId("earlier-toggle")).toHaveText("1 earlier post");
    await drawAll(page);
  },
});

export const WRITTEN = "Adding this to our payroll engine today. Constants with the tax year beside them, then tests before anything else.";
/** Step 4, pressed in Following, with words over it. */
const writing: Scene["start"] = async () => {
  const { ANA, CALCULATOR_ID, REPOSTS, STEP, ago } = await readSample();
  const step = { ...REPOSTS[3], id: "s4", user_id: ANA.id, node_id: STEP[9], target_key: `step:${STEP[9]}`, created_at: ago(5), first_at: ago(5), build_id: CALCULATOR_ID };
  return { start: { reposts: [step] } };
};
const write = async (page: Page) => {
  await openFollowing(page);
  await pressRepost(page.locator('[data-testid="reposted-piece"][data-piece="step"]').first());
  await expect(repostWindow(page).getByTestId("original-step")).toBeVisible();
  await words(page).fill(WRITTEN);
};
export const replyBox = (page: Page) => page.getByRole("textbox", { name: "Reply" });
const pick = async (page: Page, menu: string, name: string) => {
  await page.getByTestId(menu).click();
  await page.getByRole("menuitemradio", { name: new RegExp(`^${name}`) }).click();
};

/** Attach work's menu, open on the reader's draft: a popover from 768, a sheet below it. */
export async function openDraft(page: Page, draft = "Payroll engine for a small charity", within: Page | Locator = page): Promise<Locator> {
  await within.getByRole("button", { name: "Attach work" }).last().click();
  const menu = page.getByTestId("attach-work-menu");
  await menu.getByText("Your drafts").click();
  await menu.getByTestId("attach-row").filter({ hasText: draft }).click();
  const choices = menu.getByRole("region", { name: `${draft} · choose what to share` });
  await expect(choices.getByRole("checkbox").first()).toBeVisible();
  return choices;
}
export const tick = (choices: Locator, name: string) => choices.getByRole("checkbox", { name }).click();
/** Out of the menu: a press outside it, or Done on a phone. */
export async function closeMenu(page: Page, size: Size): Promise<void> {
  if (size.phone) await page.getByRole("button", { name: "Done" }).click();
  else await page.keyboard.press("Escape");
  await expect(page.getByTestId("attach-work-menu")).toHaveCount(0);
}
export const thread = async (page: Page) => {
  const { POST } = await readSample();
  await page.goto(`/openbuilds/topics/${POST.thread}`, { waitUntil: "load" });
  await expect(page.getByTestId("words-card")).toBeVisible({ timeout: 60_000 });
};

/** Ana's thread in Following. */
export const threadCard = async (page: Page): Promise<Locator> => {
  const ana = card(page, "Ana Reyes").filter({ has: page.getByRole("button", { name: /^Show (more|less)/ }) }).first();
  await toTop(ana);
  return ana;
};
export const toTop = (node: Locator) => node.evaluate((one) => window.scrollTo(0, one.getBoundingClientRect().top + scrollY - 80));
export const LATER = "Next is the rounding. I will add it here once it stops losing pennies.";
/** Kit's own thread of two, for adding to. */
const ownThread: Scene["start"] = async () => {
  const { kitsThread } = await readSample();
  return { start: kitsThread() };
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
  "03-stacking-step": stacking("step"),
  "04-stacking-session": stacking("session"),
  "05-stacking-build": stacking("build"),
  "07-window-switch": {
    start: writing,
    go: async (page) => {
      await write(page);
      await page.getByTestId("repost-what").click();
      await expect(page.getByRole("menuitemradio")).toHaveCount(3);
    },
  },
  "08-window-session": {
    start: writing,
    go: async (page) => {
      await write(page);
      await pick(page, "repost-what", "This session");
      await expect(repostWindow(page).getByTestId("original-session")).toBeVisible();
    },
  },
  "09-window-to": {
    start: writing,
    go: async (page) => {
      await write(page);
      await pick(page, "repost-what", "This session");
      await page.getByTestId("repost-who").click();
      await expect(page.getByRole("menuitemradio", { name: /^Apps and coding/ })).toBeVisible();
    },
  },
  "10-window-leave": {
    start: writing,
    go: async (page) => {
      await write(page);
      await pick(page, "repost-what", "This session");
      await repostWindow(page).getByRole("button", { name: "Close" }).click();
      await expect(page.getByRole("alertdialog", { name: "Keep these words?" })).toBeVisible();
    },
  },
  "11-thread-writing": {
    start: writing,
    go: async (page, _community, size) => {
      const { WRITING } = await readSample();
      await write(page);
      await words(page).fill(WRITING[0].body);
      await repostWindow(page).getByTestId("add-post").click();
      await page.keyboard.type(WRITING[1].body);
      const choices = await openDraft(page);
      await tick(choices, "Step 2 · Write the payslip engine");
      await expect(repostWindow(page).getByTestId("own-step")).toHaveCount(1);
      await closeMenu(page, size);
    },
  },
  "13-thread-open-in-feed": {
    go: async (page) => {
      await openFollowing(page);
      const ana = await threadCard(page);
      await ana.getByRole("button", { name: /^Show more/ }).click();
      await expect(ana.getByTestId("later-post")).toHaveCount(2);
      await toTop(ana);
    },
  },
  "14-thread-add-later": {
    start: ownThread,
    go: async (page, { sample }) => {
      const { KIT } = await readSample();
      const first = sample.tables.posts.find((post) => post.is_repost && post.author_id === KIT.id)!;
      await page.goto(`/openbuilds/topics/${first.id}`, { waitUntil: "load" });
      await expect(page.getByTestId("later-post")).toHaveCount(1, { timeout: 60_000 });
      await page.getByRole("button", { name: "Add to the thread" }).click();
      const next = page.getByRole("textbox", { name: "Next post" });
      await next.fill(LATER);
      await page.getByRole("button", { name: "Post", exact: true }).click();
      await said(page, "Posted");
      await expect(page.getByTestId("later-post")).toHaveCount(2);
    },
  },
  "15-thread-page": { long: true, go: async (page) => { await thread(page); await drawAll(page); } },
  "16-thread-page-light": { long: true, go: async (page) => { await thread(page); await drawAll(page); } },
  "19-repost-one-post": {
    go: async (page) => {
      await thread(page);
      await pressRepost(page.getByTestId("later-post").last());
      await expect(repostWindow(page).getByTestId("post-place")).toHaveText("Post 3 of 3");
    },
  },
  "12-attach-menu": {
    start: writing,
    go: async (page) => {
      const { WRITING } = await readSample();
      await write(page);
      await words(page).fill(WRITING[0].body);
      const choices = await openDraft(page);
      await tick(choices, "Session 2 · The engine");
      await tick(choices, "Step 2 · Write the payslip engine");
      await expect(repostWindow(page).getByTestId("own-step")).toHaveCount(1);
    },
  },
  "17-reply-with-draft-step": {
    go: async (page, _community, size) => {
      await thread(page);
      await replyBox(page).fill("Same order, on payslips.");
      const choices = await openDraft(page);
      await tick(choices, "Step 2 · Write the payslip engine");
      await expect(page.getByTestId("own-step")).toHaveCount(1);
      if (size.phone) await page.getByRole("button", { name: "Close Attach work" }).click();
      else await page.keyboard.press("Escape");
      await expect(page.getByTestId("attach-work-menu")).toHaveCount(0);
      await page.getByTestId("own-step").evaluate((node) => node.scrollIntoView({ block: "center" }));
    },
  },
  "18-copy-open": { go: async (page) => openCopy(page) },
  "20-step-viewer": { go: async (page) => openStep(page) },
  "21-session-top": { go: async (page, _community, size) => openSession(page, size) },
  "22-session-jump": {
    go: async (page, _community, size) => {
      await openSession(page, size);
      await page.getByTestId("session-reading").click();
      await expect(page.getByRole("dialog", { name: "Steps in this session" })).toBeVisible();
    },
  },
  "23-session-step-comments": {
    go: async (page, _community, size) => {
      await openSession(page, size);
      await stepComments(page);
      await expect(page.getByTestId("comment-own").getByTestId("own-step")).toContainText("Put the 30 cases our planners worked by hand");
    },
  },
  "24-session-end": {
    go: async (page, _community, size) => {
      await openSession(page, size);
      await toEnd(page);
    },
  },
  "25-states": {
    long: true,
    start: async () => ({ start: (await readSample()).statesPicture() }),
    go: async (page) => {
      await page.goto("/?tab=following", { waitUntil: "load" });
      const cards = page.getByTestId("words-card");
      await expect(cards).toHaveCount(5, { timeout: 60_000 });
      await expect(cards.nth(0)).toContainText("Changed since · See Step 4 now");
      await expect(cards.nth(1).getByTestId("original-gone")).toHaveText("Step removed");
      await expect(cards.nth(2).getByTestId("original-gone")).toHaveText("Removed by the builder");
      await expect(cards.nth(3).getByTestId("earlier-words")).toHaveText("Post removed");
      await expect(cards.nth(4).getByTestId("earlier-words")).toHaveText("Post from someone you blocked");
      await drawAll(page);
    },
  },
};

export const session = (page: Page) => page.getByTestId("session-viewer");
export const sessionScroll = (page: Page) => page.getByTestId("session-scroll");
/** Every step of the open session is drawn. */
export const allDrawn = async (page: Page) => {
  const steps = sessionScroll(page).locator("[data-read]");
  await expect(sessionScroll(page).getByTestId("session-step")).toHaveCount(await steps.count());
};
/** The build page, and a session of it opened from that session's own menu. */
export async function openSession(page: Page, size: Size, { slug = "iht-desk-calculator", number = 3 }: { slug?: string; number?: number } = {}): Promise<void> {
  await page.goto(`/b2/${slug}`, { waitUntil: "load" });
  await sessionFromMenu(page, size, number);
}
export async function sessionFromMenu(page: Page, size: Size, number: number): Promise<void> {
  const menu = page.getByRole("button", { name: `Session ${number} options` });
  const expand = page.getByRole("button", { name: `Expand Session ${number}` });
  await expect(size.phone ? expand : menu).toBeVisible({ timeout: 60_000 });
  // On a phone a session's row has its menu once it is opened. A press before the page has all of its answers can be lost.
  if (size.phone) {
    await expect(async () => {
      if (await expand.isVisible()) await expand.click({ timeout: 2_000 });
      await expect(menu).toBeVisible({ timeout: 2_000 });
    }).toPass({ timeout: 40_000 });
  }
  await menu.evaluate((node) => node.scrollIntoView({ block: "center" }));
  await menu.click();
  await page.getByRole("menuitem", { name: "Open session" }).or(page.getByRole("button", { name: "Open session" })).first().click();
  await expect(session(page)).toBeVisible();
  await allDrawn(page);
}
/** RP-08: the conversation of the open session's first step, Step 4: beside the session, or its phone's sheet. */
export async function stepComments(page: Page): Promise<Locator> {
  await page.getByTestId("step-comment").first().click();
  const conversation = page.locator("#session-viewer-comments");
  await expect(conversation.getByRole("heading", { level: 2 })).toHaveText("3 comments on Step 4");
  return conversation;
}
export const stepViewer = (page: Page) => page.getByTestId("step-viewer");
/** RP-08: the step viewer, on a step pressed on the build page, whose sessions start folded. */
export async function openStep(page: Page, { slug = "iht-desk-calculator", session: number = 3, id }: { slug?: string; session?: number; id?: string } = {}): Promise<void> {
  const step = id ?? (await readSample()).STEP[9];
  await page.goto(`/b2/${slug}`, { waitUntil: "load" });
  const tile = page.locator(`[data-node-id="${step}"]`).first();
  const expand = page.getByRole("button", { name: `Expand Session ${number}` });
  await expect(expand).toBeVisible({ timeout: 60_000 });
  await expect(async () => {
    if (await expand.isVisible()) await expand.click({ timeout: 2_000 });
    await tile.evaluate((node) => node.scrollIntoView({ block: "center" }));
    if (!(await stepViewer(page).isVisible())) await tile.locator("[data-testid='number-badge']").first().click({ timeout: 2_000 });
    await expect(stepViewer(page)).toBeVisible({ timeout: 4_000 });
  }).toPass({ timeout: 40_000 });
  await expect(stepViewer(page).locator("[data-viewer-current]")).toHaveAttribute("data-step-id", step);
}
/** What the step viewer says about the step on the screen: the panel, or the phone's block. */
export const stepSays = (page: Page, size: Size) => (size.phone ? stepViewer(page).locator("section[data-viewer-index]:not([inert])") : stepViewer(page).locator("[data-viewer-panel]"));
/** To the very end, as a reader's own scroll goes there. */
export const toEnd = async (page: Page) => {
  await sessionScroll(page).evaluate((node) => (node.scrollTop = node.scrollHeight));
  await expect(page.getByTestId("session-end")).toBeInViewport();
};

/** A session of Priya's draft, shared on her reply, opened from its title. */
export const openCopy = async (page: Page) => {
  await thread(page);
  const session = page.getByTestId("own-session");
  await session.evaluate((node) => node.scrollIntoView({ block: "center" }));
  await session.getByRole("button", { name: /Worked cases/ }).click();
  await expect(page.getByTestId("copy-reader").getByRole("group", { name: /^Step 4/ })).toBeVisible();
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
