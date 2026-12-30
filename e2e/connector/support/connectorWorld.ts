// MC-00 Part 3: the sample hub the connector reference's pictures show (design/reference/connector/README.md, "Sample data the
// pictures show"), served by the fake backend for the MC walks.
//
// THE BACKEND IS FAKED, as the tier 3 and Map visualiser specs do: `installFakeDb` answers /rest/v1/, auth, functions and storage,
// `servePictures` serves the iht build's pictures, and `signIn` signs in as the iht build's builder (Amara, `MEMBER`). The iht build
// is the Map visualiser fixture (`seedFor("iht")`), as a draft (`draftSeed("iht")`) or as published.
//
// THE HUB'S TABLES, AS THEIR PROMPTS NAME THEM. Each source is an `import_sessions` row (today's table) and, since MC-07, an
// `import_sources` row (MC-05) in a `source_groups` group (MC-07); the connected tools are the auth server's grants
// (`/auth/v1/user/oauth/grants`); `suggest_source_groups` answers a count, as MC-07's function does. The reads and the switches
// are served in the shapes MC-08 and MC-09 name (`source_reads`, `connector_permissions`), so the hub's frames show what the
// pictures show; the page reads each only when it answers. Since MC-15 the iht draft's `composed_drafts` row (MC-06) and the
// build page's `composed_line` answer (MC-15) are served too, so frames 05 and 06 show what the pictures show. `import_sessions.client` admits six values (`claude`, `claude-code`, `chatgpt`, `cursor`, `web`,
// `unknown`), so a source from Codex, n8n or Lovable is stored as `unknown`, as the live table would store it. The fake answers
// whole rows, so the columns Drafts selects by JSON path (`first_prompt`, `user_turns`, `assistant_turns`) are on the row itself.
//
// The reference names 7 of the 14 sources; the other 7 are filled in here to make the counts the pictures show add up (three
// groups of 5, 3 and 2, 3 "Not in a build", and 1 already in the iht draft). They are marked `named: false`.

import type { Page } from "@playwright/test";

import { installFakeDb, type FakeDb } from "../../a11y/fakeDb";
import { MAP_VISUALISER_BUILDS, seedFor } from "../../fixtures/map-visualiser";
import { servePictures } from "../../fixtures/map-visualiser/storage";
import { draftSeed } from "../../map-visualiser/composer";
import { MEMBER, signIn } from "../../pagestate/network";

/** "Today" in the pictures: "2 h ago", "yesterday", "6 days ago" (12 Dec) and "16 Dec 09:12" all read from here. */
export const CONNECTOR_NOW = "2026-12-18T15:00:00Z";

/** The iht build: "Inheritance tax desk calculator", 6 sessions. */
export const IHT = MAP_VISUALISER_BUILDS.iht.build;

/** The four switches on Connect and Manage, by scope (the reference README, "Permissions"). */
export type Scope = "sources:write" | "drafts:write" | "sources:read" | "proposals:write";

/** The tool that sent a source, as the hub names it. Never "app" for a harness. */
export type ToolName = "Claude Code" | "Claude" | "Cursor" | "ChatGPT" | "Codex" | "n8n" | "Lovable";

/** How a source arrived, as the sources list says it. */
export type Arrival = "Session file" | "Connector" | "Export" | "File" | "Code download";

export type GroupKey = "iht" | "invoices" | "dance";

export interface SampleSource {
  id: string;
  tool: ToolName;
  title: string;
  /** The repo, folder or file it came from: "iht-desk", "conversations.json", "Claude chat". */
  project: string;
  arrival: Arrival;
  sentAt: string;
  group: GroupKey | null;
  /** In a draft already (the iht draft), so neither in a group nor "Not in a build". */
  inDraft: boolean;
  /** Whether the reference names it (true) or MC-00 filled it in to make the counts add up (false). */
  named: boolean;
  /** What `import_sessions.client` would hold for it. */
  client: "claude" | "claude-code" | "chatgpt" | "cursor" | "unknown";
  userTurns: number;
  assistantTurns: number;
}

export interface SampleGroup {
  key: GroupKey;
  name: string;
  /** Why these belong together: metadata only (decision 8). */
  why: string;
  when: string;
}

export interface SampleTool {
  name: ToolName;
  connectedAt: string;
  scopes: readonly Scope[];
}

