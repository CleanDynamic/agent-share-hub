// RP-05: work of one's own in a repost and in a reply, on the site itself, on the sample community (shared.ts). The menu, the pieces in the
// box, the tiles readers see, a copy opened, and that nobody reads a draft through any of it. Its pictures go to design/audits/rp/rp-05/.
//
// The sample database has no policies, so where a draft must answer nothing (another person, nobody signed in) it is taken out of the seed:
// what the page can still show is only what the post itself carries.
import { expect, test, type Locator, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";

import { readSample } from "./sample";
import { SCENES, closeMenu, openCopy, openDraft, replyBox, thread, tick } from "./scenes";
import { DESKTOP, PHONE, SIZES, card, noSideways, openCommunity, openFollowing, pressRepost, repostWindow, said, send, sizeOf, words, type Community, type Size } from "./shared";

const OUT = "design/audits/rp/rp-05";
test.beforeAll(() => mkdirSync(OUT, { recursive: true }));

const PAYROLL = "Payroll engine for a small charity";
const WROTE = "Trying Amara's order on our payroll.";
const mine = async ({ sample }: Community) => {
  const { KIT, POSTS } = await readSample();
  const before = new Set(POSTS.map((post) => post.id));
  return sample.tables.posts.filter((post) => post.author_id === KIT.id && !before.has(post.id));
};
const pieces = ({ sample }: Community, postId: string) => sample.tables.attachments.filter((row) => row.post_id === postId).sort((a, b) => a.position - b.position);
/** The repost window over the step Tom passed on, with words in it. */
const openOnStep = async (page: Page, wrote = WROTE) => {
  await openFollowing(page);
  await pressRepost(page.locator('[data-testid="reposted-piece"][data-piece="step"]').first());
  await expect(repostWindow(page).getByTestId("original-step")).toBeVisible();
  if (wrote) await words(page).fill(wrote);
};
const attach = async (page: Page, size: Size, ...names: string[]) => {
  const choices = await openDraft(page);
  for (const name of names) await tick(choices, name);
  await closeMenu(page, size);
};
const middle = (node: Locator) => node.evaluate((one) => one.scrollIntoView({ block: "center" }));
/** Every draft is somebody else's: the database answers none of it. */
const withoutDrafts = async () => {
  const { BUILDS, NODES } = await readSample();
  const posted = BUILDS.filter((build) => build.status !== "draft");
  const ids = new Set(posted.map((build) => build.id));
  return { builds: posted as never[], build_nodes: NODES.filter((node) => ids.has(node.build_id)) as never[] };
};

test.describe("in the box", () => {
  for (const size of SIZES) {
    test(`a draft opens into sessions, steps and tiles; each piece shows as readers will see it, and posts as a copy, ${size.name}`, async ({ browser }) => {
      test.setTimeout(120_000);
      const community = await openCommunity(browser, size);
      const { ctx, page, errors } = community;
      const { DRAFT_SESSION, DRAFT_STEP, STEP, payroll } = await readSample();
      await openOnStep(page);
      await expect(page.getByTestId("draft-stays-private")).toHaveCount(0);

      const choices = await openDraft(page);
      await expect(choices.getByRole("checkbox")).toHaveCount(10);
      for (const name of ["Session 2 · The engine", "Step 2 · Write the payslip engine", "Step 2.1 · Name every figure with its tax year"]) await tick(choices, name);
      await expect(choices.getByRole("checkbox", { checked: true })).toHaveCount(3);
      // The menu scrolls to its end, over a window that doesn't.
      const last = page.getByTestId("attach-work-menu").getByText("Paste a work link");
      await last.scrollIntoViewIfNeeded();
      await expect(last).toBeInViewport();
      // Out of the menu, and the window is still there.
      await closeMenu(page, size);
      await expect(repostWindow(page)).toBeVisible();

      const box = repostWindow(page).getByTestId("own-in-box");
      await expect(box).toHaveCount(3);
      await expect(box.nth(0)).toContainText(`From your draft ${PAYROLL} · Snapshot of 24 Dec`);
      await expect(box.nth(0).getByTestId("own-session")).toContainText(/Session 2.*The engine.*2 steps.*2.*Write the payslip engine.*3.*Check it against 24 real payslips/s);
      await expect(box.nth(1).getByTestId("own-step")).toContainText("In src/payslip.ts, write one pure function");
      await expect(box.nth(2).getByTestId("own-step")).toContainText("PERSONAL_ALLOWANCE_2026_27");
      await expect(page.getByTestId("draft-stays-private")).toHaveText("Readers get a copy. The rest of your draft stays private.");
      await expect(box.getByRole("button", { name: /^Remove / })).toHaveCount(3);
      await noSideways(page);

      // Its remove button is named for it.
      await repostWindow(page).getByRole("button", { name: "Remove Step 2 · Write the payslip engine" }).click();
      await expect(box).toHaveCount(2);

      await send(page).click();
      await said(page, "Posted");
      const own = card(page, "Kit Ward");
      await expect(own.getByTestId("card-own")).toHaveCount(2);
      await expect(own.getByTestId("own-from")).toHaveText([`${PAYROLL} · Draft, 24 Dec`, `${PAYROLL} · Draft, 24 Dec`]);
      await expect(own.getByTestId("card-own").getByRole("link")).toHaveCount(0);
      const [post] = await mine(community);
      const kept = pieces(community, post.id);
      expect(kept.map((row) => [row.role, row.kind, row.node_id, row.session_key])).toEqual([
        ["original", "step", STEP[11], null],
        ["own", "session", null, DRAFT_SESSION.d1s2],
        ["own", "step", DRAFT_STEP.d1n21, null],
      ]);
      expect(kept[1].snapshot).toMatchObject({ title: "The engine", number: 2 });
      expect(kept[2].snapshot).toMatchObject({ title: "Name every figure with its tax year", number: "2.1" });
      // The draft's address goes nowhere, and neither does the rest of it.
      expect(JSON.stringify(kept)).not.toContain(payroll.build.slug);
      expect(JSON.stringify(kept)).not.toContain("Lay out the payslip on one A4 page");

      // Undo: the words and the work are back in the window.
      await page.getByRole("button", { name: "Undo", exact: true }).click();
      await expect(words(page)).toHaveValue(WROTE);
      await expect(box).toHaveCount(2);
      expect(await mine(community)).toHaveLength(0);
      expect(errors).toEqual([]);
      await ctx.close();
    });
  }

  test("by keyboard: the menu, a tick, out of it, and a piece with no words is a post", async ({ browser }) => {
    test.setTimeout(120_000);
    const community = await openCommunity(browser, DESKTOP);
    const { ctx, page } = community;
    await openOnStep(page, "");
    await page.getByTestId("repost-attach").focus();
    await page.keyboard.press("Enter");
    const menu = page.getByTestId("attach-work-menu");
    await expect(menu).toBeVisible();
    // The menu is the only thing Tab goes through while it is open.
    const to = async (at: Locator) => {
      for (let i = 0; i < 40 && !(await at.evaluate((node) => node === document.activeElement || node.contains(document.activeElement))); i++) await page.keyboard.press("Tab");
      await expect(at).toBeFocused();
    };
    await to(menu.getByRole("button", { name: /^Your drafts/ }));
    await page.keyboard.press("Enter");
    await to(menu.getByRole("button", { name: new RegExp(`^${PAYROLL}`) }));
    await page.keyboard.press("Enter");
    const step = menu.getByRole("checkbox", { name: "Step 2 · Write the payslip engine" });
    await to(step);
    await page.keyboard.press("Space");
    await expect(step).toBeChecked();
    // Escape is the menu's, then the window's, which asks: work is kept as words are.
    await page.keyboard.press("Escape");
    await expect(menu).toHaveCount(0);
    await expect(page.getByTestId("repost-attach")).toBeFocused();
    await expect(repostWindow(page).getByTestId("own-step")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("alertdialog", { name: "Keep these words?" })).toBeVisible();
    await page.keyboard.press("Escape");
    await send(page).focus();
    await page.keyboard.press("Enter");
    await said(page, "Posted");
    const [post] = await mine(community);
    expect(post).toMatchObject({ is_repost: true, body: "" });
    expect(pieces(community, post.id).map((row) => row.role)).toEqual(["original", "own"]);
    await ctx.close();
  });

  test("a key inside a draft's step stops it, in the check's own words, and nothing is posted", async ({ browser }) => {
    test.setTimeout(120_000);
    const { NODES, DRAFT_STEP } = await readSample();
    const nodes = structuredClone(NODES) as { id: string; payload: Record<string, unknown> }[];
    const secret = "the-secret-in-the-step";
    nodes.find((node) => node.id === DRAFT_STEP.d1n2)!.payload.text = `Use this key: ${secret}`;
    const checked: string[] = [];
    const community = await openCommunity(browser, PHONE, { seed: { build_nodes: nodes as never[] }, functions: { "check-post": (body) => (checked.push(JSON.stringify(body)), JSON.stringify(body).includes(secret) ? { ok: false, found: [{ message: "An Anthropic key in Step 2" }], unchecked: [] } : { ok: true, found: [], unchecked: [] }) } });
    const { ctx, page } = community;
    await openOnStep(page);
    await attach(page, PHONE, "Step 2 · Write the payslip engine");
    await send(page).click();
    await expect(page.getByTestId("repost-notice")).toHaveText("Your post hasn't been shared. We found:\nAn Anthropic key in Step 2.");
    expect(checked.some((body) => body.includes(secret))).toBe(true);
    // The words and the piece are where they were.
    await expect(words(page)).toHaveValue(WROTE);
    await expect(repostWindow(page).getByTestId("own-step")).toHaveCount(1);
    expect(await mine(community)).toHaveLength(0);
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${OUT}/key-in-a-step-phone.jpg`, type: "jpeg", quality: 80 });
    await ctx.close();
  });

  test("a session of 40 long steps says what is kept, in the box, on the card and opened", async ({ browser }) => {
    test.setTimeout(120_000);
    const { NODES, payroll, DRAFT_SESSION } = await readSample();
    const first = NODES.find((node) => node.build_id === payroll.build.id)!;
    const long = Array.from({ length: 40 }, (_, i) => ({ ...first, id: `b3000000-0000-4000-8000-${String(i).padStart(12, "0")}`, position: i + 100, title: `Case ${i + 1}`, payload: { ...(first.payload as object), text: `Case ${i + 1}. `.padEnd(9_000, "Read each figure by name. "), session: DRAFT_SESSION.d1s4 } }));
    const community = await openCommunity(browser, DESKTOP, { seed: { build_nodes: [...NODES.filter((node) => (node.payload as { session?: string })?.session !== DRAFT_SESSION.d1s4), ...long] as never[] } });
    const { ctx, page, errors } = community;
    await openOnStep(page);
    await attach(page, DESKTOP, "Session 4 · The payslip page");
    const kept = /^Too long to copy whole\. This keeps the words of the first \d+ of its 40 prompts\.$/;
    await expect(repostWindow(page).getByTestId("own-session")).toContainText("Too long to copy whole.");
    await send(page).click();
    await said(page, "Posted");
    const session = card(page, "Kit Ward").getByTestId("own-session");
    await expect(session.getByText("Too long to copy whole.", { exact: false })).toHaveText(kept);
    const [post] = await mine(community);
    const size = new TextEncoder().encode(JSON.stringify(pieces(community, post.id)[1].snapshot)).length;
    expect(size).toBeLessThan(262_144);
    await session.getByRole("button", { name: /The payslip page/ }).click();
    await expect(page.getByTestId("copy-kept")).toHaveText(kept);
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${OUT}/too-long-desktop.jpg`, type: "jpeg", quality: 80 });
    expect(errors).toEqual([]);
    await ctx.close();
  });

  for (const size of SIZES) {
    test(`a reply carries it the same way, ${size.name}`, async ({ browser }) => {
      test.setTimeout(120_000);
      const { ctx, page, errors } = await openCommunity(browser, size);
      const { DRAFT_STEP, payroll } = await readSample();
      await thread(page);
      await replyBox(page).fill("Same order, on payslips.");
      const choices = await openDraft(page);
      await tick(choices, "Step 2 · Write the payslip engine");
      if (size.phone) await page.getByRole("button", { name: "Close Attach work" }).click();
      else await page.keyboard.press("Escape");
      const box = page.getByTestId("own-in-box");
      await expect(box).toContainText(`From your draft ${PAYROLL} · Snapshot of 24 Dec`);
      await expect(page.getByTestId("draft-stays-private")).toBeVisible();
      const sending = page.waitForRequest((request) => /\/rpc\/create_post/.test(request.url()) && request.method() === "POST");
      await page.locator("#reply-box").getByRole("button", { name: "Reply", exact: true }).click();
      const sent = JSON.stringify((await sending).postDataJSON());
      expect(sent).toContain(DRAFT_STEP.d1n2);
      expect(sent).toContain("In src/payslip.ts, write one pure function");
      expect(sent).not.toContain(payroll.build.slug);
      // In the thread at once, as its readers will have it.
      const reply = page.getByTestId("own-work").filter({ hasText: "Write the payslip engine" });
      await expect(reply.getByTestId("own-from")).toHaveText(`${PAYROLL} · Draft, 24 Dec`);
      expect(errors).toEqual([]);
      await ctx.close();
    });
  }
});

