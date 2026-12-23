/* UI-P46 — the Drafts page's words, as pure functions.

   Titles, the meta lines, the session's date and the + menu's items. No React,
   no data access: `DraftsView` renders what these return and the tests read it.
   The relative time is the feed's own `shortAgo` ("17m", "2d"), not a new one. */

import { NO_HARNESS } from "@/lib/build/harnessWords";
import { hasTitle } from "@/lib/build/publish";
import type { DraftListItem, DraftTopic } from "@/lib/build/drafts";
import type { SessionSummary } from "@/lib/build/sessions";
import { shortAgo } from "@/pages/site/home/homeModel";

export const UNTITLED = "Untitled build";

/** Drafts the + menu offers beside the target and "Start a new build". */
export const MENU_DRAFTS_MAX = 8;

/** The characters of the first prompt the + button's accessible name keeps. */
export const ADD_LABEL_MAX = 60;

const CLIENT_LABEL: Record<string, string> = {
  claude: "Claude",
  "claude-code": "Claude Code",
  chatgpt: "ChatGPT",
  cursor: "Cursor",
  web: "Pasted",
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

/** An empty title, or the placeholder, reads "Untitled build" in `--text2`. */
export function isUntitled(title: string | null | undefined): boolean {
  const clean = (title ?? "").trim();
  return clean === "" || clean === UNTITLED;
}

export function draftTitle(title: string | null | undefined): string {
  return isUntitled(title) ? UNTITLED : (title as string).trim();
}

/**
 * UX-03 P7: what a draft's row says: its title, or, with none of its own (`hasTitle`), its first prompt's text on one line (the
 * row cuts it with an ellipsis). Display only: never written to the draft's title, which the title rules read as untitled.
 * A draft with no prompt keeps "Untitled build".
 */
/** UX-03 P7: the drafts with their first prompts put in, from `listDraftFirstPrompts`. While those are on their way, as they are. */
export function withFirstPrompts(drafts: readonly DraftListItem[], prompts: ReadonlyMap<string, string> | undefined): DraftListItem[] {
  return prompts ? drafts.map((draft) => ({ ...draft, firstPrompt: prompts.get(draft.id) ?? null })) : [...drafts];
}

/** UX-09 P3: the drafts with the topic each was made for, from `listDraftTopics`. While that is on its way, as they are. */
export function withTopics(drafts: readonly DraftListItem[], topics: ReadonlyMap<string, DraftTopic> | undefined): DraftListItem[] {
  return topics ? drafts.map((draft) => ({ ...draft, madeFor: topics.get(draft.id) ?? null })) : [...drafts];
}

/** UX-09 P3: "For @maya's topic", under a draft made in a reply; CN-12: "Rebuild of Invoice reader", under one made from a posted build. */
export function draftForLine(draft: Pick<DraftListItem, "madeFor" | "rebuildOf">): string | null {
  if (draft.madeFor) return `For @${draft.madeFor.handle}'s post`;
  return draft.rebuildOf ? `Rebuild of ${draft.rebuildOf}` : null;
}

export function draftRowTitle(draft: Pick<DraftListItem, "title" | "firstPrompt">): string {
  if (hasTitle(draft.title)) return (draft.title as string).trim();
  const prompt = (draft.firstPrompt ?? "").replace(/\s+/g, " ").trim();
  return prompt || UNTITLED;
}

/** "2 sessions", "1 session", "No sessions". */
export function draftSessions(draft: Pick<DraftListItem, "sessionCount">): string {
  const n = draft.sessionCount;
  return n === 0 ? "No sessions" : `${n} session${n === 1 ? "" : "s"}`;
}

/** "edited 17m ago", "edited just now"; empty when the time is not known. */
export function draftEdited(draft: Pick<DraftListItem, "updatedAt">, now: number): string {
  const ago = shortAgo(draft.updatedAt, now);
  return ago === "" ? "" : ago === "now" ? "edited just now" : `edited ${ago} ago`;
}

/** "2 sessions · edited 17m ago", "No sessions · edited just now". */
export function draftMeta(draft: Pick<DraftListItem, "sessionCount" | "updatedAt">, now: number): string {
  return [draftSessions(draft), draftEdited(draft, now)].filter(Boolean).join(" · ");
}

/** "Today", "Yesterday", or "3 Oct". */
export function sessionDate(iso: string, now: number): string {
  const at = new Date(iso);
  if (Number.isNaN(at.getTime())) return "";
  const today = new Date(now);
  const startOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((startOf(today) - startOf(at)) / 86_400_000);
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  return `${at.getDate()} ${MONTHS[at.getMonth()]}`;
}

/** CA-14 P5: the app a session came from, as the client names it; null when the client is unknown. */
export function sessionApp(session: Pick<SessionSummary, "client">): string | null {
  return CLIENT_LABEL[session.client ?? ""] ?? null;
}

/** The model's name, or the client that sent the session when there is none. */
export function sessionSource(session: Pick<SessionSummary, "modelName" | "client">): string {
  return session.modelName || CLIENT_LABEL[session.client ?? ""] || NO_HARNESS;
}

/**
 * CN-07 (H34): a session's detail line, "<harness> · <date>", then "for <draft>" when the connector was aimed at one, then "In n
 * drafts". A session whose harness isn't known starts at its date. The model is not drawn beside a session.
 */
export function sessionMeta(session: SessionSummary, drafts: readonly DraftListItem[], now: number): string {
  const parts = [sessionApp(session), sessionDate(session.createdAt, now)].filter(Boolean) as string[];
  const target = session.targetBuildId ? drafts.find((d) => d.id === session.targetBuildId) : undefined;
  if (target) parts.push(`for ${draftTitle(target.title)}`);
  const inDrafts = (session.draftIds ?? (session.buildId ? [session.buildId] : [])).length;
  if (inDrafts > 0) parts.push(`In ${inDrafts} ${inDrafts === 1 ? "draft" : "drafts"}`);
  return parts.join(" · ");
}

/** The sessions shown before "Show all". */
export const SESSIONS_SHOWN = 8;

/** "2 connected tools", "1 connected tool", "No connected tools": the hub's words (MC-15). */
export function connectionsMeta(count: number): string {
  return count === 0 ? "No connected tools" : `${count} ${count === 1 ? "connected tool" : "connected tools"}`;
}

/** MC-15: under the connected tools, before the hub: what they send and where it lands. */
export const CONNECTED_TOOLS_LINE = "Your connected tools send sessions here, raw or composed into a draft.";

/** SV-08: the drafts shown before "Show n more". */
export const DRAFTS_SHOWN = 12;

/** The drafts head: "28 drafts". */
export function draftsMeta(count: number): string {
  return `${count} ${count === 1 ? "draft" : "drafts"}`;
}

/** The sessions head: "8 sessions". */
export function sessionsMeta(count: number, _canDrag?: boolean): string {
  return `${count} ${count === 1 ? "session" : "sessions"}`;
}

export interface ConnectedTool {
  client: string;
  name: string;
  lastImport: string;
}

/** SV-08: the tools the sessions came from, newest first, each with the date of its latest session ("10 Oct"). Unknown tools are not listed. */
export function connectedTools(sessions: readonly Pick<SessionSummary, "client" | "createdAt">[], now: number): ConnectedTool[] {
  const latest = new Map<string, string>();
  for (const s of sessions) {
    if (!s.client || s.client === "web" || !CLIENT_LABEL[s.client] || Number.isNaN(new Date(s.createdAt).getTime())) continue;
    const seen = latest.get(s.client);
    if (!seen || s.createdAt > seen) latest.set(s.client, s.createdAt);
  }
  return [...latest.entries()]
    .sort((a, b) => (a[1] < b[1] ? 1 : -1))
    .map(([client, at]) => ({ client, name: CLIENT_LABEL[client], lastImport: sessionDate(at, now) }));
}

export function promptLine(session: Pick<SessionSummary, "firstPrompt">): string {
  return session.firstPrompt ?? "Untitled session";
}

export function addLabel(session: Pick<SessionSummary, "firstPrompt">): string {
  const text = promptLine(session);
  const clipped = text.length > ADD_LABEL_MAX ? `${text.slice(0, ADD_LABEL_MAX).trimEnd()}…` : text;
  return `Add “${clipped}” to a build`;
}

/** A session in a build: the draft's title, or "a build" when the draft is not in the list. */
export function attachedTitle(session: Pick<SessionSummary, "buildId">, drafts: readonly DraftListItem[]): string {
  const draft = drafts.find((d) => d.id === session.buildId);
  return draft ? draftTitle(draft.title) : "a build";
}

export type MenuItem =
  | { key: string; label: string; kind: "target"; buildId: string }
  | { key: string; label: string; kind: "new" }
  | { key: string; label: string; kind: "draft"; buildId: string }
  | { key: string; label: string; kind: "open"; buildId: string };

/**
 * The + menu of a session, in order (CA-12). A finished session is never used up: it can go into a new build or any
 * draft, so each draft it is not in is "Add to"; one it is already in is "Open", since adding it again would make a
 * second copy of its tiles there.
 */
export function menuItems(session: SessionSummary, drafts: readonly DraftListItem[]): MenuItem[] {
  const items: MenuItem[] = [];
  const inDrafts = new Set(session.draftIds ?? (session.buildId ? [session.buildId] : []));
  const target = session.targetBuildId ? drafts.find((d) => d.id === session.targetBuildId) : undefined;
  if (target && !inDrafts.has(target.id)) items.push({ key: "target", kind: "target", buildId: target.id, label: `Add to ${draftTitle(target.title)}` });
  items.push({ key: "new", kind: "new", label: "Start a new build" });
  for (const draft of drafts.slice(0, MENU_DRAFTS_MAX)) {
    items.push(
      inDrafts.has(draft.id)
        ? { key: `open-${draft.id}`, kind: "open", buildId: draft.id, label: `Open ${draftTitle(draft.title)}` }
        : { key: `draft-${draft.id}`, kind: "draft", buildId: draft.id, label: `Add to ${draftTitle(draft.title)}` },
    );
  }
  return items;
}

/** The + menu of a session already in a build: one way on. */
export function attachedMenuItems(session: SessionSummary, drafts: readonly DraftListItem[]): MenuItem[] {
  if (!session.buildId) return [];
  return [{ key: "open", kind: "open", buildId: session.buildId, label: `Open ${attachedTitle(session, drafts)}` }];
}

/* ── MC-05: sources ── */

/** "14 sources", "1 source", "No sources". */
export function sourcesMeta(count: number): string {
  return count === 0 ? "No sources" : `${count} ${count === 1 ? "source" : "sources"}`;
}

/** How a source arrived, in the site's words (MC-03's kinds). A send that did not say came through the connector. */
const ARRIVED: Record<string, string> = {
  export_file: "Export",
  session_log: "Session file",
  paste: "Pasted",
  model_supplied: "From the conversation",
};

export function sourceArrived(source: { sourceKind: string | null }): string {
  return ARRIVED[source.sourceKind ?? ""] ?? "Connector";
}

/** A source's title, "Untitled source" with none, and "Source deleted" once the builder has deleted it. */
export function sourceLabel(source: { title: string | null; deletedAt: string | null }): string {
  if (source.deletedAt) return "Source deleted";
  const title = (source.title ?? "").replace(/\s+/g, " ").trim();
  return title || "Untitled source";
}

/** A source's detail line: the tool, how it arrived, when, and the revision past the first. "Claude Code · Session file · Today". */
export function sourceMeta(
  source: { tool: string | null; sourceKind: string | null; updatedAt: string; revision: number },
  now: number,
): string {
  return [source.tool, sourceArrived(source), sessionDate(source.updatedAt, now), source.revision > 1 ? `revision ${source.revision}` : null]
    .filter(Boolean)
    .join(" · ");
}