export interface SampleRead {
  tool: ToolName;
  at: string;
  /** "3 sources", "1 source", or the group list. */
  what: string;
  about: string;
}

const id = (n: number) => `6c000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

const SOURCES: readonly SampleSource[] = [
  // The seven the reference names, in the order its sources list shows them.
  { id: id(1), tool: "Claude Code", title: "Build the IHT calculator engine", project: "iht-desk", arrival: "Session file", sentAt: "2026-12-18T13:00:00Z", group: "iht", inDraft: false, named: true, client: "claude-code", userTurns: 93, assistantTurns: 93 },
  { id: id(2), tool: "Claude Code", title: "Fix the residence band taper", project: "iht-desk", arrival: "Session file", sentAt: "2026-12-17T16:20:00Z", group: "iht", inDraft: false, named: true, client: "claude-code", userTurns: 20, assistantTurns: 21 },
  { id: id(3), tool: "Cursor", title: "Gift timeline chart", project: "iht-desk", arrival: "Connector", sentAt: "2026-12-16T11:05:00Z", group: "iht", inDraft: false, named: true, client: "cursor", userTurns: 11, assistantTurns: 11 },
  { id: id(4), tool: "ChatGPT", title: "Rules research, 2026/27 bands", project: "conversations.json", arrival: "Export", sentAt: "2026-12-15T09:40:00Z", group: "iht", inDraft: false, named: true, client: "chatgpt", userTurns: 17, assistantTurns: 17 },
  { id: id(5), tool: "Claude", title: "Invoice fields to extract", project: "Claude chat", arrival: "Connector", sentAt: "2026-12-12T10:15:00Z", group: "invoices", inDraft: false, named: true, client: "claude", userTurns: 8, assistantTurns: 8 },
  { id: id(6), tool: "n8n", title: "Invoices to Sheets.json", project: "workflow file", arrival: "File", sentAt: "2026-12-09T14:00:00Z", group: "invoices", inDraft: false, named: true, client: "unknown", userTurns: 0, assistantTurns: 0 },
  { id: id(7), tool: "Codex", title: "Add dark mode", project: "portfolio", arrival: "Session file", sentAt: "2026-12-02T18:30:00Z", group: null, inDraft: false, named: true, client: "unknown", userTurns: 14, assistantTurns: 14 },
  // The seven "Show 7 more" hides. "Edge-case tests" is in the reference's group panel; "Rules notes" is in its Manage panel.
  { id: id(8), tool: "Claude Code", title: "Edge-case tests", project: "iht-desk", arrival: "Session file", sentAt: "2026-12-01T15:10:00Z", group: "iht", inDraft: false, named: true, client: "claude-code", userTurns: 29, assistantTurns: 29 },
  { id: id(9), tool: "Claude", title: "Rules notes", project: "Claude chat", arrival: "Connector", sentAt: "2026-12-02T09:00:00Z", group: null, inDraft: false, named: true, client: "claude", userTurns: 6, assistantTurns: 6 },
  { id: id(10), tool: "Claude", title: "Sheet columns for the totals", project: "Claude chat", arrival: "Connector", sentAt: "2026-12-11T12:30:00Z", group: "invoices", inDraft: false, named: false, client: "claude", userTurns: 5, assistantTurns: 5 },
  { id: id(11), tool: "Lovable", title: "dance-studio code download", project: "dance-studio", arrival: "Code download", sentAt: "2026-12-14T10:00:00Z", group: "dance", inDraft: false, named: false, client: "unknown", userTurns: 0, assistantTurns: 0 },
  { id: id(12), tool: "Cursor", title: "Booking form checks", project: "dance-studio", arrival: "Connector", sentAt: "2026-12-14T16:45:00Z", group: "dance", inDraft: false, named: false, client: "cursor", userTurns: 9, assistantTurns: 9 },
  { id: id(13), tool: "Codex", title: "Portfolio image sizes", project: "portfolio", arrival: "Session file", sentAt: "2026-12-03T08:20:00Z", group: null, inDraft: false, named: false, client: "unknown", userTurns: 4, assistantTurns: 4 },
  { id: id(14), tool: "Claude Code", title: "Planning sheet columns", project: "iht-desk", arrival: "Session file", sentAt: "2026-11-26T10:00:00Z", group: null, inDraft: true, named: false, client: "claude-code", userTurns: 12, assistantTurns: 12 },
];

const GROUPS: readonly SampleGroup[] = [
  { key: "iht", name: "Inheritance tax calculator", why: "Same repo iht-desk · 4 files in common", when: "26 Nov to today" },
  { key: "invoices", name: "Invoices to Sheets", why: "invoices.pdf in all three", when: "9 to 12 Dec" },
  { key: "dance", name: "Dance studio bookings", why: "Same repo dance-studio", when: "14 Dec" },
];

/** Claude's switches are Manage's (`03-proposed-manage-tool.jpg`): send, compose and read on, prepare off. The hub's list line in
 * `01-proposed-sources-hub.jpg` says "Send · read · prepare" for Claude; the two pictures disagree and the Manage panel is followed. */
const TOOLS: readonly SampleTool[] = [
  { name: "Claude Code", connectedAt: "2026-11-26T09:00:00Z", scopes: ["sources:write", "sources:read"] },
  { name: "Claude", connectedAt: "2026-12-02T08:30:00Z", scopes: ["sources:write", "drafts:write", "sources:read"] },
  { name: "Cursor", connectedAt: "2026-12-01T12:00:00Z", scopes: ["sources:write"] },
  { name: "Codex", connectedAt: "2026-12-02T18:00:00Z", scopes: ["sources:write"] },
];

/** The two reads today. */
const READS: readonly SampleRead[] = [
  { tool: "Claude", at: "2026-12-18T14:02:00Z", what: "3 sources", about: "Inheritance tax calculator" },
  { tool: "Claude Code", at: "2026-12-18T11:40:00Z", what: "1 source", about: "Fix the residence band taper" },
];

/** Each connected tool's OAuth client id, as the grants and the rows carry it. */
const CLIENT_IDS: Record<ToolName, string> = {
  "Claude Code": "0c000000-0000-4000-8000-00000000c1a0",
  Claude: "0c000000-0000-4000-8000-00000000c1a1",
  Cursor: "0c000000-0000-4000-8000-00000000c1a2",
  Codex: "0c000000-0000-4000-8000-00000000c1a3",
  ChatGPT: "",
  n8n: "",
  Lovable: "",
};

const GROUP_IDS: Record<GroupKey, string> = {
  iht: "6c000000-0000-4000-8000-0000000000a1",
  invoices: "6c000000-0000-4000-8000-0000000000a2",
  dance: "6c000000-0000-4000-8000-0000000000a3",
};

/** The reasons each group's suggestion stored (MC-07's codes). */
const GROUP_REASONS: Record<GroupKey, unknown[]> = {
  iht: [{ code: "same_repo", value: "iht-desk", count: 4 }, { code: "shared_files", count: 4 }],
  invoices: [{ code: "shared_files", count: 1 }],
  dance: [{ code: "same_repo", value: "dance-studio", count: 2 }],
};

/** The composed iht draft's right panel (`05-proposed-composed-draft.jpg`). */
const COMPOSED = {
  buildId: IHT.id,
  composedBy: "Claude" as ToolName,
  values: { total: 48, quoted: 31, read_from_file: 9, ai_written: 7, rebuilt: 1 },
  gaps: 2,
  rebuiltStep: 9,
  /** The build page's line (`06-proposed-build-line.jpg`). */
  line: "Composed with Claude from 6 sessions in 6 tools · prompts quoted from their sessions",
};

export const CONNECTOR_WORLD = {
  now: CONNECTOR_NOW,
  draft: { id: IHT.id, slug: IHT.slug, title: IHT.title, sessions: MAP_VISUALISER_BUILDS.iht.sessions.length },
  sources: SOURCES,
  groups: GROUPS,
  tools: TOOLS,
  reads: READS,
  composed: COMPOSED,
} as const;

const KIND: Record<Arrival, string | null> = { "Session file": "session_log", Export: "export_file", Connector: null, File: null, "Code download": null };
const REPOS = new Set(["iht-desk", "dance-studio", "portfolio"]);

/** One source as MC-05's `import_sources` row. Metadata only, as the table holds. */
function sourceRow(source: SampleSource) {
  return {
    id: source.id,
    user_id: MEMBER.id,
    client_id: CLIENT_IDS[source.tool] || null,
    tool: source.tool,
    title: source.title,
    source_kind: KIND[source.arrival],
    project_hints: REPOS.has(source.project) ? { repo: source.project } : { project: source.project },
    known_losses: source.tool === "Cursor" && source.group === "iht" ? ["turns_short_of_declared"] : [],
    revision: 1,
    created_at: source.sentAt,
    updated_at: source.sentAt,
    deleted_at: null,
  };
}

/** Which read it was (MC-08's `source_reads.kind`): a list of drafts and groups, a list of sources, or one source. */
type ReadKind = "list_my_work" | "list_sources" | "get_source";

/** One read as MC-08's `source_reads` row, at `at`, of `sources` (by title) or of the group list. `id` and `kind` are the
 * two columns MC-08 added (design/audits/mc/mc-08-before.md). */
function readRow(n: number, tool: ToolName, at: string, titles: string[], group: GroupKey | null) {
  const kind: ReadKind = titles.length === 0 ? "list_my_work" : titles.length === 1 && !group ? "get_source" : "list_sources";
  return {
    id: `6c000000-0000-4000-8000-0000000008${String(n).padStart(2, "0")}`,
    kind,
    user_id: MEMBER.id,
    client_id: CLIENT_IDS[tool],
    tool,
    source_ids: titles.map((title) => SOURCES.find((s) => s.title === title)!.id),
    group_id: group ? GROUP_IDS[group] : null,
    at,
  };
}

/** The hub's rows: sources, groups and their members, the reads of this week, the switches. */
function hubSeed(): Record<string, unknown[]> {
  const perms = (tool: SampleTool) => ({
    user_id: MEMBER.id,
    client_id: CLIENT_IDS[tool.name],
    sources_write: tool.scopes.includes("sources:write"),
    drafts_write: tool.scopes.includes("drafts:write"),
    sources_read: tool.scopes.includes("sources:read"),
    proposals_write: tool.scopes.includes("proposals:write"),
    // MC-09 adds when the builder last changed a switch (design/audits/mc/mc-09-before.md).
    updated_at: tool.connectedAt,
  });
  return {
    import_sources: SOURCES.map(sourceRow),
    source_groups: GROUPS.map((g, i) => ({ id: GROUP_IDS[g.key], user_id: MEMBER.id, name: g.name, origin: "suggested", reasons: GROUP_REASONS[g.key], dismissed_at: null, updated_at: `2026-12-18T1${4 - i}:00:00Z` })),
    source_group_members: SOURCES.filter((s) => s.group).map((s) => ({ group_id: GROUP_IDS[s.group as GroupKey], source_id: s.id, user_id: MEMBER.id })),
    source_reads: [
      readRow(1, "Claude", "2026-12-18T14:02:00Z", ["Build the IHT calculator engine", "Fix the residence band taper", "Gift timeline chart"], "iht"),
      readRow(2, "Claude Code", "2026-12-18T11:40:00Z", ["Fix the residence band taper"], null),
      readRow(3, "Claude", "2026-12-16T09:12:00Z", ["Invoice fields to extract"], null),
      readRow(4, "Claude", "2026-12-15T10:20:00Z", [], null),
      readRow(5, "Claude", "2026-12-14T16:05:00Z", ["Rules notes"], null),
    ],
    connector_permissions: TOOLS.map(perms),
    blocked_grants: [],
  };
}

/** The auth server's grants for the four connected tools (what `supabase.auth.oauth.listGrants()` answers). */
export const CONNECTOR_GRANTS = TOOLS.map((tool) => ({
  client: { id: CLIENT_IDS[tool.name], name: tool.name, uri: null },
  scopes: ["openid"],
  granted_at: tool.connectedAt,
}));

/** One source as today's `import_sessions` row: `parsed` while it waits, `claimed` once it is in the iht draft. */
function sessionRow(source: SampleSource) {
  return {
    id: source.id,
    source_id: source.id,
    user_id: MEMBER.id,
    client: source.client,
    model: null,
    status: source.inDraft ? "claimed" : "parsed",
    target_build_id: null,
    build_id: source.inDraft ? IHT.id : null,
    content_hash: null,
    created_at: source.sentAt,
    updated_at: source.sentAt,
    first_prompt: source.title,
    second_prompt: null,
    user_turns: source.userTurns,
    assistant_turns: source.assistantTurns,
    // Non-null, so the read that skips unfinished imports keeps it. No content: the walk never needs it.
    proposal: { events: [], nodes: [], summary: { user_turn_count: source.userTurns, assistant_turn_count: source.assistantTurns } },
  };
}

/**
 * The iht draft's rebuilt prompt. The reference rebuilt step 9 of its own sample; the fixture's draft numbers its steps its own
 * way and holds eight prompts, so the last of them stands in, and the card names it by the composer's own number.
 */
function rebuiltNodeId(seed: Record<string, unknown[]>): string | null {
  const prompts = (seed.build_nodes as { id: string; type: string; parent_id: string | null; position: number | null }[])
    .filter((n) => n.type === "prompt" && !n.parent_id)
    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
  return prompts[prompts.length - 1]?.id ?? null;
}

/**
 * MC-15: the iht draft's MC-06 record, as `05-proposed-composed-draft.jpg` shows it: composed by Claude today at 14:06 from 5
 * sources in 3 tools, 48 values (31 quoted, 9 read from files, 7 written by Claude, 1 rebuilt), 2 gaps, step 9 rebuilt, no
 * secrets. The source ids are the iht group's.
 */
function composedRow(seed: Record<string, unknown[]>) {
  return {
    build_id: COMPOSED.buildId,
    user_id: MEMBER.id,
    client_id: CLIENT_IDS.Claude,
    composed_by: COMPOSED.composedBy,
    composed_at: "2026-12-18T14:06:00Z",
    revision: 1,
    source_ids: SOURCES.filter((s) => s.group === "iht").map((s) => s.id),
    tools: ["Claude Code", "Cursor", "ChatGPT"],
    counts: { values: COMPOSED.values.total, sessions: 6, by_source: { quoted: 31, read_from_file: 9, from_conversation: 0, ai_written: 7, rebuilt: 1 } },
    gaps: [
      { text: "How the chart in session 4 reached the calculator", node_id: null },
      { text: "Cursor's export left out its tool calls", node_id: null },
    ],
    rebuilt: [{ key: "step-9", node_id: rebuiltNodeId(seed), settled: null }],
    ai_written: [],
    description_ai: true,
    secrets: [],
  };
}

/** MC-15: what `composed_line` answers for the posted iht build (`06-proposed-build-line.jpg`). */
export const COMPOSED_LINE = { composed_by: COMPOSED.composedBy, sessions: 6, tools: 6, rebuilt: 0, approach: null, written_prompts: 0, quoted_prompts: 31 };

/** What else a walk adds to the world: a raw send's rows (`claudeCodeSend`). */
export interface WorldExtras {
  import_sessions?: unknown[];
  import_sources?: unknown[];
  /** RE-06: what differs in the iht draft's `composed_drafts` row. */
  composed?: Record<string, unknown>;
}

/** The rows the fake database is seeded with: the iht build as a draft (or published, for `/b2`), and every source as a session. */
export function connectorSeed(build: "draft" | "published" = "draft", extras: WorldExtras = {}): Record<string, unknown[]> {
  const seed = build === "draft" ? draftSeed("iht") : seedFor("iht");
  const hub = hubSeed();
  return {
    ...seed,
    // The fake answers rows in the order they are seeded, not by `order`: a send made today goes first, as the hub lists it.
    import_sessions: [...(extras.import_sessions ?? []), ...SOURCES.map(sessionRow)],
    ...hub,
    import_sources: [...(extras.import_sources ?? []), ...hub.import_sources],
    composed_drafts: [{ ...composedRow(seed), ...extras.composed }],
  };
}

/** The fake backend with the sample hub, the iht pictures, and the builder signed in. Call before the first `goto`. */
export async function installConnectorWorld(page: Page, options: { build?: "draft" | "published"; extras?: WorldExtras } = {}): Promise<FakeDb> {
  const db = await installFakeDb(page, connectorSeed(options.build ?? "draft", options.extras), {
    rpcs: { suggest_source_groups: GROUPS.length, composed_line: COMPOSED_LINE },
  });
  await servePictures(page);
  await signIn(page);
  // Registered last, so it answers before the sign-in's own auth routes.
  await page.route(/\/auth\/v1\/user\/oauth\/grants/, (route) =>
    route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(CONNECTOR_GRANTS) }),
  );
  return db;
}