test.describe("nobody reads a draft through a copy", () => {
  for (const [who, reader] of [["another person", undefined], ["nobody signed in", null]] as const) {
    test(`${who}: the copy shows, and nothing the page asked for holds any more of the draft`, async ({ browser }) => {
      test.setTimeout(120_000);
      const community = await openCommunity(browser, DESKTOP, { reader, seed: await withoutDrafts() });
      const { ctx, page, sent, errors } = community;
      const { checks } = await readSample();
      await openCopy(page);
      const open = page.getByTestId("copy-reader");
      await expect(open).toContainText("Put the 30 cases our planners worked by hand in checks/cases.csv.");
      await expect(open).toContainText("For each case that differs, say which rule you think is wrong");
      await page.waitForTimeout(500);
      const all = sent.map((one) => one.answer).join("\n");
      expect(all).toContain("Put the 30 cases");
      for (const private_ of [checks.build.slug, "Write down how the desk works a case", "Turn the method into a checklist", "The desk's rules"]) expect(all, private_).not.toContain(private_);
      // It never asks for the draft's steps, whatever the database would say.
      expect(sent.filter((one) => /\/build_nodes/.test(one.url) && one.url.includes(checks.build.id)).map((one) => one.url)).toEqual([]);
      // The build is asked whether it is posted, by id with the page's others, and nothing comes back.
      expect(sent.filter((one) => /\/builds\?/.test(one.url) && one.answer.includes(checks.build.id)).map((one) => one.url)).toEqual([]);
      await expect(open.locator("a")).toHaveCount(0);

      // The draft's own address opens nothing.
      sent.length = 0;
      await page.goto(`/b2/${checks.build.slug}`, { waitUntil: "load" });
      await expect(page.getByTestId("build-steps")).toHaveCount(0);
      await page.waitForTimeout(1_500);
      await expect(page.locator("body")).not.toContainText("Worked cases");
      expect(sent.map((one) => one.answer).join("\n")).not.toContain("Put the 30 cases");
      expect(errors).toEqual([]);
      await ctx.close();
    });
  }

  test("editing the draft, posting it, then deleting it, leaves the copy as it was", async ({ browser }) => {
    test.setTimeout(150_000);
    const community = await openCommunity(browser, DESKTOP);
    const { ctx, page, db, sample, errors } = community;
    const { DRAFT_STEP, checks } = await readSample();
    const nodes = () => db.tables.get("build_nodes") as unknown as { id: string; title: string; payload: Record<string, unknown> }[];
    const copy = page.getByTestId("own-work").filter({ hasText: "Worked cases" });
    const read = async () => {
      await thread(page);
      await expect(copy.getByTestId("own-session")).toContainText("Keep the worked cases out of the engine's sight");
      await expect(copy).not.toContainText("Rewritten");
    };
    await read();
    await expect(copy.getByTestId("own-from")).toHaveText("Estate planning desk checks · Draft, 24 Dec");

    // Edited.
    const edited = nodes().map((node) => (node.id === DRAFT_STEP.x1n1 ? { ...node, title: "Rewritten", payload: { ...node.payload, text: "Rewritten." } } : node));
    db.tables.set("build_nodes", edited as never[]);
    await read();
    await expect(copy.getByRole("link")).toHaveCount(0);

    // Posted: its title opens it, "Draft" goes, and the copy stays.
    const builds = db.tables.get("builds") as unknown as Record<string, unknown>[];
    db.tables.set("builds", builds.map((build) => (build.id === checks.build.id ? { ...build, status: "published", slug: "estate-checks", published_at: checks.build.updated_at } : build)));
    await read();
    await expect(copy.getByTestId("own-from")).toHaveText("Estate planning desk checks");
    await expect(copy.getByRole("link")).toHaveAttribute("href", "/b2/estate-checks");
    await middle(copy);
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${OUT}/posted-since-desktop.jpg`, type: "jpeg", quality: 80 });

    // Deleted: the database takes the ids from the row and leaves the copy (RP-02).
    db.tables.set("builds", builds.filter((build) => build.id !== checks.build.id));
    db.tables.set("build_nodes", nodes().filter((node) => (node as unknown as { build_id: string }).build_id !== checks.build.id) as never[]);
    for (const row of sample.tables.attachments) if (row.build_id === checks.build.id) Object.assign(row, { build_id: null, session_key: null });
    await read();
    await expect(copy.getByTestId("own-from")).toHaveText("Estate planning desk checks · Draft, 24 Dec");
    await copy.getByRole("button", { name: /Worked cases/ }).click();
    await expect(page.getByTestId("copy-reader")).toContainText("Put the 30 cases our planners worked by hand");
    expect(errors).toEqual([]);
    await ctx.close();
  });
});

test.describe("a copy opened", () => {
  test("by keyboard: at the step that was pressed, copied, added to a draft with Priya's name on it, and back where it was", async ({ browser }) => {
    test.setTimeout(120_000);
    const community = await openCommunity(browser, DESKTOP);
    const { ctx, page, db, errors } = community;
    const { DRAFT_SESSION, PRIYA, rota } = await readSample();
    await thread(page);
    const step = page.getByTestId("own-session").getByRole("button", { name: /Explain each difference before fixing it/ });
    await step.focus();
    await page.keyboard.press("Enter");
    const open = page.getByTestId("copy-reader");
    await expect(open.getByRole("heading", { name: "Session 2" })).toBeVisible();
    await expect(open.getByRole("button", { name: "Close" })).toBeFocused();
    await expect(open.getByRole("group", { name: /^Step 4/ })).toBeInViewport();
    // It is part of the post it is in: no address, nothing that needs a posted build.
    await expect(page).toHaveURL(/\/openbuilds\/topics\/[^#?]+$/);
    await expect(open.getByRole("button", { name: /rebuild|comment|repost|suggest|save/i })).toHaveCount(0);

    await open.getByRole("button", { name: "Add to a draft" }).focus();
    await page.keyboard.press("Enter");
    await page.getByRole("menuitem", { name: "Rota planner" }).click();
    await said(page, "Added to Rota planner");
    await expect.poll(() => JSON.stringify(db.writes)).toContain("Put the 30 cases our planners worked by hand");
    const wrote = JSON.stringify(db.writes);
    expect(wrote).toContain(rota.build.id);
    expect(wrote).toContain(PRIYA.id);
    expect(wrote).toContain(DRAFT_SESSION.x1s1);

    await page.keyboard.press("Escape");
    await expect(open).toHaveCount(0);
    await expect(step).toBeFocused();
    expect(errors).toEqual([]);
    await ctx.close();
  });

  test("by touch: from its title, scrolled to its end, and closed", async ({ browser }) => {
    test.setTimeout(120_000);
    const { ctx, page, errors } = await openCommunity(browser, PHONE, { touch: true });
    await thread(page);
    const title = page.getByTestId("own-session").getByRole("button", { name: /Worked cases/ });
    await middle(title);
    await title.tap();
    const open = page.getByTestId("copy-reader");
    await expect(open.getByRole("group", { name: /^Step 3/ })).toBeInViewport();
    await noSideways(page);
    await open.getByRole("button", { name: "Add to a draft" }).scrollIntoViewIfNeeded();
    for (const name of ["Close", "Copy", "Add to a draft"]) {
      const box = await open.getByRole("button", { name, exact: true }).boundingBox();
      expect(Math.round(box!.height), name).toBeGreaterThanOrEqual(44);
    }
    await open.getByRole("button", { name: "Close" }).tap();
    await expect(open).toHaveCount(0);
    expect(errors).toEqual([]);
    await ctx.close();
  });

  test("the post's Repost passes on the whole post, its work with it", async ({ browser }) => {
    test.setTimeout(150_000);
    const { POSTS, POST, ATTACHMENTS } = await readSample();
    // Priya's words over Step 4, with a session from Priya's draft under them.
    const session = ATTACHMENTS.find((row) => row.post_id === POST.replySession)!;
    const attachments = [...ATTACHMENTS, { ...session, post_id: POST.priyaOnStep, position: 1 }];
    const community = await openCommunity(browser, DESKTOP, { seed: await withoutDrafts(), start: { posts: [...POSTS], attachments } });
    const { ctx, page, errors } = community;
    await openFollowing(page);
    const priya = card(page, "Priya Shah").first();
    await expect(priya.getByTestId("card-own")).toHaveCount(1);
    await expect(priya.getByTestId("card-own").locator('[data-engagement-action="repost"]')).toHaveCount(0);
    await pressRepost(priya);
    await expect(page.getByTestId("repost-what")).toHaveAccessibleName("What to repost: Their post");
    await expect(repostWindow(page).getByTestId("words-card").getByTestId("own-session")).toBeVisible();
    await send(page).click();
    await said(page, "Reposted");
    const kept = community.sample.tables.reposts.filter((row) => row.post_id === POST.priyaOnStep && !row.undone_at);
    expect(kept.map((row) => [row.target_kind, row.node_id, row.build_id])).toContainEqual(["post", null, null]);
    // Read again: a line over the whole card, with the work still in it.
    await openFollowing(page);
    const mineOver = page.locator('[data-testid="repost-line"]', { hasText: /^You/ }).first();
    await expect(mineOver).toBeVisible();
    await expect(card(page, "Priya Shah").first().getByTestId("card-own")).toHaveCount(1);
    expect(errors).toEqual([]);
    await ctx.close();
  });
});

/* The pictures: 11 (one post, RP-06 adds the second), 12, 17, 18 and a card with work on it, at every width and in both themes. */
for (const width of [1440, 1180, 900, 390]) {
  for (const theme of ["dusk", "noon"] as const) {
    test(`pictures at ${width}, ${theme}`, async ({ browser }) => {
      test.setTimeout(150_000);
      const size = sizeOf(width);
      const start = await SCENES["12-attach-menu"].start!();
      const community = await openCommunity(browser, size, { theme, scale: 2, ...start });
      const { ctx, page, errors } = community;
      const shot = async (name: string) => {
        await page.waitForTimeout(400);
        await noSideways(page);
        await page.screenshot({ path: `${OUT}/${width}-${theme}-${name}.jpg`, type: "jpeg", quality: 80 });
      };
      await SCENES["12-attach-menu"].go(page, community, size);
      await shot("12-attach-menu");
      await tick(page.getByTestId("attach-work-menu"), "Session 2 · The engine");
      await closeMenu(page, size);
      await middle(repostWindow(page).getByTestId("own-step"));
      await shot("11-window");
      await send(page).click();
      await said(page, "Posted");
      await middle(card(page, "Kit Ward").getByTestId("own-step"));
      await shot("card");
      await SCENES["17-reply-with-draft-step"].go(page, community, size);
      await shot("17-reply");
      await openCopy(page);
      await shot("18-copy-open");
      expect(errors).toEqual([]);
      await ctx.close();
    });
  }
}
