// CS-16: the connected site, end to end. Six journeys, each through the real pages:
//
//   1. Open a build (the dev fixture, /dev/kit/pages/connected?shot=page): fold the post group; the List with parts and sessions;
//      open Step 4 and read every detail; open a titled box in the notepad.
//   2. From a step's menu, Suggest an edit and post it; as the builder, Use this; the credit is in the step's window and the count
//      is on the tile.
//   3. Quote a step in a comment; the builder edits the step; the quote says "Changed since this comment".
//   4. Rebuild from a session; post it with a note; it is on Home and in the source's rebuilds.
//   5. Attach a step to an OpenBuilds post; reply with a session; mark the post Answered.
//   6. A draft with a token can't be posted.
//
// Journeys 2, 3, 4 and 6 run on the in-memory database (e2e/a11y/fakeDb.ts), journey 5 on the OpenBuilds world
// (e2e/tier3/support/openbuildsWorld.ts). Nothing reaches the live project. The fake is not PostgREST: where a page reads a
// database function (Home's get_build_feed), the spec answers it from what the journey wrote, and says so.
//
// "The builder" is played by the one signed-in user: the journey hands the build to them part way (its creator_id) and the
// comment to someone else, which is what the database would hold had two people done it.

import { expect, test, type Page } from "@playwright/test";

import { installFakeDb, type FakeDb } from "../a11y/fakeDb";
import { MEMBER, signIn } from "../pagestate/network";
import { installWorld, newWorld } from "../tier3/support/openbuildsWorld";

type Row = Record<string, unknown>;

const ME = MEMBER.id;
const SAM = "00000000-0000-4000-8000-000000000002";
const BUILD = "10000000-0000-4000-8000-000000000001";
const SAM_PROFILE = { id: SAM, username: "sam", display_name: "Sam", avatar_url: null };

const NODE_TYPES = [
  { key: "prompt", label: "Prompt", category: "instruction", colour: "#E8571A", icon: "MessageSquare", renderer: "prompt", copyable: true, is_active: true, sort: 1, schema: { fields: [{ key: "text", label: "Text", type: "text" }] } },
  { key: "result", label: "Result", category: "evidence", colour: "#2EC4B6", icon: "CircleCheck", renderer: "evidence", copyable: false, is_active: true, sort: 2, schema: { fields: [] } },
];

/** Two sessions: Session 1 in Claude, Session 2 in Claude Code. */
const MAKING = { sessions: [], session_order: ["k1", "k2"], sessions_meta: { k1: { tool: "claude", date: "2026-08-01" }, k2: { tool: "claude-code", date: "2026-08-02" } } };

const node = (id: string, title: string, text: string, position: number, session: string) => ({
  id, build_id: BUILD, parent_id: null, position, type: "prompt", title, note: null, payload: { text, session }, source_ref: null, event_id: null, is_gap: false, created_at: "2026-08-01T00:00:00Z",
});

const SOURCE_BUILD = {
  id: BUILD, creator_id: SAM, slug: "cafe", title: "Café homepage", outcome: "A one-page site.", shape: "app", status: "published", completeness: 60,
  hero_node_id: null, cover_media_id: null, parent_build_id: null, rebuild_note: null, made_with: [], models_used: [], rebuild_count: 0,
  created_at: "2026-08-01T00:00:00Z", updated_at: "2026-08-01T00:00:00Z", published_at: "2026-08-02T00:00:00Z", making: MAKING,
};

const NODES = [
  node("n1", "Write the copy", "Write the homepage copy.", 0, "k1"),
  node("n2", "Build it", "Build the homepage.", 1, "k2"),
  node("n3", "Deploy it", "Deploy it to Netlify.", 2, "k2"),
];

async function openCafe(page: Page, path: string, rpcs: Record<string, unknown> = {}): Promise<FakeDb> {
  const db = await installFakeDb(page, { node_types: NODE_TYPES, profiles: [{ id: ME, username: "me", display_name: "Me", avatar_url: null }, SAM_PROFILE], builds: [{ ...SOURCE_BUILD }], build_nodes: NODES.map((row) => ({ ...row, payload: { ...row.payload } })) }, { rpcs });
  await signIn(page);
  await page.goto(path, { waitUntil: "load" });
  await page.getByTestId("build-list").waitFor({ timeout: 60_000 });
  return db;
}

const table = (db: FakeDb, name: string) => (db.tables.get(name) ?? []) as Row[];

/** Hands the build to the signed-in user and every comment on it to Sam: the builder now reads what a reader wrote. */
function becomeTheBuilder(db: FakeDb) {
  table(db, "builds").find((row) => row.id === BUILD)!.creator_id = ME;
  for (const row of table(db, "build_comments")) Object.assign(row, { author_id: SAM, author: SAM_PROFILE });
}

