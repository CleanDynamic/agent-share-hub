// RP-08: Repost in the step viewer, steps and sessions linked, each step's own comments in a session, and the writer's own work in a
// comment, on the site itself. The draft tests of RP-05 again, for a comment.
import { expect, test, type Locator, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";

import { readSample } from "./sample";
import { SCENES, allDrawn, closeMenu, openDraft, openSession, openStep, session, sessionScroll, stepComments, stepSays, stepViewer, tick } from "./scenes";
import { DESKTOP, PHONE, SIZES, noSideways, openCommunity, repostWindow, said, words, type Community, type Size } from "./shared";

const OUT = "design/audits/rp/rp-08";
/** The step pressed is the page's address (CN-11). */
const HERE = /\/b2\/iht-desk-calculator(#node-[\w-]+)?$/;
const onStep = (page: Page) => stepViewer(page).locator("[data-viewer-current]").getAttribute("data-step-id");
const repostOf = (page: Page, size: Size): Locator => stepSays(page, size).getByTestId("step-repost");

test.beforeAll(() => mkdirSync(OUT, { recursive: true }));

for (const size of SIZES) {
  test.describe(size.name, () => {
    test("Repost opens over the step viewer, holds the step still, and comes back to it", async ({ browser }) => {
      test.setTimeout(120_000);
      const { ctx, page, errors } = await openCommunity(browser, size);
      const { STEP } = await readSample();
      await openStep(page);
      const row = stepSays(page, size).getByRole("group", { name: "Actions" }).getByRole("button");
      await expect(repostOf(page, size)).toBeVisible();
      expect((await row.evaluateAll((buttons) => buttons.map((one) => (one as HTMLElement).dataset.testid)))).toEqual([...(size.phone ? ["step-comment"] : []), "step-repost", "step-suggest", "step-copy", "step-save"]);
      const before = await repostOf(page, size).textContent();

      await repostOf(page, size).click();
      await expect(repostWindow(page).getByTestId("original-step")).toContainText("Write the engine from the rules table");
      // Nothing typed, pressed or scrolled in the window reaches the step under it.
      for (const key of ["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp", "PageDown"]) await page.keyboard.press(key);
      expect(await onStep(page)).toBe(STEP[9]);
      await page.keyboard.press("Escape");
      await expect(repostWindow(page)).toHaveCount(0);
      await expect(stepViewer(page)).toBeVisible();
      expect(await onStep(page)).toBe(STEP[9]);
      await expect(repostOf(page, size)).toBeFocused();

      // Back closes the window, and with words asks first. The viewer stays.
      await repostOf(page, size).click();
      await words(page).fill("Constants with the tax year beside them.");
      await page.goBack();
      const ask = page.getByRole("alertdialog", { name: "Keep these words?" });
      await expect(ask).toBeVisible();
      await page.goBack();
      await expect(ask).toHaveCount(0);
      await expect(words(page)).toBeFocused();
      await page.goBack();
      await ask.getByRole("button", { name: "Discard" }).click();
      await expect(repostWindow(page)).toHaveCount(0);
      expect(await onStep(page)).toBe(STEP[9]);

      // Posting returns to it too, with the count up by one.
      await repostOf(page, size).click();
      await words(page).fill("Constants with the tax year beside them.");
      await repostWindow(page).getByRole("button", { name: "Repost", exact: true }).click();
      await said(page, "Posted");
      expect(await onStep(page)).toBe(STEP[9]);
      await expect(repostOf(page, size)).toHaveText(String(Number(before || 0) + 1));
      await expect(page).toHaveURL(HERE);
      await page.goBack();
      await expect(stepViewer(page)).toHaveCount(0);
      await expect(page).toHaveURL(HERE);
      expect(errors).toEqual([]);
      await ctx.close();
    });

    test("the menu beside the title: its five things, Add to a draft and Watch open, and a post about the step over the viewer", async ({ browser }) => {
      test.setTimeout(120_000);
      const { ctx, page, errors } = await openCommunity(browser, size);
      const { STEP } = await readSample();
      await openStep(page);
      const button = stepSays(page, size).getByRole("button", { name: "Step 4 options" });
      await button.click();
      const menu = page.getByRole("menu", { name: "Step 4 options" });
      await expect(menu.getByRole("menuitem")).toHaveText(["Copy link", "Discuss in a space", "Add to a draft", "Watch", /^Rebuild from here/]);
      for (const one of await menu.getByRole("menuitem").all()) await expect(one).toBeInViewport();
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("ArrowDown");
      expect(await onStep(page)).toBe(STEP[9]);
      await page.keyboard.press("Escape");
      await expect(menu).toHaveCount(0);
      await expect(button).toBeFocused();
      await expect(stepViewer(page)).toBeVisible();

      await button.click();
      await menu.getByRole("menuitem", { name: "Discuss in a space" }).click();
      const post = page.getByRole("dialog", { name: "Start a post" });
      await expect(post).toBeVisible({ timeout: 30_000 });
      // On top: its own title is what is under the middle of it.
      await expect.poll(() => post.evaluate((node) => { const box = node.getBoundingClientRect(); return node.contains(document.elementFromPoint(box.left + box.width / 2, box.top + 60)); })).toBe(true);
      await page.goBack();
      await expect(post).toHaveCount(0);
      expect(await onStep(page)).toBe(STEP[9]);
      expect(errors).toEqual([]);
      await ctx.close();
    });
  });
}

for (const size of SIZES) {
  test.describe(size.name, () => {
    test("step to session to step, and out one layer at a time", async ({ browser }) => {
      test.setTimeout(150_000);
      const { ctx, page, errors } = await openCommunity(browser, size);
      const { STEP, SESSION } = await readSample();
      const link = () => stepSays(page, size).getByRole("link", { name: "Session 3" });
      const reading = page.getByTestId("session-reading");
      await openStep(page);
      // By keyboard from 768, by touch below it.
      const press = async (at: Locator) => (size.phone ? at.tap() : (await at.focus(), page.keyboard.press("Enter")));
      const out = () => (size.phone ? page.goBack() : page.keyboard.press("Escape"));

      await press(link());
      await expect(session(page)).toHaveAttribute("data-session-key", SESSION.engine);
      await allDrawn(page);
      await expect(reading).toHaveText("Step 4 · 1 of 3");
      // Somewhere else in the session, then one of its steps on its own.
      const number = sessionScroll(page).getByRole("button", { name: "Open Step 5" });
      await number.evaluate((node) => node.scrollIntoView({ block: "center" }));
      const line = await sessionScroll(page).evaluate((node) => node.scrollTop);
      expect(line).toBeGreaterThan(0);
      await press(number);
      await expect(stepViewer(page)).toBeVisible();
      expect(await onStep(page)).toBe(STEP[11]);

      // One layer: the step. The session is on the same line.
      await out();
      await expect(stepViewer(page)).toHaveCount(0);
      await expect(session(page)).toBeVisible();
      expect(await sessionScroll(page).evaluate((node) => node.scrollTop)).toBe(line);
      await expect(number).toBeFocused();

      // Again, and "Session 3" goes back to the session it was opened in.
      await press(number);
      await press(link());
      await expect(stepViewer(page)).toHaveCount(0);
      await expect(session(page)).toBeVisible();
      await expect(reading).toHaveText("Step 5 · 2 of 3");

      // The last layer, then the page: the step this began from made way for the one opened in the session.
      await out();
      await expect(session(page)).toHaveCount(0);
      await expect(stepViewer(page)).toHaveCount(0);
      await expect(page).toHaveURL(HERE);
      expect(errors).toEqual([]);
      await ctx.close();
    });
  });
}

for (const size of SIZES) {
  test.describe(size.name, () => {
    test("under each step of a session, its own Comment and Repost", async ({ browser }) => {
      test.setTimeout(150_000);
      const { ctx, page, errors } = await openCommunity(browser, size);
      await openSession(page, size);
      const foot = page.getByTestId("step-foot").first();
      await expect(foot).toHaveText(/^Comment\s*3\s*Repost\s*4$/);
      await expect(page.getByTestId("step-foot").nth(1)).toHaveText(/^Comment\s*Repost\s*1$/);
      const heading = page.locator("#session-viewer-comments-heading");
      const box = page.locator("#session-viewer-comments [data-comment-words]").first();

      // Something typed about the session, then the step's conversation, and scrolling leaves it alone.
      if (size.phone) await page.getByTestId("session-comment").tap();
      await expect(heading).toHaveText("No comments on this session");
      await box.fill("About all of it");
      if (size.phone) await page.goBack();
      await foot.getByRole("button", { name: "Comment on Step 4, 3 comments" }).click();
      await expect(heading).toHaveText("3 comments on Step 4");
      await expect(box).toBeFocused();
      await box.fill("About the engine");
      if (!size.phone) {
        await sessionScroll(page).evaluate((node) => (node.scrollTop = node.scrollHeight));
        await expect(page.getByTestId("session-reading")).toHaveText("Step 6 · 3 of 3");
        await expect(heading).toHaveText("3 comments on Step 4");
      }
      await page.getByRole("button", { name: "Back to the session" }).click();
      await expect(heading).toHaveText("No comments on this session");
      await expect(heading).toBeFocused();
      await expect(box).toHaveValue("About all of it");
      if (size.phone) await page.goBack();
      await expect(heading).toHaveCount(size.phone ? 0 : 1);
      await foot.getByRole("button", { name: /^Comment on Step 4/ }).click();
      await expect(box).toHaveValue("About the engine");

      // Posted to the step: its count is one more, and the box is empty.
      await page.locator("#session-viewer-comments").getByRole("button", { name: "Post", exact: true }).click();
      await expect(heading).toHaveText("4 comments on Step 4");
      await expect(box).toHaveValue("");
      if (size.phone) await page.goBack();
      await expect(foot.getByRole("button", { name: "Comment on Step 4, 4 comments" })).toBeVisible();

      // Repost, for this step.
      await foot.getByRole("button", { name: "Repost Step 4, 4 reposts" }).click();
      const window = repostWindow(page);
      await expect(window.getByTestId("original-step")).toContainText("Write the engine from the rules table");
      await window.getByRole("button", { name: "Repost", exact: true }).click();
      await expect(window).toHaveCount(0);
      await expect(foot.getByRole("button", { name: "Undo repost of Step 4, 5 reposts" })).toBeVisible();
      await expect(session(page)).toBeVisible();
      expect(errors).toEqual([]);
      await ctx.close();
    });
  });
}

const DRAFT = "Payroll engine for a small charity";
const drawer = (page: Page) => page.getByTestId("attach-work-menu");
/** The comments written since the sample's, and what each carries. */
const written = async (community: Community) => {
  const { COMMENTS } = await readSample();
  const made = community.sample.tables.comments.filter((row) => !COMMENTS.some((one) => one.id === row.id));
  return made.map((row) => ({ ...row, work: community.sample.tables.commentWork.filter((one) => one.comment_id === row.id) }));
};
/** Every draft is somebody else's: the database answers none of it. */
const withoutDrafts = async () => {
  const { BUILDS, NODES } = await readSample();
  const posted = BUILDS.filter((build) => build.status !== "draft");
  const ids = new Set(posted.map((build) => build.id));
  return { builds: posted as never[], build_nodes: NODES.filter((node) => ids.has(node.build_id)) as never[] };
};

for (const size of SIZES) {
  test.describe(size.name, () => {
    test("a comment with two pieces, one from a draft, then one with no words, then deleted", async ({ browser }) => {
      test.setTimeout(180_000);
      const community = await openCommunity(browser, size);
      const { ctx, page, errors } = community;
      const { DRAFT_STEP, STEP, payroll, inbox } = await readSample();
      const kitBuild = inbox.build.title;
      await openSession(page, size);
      const box = await stepComments(page);
      await expect(box.getByTestId("draft-stays-private")).toHaveCount(0);
      await box.locator("[data-comment-words]").first().fill("Same order, on payslips.");

      const choices = await openDraft(page, DRAFT, box);
      await tick(choices, "Step 2 · Write the payslip engine");
      // The menu is still there for another: keys, and a finger, move nothing under it.
      for (const key of ["ArrowDown", "ArrowRight", "ArrowUp"]) await page.keyboard.press(key);
      await expect(page.getByTestId("session-reading")).toHaveText("Step 4 · 1 of 3");
      await drawer(page).getByText("Your posted work").click();
      await drawer(page).getByTestId("attach-row").filter({ hasText: kitBuild }).first().click();
      await expect(drawer(page)).toHaveCount(0);

      const chosen = box.getByTestId("own-in-box");
      await expect(chosen).toHaveCount(2);
      await expect(chosen.nth(0)).toContainText(`From your draft ${DRAFT} · Snapshot of 24 Dec`);
      await expect(chosen.nth(0).getByTestId("own-step")).toContainText("In src/payslip.ts, write one pure function");
      await expect(chosen.nth(1)).toContainText(kitBuild);
      await expect(box.getByTestId("draft-stays-private")).toHaveText("Readers get a copy. The rest of your draft stays private.");
      await noSideways(page);
      await page.screenshot({ path: `${OUT}/two-pieces-${size.name}.png` });

      // Kept for the step while the session's conversation is looked at.
      await page.getByRole("button", { name: "Back to the session" }).click();
      await expect(chosen).toHaveCount(0);
      if (size.phone) await page.goBack();
      await page.getByTestId("step-comment").first().click();
      await expect(chosen).toHaveCount(2);

      await box.getByRole("button", { name: "Post", exact: true }).click();
      await expect(box.getByRole("heading", { level: 2 })).toHaveText("4 comments on Step 4");
      const mine = box.getByTestId("comment").filter({ hasText: "Same order, on payslips." });
      await expect(mine.getByTestId("own-work")).toHaveCount(2);
      await expect(mine.getByTestId("own-from").first()).toHaveText(`${DRAFT} · Draft, 24 Dec`);
      const [row] = await written(community);
      expect(row).toMatchObject({ body: "Same order, on payslips.", node_id: STEP[9] });
      expect(row.work.map((one) => [one.position, one.kind, one.node_id])).toEqual([[0, "step", DRAFT_STEP.d1n2], [1, "build", null]]);
      expect(row.work[0].snapshot).toMatchObject({ title: "Write the payslip engine", number: "2" });
      expect(row.work[1].snapshot).toBeNull();
      expect(JSON.stringify(row)).not.toContain(payroll.build.slug);
      expect(JSON.stringify(row)).not.toContain("Lay out the payslip on one A4 page");

      // The copy opens over the viewer, and Escape or Back closes it and nothing else.
      await mine.getByTestId("own-step").evaluate((node) => node.scrollIntoView({ block: "center" }));
      await mine.getByTestId("own-step").getByTestId("number-badge").first().click();
      const copy = page.getByTestId("copy-reader");
      await expect(copy).toContainText("In src/payslip.ts, write one pure function");
      await expect.poll(() => copy.evaluate((node) => node.contains(document.elementFromPoint(200, 300)))).toBe(true);
      if (size.phone) await page.goBack();
      else await page.keyboard.press("Escape");
      await expect(copy).toHaveCount(0);
      await expect(mine).toBeVisible();

      // Work, and no words.
      const again = await openDraft(page, DRAFT, box);
      await tick(again, "Session 2 · The engine");
      await closeMenu(page, size);
      await box.getByRole("button", { name: "Post", exact: true }).click();
      await expect(box.getByRole("heading", { level: 2 })).toHaveText("5 comments on Step 4");
      const [, bare] = await written(community);
      expect(bare).toMatchObject({ body: "" });
      expect(bare.work.map((one) => one.kind)).toEqual(["session"]);

      // Deleted, the copy goes with it.
      await mine.getByRole("button", { name: "Delete" }).click();
      await page.getByRole("button", { name: "Delete comment" }).click();
      await expect(mine).toHaveCount(0);
      expect((await written(community)).map((one) => one.id)).toEqual([bare.id]);
      expect(community.sample.tables.commentWork.some((one) => one.comment_id === row.id)).toBe(false);
      expect(errors).toEqual([]);
      await ctx.close();
    });
  });
}

test("a key in a draft's step stops the comment, says so under it, and keeps the words and the piece", async ({ browser }) => {
  test.setTimeout(120_000);
  const { NODES, DRAFT_STEP } = await readSample();
  const nodes = structuredClone(NODES) as { id: string; payload: Record<string, unknown> }[];
  const secret = "the-secret-in-the-step";
  nodes.find((node) => node.id === DRAFT_STEP.d1n2)!.payload.text = `Use this key: ${secret}`;
  const community = await openCommunity(browser, DESKTOP, { seed: { build_nodes: nodes as never[] }, functions: { "check-post": (body) => (JSON.stringify(body).includes(secret) ? { ok: false, found: [{ message: "An Anthropic key in the attached step" }], unchecked: [] } : { ok: true, found: [], unchecked: [] }) } });
  const { ctx, page } = community;
  await openSession(page, DESKTOP);
  const box = await stepComments(page);
  await box.locator("[data-comment-words]").first().fill("Like this.");
  await tick(await openDraft(page, DRAFT, box), "Step 2 · Write the payslip engine");
  await closeMenu(page, DESKTOP);
  await box.getByRole("button", { name: "Post", exact: true }).click();
  await expect(box.getByTestId("comment-refused")).toHaveText("Your comment hasn't been shared. We found:\nAn Anthropic key in the attached step.");
  await expect(box.locator("[data-comment-words]").first()).toHaveValue("Like this.");
  await expect(box.getByTestId("own-in-box")).toHaveCount(1);
  expect(await written(community)).toEqual([]);
  await ctx.close();
});

for (const [who, reader] of [["another person", undefined], ["nobody signed in", null]] as const) {
  test(`${who} reads a draft's piece on a comment from its copy, and nothing the page asked for holds any more of the draft`, async ({ browser }) => {
    test.setTimeout(120_000);
    const { ctx, page, sent, errors } = await openCommunity(browser, DESKTOP, { reader, seed: await withoutDrafts() });
    const { checks } = await readSample();
    await openSession(page, DESKTOP);
    const box = await stepComments(page);
    const own = box.getByTestId("comment-own");
    await expect(own.getByTestId("own-from")).toHaveText("Estate planning desk checks · Draft, 15 Dec");
    await expect(own.locator("a")).toHaveCount(0);
    await expect(box.getByRole("button", { name: "Attach work" })).toHaveCount(reader === null ? 0 : 1);
    await own.getByTestId("number-badge").first().click();
    await expect(page.getByTestId("copy-reader")).toContainText("Put the 30 cases our planners worked by hand in checks/cases.csv.");
    await expect(page.getByTestId("copy-reader").locator("a")).toHaveCount(0);
    await page.waitForTimeout(500);
    const all = sent.map((one) => one.answer).join("\n");
    expect(all).toContain("Put the 30 cases");
    for (const private_ of [checks.build.slug, "Write down how the desk works a case", "Turn the method into a checklist", "The desk's rules"]) expect(all, private_).not.toContain(private_);
    expect(sent.filter((one) => /\/build_nodes/.test(one.url) && one.url.includes(checks.build.id)).map((one) => one.url)).toEqual([]);
    expect(errors).toEqual([]);
    await ctx.close();
  });
}

test("where the comments' table for work isn't there, they read as they did and nothing is offered", async ({ browser }) => {
  test.setTimeout(120_000);
  const { ctx, page, errors } = await openCommunity(browser, DESKTOP);
  await page.route(/\/rest\/v1\/build_comments\?.*build_comment_work/, (route) => route.fulfill({ status: 400, contentType: "application/json", body: JSON.stringify({ code: "PGRST200", message: "Could not find a relationship" }) }));
  await openSession(page, DESKTOP);
  const box = await stepComments(page);
  await expect(box.getByTestId("comment")).toHaveCount(3);
  await expect(box.getByRole("button", { name: "Attach work" })).toHaveCount(0);
  await expect(box.getByTestId("comment-own")).toHaveCount(0);
  expect(errors).toEqual([]);
  await ctx.close();
});

for (const size of SIZES) {
  test.describe(size.name, () => {
    test("every comment box on a build has Attach work: the build's, the step viewer's and the picture viewer's", async ({ browser }) => {
      test.setTimeout(180_000);
      const community = await openCommunity(browser, size);
      const { ctx, page, errors } = community;
      // The build's own comments: beside the outputs, and not beside a quote.
      await page.goto("/b2/iht-desk-calculator#comments", { waitUntil: "load" });
      const composer = page.getByTestId("comments-composer");
      await expect(composer.getByTestId("work-attach")).toBeVisible({ timeout: 60_000 });
      await tick(await openDraft(page, DRAFT, composer), "Step 2 · Write the payslip engine");
      if (size.phone) await page.goBack();
      else await page.keyboard.press("Escape");
      await expect(drawer(page)).toHaveCount(0);
      await expect(composer.getByTestId("own-step")).toBeVisible();
      await expect(composer.getByTestId("work-attach")).toHaveCount(0);
      await composer.evaluate((node) => node.scrollIntoView({ block: "center" }));
      await noSideways(page);
      await page.screenshot({ path: `${OUT}/build-comments-${size.name}.png` });
      await composer.getByRole("button", { name: "Post", exact: true }).click();
      await expect(composer.getByTestId("own-in-box")).toHaveCount(0);
      expect(await written(community)).toHaveLength(1);

      // The step viewer's: the panel's, or the one at a phone's foot.
      await openStep(page);
      const says = stepSays(page, size);
      await tick(await openDraft(page, DRAFT, says), "Step 2 · Write the payslip engine");
      const { STEP } = await readSample();
      for (const key of ["ArrowDown", "ArrowRight", "ArrowUp"]) await page.keyboard.press(key);
      expect(await onStep(page)).toBe(STEP[9]);
      if (size.phone) await page.goBack();
      else await page.keyboard.press("Escape");
      await expect(drawer(page)).toHaveCount(0);
      await expect(stepViewer(page)).toBeVisible();
      await expect(says.getByTestId("own-step")).toBeVisible();
      await page.screenshot({ path: `${OUT}/step-attached-${size.name}.png` });
      await says.getByRole("button", { name: "Post", exact: true }).click();
      await expect(says.getByTestId("own-in-box")).toHaveCount(0);
      const made = await written(community);
      expect(made).toHaveLength(2);
      expect(made[1]).toMatchObject({ node_id: STEP[9], body: "" });

      // The picture viewer's, over the post's pictures: the comment is the build's.
      await page.goto("/b2/iht-desk-calculator", { waitUntil: "load" });
      const picture = page.getByTestId("media-viewer");
      await expect(async () => {
        if (!(await picture.isVisible())) await page.locator("[data-open-viewer]").first().click({ timeout: 2_000 });
        await expect(picture).toBeVisible({ timeout: 4_000 });
      }).toPass({ timeout: 40_000 });
      const beside = picture.locator(size.phone ? "section[data-viewer-index]:not([inert])" : "[data-viewer-panel]");
      await tick(await openDraft(page, DRAFT, beside), "Session 2 · The engine");
      if (size.phone) await page.goBack();
      else await page.keyboard.press("Escape");
      await expect(drawer(page)).toHaveCount(0);
      await expect(beside.getByTestId("own-session")).toBeVisible();
      await page.screenshot({ path: `${OUT}/picture-attached-${size.name}.png` });
      await beside.getByRole("button", { name: "Post", exact: true }).click();
      await expect(beside.getByTestId("own-in-box")).toHaveCount(0);
      expect((await written(community))[2]).toMatchObject({ node_id: null, body: "" });
      expect(errors).toEqual([]);
      await ctx.close();
    });
  });
}

const WIDTHS = [
  { ...DESKTOP, label: "1440" },
  { ...DESKTOP, width: 1180, label: "1180" },
  { ...DESKTOP, width: 900, label: "900" },
  { ...PHONE, label: "390" },
];
for (const [name, scene] of [
  ["step", "20-step-viewer"],
  ["session", "23-session-step-comments"],
] as const) {
  for (const theme of ["dusk", "noon"] as const) {
    for (const size of WIDTHS) {
      test(`the picture ${name}, ${size.label}, ${theme}`, async ({ browser }) => {
        test.setTimeout(120_000);
        const community = await openCommunity(browser, size, { theme, scale: 2, ...(await SCENES[scene].start?.()) });
        const { ctx, page, errors } = community;
        await SCENES[scene].go(page, community, size);
        await page.waitForTimeout(500);
        await noSideways(page);
        await page.screenshot({ path: `${OUT}/${name}-${size.label}-${theme}.png` });
        expect(errors).toEqual([]);
        await ctx.close();
      });
    }
  }
}
