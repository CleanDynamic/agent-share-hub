/* MC-07: the hub's words, as pure functions. Headings are facts ("4 connected tools"), counts are counts, and nothing
   ranks or proves (design/prompts/mc-series/README.md, House rules). A harness is never an "app". No React, no data
   access: the hub's sections render what these return and the tests read it. */

import type { HubGroup, HubRead, HubSource, HubTool, Permissions, Reason } from "@/lib/build/hub";
import { SWITCHES } from "@/lib/build/hub";

import { sourceArrived, sourceLabel } from "./draftsModel";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

export const HUB_COPY = {
  groupsLine: "Grouped by shared repos, folders and files. Nothing is built until you choose.",
  groupsEmpty: "Sources that share a repo, a folder or files show up here as one build.",
  sourcesEmpty: "Nothing sent yet. Connect a tool and send a session to OpenBuilds.",
  allTools: "All tools",
  notInBuild: "Not in a build",
  inDraft: "In a draft",
  compose: "Compose here",
  ask: "Ask your AI",
  manage: "Manage",
  connect: "Connect a tool",
  toolsEmpty: "Connect Claude, ChatGPT, Cursor or a coding tool to send your work here.",
  keptHead: "Kept until you delete",
  keptLine: "Sources are stored with keys and passwords removed. Raw files are deleted after 7 days. Only your connected tools can read them, and only with your permission.",
  why: "Why these belong together",
  missing: "Missing",
  nothingMissing: "Nothing the sources report as missing.",
  openClaude: "Open in Claude",
  openChatGPT: "Open in ChatGPT",
  copy: "Copy",
  copied: "Copied.",
  sendRaw: "Send raw to a draft",
  notOneBuild: "Not one build",
  disconnectLine: "Stops its sends and reads at once. What it sent stays in your Sources.",
  disconnected: "Disconnected",
  switchesLater: "Shown as set for every tool. You can change them here once switches are turned on for your account.",
  neverLine: "It can never post anything, or read anyone else's drafts.",
  noReadsWeek: "No reads this week.",
  nothingSent: "Nothing sent.",
  readNotifications: "read your notifications",
  readThread: "read a thread from your notifications",
  notifications: "Notifications",
  thread: "A thread from your notifications",
  readBreakdown: "read a breakdown",
  breakdown: "A breakdown",
  readDraft: "read one of your drafts",
  draft: "A draft",
  readMaking: "read a build you're making",
  making: "A build you're making",
  readFeed: "read what's new from people you follow",
  feed: "What's new from people you follow",
  readCollection: "read a collection",
  collection: "A collection",
} as const;

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/* ── headings ── */

/** "3 builds found in your sources", "1 build found in your sources", "No builds found in your sources". */
export function groupsHead(count: number): string {
  return count === 0 ? "No builds found in your sources" : `${plural(count, "build")} found in your sources`;
}

/** "4 connected tools", "No connected tools". */
export function toolsHead(count: number): string {
  return count === 0 ? "No connected tools" : plural(count, "connected tool");
}

/** "2 reads today", "No reads today". */
export function readsHead(count: number): string {
  return count === 0 ? "No reads today" : `${plural(count, "read")} today`;
}

/* ── time ── */

const startOfDay = (ms: number) => {
  const d = new Date(ms);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
};

const dayMonth = (at: Date) => `${at.getDate()} ${MONTHS[at.getMonth()]}`;

