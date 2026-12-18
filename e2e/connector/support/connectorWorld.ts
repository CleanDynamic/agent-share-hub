// MC-00 Part 3: the sample hub the connector reference's pictures show (design/reference/connector/README.md, "Sample data the
// pictures show"), served by the fake backend for the MC walks.
//
// THE BACKEND IS FAKED, as the tier 3 and Map visualiser specs do: `installFakeDb` answers /rest/v1/, auth, functions and storage,
// `servePictures` serves the iht build's pictures, and `signIn` signs in as the iht build's builder (Amara, `MEMBER`). The iht build
// is the Map visualiser fixture (`seedFor("iht")`), as a draft (`draftSeed("iht")`) or as published.
//
// TODAY'S TABLES ONLY. The hub's own tables (Sources, groups, connected tools, reads) are written by MC-05, MC-07 and MC-08 and
// are not invented here. Until they are, the world keeps the hub as plain data (`CONNECTOR_WORLD`) for later prompts to serve from
// their own tables, and serves the one part today's pages can already read: each source as an `import_sessions` row, which Drafts
// lists under Sessions. `import_sessions.client` admits six values (`claude`, `claude-code`, `chatgpt`, `cursor`, `web`,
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

/** One source as today's `import_sessions` row: `parsed` while it waits, `claimed` once it is in the iht draft. */
function sessionRow(source: SampleSource) {
  return {
    id: source.id,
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

/** The rows the fake database is seeded with: the iht build as a draft (or published, for `/b2`), and every source as a session. */
export function connectorSeed(build: "draft" | "published" = "draft"): Record<string, unknown[]> {
  const seed = build === "draft" ? draftSeed("iht") : seedFor("iht");
  return { ...seed, import_sessions: SOURCES.map(sessionRow) };
}

/** The fake backend with the sample hub, the iht pictures, and the builder signed in. Call before the first `goto`. */
export async function installConnectorWorld(page: Page, options: { build?: "draft" | "published" } = {}): Promise<FakeDb> {
  const db = await installFakeDb(page, connectorSeed(options.build ?? "draft"));
  await servePictures(page);
  await signIn(page);
  return db;
}
