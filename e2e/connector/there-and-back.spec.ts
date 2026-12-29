// RE-18 Part 2: from Amara's project to Priya's version and back, walked on the real pages. What each person could read, and what each AI
// was told, is supabase/tests/local/re18-record.ts's recording of the real connector over the real SQL with four people, in
// fixtures/there-and-back.json; every request is answered in memory (e2e/a11y/fakeDb.ts), and nothing reaches the live project.
// Hypothetical data only. With SHOTS=1 each view is kept in test-results/there-and-back/.
import fs from "node:fs";
import { expect, test, type Page } from "@playwright/test";

import { signIn } from "../pagestate/network";
import { account, clipboard, open, seed, type Shown } from "../your-ai/support";

type Row = Record<string, unknown>;
type Rows = Record<string, Row[]>;
const read = (path: string) => JSON.parse(fs.readFileSync(new URL(path, import.meta.url), "utf8"));
/* eslint-disable-next-line @typescript-eslint/no-explicit-any -- the recording, as the recorder wrote it */
const recorded = read("./fixtures/there-and-back.json") as Record<string, any>;
const { rows: made } = read("./fixtures/from-output/invoice-tool/recorded.json") as { rows: Rows };
const { people, states, told, tries, making_id: MAKING, version_id: VERSION, build_id: BUILD } = recorded;
const SLUG = "invoice-desk";
const TITLE = "Invoice desk";
/** A whole page load from the dev server, with other walks beside it. */
const LOADED = { timeout: 45_000 };

const profiles: Row[] = Object.entries(people as Record<string, string>).map(([name, id]) => ({ id, username: name, display_name: `${name[0].toUpperCase()}${name.slice(1)}`, avatar_url: null, avatar: null }));
/** Amara's build as she posted it, and the four people. */
const world = (): Rows => ({
  ...structuredClone(made), node_types: seed().node_types as Row[], profiles: structuredClone(profiles), build_media: [],
  builds: [{ ...structuredClone(made.builds[0]), creator_id: people.amara, slug: SLUG, cover_media_id: null, status: "published", published_at: "2026-12-20T10:00:00Z" }],
});
/** What the account's own functions answered at that scene. */
const answers = (scene: { list: unknown; state: unknown; copies?: Row[] }) => ({
  list_makings: scene.list, making_state: scene.state, making_step_copies: ({ _at }: Row) => (scene.copies ?? []).filter((copy) => (_at as number[]).includes(Number(copy.at))), set_making: () => (scene.list as { items: Row[] }).items[0],
});
const shot = async (page: Page, name: string) => {
  if (!process.env.SHOTS) return;
  await page.waitForTimeout(400);
  await page.screenshot({ path: `test-results/there-and-back/${name}.png` });
};
/** What the page asked the database to do that anyone else would see. */
const published = (shown: Shown) => (shown.db.tables.get("builds") ?? []).filter((row) => row.status === "published").map((row) => row.id);

test("at every point nothing was posted by a connector, and a direct try was refused", () => {
  expect([...new Set((tries as Row[]).map((one) => one.scene))]).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  for (const scene of [1, 2, 3, 4, 5, 6, 7, 8, 9]) {
    const tried = (tries as Row[]).filter((one) => one.scene === scene).map((one) => one.tried);
    expect(tried).toEqual(expect.arrayContaining(["a posted build", "a post", "a comment on the build"]));
  }
  // The database's own answer: refused, or nothing it could touch. A Check has an answer of its own.
  expect([...new Set((tries as Row[]).map((one) => one.refused))].sort()).toEqual(["42501", "BGCHK", "no rows"]);
  expect((tries as Row[]).filter((one) => /^(a post|a posted build|a comment on the build|his suggestion, sent|a suggestion, used)$/.test(String(one.tried))).every((one) => one.refused === "42501")).toBe(true);
});

