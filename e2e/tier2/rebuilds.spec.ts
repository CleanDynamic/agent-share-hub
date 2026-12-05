// CS-09b: rebuilds, end to end, on the in-memory database (e2e/a11y/fakeDb.ts). Nothing reaches the live project.
//
// The migration is not applied anywhere this runs, so the fake has no CS-09b columns of its own: rows carry them as plain fields,
// which is what the database will hold once Miles applies the migration. The specs check what the app writes (the stored columns,
// the decisions kept on the draft) and what the page then draws.

import { expect, test, type Page } from "@playwright/test";

import { installFakeDb, type FakeDb } from "../a11y/fakeDb";
import { MEMBER, signIn } from "../pagestate/network";

const NODE_TYPES = [
  { key: "prompt", label: "Prompt", category: "instruction", colour: "#E8571A", icon: "MessageSquare", renderer: "prompt", copyable: true, is_active: true, sort: 1, schema: { fields: [{ key: "text", label: "Text", type: "text" }] } },
  { key: "result", label: "Result", category: "evidence", colour: "#2EC4B6", icon: "CircleCheck", renderer: "evidence", copyable: false, is_active: true, sort: 2, schema: { fields: [] } },
];

const ME = MEMBER.id;
const SAM = "00000000-0000-4000-8000-000000000002";
const COMMENT = "20000000-0000-4000-8000-000000000001";
const SOURCE = "10000000-0000-4000-8000-000000000001";
const DRAFT = "10000000-0000-4000-8000-000000000002";

const node = (build: string, id: string, title: string, text: string, position: number) => ({
  id, build_id: build, parent_id: null, position, type: "prompt", title, note: null, payload: { text }, source_ref: null, event_id: null, is_gap: false, created_at: "2026-01-01T00:00:00Z",
});

/** The one piece of evidence a build needs before it can be posted. */
const result = (build: string, id: string, position: number) => ({ ...node(build, id, "What it did", "", position), type: "result", payload: { summary: "Cleared 200 emails." } });

const build = (id: string, over: Record<string, unknown>) => ({
  id, creator_id: SAM, slug: `build-${id.slice(-1)}`, title: "Inbox triage agent", outcome: "Sorts a full inbox.", shape: "agent", status: "published", completeness: 60,
  hero_node_id: null, cover_media_id: null, parent_build_id: null, rebuild_note: null, made_with: [], created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z", published_at: "2026-01-01T00:00:00Z", ...over,
});

async function open(page: Page, seed: { draftNodes: ReturnType<typeof node>[]; sourceNodes?: ReturnType<typeof node>[]; draft?: Record<string, unknown> }): Promise<FakeDb> {
  const db = await installFakeDb(page, {
    node_types: NODE_TYPES,
    profiles: [
      { id: ME, username: "me", display_name: "Me", avatar_url: null },
      { id: SAM, username: "sam", display_name: "Sam", avatar_url: null },
    ],
    builds: [
      build(SOURCE, {}),
      build(DRAFT, { creator_id: ME, status: "draft", published_at: null, parent_build_id: SOURCE, slug: "inbox-triage-fork", source_title_at_fork: "Inbox triage agent", source_handle_at_fork: "sam", ...seed.draft }),
    ],
    build_nodes: [
      ...(seed.sourceNodes ?? [node(SOURCE, "s1", "First prompt", "Classify the email.", 0), node(SOURCE, "s2", "Second prompt", "Draft the reply.", 1)]),
      ...seed.draftNodes,
    ],
  });
  await signIn(page);
  await page.goto(`/compose/${DRAFT}?from=rebuild`, { waitUntil: "load" });
  return db;
}

const row = (page: Page, id: string) => page.locator(`[data-node-id="${id}"]`);

const makingOf = (db: FakeDb) => (db.tables.get("builds")?.find((row) => row.id === DRAFT)?.making ?? {}) as { rebuild_pairs?: Record<string, string | null> };
const SOURCE_NODES = (n: number) => [
  node(SOURCE, "s1", "First prompt", "Classify the email.", 0),
  node(SOURCE, "s2", "Second prompt", "Draft the reply.", 1),
  node(SOURCE, "s3", "Third prompt", "Send it.", 2),
  node(SOURCE, "s4", "Fourth prompt", "Log it.", 3),
].slice(0, n);

