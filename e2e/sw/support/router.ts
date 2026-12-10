// SW-11a: the ticket router in miniature on the in-memory database, shared by `flows.spec.ts` and the pictures spec.
// (The dev fixture `src/dev/fixtures/grouped.ts` reads import.meta.env, so a spec cannot import it.)

import type { Page } from "@playwright/test";

import { installFakeDb, type FakeDb } from "../../a11y/fakeDb";
import { MEMBER, signIn } from "../../pagestate/network";

export type Row = Record<string, unknown>;

export const ME = MEMBER.id;
export const SAM = "00000000-0000-4000-8000-000000000002";
export const BUILD = "10000000-0000-4000-8000-000000000001";
export const NODE_TYPES = ["prompt", "dataset", "repo", "code", "document", "agent_config", "eval_run", "result"].map((key, sort) => ({
  key, label: key, category: "instruction", colour: "#E8571A", icon: "MessageSquare", renderer: key === "prompt" ? "prompt" : "generic", copyable: true, is_active: true, sort, schema: { fields: [] },
}));

// The ticket router in miniature (the dev fixture `src/dev/fixtures/grouped.ts` reads import.meta.env, so a spec cannot import it):
// Session 1 in Claude, Session 2 in Claude Code with approvals set, and a traceback sent with Step 2.
export const MAKING = {
  sessions: [], session_order: ["k1", "k2"],
  sessions_meta: { k1: { tool: "claude", model: "Opus 5.5", date: "2026-11-02" }, k2: { tool: "claude-code", model: "Sonnet 5.5", date: "2026-11-03", effort: "high", approval_mode: "risky" } },
};
export const node = (id: string, title: string, payload: Row, position: number, parent_id: string | null = null, type = "prompt"): Row => ({
  id, build_id: BUILD, parent_id, position, type, title, note: null, payload, source_ref: null, event_id: null, is_gap: false, created_at: "2026-11-02T00:00:00Z",
});
export const NODES: Row[] = [
  node("n1", "Plan the ticket router", { text: "Plan a router that sends each support ticket to billing, delivery or product.", session: "k1" }, 0),
  node("n2", "Ticket router", { system_prompt: "Read each new ticket and send it to billing, delivery or product.", harness: "claude-code", model: "Sonnet 5.5", session: "k2" }, 1, null, "agent_config"),
  node("n2a", "Route a ticket", { text: "Route this ticket: my parcel is late.", session: "k2" }, 0, "n2"),
  node("n3", "Check the routes", { text: "Check the router on forty tickets.", session: "k2" }, 2),
];

export const VIEWPORTS = [{ name: "1440", width: 1440, height: 1000 }, { name: "390", width: 390, height: 900 }] as const;

/** The export the parser reads, as parse-transcript answers it: two prompts, menu.md sent with the first (an item the paste parser never
    proposes itself, so the stand-in answers it, as `src/dev/fixtures/groupedImport.ts` does for the dev page). */
export const MENU = "# Menu\n\nRefunds: billing\nLate parcels: delivery";
export const IMPORT_SESSION = "0e0e0e0e-0000-4000-8000-0000000000e4";
export const proposal = {
  events: [
    { ordinal: 1, kind: "prompt", visibility: "public", occurred_at: null, payload: { text: "Draft the routing card from menu.md, one line per team.", response_summary: null, items: [{ role: "sent", name: "menu.md", text: MENU, mime: "text/markdown", size: MENU.length, hash: "4b7c1d2e9f0a3b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8b9c" }] }, source_ref: { source: "claude", session_id: IMPORT_SESSION, index: 1 }, inferred: false, inferred_reason: null },
    { ordinal: 2, kind: "prompt", visibility: "public", occurred_at: null, payload: { text: "Make it shorter.", response_summary: null, items: [] }, source_ref: { source: "claude", session_id: IMPORT_SESSION, index: 3 }, inferred: false, inferred_reason: null },
  ],
  nodes: [],
  summary: { session_id: IMPORT_SESSION, source_hint: "claude", detected_format: "claude", detected_labels: { user: [], assistant: [] }, turn_count: 4, user_turn_count: 2, assistant_turn_count: 2, event_count: 2, node_count: 0, character_count: 0, line_count: 0, proposed_title: null, proposed_outcome: null },
  warnings: [],
};

export async function openRouter(page: Page, path: string, { mine = false, nodes = NODES, sessionNote, extra = {}, options = {} }: { mine?: boolean; nodes?: Row[]; sessionNote?: string; extra?: Record<string, Row[]>; options?: Parameters<typeof installFakeDb>[2] } = {}): Promise<FakeDb> {
  const db = await installFakeDb(page, {
    node_types: NODE_TYPES,
    profiles: [{ id: ME, username: "me", display_name: "Me", avatar_url: null }, { id: SAM, username: "sam", display_name: "Sam", avatar_url: null }],
    builds: [{
      id: BUILD, creator_id: mine ? ME : SAM, slug: "router", title: "Ticket router", outcome: "Sends each support ticket to a team.", shape: "app", status: "published", completeness: 60,
      hero_node_id: null, cover_media_id: null, parent_build_id: null, rebuild_note: null, made_with: [], models_used: [], rebuild_count: 0, in_review: false, rebuild_light: false,
      created_at: "2026-11-02T00:00:00Z", updated_at: "2026-11-02T00:00:00Z", published_at: "2026-11-04T00:00:00Z", making: sessionNote ? { ...MAKING, sessions_meta: { ...MAKING.sessions_meta, k1: { ...MAKING.sessions_meta.k1, note: sessionNote } } } : MAKING,
    }],
    build_nodes: nodes.map((row) => ({ ...row, payload: { ...(row.payload as Row) } })),
    ...extra,
  }, options);
  await signIn(page);
  await page.goto(path, { waitUntil: "load" });
  await page.getByTestId("build-list").waitFor({ timeout: 60_000 });
  return db;
}

export const table = (db: FakeDb, name: string) => (db.tables.get(name) ?? []) as Row[];