test("2 Priya presses Make this with my AI, and her AI asks what should change", async ({ browser }) => {
  const shown = await open(browser, { rows: world(), signedIn: true, as: people.priya, rpcs: { list_makings: { items: [], hidden: 0 } }, path: `/b2/${SLUG}` });
  const { page, errors } = shown;
  await page.getByRole("button", { name: "Make this with my AI" }).click();
  await shot(page, "2-menu");
  await page.getByRole("menuitem", { name: /Follow on this page/ }).waitFor();
  await page.getByRole("menuitem", { name: /^Copy/ }).click();
  await expect.poll(() => clipboard(page)).toContain(`https://openbuilds.ai/b2/${SLUG}`);
  // The address she copied is the one her AI was given, and its first questions are hers to answer.
  expect(told.starts).toContain(`"${TITLE}" by @amara on OpenBuilds.ai, https://openbuilds.ai/b2/${SLUG}`);
  expect(told.starts).toMatch(/## Ask the person, all together\n\n- What should be different in theirs\./);
  expect(errors).toEqual([]);
  await shown.close();
});

test("3 it stops at the Check that isn't as expected, and the step that solves it is first", () => {
  expect(told.not_as_expected).toContain("openbuilds_search");
  expect(told.held).toContain("Nothing further is given");
  expect(told.search.indexOf("Read American dates")).toBeGreaterThan(-1);
  const newer = told.search.indexOf("Sort the diary");
  expect(newer === -1 || newer > told.search.indexOf("Read American dates")).toBe(true);
  expect(told.fix).toContain("Read MM/DD/YYYY as month, day, year");
});

test("4 closed: it is in Library at the right step, and not in Drafts", async ({ browser }) => {
  const shown = await open(browser, { rows: world(), signedIn: true, as: people.priya, rpcs: answers(states.making), path: "/library", wait: "making-row" });
  const { page, errors } = shown;
  await expect(page.getByTestId("making-row")).toHaveCount(1);
  await expect(page.getByTestId("making-row")).toContainText(TITLE);
  await expect(page.getByTestId("making-row")).toContainText("Step 9 of 11");
  await shot(page, "4-library");
  await page.goto("/drafts");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible(LOADED);
  await expect(page.getByText(TITLE)).toHaveCount(0);
  await shot(page, "4-drafts");
  expect(errors).toEqual([]);
  await shown.close();
});

test("4 Amara, signed in, finds no sign of it on her build, in Activity or in Library", async ({ browser }) => {
  const rows = { ...world(), notifications: states.amaraFinds.told as Row[], build_comments: states.amaraFinds.comments as Row[] };
  const shown = await open(browser, { rows, signedIn: true, as: people.amara, rpcs: { list_makings: states.amaraFinds.list }, path: `/b2/${SLUG}`, wait: "site-frame" });
  const { page } = shown;
  for (const path of [`/b2/${SLUG}`, "/notifications", "/library", "/drafts"]) {
    if (path !== `/b2/${SLUG}`) await page.goto(path);
    await expect(page.locator("main").first()).toBeVisible(LOADED);
    await page.waitForLoadState("networkidle").catch(() => undefined);
    await expect(page.locator("body")).not.toContainText(/priya|Northgate|is making|people making/i);
    await shot(page, `4-amara${path.replaceAll("/", "-")}`);
  }
  await shown.close();
});

test("5 and 6 another tool finished it: she posts her version, with her changes marked and Amara credited", async ({ browser }) => {
  test.setTimeout(150_000);
  expect(told.carry_on_list).toContain(TITLE);
  expect(told.last_step).toContain(`https://openbuilds.ai/rebuild/${SLUG}?making=${MAKING}`);
  const shown = await open(browser, { rows: world(), signedIn: true, as: people.priya, rpcs: answers(states.finished), path: `/rebuild/${SLUG}?making=${MAKING}`, wait: "version-start" });
  const { page, errors } = shown;
  await expect(page.getByTestId("version-value")).toContainText([/firm name\s*Northgate Joinery/, /month end\s*31 March/]);
  await shot(page, "6-start");
  expect(shown.db.tables.get("builds")).toHaveLength(1);
  await page.getByTestId("version-start").getByRole("button").last().click();
  await expect(page).toHaveURL(/\/compose\//, LOADED);
  // A rebuild opens the editor that holds the rebuild's note (ComposeRoute.tsx says why).
  await expect(page.getByText("Rebuilding from")).toBeVisible(LOADED);
  const mine = () => shown.db.tables.get("builds")!.find((row) => row.parent_build_id === BUILD) as Row;
  expect(mine()).toMatchObject({ creator_id: people.priya, status: "draft", source_handle_at_fork: "amara", source_title_at_fork: TITLE });
  await expect(page.getByText("changed", { exact: true }).first()).toBeVisible(LOADED);
  await shot(page, "6-draft");
  // Still hers alone: only Amara's is posted.
  expect(published(shown)).toEqual([BUILD]);
  const kept = JSON.stringify(shown.db.tables.get("build_nodes")!.filter((node) => node.build_id === mine().id));
  expect(kept).toContain("Our dates are month first");
  // Neither value was hers to show until she said so, so each stays a variable.
  expect(kept).not.toContain("31 March");
  await page.getByRole("button", { name: "Post", exact: true }).click();
  const dialog = page.getByRole("dialog");
  // Her two changes and no more, the credit she can't take off, and a line of hers before it can be posted.
  await expect(dialog.getByText("Changed the prompt")).toHaveCount(2);
  await expect(dialog).toContainText("This credit is part of the post and can't be removed.");
  await expect(page.getByTestId("publish-confirm")).toBeDisabled();
  await dialog.getByLabel("What you changed and why").fill("Dates read month first, for a firm in Ohio.");
  await shot(page, "6-post");
  expect(published(shown)).toEqual([BUILD]);
  await page.getByTestId("publish-confirm").click();
  // The editor offers two readings it writes itself. She takes neither.
  await page.getByRole("button", { name: "Post without these" }).click();
  await expect.poll(() => published(shown), { timeout: 30_000 }).toHaveLength(2);
  // The posted version: Amara credited, and the steps she changed marked.
  await page.goto(`/b2/${mine().slug}`);
  await expect(page.getByText(/Rebuilt from/).first()).toBeVisible(LOADED);
  await expect(page.getByText(/@amara/).first()).toBeVisible();
  await shot(page, "6-posted");
  await shown.close();
  expect(errors).toEqual([]);
});

test("6 Amara hears of the version, and of nothing before it", async ({ browser }) => {
  const rows = { ...world(), notifications: (states.amaraHears as Row[]).map((row) => ({ ...row, created_at: new Date().toISOString() })) };
  rows.builds.push({ ...structuredClone(rows.builds[0]), id: VERSION, creator_id: people.priya, title: "Invoice desk for Ohio", slug: "invoice-desk-ohio", parent_build_id: BUILD, root_build_id: BUILD, source_title_at_fork: TITLE, source_handle_at_fork: "amara" });
  const shown = await open(browser, { rows, signedIn: true, as: people.amara, path: "/notifications", wait: "activity-row", shapes: { notifications: (row, db) => ({ ...row, actor: db.tables.get("profiles")?.find((one) => one.id === row.actor_id) ?? null }) } });
  await expect(shown.page.getByTestId("activity-row")).toHaveCount(1);
  await expect(shown.page.getByTestId("activity-row")).toContainText(/priya.*rebuilt your build/i);
  await shot(shown.page, "6-amara-hears");
  await shown.close();
});

test("7 Tom reads what his AI prepared and sends it, and Amara uses it", async ({ browser }) => {
  test.setTimeout(150_000);
  const rows = { ...world(), post_proposals: [{ ...structuredClone(states.proposal), expires_at: "2099-01-01T00:00:00Z" }] };
  const tom = await open(browser, { rows, signedIn: true, as: people.tom, path: `/drafts/prepared/${states.proposal.id}`, wait: "prepared-suggestion", rpcs: { suggestions_on: [], send_suggestion: () => states.comment.id } });
  await expect(tom.page.locator('[data-version="suggested"]').getByTestId("words-added")).toContainText("use the one after VAT");
  await shot(tom.page, "7-tom");
  expect(tom.asked.map((one) => one.name)).not.toContain("send_suggestion");
  await tom.page.getByRole("button", { name: "Send suggestion" }).click();
  await expect.poll(() => tom.asked.filter((one) => one.name === "send_suggestion").map((one) => one.args)).toEqual([{ _id: states.proposal.id, _revision: states.proposal.revision }]);
  await tom.close();

  const theirs = { ...world(), build_comments: [structuredClone(states.comment) as Row] };
  let shown: Shown | null = null;
  shown = await open(browser, {
    rows: theirs, signedIn: true, as: people.amara, path: `/compose/${BUILD}?use=${states.comment.id}`, wait: "sandbox-build-head-row",
    shapes: { build_comments: (row, db) => ({ ...row, author: db.tables.get("profiles")?.find((one) => one.id === row.author_id) ?? null }) },
    rpcs: { use_build_suggestion: () => new Date().toISOString() },
  });
  const { page } = shown;
  await expect(page.getByText("use the one after VAT").first()).toBeVisible(LOADED);
  await shot(page, "7-amara");
  await page.getByRole("button", { name: /^Use (this|the suggestion)$/ }).first().click();
  await expect.poll(() => JSON.stringify(shown!.db.tables.get("build_nodes")!.find((node) => node.id === states.comment.node_id)), { timeout: 20_000 }).toContain("use the one after VAT");
  await shot(page, "7-used");
  await shown.close();
});

test("8 Sam, signed out on a phone: three steps, a reload, step 4, then signs in and it comes too", async ({ browser }) => {
  test.setTimeout(150_000);
  const rows = world();
  const { rows: makings, rpcs } = account(rows);
  const { page, asked, close } = await open(browser, { rows, rpcs, phone: true, path: `/b2/${SLUG}` });
  const bar = page.getByTestId("making-bar");
  await page.getByTestId("make-this").getByRole("button").click();
  await page.getByRole("menuitem", { name: /Follow on this page/ }).click();
  await bar.getByRole("textbox").first().fill("30 April");
  await bar.getByRole("button", { name: "Start" }).click();
  for (const step of [1, 2, 3]) {
    await expect(bar.getByRole("heading")).toHaveText(`Step ${step} of 11`);
    await bar.getByRole("button", { name: "Done, next" }).click();
  }
  await expect(bar).toHaveAttribute("data-view", "check");
  await shot(page, "8-check");
  await page.reload();
  await expect(page.getByTestId("make-now")).toHaveText("You're on step 4", LOADED);
  await shot(page, "8-reloaded");
  expect(asked.map((one) => one.name)).not.toContain("start_making");
  expect(makings).toHaveLength(0);
  await signIn(page, people.sam);
  await page.reload({ waitUntil: "commit" });
  await expect.poll(() => makings.length, LOADED).toBe(1);
  await expect.poll(() => makings[0].on_step, LOADED).toBe(4);
  await expect(page.getByTestId("make-now")).toHaveText("You're on step 4", LOADED);
  expect(await page.evaluate(() => window.localStorage.getItem("making:v1"))).toBeNull();
  // As the real functions left it, for the same three steps.
  expect(states.sam).toMatchObject({ on_step: 4, place: "page", done: 3 });
  await close();
});

test("9 what's new, and two pieces from a collection, each with its credit", () => {
  expect(told.whats_new).toContain('@amara changed "Invoice desk"');
  expect(told.whats_new).toContain("Nothing was marked as seen.");
  expect(told.whats_new).not.toMatch(/@(kai|sam)\b/);
  expect(told.collection).toContain("Plain English letter");
  expect(told.two_pieces).toContain("Write to Mrs Ellis in plain English.");
  expect(told.two_pieces.match(/Credit: "Client letters" by @tom on OpenBuilds\.ai, https:\/\/openbuilds\.ai\/b2\/client-letters#node-/g)).toHaveLength(2);
});