test.describe("rebuilds (CS-09b)", () => {
  test("a fresh fork marks nothing", async ({ page }) => {
    await open(page, { draftNodes: [node(DRAFT, "d1", "First prompt", "Classify the email.", 0), node(DRAFT, "d2", "Second prompt", "Draft the reply.", 1)] });
    await expect(row(page, "d1")).toHaveAttribute("data-rebuild", "inherited");
    await expect(row(page, "d2")).toHaveAttribute("data-rebuild", "inherited");
    await expect(page.getByTestId("rebuild-change-count")).toHaveText("no changes yet");
  });

  test("a session with all four marks: changed, moved, added and not sure", async ({ page }) => {
    await open(page, {
      sourceNodes: SOURCE_NODES(4),
      draftNodes: [
        node(DRAFT, "d1", "First prompt", "Classify the email, then label it.", 0),
        node(DRAFT, "dx", "A different name", "Draft the reply, politely.", 1),
        node(DRAFT, "d4", "Fourth prompt", "Log it.", 2),
        node(DRAFT, "d3", "Third prompt", "Send it.", 3),
        node(DRAFT, "dn", "Brand new step", "Retry on failure.", 4),
      ],
    });
    await expect(row(page, "d1")).toHaveAttribute("data-rebuild", "changed");
    await expect(row(page, "dx")).toHaveAttribute("data-rebuild", "unsure");
    await expect(row(page, "dn")).toHaveAttribute("data-rebuild", "added");
    await expect(page.locator('[data-rebuild="moved"]')).toHaveCount(1);
    await expect(page.getByTestId("rebuild-node-pill")).toHaveCount(4);
  });

  test("Pair it holds after a reload, and Keep it as new is stored", async ({ page }) => {
    const db = await open(page, {
      sourceNodes: SOURCE_NODES(2),
      draftNodes: [node(DRAFT, "d1", "First prompt", "Classify the email.", 0), node(DRAFT, "d2", "A different name", "Draft the reply, politely.", 1)],
    });
    await expect(row(page, "d2")).toHaveAttribute("data-rebuild", "unsure");
    await page.getByTestId("rebuild-pair").click();
    await expect(row(page, "d2")).toHaveAttribute("data-rebuild", "changed");
    await expect.poll(() => makingOf(db).rebuild_pairs).toEqual({ d2: "s2" });
    await page.reload({ waitUntil: "load" });
    await expect(row(page, "d2")).toHaveAttribute("data-rebuild", "changed");
  });

  test("Keep it as new makes the step added and the source's step removed", async ({ page }) => {
    const db = await open(page, {
      sourceNodes: SOURCE_NODES(2),
      draftNodes: [node(DRAFT, "d1", "First prompt", "Classify the email.", 0), node(DRAFT, "d2", "A different name", "Draft the reply, politely.", 1)],
    });
    await page.getByTestId("rebuild-new").click();
    await expect(row(page, "d2")).toHaveAttribute("data-rebuild", "added");
    await expect(page.getByTestId("rebuild-removed")).toContainText("Second prompt");
    await expect.poll(() => makingOf(db).rebuild_pairs).toEqual({ d2: null });
  });

  test("Restore copies a removed step back at its old place, with its source set", async ({ page }) => {
    const db = await open(page, { sourceNodes: SOURCE_NODES(2), draftNodes: [node(DRAFT, "d1", "First prompt", "Classify the email.", 0)] });
    await page.getByTestId("rebuild-restore").click();
    await expect(page.getByTestId("rebuild-removed")).toHaveCount(0);
    const restored = db.tables.get("build_nodes")?.find((n) => n.build_id === DRAFT && n.title === "Second prompt");
    expect(restored?.position).toBe(1);
    expect(restored?.source_ref).toBeTruthy();
  });

  const draftRow = (db: FakeDb) => db.tables.get("builds")?.find((row) => row.id === DRAFT) as Record<string, unknown>;

  async function post(page: Page, note: string) {
    await page.getByRole("button", { name: "Post", exact: true }).first().click();
    await page.getByTestId("rebuild-note").fill(note);
    await page.getByTestId("publish-confirm").click();
    // The review of the generated readings comes up on a build with a record; this run takes neither.
    await page.getByRole("button", { name: "Post without these" }).click();
  }

  test("posting with a note stores the first change and the note, in the same write as the post", async ({ page }) => {
    const db = await open(page, {
      sourceNodes: [...SOURCE_NODES(2), result(SOURCE, "s9", 2)],
      draftNodes: [node(DRAFT, "d1", "First prompt", "Classify the email, then label it.", 0), node(DRAFT, "d2", "Second prompt", "Draft the reply.", 1), result(DRAFT, "d9", 2)],
    });
    await post(page, "Labels each email before it is sorted.");
    await expect.poll(() => draftRow(db).status).toBe("published");
    const stored = draftRow(db);
    expect(stored.rebuild_note).toBe("Labels each email before it is sorted.");
    expect(stored.rebuild_light).toBe(false);
    expect(stored.rebuild_first_change).toMatchObject({ kind: "changed", node_id: "d1", source_node_id: "s1", field: "text" });
    // The stored columns are written before the status flips, so a card never reads a published rebuild without them.
    const writes = db.writes.filter((write) => write.table === "builds" && write.method === "PATCH").map((write) => JSON.stringify(write.body));
    expect(writes.findIndex((body) => body.includes("rebuild_first_change"))).toBeLessThan(writes.findIndex((body) => body.includes('"status":"published"')));
  });

  test("a rebuild that changed only its title posts, and is stored as light", async ({ page }) => {
    const db = await open(page, {
      sourceNodes: [...SOURCE_NODES(2), result(SOURCE, "s9", 2)],
      draft: { title: "Inbox triage agent, my way" },
      draftNodes: [node(DRAFT, "d1", "First prompt", "Classify the email.", 0), node(DRAFT, "d2", "Second prompt", "Draft the reply.", 1), result(DRAFT, "d9", 2)],
    });
    await post(page, "Renamed it for my team.");
    await expect.poll(() => draftRow(db).status).toBe("published");
    expect(draftRow(db).rebuild_light).toBe(true);
  });

  test("a rebuild from a suggestion replies under it once, and a repost updates that reply", async ({ page }) => {
    const db = await installFakeDb(page, {
      node_types: NODE_TYPES,
      profiles: [
        { id: ME, username: "me", display_name: "Me", avatar_url: null },
        { id: SAM, username: "sam", display_name: "Sam", avatar_url: null },
      ],
      builds: [build(SOURCE, {})],
      build_nodes: [...SOURCE_NODES(2), result(SOURCE, "s9", 2)],
      build_comments: [
        { id: COMMENT, build_id: SOURCE, parent_id: null, author_id: SAM, body: "Label the email first?", node_id: "s1", is_hidden: false, work_kind: "suggestion", snapshot: { title: "First prompt", type: "prompt", payload: { text: "Classify and label the email." } }, created_at: "2026-02-01T00:00:00Z", edited_at: null },
      ],
    });
    await signIn(page);
    // What "Rebuild from here" on the suggestion's piece menu opens.
    await page.goto(`/rebuild/build-1?answers=${COMMENT}#node-s1`, { waitUntil: "load" });
    await page.waitForURL(/\/compose\/.+from=rebuild/);
    const forked = db.tables.get("builds")?.find((row) => row.parent_build_id === SOURCE) as Record<string, unknown>;
    expect(forked.answers_comment_id).toBe(COMMENT);

    const replies = () => (db.tables.get("build_comments") ?? []).filter((row) => row.work_kind === "rebuild");
    const edit = async (text: string) => {
      await page.getByText("First prompt", { exact: true }).first().click();
      const box = page.getByRole("textbox", { name: "Text" });
      await box.fill(text);
      await page.waitForTimeout(600);
    };
    await edit("Classify and label the email.");
    await page.getByRole("button", { name: "Post", exact: true }).first().click();
    await expect(page.getByTestId("rebuild-reply-toggle")).toBeChecked();
    await page.getByTestId("rebuild-note").fill("Labels the email first.");
    await page.getByTestId("publish-confirm").click();
    await page.getByRole("button", { name: "Post without these" }).click();
    await expect.poll(() => replies().length).toBe(1);
    expect(replies()[0]).toMatchObject({ parent_id: COMMENT, build_id: SOURCE, body: "Labels the email first.", rebuild_build_id: forked.id, author_id: ME });

    // Edit and post again: the same reply, new words.
    await page.getByRole("button", { name: "Back to the workspace" }).click();
    await edit("Classify, label and prioritise the email.");
    await page.getByRole("button", { name: "Post", exact: true }).first().click();
    await page.getByTestId("rebuild-note").fill("Labels and prioritises.");
    await page.getByTestId("publish-confirm").click();
    await page.getByRole("button", { name: "Post without these" }).click().catch(() => undefined);
    await expect.poll(() => replies()[0]?.body).toBe("Labels and prioritises.");
    expect(replies()).toHaveLength(1);
  });
});