/** "just now", "40 min ago", "2 h ago", "yesterday", "3 days ago", then "9 Dec". */
export function agoWords(iso: string, now: number): string {
  const then = Date.parse(iso);
  if (!Number.isFinite(then)) return "";
  const minutes = Math.max(0, Math.floor((now - then) / 60_000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const days = Math.round((startOfDay(now) - startOfDay(then)) / 86_400_000);
  if (days === 0) return `${Math.floor(minutes / 60)} h ago`;
  if (days === 1) return "yesterday";
  if (days < 7) return `${days} days ago`;
  return dayMonth(new Date(then));
}

/** "14:02", in the reader's own clock. */
export function clock(iso: string): string {
  const at = new Date(iso);
  if (Number.isNaN(at.getTime())) return "";
  return `${String(at.getHours()).padStart(2, "0")}:${String(at.getMinutes()).padStart(2, "0")}`;
}

/** "Today 14:02", "16 Dec 09:12". */
export function dayAndClock(iso: string, now: number): string {
  const then = Date.parse(iso);
  if (!Number.isFinite(then)) return "";
  const day = startOfDay(then) === startOfDay(now) ? "Today" : dayMonth(new Date(then));
  return `${day} ${clock(iso)}`;
}

/** A group's span: "14 Dec", "9 to 12 Dec", "26 Nov to 3 Dec", "26 Nov to today". */
export function spanWords(isos: readonly string[], now: number): string {
  const times = isos.map((iso) => Date.parse(iso)).filter(Number.isFinite).sort((a, b) => a - b);
  if (times.length === 0) return "";
  const first = new Date(times[0]);
  const last = new Date(times[times.length - 1]);
  if (startOfDay(times[0]) === startOfDay(times[times.length - 1])) return startOfDay(times[0]) === startOfDay(now) ? "today" : dayMonth(first);
  const end = startOfDay(last.getTime()) === startOfDay(now) ? "today" : dayMonth(last);
  const start = end !== "today" && first.getMonth() === last.getMonth() && first.getFullYear() === last.getFullYear() ? String(first.getDate()) : dayMonth(first);
  return `${start} to ${end}`;
}

/* ── groups ── */

/** A reason code in words. An unknown code says nothing rather than something wrong. */
export function reasonWords(reason: Reason): string | null {
  const n = typeof reason.count === "number" ? reason.count : 0;
  switch (reason.code) {
    case "same_repo":
      return reason.value ? `Same repo ${reason.value}` : null;
    case "same_folder":
      return reason.value ? `Same folder ${reason.value}` : null;
    case "same_project":
      return reason.value ? `Same workspace ${reason.value}` : null;
    case "shared_files":
      return n > 0 ? `${plural(n, "file")} in common` : null;
    case "overlapping_times":
      return n > 1 ? `${n} worked on at the same time` : null;
    default:
      return null;
  }
}

export function reasonsLine(reasons: readonly Reason[]): string {
  return reasons.map(reasonWords).filter(Boolean).join(" · ");
}

const sourcesOf = (group: HubGroup, sources: readonly HubSource[]) => {
  const byId = new Map(sources.map((s) => [s.id, s]));
  return group.sourceIds.map((id) => byId.get(id)).filter((s): s is HubSource => Boolean(s));
};

export { sourcesOf as groupSources };

/** The group card's line: its reasons, then its span. "Same repo iht-desk · 4 files in common · 26 Nov to today". */
export function groupLine(group: HubGroup, sources: readonly HubSource[], now: number): string {
  return [reasonsLine(group.reasons), spanWords(sourcesOf(group, sources).map((s) => s.createdAt), now)].filter(Boolean).join(" · ");
}

const toolName = (source: Pick<HubSource, "tool">) => source.tool ?? "Another tool";

/** The group's chips, by tool, most first: "Claude Code · 3". */
export function toolChips(group: HubGroup, sources: readonly HubSource[]): string[] {
  const counts = new Map<string, number>();
  for (const s of sourcesOf(group, sources)) counts.set(toolName(s), (counts.get(toolName(s)) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([tool, n]) => `${tool} · ${n}`);
}

/** The panel's subhead: "5 sources from 3 tools · 26 Nov to today". */
export function groupSubhead(group: HubGroup, sources: readonly HubSource[], now: number): string {
  const members = sourcesOf(group, sources);
  const tools = new Set(members.map(toolName)).size;
  return [`${plural(members.length, "source")} from ${plural(tools, "tool")}`, spanWords(members.map((s) => s.createdAt), now)].filter(Boolean).join(" · ");
}

const LOSS: Record<string, (n: number) => string> = {
  secrets_removed: (n) => `Keys or passwords removed from source ${n}`,
  chars_short_of_declared: (n) => `Source ${n} arrived shorter than it was sent`,
  turns_short_of_declared: (n) => `Source ${n} has fewer turns than its tool counted`,
};

/** What the group's sources report as missing (their `known_losses`), naming each by its number in the panel. */
export function missingLines(members: readonly HubSource[]): string[] {
  const lines: string[] = [];
  members.forEach((source, index) => {
    for (const code of source.knownLosses) {
      const line = LOSS[code];
      if (line) lines.push(line(index + 1));
    }
  });
  return lines;
}

/** The request Ask your AI hands over. It names the group, never what is in it. */
export function askRequest(groupName: string): string {
  const name = groupName.replace(/\s+/g, " ").replace(/"/g, "'").trim();
  return `Compose a build from my "${name}" sources on OpenBuilds. Quote prompts from the sources, and list what's missing.`;
}

/** The tools that take a prompt in a link. Any other tool gets Copy only, and Copy is always there: neither address is documented by its
 * maker. ChatGPT's is `prompt`, which only fills the box; `q` was reported in November 2026 to send at once for someone signed out. */
export function askLinks(request: string): Array<{ label: string; href: string }> {
  const q = encodeURIComponent(request);
  return [
    { label: HUB_COPY.openClaude, href: `https://claude.ai/new?q=${q}` },
    { label: HUB_COPY.openChatGPT, href: `https://chatgpt.com/?prompt=${q}` },
  ];
}

/* ── sources ── */

/** The group a source is in, by id. */
export function groupOfSource(groups: readonly HubGroup[]): Map<string, HubGroup> {
  const map = new Map<string, HubGroup>();
  for (const g of groups) for (const id of g.sourceIds) if (!map.has(id)) map.set(id, g);
  return map;
}

/** A source row's second line: "iht-desk · Inheritance tax calculator", "portfolio · Not in a build". */
export function sourceWhere(source: HubSource, group: HubGroup | undefined): string {
  const place = group ? group.name : source.inBuild ? HUB_COPY.inDraft : HUB_COPY.notInBuild;
  return [source.project, place].filter(Boolean).join(" · ");
}

export function sourceTitle(source: HubSource): string {
  return sourceLabel({ title: source.title, deletedAt: null });
}

export function sourceHow(source: HubSource): string {
  return [sourceArrived(source), source.revision > 1 ? `revision ${source.revision}` : null].filter(Boolean).join(" · ");
}

/** Sources that are in no group and no draft: what "Not in a build" counts. */
export function notInBuild(sources: readonly HubSource[], groups: readonly HubGroup[]): HubSource[] {
  const grouped = groupOfSource(groups);
  return sources.filter((s) => !s.inBuild && !grouped.has(s.id));
}

/** The tools the sources came from, for the "All tools" menu, most first. */
export function sourceTools(sources: readonly HubSource[]): string[] {
  const counts = new Map<string, number>();
  for (const s of sources) counts.set(toolName(s), (counts.get(toolName(s)) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([tool]) => tool);
}

/* ── connected tools ── */

const DOES: Record<keyof Permissions, string> = { sources_write: "send", drafts_write: "compose", sources_read: "read", proposals_write: "prepare" };

/** "Send · compose · read". Nothing turned on reads "Nothing turned on". */
export function mayDo(permissions: Permissions): string {
  const words = SWITCHES.filter((s) => permissions[s.key]).map((s) => DOES[s.key]);
  if (words.length === 0) return "Nothing turned on";
  return [words[0][0].toUpperCase() + words[0].slice(1), ...words.slice(1)].join(" · ");
}

/** A tool's line: "Sent 2 h ago · Send · read", "Nothing sent · Send · compose", "Disconnected". */
export function toolLine(tool: HubTool, now: number): string {
  if (tool.blocked) return HUB_COPY.disconnected;
  return [tool.lastSentAt ? `Sent ${agoWords(tool.lastSentAt, now)}` : "Nothing sent", mayDo(tool.permissions)].join(" · ");
}

/** Manage's subhead: "Connected 2 Dec · last sent 6 days ago". */
export function manageSubhead(tool: HubTool, now: number): string {
  const connected = Date.parse(tool.connectedAt);
  return [Number.isFinite(connected) ? `Connected ${dayMonth(new Date(connected))}` : null, tool.lastSentAt ? `last sent ${agoWords(tool.lastSentAt, now)}` : "nothing sent"]
    .filter(Boolean)
    .join(" · ");
}

/* ── reads ── */

export const readsToday = (reads: readonly HubRead[], now: number): HubRead[] => reads.filter((r) => Number.isFinite(Date.parse(r.at)) && startOfDay(Date.parse(r.at)) === startOfDay(now));

/** The tool that read, by its grant's name, else the name the log kept. */
const readerName = (read: HubRead, tools: readonly HubTool[]) => tools.find((t) => t.clientId === read.clientId)?.name ?? read.tool ?? "A connected tool";

/** What a read was about: its group's name, or its one source's title, or how many sources. */
function readAbout(read: HubRead, sources: readonly HubSource[], groups: readonly HubGroup[]): string | null {
  const group = read.groupId ? groups.find((g) => g.id === read.groupId) : undefined;
  if (group) return group.name;
  if (read.sourceIds.length === 1) {
    const one = sources.find((s) => s.id === read.sourceIds[0]);
    return one ? sourceTitle(one) : null;
  }
  return null;
}

/** A read of the inbox (MC-14), of a breakdown (RE-02), of a draft (RE-06) or of a build being made (RE-12), or of what's new or a collection (RE-17), in the hub's words, or null for a read of Sources. */
function namedRead(read: HubRead): { verb: string; what: string } | null {
  if (read.kind === "list_notifications") return { verb: HUB_COPY.readNotifications, what: HUB_COPY.notifications };
  if (read.kind === "get_notification_context") return { verb: HUB_COPY.readThread, what: HUB_COPY.thread };
  if (read.kind === "breakdown") return { verb: HUB_COPY.readBreakdown, what: HUB_COPY.breakdown };
  if (read.kind === "draft") return { verb: HUB_COPY.readDraft, what: HUB_COPY.draft };
  if (read.kind === "get_feed") return { verb: HUB_COPY.readFeed, what: HUB_COPY.feed };
  if (read.kind === "collection") return { verb: HUB_COPY.readCollection, what: HUB_COPY.collection };
  if (read.kind === "making") return { verb: HUB_COPY.readMaking, what: HUB_COPY.making };
  return null;
}

/** "Claude read 3 sources" over "14:02 · Inheritance tax calculator". A read of no sources is a list ("Group list"). */
export function readLines(read: HubRead, tools: readonly HubTool[], sources: readonly HubSource[], groups: readonly HubGroup[]): { title: string; line: string } {
  const n = read.sourceIds.length;
  const named = namedRead(read);
  const title = named
    ? `${readerName(read, tools)} ${named.verb}`
    : n === 0 ? `${readerName(read, tools)} read the group list` : `${readerName(read, tools)} read ${plural(n, "source")}`;
  return { title, line: [clock(read.at), readAbout(read, sources, groups)].filter(Boolean).join(" · ") };
}

/** Manage's read row: "3 sources · Inheritance tax calculator" over "Today 14:02". */
export function manageReadLines(read: HubRead, sources: readonly HubSource[], groups: readonly HubGroup[], now: number): { title: string; line: string } {
  const n = read.sourceIds.length;
  const what = namedRead(read)?.what ?? (n === 0 ? "Group list" : plural(n, "source"));
  return { title: [what, readAbout(read, sources, groups)].filter(Boolean).join(" · "), line: dayAndClock(read.at, now) };
}

/** "5 reads this week". */
export function readsWeekHead(count: number): string {
  return count === 0 ? HUB_COPY.noReadsWeek : `${plural(count, "read")} this week`;
}

/** "3 sent". */
export function sentHead(count: number): string {
  return `${count} sent`;
}
