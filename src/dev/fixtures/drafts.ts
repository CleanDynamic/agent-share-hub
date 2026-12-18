/* UI-P46 — Drafts' sample data, as `DraftsView` takes it.

   DEV ONLY (imported from `src/pages/dev/**` and `src/dev/**`, and by the
   view's unit test). There is no board for this page, so the rows below are the
   prompt's own table, with times written as offsets from a fixed `now` so the
   page reads the same on any day. Nothing here reaches a production bundle. */

import { readOf } from "@/components/pagestate/pageStateModel";
import type { DraftListItem } from "@/lib/build/drafts";
import type { SessionSummary } from "@/lib/build/sessions";
import type { SourcesRead } from "@/lib/build/sources";
import type { DesignState } from "@/dev/useDesignTheme";
import type { DraftsViewProps } from "@/pages/site/drafts/DraftsView";

/** 6 Oct 2026, mid-morning (UTC): "2 Oct" and "14 Sep" are neither today nor yesterday. */
export const DRAFTS_NOW = Date.parse("2026-10-06T10:00:00.000Z");

const minutes = (n: number) => new Date(DRAFTS_NOW - n * 60_000).toISOString();
const days = (n: number) => minutes(n * 1440);

export const draftsFixture: DraftListItem[] = [
  { id: "d1", title: "Photo renamer by date taken", sessionCount: 2, updatedAt: minutes(17) },
  { id: "d2", title: "Untitled build", sessionCount: 1, updatedAt: days(2) },
  { id: "d3", title: "Inbox triage v2", sessionCount: 0, updatedAt: days(3) },
  { id: "d4", title: "First MCP test", sessionCount: 1, updatedAt: days(12) },
];

const session = (id: string, firstPrompt: string, modelName: string, createdAt: string): SessionSummary => ({
  id,
  client: "claude",
  model: modelName,
  modelName,
  targetBuildId: null,
  firstPrompt,
  promptCount: 3,
  turnCount: 6,
  createdAt,
  buildId: null,
});

export const sessionsFixture: SessionSummary[] = [
  session("s1", "Every morning at 7, sort my Gmail into Clients, Admin, Newsletters or Ignore.", "GPT-6 Astra", "2026-10-02T09:00:00.000Z"),
  session("s2", "The n8n workflow fails on the Outlook trigger. Why?", "GPT-6 Astra", "2026-10-02T08:00:00.000Z"),
  session("s3", "Make the triage rules editable from a Google Sheet.", "GPT-6.1 Sol", "2026-10-01T09:00:00.000Z"),
  session("s4", "Explain this contract clause like I am 12.", "Opus 5.5", "2026-09-14T09:00:00.000Z"),
  { ...session("s5", "Rename every photo in a folder by the date it was taken.", "Opus 5.5", "2026-09-30T09:00:00.000Z"), buildId: "d1", status: "claimed", draftIds: ["d1"] },
];

/** The view's props for a state; `?state=` on the dev page picks one. */
export function draftsViewProps(state: DesignState = "populated"): DraftsViewProps {
  const base: DraftsViewProps = {
    now: DRAFTS_NOW,
    draftsRead: readOf("ready", draftsFixture),
    sessionsRead: readOf("ready", sessionsFixture),
    drafts: draftsFixture,
    sessions: sessionsFixture,
    onAddToNew: () => undefined,
    onAddToDraft: () => undefined,
    onConnect: () => undefined,
  };
  if (state === "loading") return { ...base, draftsRead: readOf("loading"), sessionsRead: readOf("loading") };
  if (state === "error") return { ...base, draftsRead: readOf("error"), sessionsRead: readOf("error") };
  if (state === "empty") return { ...base, drafts: [], sessions: [], draftsRead: readOf("ready", []), sessionsRead: readOf("ready", []) };
  return base;
}

const HOUR = 3_600_000;
const ago = (ms: number): string => new Date(DRAFTS_NOW - ms).toISOString();

/** MC-05: the builder's kept sources, from the connector reference's sample data (design/reference/connector/README.md). */
export const sourcesFixture: SourcesRead = {
  live: true,
  count: 14,
  latest: [
    { id: "src-1", tool: "Claude Code", title: "Build the IHT calculator engine", sourceKind: "session_log", revision: 1, createdAt: ago(2 * HOUR), updatedAt: ago(2 * HOUR), deletedAt: null },
    { id: "src-2", tool: "Claude Code", title: "Fix the residence band taper", sourceKind: "session_log", revision: 2, createdAt: ago(30 * HOUR), updatedAt: ago(26 * HOUR), deletedAt: null },
    { id: "src-3", tool: "Cursor", title: "Gift timeline chart", sourceKind: null, revision: 1, createdAt: ago(50 * HOUR), updatedAt: ago(50 * HOUR), deletedAt: null },
    { id: "src-4", tool: "ChatGPT", title: "Rules research, 2026/27 bands", sourceKind: "export_file", revision: 1, createdAt: ago(74 * HOUR), updatedAt: ago(74 * HOUR), deletedAt: null },
  ],
};