test.describe("the connected site (CS-16)", () => {
  test("1. open a build: hide the post, the List with parts and sessions, every detail of Step 4, a titled box in the notepad", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto("/dev/kit/pages/connected?shot=page&theme=dusk");
    await page.getByTestId("build-list").waitFor({ timeout: 60_000 });

    // The post group sits above the build, and hides whole: Show post in the build's head is what is left of it.
    const head = page.getByTestId("post-group-head");
    await expect(head).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByTestId("post-group-body")).toBeVisible();
    await head.click();
    await expect(page.getByTestId("build-thread")).toBeHidden();
    await expect(page.getByTestId("show-post")).toHaveAttribute("aria-expanded", "false");

    // The composer's List, read only: two parts, their sessions, no drag handles.
    await expect(page.getByTestId("workstream-head")).toHaveCount(2);
    expect(await page.getByTestId("session-head").count()).toBeGreaterThanOrEqual(2);
    await expect(page.getByTestId("drag-handle")).toHaveCount(0);

    // Step 4 opens its window, read only, with every detail the builder gave it.
    const tile = page.locator('[data-testid="step-card"][data-node-id="b4"]');
    await tile.dblclick();
    const window_ = page.getByTestId("full-prompt-window");
    await expect(window_).toBeVisible();
    await expect(page.getByTestId("full-prompt-text")).toContainText("Build the homepage from this copy and this palette.");
    for (const key of ["settings", "applied"]) await expect(page.getByTestId(`reader-section-${key}`)).toBeVisible();
    await expect(page.getByTestId("reader-section-settings")).toContainText("Follow CLAUDE.md. No other UI libraries.");
    await expect(page.getByTestId("optional-count")).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(window_).toHaveCount(0);

    // A titled box on the tile opens in the notepad, read only, and Escape closes it.
    await tile.getByTestId("tile-box-rows").getByRole("button", { name: /What it built/ }).click();
    await expect(page.getByTestId("notepad")).toBeVisible();
    await expect(page.getByTestId("notepad-title")).toHaveValue("What it built");
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("notepad")).toHaveCount(0);
  });

  test("2. Suggest an edit from a step's menu; the builder uses it; the credit is in the window and the count on the tile", async ({ page }) => {
    const db = await openCafe(page, "/b2/cafe");

    await page.getByRole("button", { name: "Step 1 options" }).click();
    await page.getByRole("menuitem", { name: "Suggest an edit" }).click();
    await page.getByRole("textbox", { name: "Text, Step 1" }).fill("Write the homepage copy in a warm voice.");
    // CS-16: the suggestion's tile in the box carries no remove control.
    await expect(page.getByTestId("work-suggestion").getByRole("button", { name: "Remove the output" })).toHaveCount(0);
    await expect(page.getByTestId("work-remove")).toHaveCount(0);
    await page.getByRole("textbox", { name: "Add a comment" }).fill("Warmer reads better.");
    await page.getByRole("button", { name: "Post", exact: true }).click();
    await expect.poll(() => table(db, "build_comments").length).toBe(1);
    expect(table(db, "build_comments")[0]).toMatchObject({ node_id: "n1", work_kind: "suggestion", snapshot: { payload: { text: "Write the homepage copy in a warm voice." }, was: { payload: { text: "Write the homepage copy." } } } });

    becomeTheBuilder(db);
    await page.reload({ waitUntil: "load" });
    await page.getByRole("button", { name: "Use this" }).click();
    await page.waitForURL(/\/compose\/.+\?use=/);
    const useThis = page.getByRole("region", { name: "Use this" });
    await expect(useThis).toContainText("Write the homepage copy in a warm voice.");
    await useThis.getByRole("button", { name: "Use the suggestion" }).click();
    await expect.poll(() => (table(db, "build_nodes").find((row) => row.id === "n1")?.payload as Row).text).toBe("Write the homepage copy in a warm voice.");
    expect((table(db, "build_nodes").find((row) => row.id === "n1")?.payload as Row).credit).toMatchObject({ kind: "suggested", by: "sam" });

    await page.goto("/b2/cafe", { waitUntil: "load" });
    const tile = page.locator('[data-testid="step-card"][data-node-id="n1"]');
    await expect(tile).toContainText("1 suggestion · Used");
    await tile.dblclick();
    await expect(page.getByTestId("window-credit")).toContainText("Suggested by @sam · used");
    await expect(page.getByTestId("step-conversation").locator("h3")).toHaveText("1 suggestion · Used");
  });

  test("3. quote a step in a comment; the builder edits the step; the quote says Changed since this comment", async ({ page }) => {
    const db = await openCafe(page, "/b2/cafe");

    await page.getByRole("button", { name: "Step 1 options" }).click();
    await page.getByRole("menuitem", { name: "Comment on this step" }).click();
    await page.getByRole("textbox", { name: "Add a comment" }).fill("This is the step to copy.");
    await page.getByRole("button", { name: "Post", exact: true }).click();
    await expect.poll(() => table(db, "build_comments").length).toBe(1);
    expect(table(db, "build_comments")[0]).toMatchObject({ node_id: "n1", work_kind: "quote" });
    const quote = page.getByTestId("comment-quote");
    await expect(quote).toContainText("Write the homepage copy.");
    await expect(quote).not.toContainText("Changed since this comment");

    // The builder renames the step in the composer.
    becomeTheBuilder(db);
    await page.goto(`/compose/${BUILD}`, { waitUntil: "load" });
    await page.getByTestId("build-list").waitFor({ timeout: 60_000 });
    await page.getByText("Write the copy", { exact: true }).first().click();
    await page.getByRole("region", { name: "Details" }).getByRole("button", { name: "Edit", exact: true }).click();
    await page.getByRole("dialog").getByRole("textbox", { name: "Title", exact: true }).fill("Write warm copy");
    await page.keyboard.press("Tab");
    await expect.poll(() => table(db, "build_nodes").find((row) => row.id === "n1")?.title).toBe("Write warm copy");
    await page.getByRole("button", { name: "Close window" }).click();

    await page.goto("/b2/cafe#comments", { waitUntil: "load" });
    await expect(page.getByTestId("comment-quote")).toContainText("Changed since this comment");
    await expect(page.getByTestId("comment-quote").getByRole("link", { name: "See Step 1 now" })).toHaveAttribute("href", "/b2/cafe#node-n1");
  });

  test("4. rebuild from a session, post it with a note, and see it on Home and in the source's rebuilds", async ({ page }) => {
    // Home reads the get_build_feed function, which the fake does not run: the spec answers it with the posted rebuild.
    const feed: Row[] = [];
    const db = await openCafe(page, "/b2/cafe", { get_build_feed: feed });

    await page.getByRole("button", { name: "Session 2 options" }).click();
    await page.getByRole("menuitem", { name: "Rebuild from here" }).click();
    await page.waitForURL(/\/compose\/.+from=rebuild#session-k2/, { timeout: 60_000 });
    const fork = () => table(db, "builds").find((row) => row.parent_build_id === BUILD) as Row;
    expect(fork()).toMatchObject({ creator_id: ME, status: "draft", source_handle_at_fork: "sam" });

    await page.getByText("Build it", { exact: true }).first().click();
    await page.getByRole("textbox", { name: "Text" }).fill("Build the homepage with a contact form.");
    await page.waitForTimeout(600);
    await page.getByRole("button", { name: "Post", exact: true }).click();
    await page.getByTestId("rebuild-note").fill("Adds a contact form.");
    await page.getByTestId("publish-confirm").click();
    await page.getByRole("button", { name: "Post without these" }).click().catch(() => undefined);
    await expect.poll(() => fork().status).toBe("published");
    expect(fork().rebuild_note).toBe("Adds a contact form.");

    // The source's rebuilds name it, with its note.
    await page.goto("/b2/cafe", { waitUntil: "load" });
    const rebuilds = page.getByRole("region", { name: "1 rebuild" });
    await expect(rebuilds).toContainText("Adds a contact form.");
    await expect(rebuilds.getByRole("link", { name: "Café homepage" }).first()).toHaveAttribute("href", `/b2/${fork().slug}`);

    // Home draws it as a rebuild card with its note and "Rebuilt from".
    const posted = fork();
    feed.push({
      item_kind: "rebuild", item_at: new Date().toISOString(), build_id: posted.id, slug: posted.slug, title: posted.title, outcome: null, shape: "app", cover_media_id: null,
      creator_id: ME, creator_username: "me", creator_display: "Me", creator_avatar: null, rebuild_count: 0, parent_build_id: BUILD, source_title_at_fork: "Café homepage",
      source_handle_at_fork: "sam", rebuild_note: posted.rebuild_note, status: "published", made_for: [], cover_bucket: null, cover_path: null, cover_kind: null, cover_poster_path: null,
    });
    await page.goto("/", { waitUntil: "load" });
    const card = page.getByTestId("home-feed-item").filter({ hasText: "Rebuilt from" }).first();
    await expect(card.getByTestId("home-rebuild-note")).toContainText("Adds a contact form.");
    await expect(card.getByTestId("rebuilt-from")).toContainText("Café homepage");
  });

  test("5. attach a step to an OpenBuilds post, reply with a session, and mark it Answered", async ({ page }) => {
    const world = newWorld();
    world.builds[0].making = { sessions: [], session_order: ["k1"], sessions_meta: { k1: { tool: "claude-code", date: "2026-10-01" } } };
    for (const row of world.nodes) (row.payload as Row).session = "k1";
    await installWorld(page, world, { signedIn: true });
    await page.goto("/openbuilds");

    // A new post with a step attached.
    await page.getByRole("button", { name: "Post", exact: true }).click();
    const compose = page.getByRole("dialog", { name: "New post" });
    await compose.getByRole("textbox", { name: "Post" }).fill("Which rubric works best for screening CVs?");
    await compose.getByRole("button", { name: "Attach work" }).click();
    const picker = page.getByRole("dialog", { name: "Attach work" });
    await picker.getByRole("button", { name: "Step", exact: true }).click();
    await picker.getByRole("button", { name: /^Step 2 · Code · Rubric/ }).click();
    await expect(compose.getByRole("group", { name: "Step 2 · Code" })).toBeVisible();
    await compose.getByRole("button", { name: "Post", exact: true }).click();
    await expect.poll(() => world.created.rpc.length).toBe(1);
    expect(world.created.rpc[0].attachments).toEqual([{ kind: "step", build_id: "b1", node_id: "n2" }]);

    // On the post's page: the step is the build page's tile, with its Open in line.
    const id = world.posts[0].id as string;
    await page.goto(`/openbuilds/topics/${id}`);
    const article = page.getByRole("article", { name: "Which rubric works best for screening CVs?" });
    await expect(article.getByRole("heading", { name: "Rubric" }).first()).toBeVisible();
    await expect(article.getByRole("link", { name: "Open in Resume screener" }).first()).toHaveAttribute("href", "/b2/resume-screener#node-n2");
    // CS-16: freshly attached, it reads live (never "No longer in the build"), and a code step shows its lines as the build page does.
    await expect(article.getByText("score = 0").first()).toBeVisible();
    await expect(article.getByTestId("piece-view-gone")).toHaveCount(0);

    // A reply with a session.
    const thread = page.getByRole("region", { name: "Thread" });
    await thread.getByRole("textbox", { name: "Reply" }).fill("Here is the session I used.");
    await thread.getByRole("button", { name: "Attach work" }).click();
    const replyPicker = page.getByRole("dialog", { name: "Attach work" });
    await replyPicker.getByRole("button", { name: "Session", exact: true }).click();
    await replyPicker.getByRole("button", { name: /^Session 1 · Claude Code/ }).click();
    await thread.getByRole("button", { name: "Reply", exact: true }).click();
    await expect.poll(() => world.created.rpc.length).toBe(2);
    expect(world.created.rpc[1]).toMatchObject({ parent_id: id, attachments: [{ kind: "session", build_id: "b1", session_key: "k1" }] });

    // The person who started the post marks it Answered.
    await page.getByRole("button", { name: "Mark as answered" }).click();
    await expect(page.getByTestId("post-answered")).toHaveText("Answered");
    await expect.poll(() => world.created.answered).toEqual([{ _post_id: id, _answered: true }]);
  });

  test("6. a draft with a token can't be posted", async ({ page }) => {
    const DRAFT = "10000000-0000-4000-8000-000000000009";
    const TOKEN = ["NETLIFY_AUTH_TOKEN=", "nfp_", "1234567890abcdefghijAB4f2a"].join("");
    const draftNode = (id: string, title: string, payload: Row, position: number, type = "prompt") => ({ ...node(id, title, "", position, "k1"), build_id: DRAFT, type, payload });
    await installFakeDb(page, {
      node_types: NODE_TYPES,
      profiles: [{ id: ME, username: "me", display_name: "Me", avatar_url: null }],
      builds: [{ ...SOURCE_BUILD, id: DRAFT, creator_id: ME, slug: "draft-with-token", status: "draft", published_at: null, making: {} }],
      build_nodes: [draftNode("d1", "Deploy", { text: "Deploy it.", reply: `Done. I set ${TOKEN} first.` }, 0), draftNode("d2", "What it did", { summary: "It is live." }, 1, "result")],
    });
    await signIn(page);
    await page.goto(`/compose/${DRAFT}`, { waitUntil: "load" });
    await page.getByRole("button", { name: "Post", exact: true }).click();
    const row = page.getByTestId("checklist-blocker-0");
    await expect(row).toContainText("Step 1 contains something that looks like a key: NETLIFY_AUTH_TOKEN=nfp_…4f2a. Remove it before posting.");
    await expect(row).not.toContainText("1234567890abcdefghij");
    await expect(page.getByTestId("checklist-publish")).toBeDisabled();
  });
});
