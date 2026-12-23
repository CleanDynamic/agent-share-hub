/* UI-P64 — what the Sources panel draws, from what the build already holds.

   PURE. `buildSteps` and `sessionGroups` (UI-P62) give the sessions and their
   numbers; this shapes them into rows. A session's number is the one the build
   page and the Build panel use (DATA §5), so "Session 2" means the same thing
   everywhere. Prompts written by hand form a group of their own.

   A file's note is "opened in session {n}" when its node names a session that
   is in the build, and "added by you" otherwise. A file a step makes is noted
   "made in step {n}", and (SW-04) a file sent with a step's message "sent with
   step {n}". */

import { NO_HARNESS } from "@/lib/build/harnessWords";
import { sentAgainOf } from "@/lib/build/attachments";
import { sessionDetailLines, sessionFactsLine, sessionModelsOf, togetherLine } from "@/lib/build/sessionFacts";
import { attachmentOwners, FILE_TYPE, groupKey, groupKind, makersOf, plainPreview, shownGroups, stepTitle, type SessionGroup, type Step } from "@/lib/build/graph";
import { detectExportSource } from "@/lib/build/lovable";
import { goalLine, toolLabel } from "@/lib/build/making";
import type { SessionSummary, UnfinishedSession } from "@/lib/build/sessions";
import { isArriving } from "@/lib/build/sessions";
import { matchesProjectFile, toolFor, toolName } from "@/lib/tools/registry";
import { isSetupPayload } from "@/lib/build/setup";
import type { BuildNode, NodeTree } from "@/lib/build/types";
import { nextSessionNumber } from "@/lib/build/sessionNumbers";
import { sessionApp, sessionDate, sessionSource } from "@/pages/site/drafts/draftsModel";

export interface SourcePrompt {
  /** The step's id. */
  id: string;
  /** "3", or "3.1". */
  number: string;
  title: string;
  /** The title is the default one, drawn in `--text2`. */
  isDefault: boolean;
  /** F53: the prompt's first six words, cut at the end with an ellipsis when it has more. Absent (a hand-made fixture): its title. */
  words?: string;
}

export interface SourceSession {
  /** The import session's id, `typed-<uuid>` for a session made here, or `typed-legacy-{n}` for an old build's typed prompts. */
  key: string;
  number: number;
  tool: string;
  /** "{model} · {d MMM}". */
  detail: string;
  prompts: SourcePrompt[];
  /** TF-13: set for a session whose client names no tool. `value` is the tool the maker gave it, or null. */
  pickTool?: { value: string | null };
  /** CA-04 P4: how many items its setup holds; absent for none. */
  setupCount?: number;
  /** CA-04 P6: "Worked until …", and whether the goal was reached; absent when it had none. */
  goal?: { line: string; reached: boolean };
  /** CA-04 P6: "Runs when a pull request is opened", from a workflow in its setup; absent when it has none. */
  runsWhen?: string;
  /** CA-05 P2: length, cost, and nobody watching, one line, the parts that exist; the maker sees all of it. Absent when none. */
  facts?: string;
  /** SV-30: the labelled lines under an open head: Access, Produced, Length, Human review. */
  lines?: string[];
  /** CA-05 P5: "At the same time as Session 3 · own copy: fix-totals"; absent when the session says neither. */
  together?: string;
  /** CA-06 P4: the maker's colour for the session, "#RRGGBB"; absent when it has none. */
  colour?: string;
  /** CA-14 P1: the maker's title for the session; absent when it has none. */
  title?: string;
  /** SV-21: the problem the maker opened the session as a request with; absent when they did not. */
  open?: string;
  /** SV-05 P3: an import that wrote fewer tiles than its session has prompts: how many it wrote, of how many. Absent otherwise. */
  imported?: { have: number; of: number };
  /** CA-14 P2: the session's day as the head shows it, "22 Oct"; "" for an old build's typed prompts. */
  date?: string;
  /** CA-17 P2: "Session 2" when the session shares the stage of the session above it in its part; absent otherwise. */
  sameStageAs?: string;
}

export interface SourceFile {
  id: string;
  name: string;
  note: string;
}

export interface SourceLibraryItem {
  id: string;
  label: string;
  /** SV-05 P3: what the row is called: its first prompt (Claude Code's summary turn skipped), never the model alone. */
  name?: string;
  /** SV-05 P3: "{app} · {model} · {d MMM} · {n} prompts", "No app chosen" first when the app is not known. */
  line: string;
  adding: boolean;
  /** CA-12: the session is already in this draft: "In this draft" stands where the + button was. */
  inThisDraft: boolean;
  /** CA-12: "Also in 2 drafts", for a session in other drafts; null for none. */
  alsoIn: string | null;
  /** CA-12: the first prompt, for the Add a session list's search. */
  firstPrompt: string | null;
  /** CA-12: the date as the line shows it, and the prompt count. */
  date: string;
  promptCount: number;
  /** CA-14 P5: the app by name, or "Unknown app" when the client is not known; `appKnown` says which. */
  app: string;
  appKnown: boolean;
  /** CA-14 P5: the model, shown under an unknown app; null for none. */
  model: string | null;
  /** CA-14 P5: when the session started, for "Today", "This week" and "Earlier". */
  createdAt: string;
  /** CA-14 P5: how many drafts hold it, this one included. */
  draftCount: number;
  /** SV-07 P7: the session of this build it has the same prompts as (the same chat imported again), when it has. */
  sameAs?: number;
}

/** SV-07 P7: what a repeated chat's row and its tiles say. */
export const REPEAT_COPY = {
  sameAs: (number: number) => `Same prompts as Session ${number}`,
  alsoIn: (number: number) => `Also in Session ${number}`,
} as const;

/**
 * SV-07 P7: the build's imported sessions by the transcript each came from, to its number: one Map, built once per change of
 * the build, so a library row is told it repeats a session by one lookup, never by comparing it with every session.
 */
export function repeatsOf(inBuild: readonly Pick<SessionSummary, "id" | "contentHash">[], groups: readonly SessionGroup[]): Map<string, number> {
  const numbers = new Map(groups.map((group) => [groupKey(group), group.number]));
  const out = new Map<string, number>();
  for (const session of inBuild) {
    const number = numbers.get(session.id);
    if (session.contentHash && number && !out.has(session.contentHash)) out.set(session.contentHash, number);
  }
  return out;
}

/**
 * SV-07 P7: the tiles of a session whose prompts, joined, are the same as an earlier session's, to that session's number. One
 * Map from a session's joined prompt text to its number.
 */
export function repeatedTiles(runs: readonly { head: { key: string; number: number } | null; steps: readonly Pick<Step, "id" | "kind" | "text">[] }[]): Map<string, number> {
  const first = new Map<string, number>();
  const out = new Map<string, number>();
  for (const run of runs) {
    if (!run.head) continue;
    const prompts = run.steps.filter((step) => step.kind === "prompt");
    if (prompts.length === 0) continue;
    const joined = prompts.map((step) => step.text.trim()).join("\n\u0000\n");
    const earlier = first.get(joined);
    if (earlier === undefined) first.set(joined, run.head.number);
    else for (const step of prompts) out.set(step.id, earlier);
  }
  return out;
}

const NO_SESSION_PARTS = { meta: {}, workstreams: [] };

/** SV-05 P3: a library row whose session has no first prompt to name it by. */
export const UNTITLED_SESSION = "Untitled session";

/** SV-05 P3: what a library row is called: its first prompt, never the model alone. */
export const libraryName = (item: Pick<SourceLibraryItem, "name" | "firstPrompt">): string => item.name ?? (item.firstPrompt || UNTITLED_SESSION);

/**
 * F48: what a session's Length line counts. An imported session's turns (and its Summary tiles) as the build read them; a
 * session typed here, with no import to count, its own prompt tiles, so every session that holds a prompt has the line.
 */
export function runOf(group: Pick<SessionGroup, "run">, prompts: number): SessionGroup["run"] {
  if (group.run?.messages) return group.run;
  return prompts > 0 ? { ...group.run, messages: prompts } : group.run;
}

/** F53: the first `count` words of a prompt as plain words, with an ellipsis when it has more. */
export function firstWords(text: string, count: number): string {
  const words = plainPreview(text).split(" ").filter(Boolean);
  return words.length > count ? `${words.slice(0, count).join(" ")}…` : words.join(" ");
}

/**
 * F63: a name too long for its row, cut in the middle so its ending stays: "Screenshot 2026…09.41.12.png". Names of `max`
 * characters or fewer are as they are. The full name goes in the row's title.
 */
export function middleCut(name: string, max = 28): string {
  if (name.length <= max) return name;
  const tail = Math.floor((max - 1) / 2) - 1;
  const head = max - 1 - tail;
  return `${name.slice(0, head).trimEnd()}…${name.slice(name.length - tail).trimStart()}`;
}

/** CA-14 P5: what an unknown client reads as. */
export const UNKNOWN_APP = "Unknown app";

/** CA-14 P5: "In this draft", "In 2 drafts", "In 1 draft"; null when no draft holds it. */
export function draftNote(item: Pick<SourceLibraryItem, "inThisDraft" | "draftCount">): string | null {
  if (item.draftCount === 0) return null;
  if (item.inThisDraft && item.draftCount === 1) return "In this build";
  return `In ${item.draftCount} ${item.draftCount === 1 ? "build" : "builds"}`;
}

/** CA-14 P5: the first prompt's opening words, at most 60 characters, cut with an ellipsis. */
export function openingWords(prompt: string | null, max = 60): string {
  const text = (prompt ?? "").replace(/\s+/g, " ").trim();
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

export type LibraryGroupLabel = "Today" | "This week" | "Earlier";

/** CA-14 P5: the library under "Today", "This week" (the last seven days) and "Earlier", newest first inside each; empty groups left out. */
export function groupLibrary<T extends Pick<SourceLibraryItem, "createdAt">>(items: readonly T[], now: number): { label: LibraryGroupLabel; items: T[] }[] {
  const startOf = (value: number) => {
    const at = new Date(value);
    return new Date(at.getFullYear(), at.getMonth(), at.getDate()).getTime();
  };
  const today = startOf(now);
  const groups: Record<LibraryGroupLabel, T[]> = { Today: [], "This week": [], Earlier: [] };
  for (const item of items) {
    const at = new Date(item.createdAt).getTime();
    const days = Number.isNaN(at) ? Number.POSITIVE_INFINITY : Math.round((today - startOf(at)) / 86_400_000);
    groups[days <= 0 ? "Today" : days < 7 ? "This week" : "Earlier"].push(item);
  }
  return (["Today", "This week", "Earlier"] as const).filter((label) => groups[label].length > 0).map((label) => ({ label, items: groups[label] }));
}

/** CA-12: an import that is not a session yet. */
export interface SourceUnfinishedItem {
  id: string;
  label: string;
  /** "Sent 3 Oct" for one still arriving; the reason for one that did not finish. */
  line: string;
}

/** CA-12 P3: what a session with no app reads as. "Unknown tool" and "typed here" are not shown anywhere. */
export const NO_APP = NO_HARNESS;

/** CA-12 P3: Session 1 of a post whose draft is not made yet. The draft makes the real one; this stands in until then. */
export const FIRST_SESSION_KEY = "typed-first-session";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "3 Mar": the day and the short month, as the rows read. */
export function shortDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const at = new Date(iso);
  return Number.isNaN(at.getTime()) ? "" : `${at.getDate()} ${MONTHS[at.getMonth()]}`;
}

/** CA-05 P2: the line under a session's head. */
const factsOf = (group: SessionGroup, audience: "maker" | "reader"): string | null => sessionFactsLine({ extras: group.extras, words: group.longWords, model: group.model, models: group.models, subagents: group.subagents, switches: group.switches, stepModels: group.stepModels, run: group.run }, audience);

const flatten = (steps: readonly Step[]): Step[] => steps.flatMap((step) => [step, ...flatten(step.children)]);

/**
 * The sessions of this build in order, each with the prompts it gave.
 *
 * `sessionGroups` lists only sessions that have a step, so a session just put
 * into the build, before any of its prompts is added, would vanish from both
 * this list and Not in a build. `inBuild` (the build's own sessions, oldest
 * first) fills that gap: those sessions follow the grouped ones with no prompts
 * under them, numbered on from the last.
 *
 * A session's tool is its client's tool, else the one the maker gave it
 * (`sessionTools`, TF-13), else "No app chosen". Only a session whose client
 * names no tool can be given one, so only it carries `pickTool`.
 */
export function sourceSessions(
  groups: readonly SessionGroup[],
  steps: readonly Step[],
  inBuild: readonly SessionSummary[] = [],
  sessionTools: Readonly<Record<string, string>> = {},
  setupCounts: Readonly<Record<string, number>> = {},
  runsWhen: Readonly<Record<string, string>> = {},
  /** CS-02: the build page's readers see the lines the maker chose to show them (cost only when "Show readers" is on). */
  audience: "maker" | "reader" = "maker",
): SourceSession[] {
  const clients = new Map(inBuild.map((session) => [session.id, session.client]));
  const promptCounts = new Map(inBuild.map((session) => [session.id, session.promptCount]));
  /* SV-05 P3: a session that came in short says how many of its prompts are tiles. */
  const short = (id: string, have: number): Pick<SourceSession, "imported"> | null => {
    const of = promptCounts.get(id) ?? 0;
    return have < of ? { imported: { have, of } } : null;
  };
  const pickTool = (id: string): SourceSession["pickTool"] =>
    toolLabel(clients.get(id)) ? undefined : { value: sessionTools[id] ?? null };
  // SV-07 P7: a Summary tile is listed and counted as no prompt, but it is one of the session's turns that came in.
  const turns = flatten(steps).filter((step) => step.kind === "prompt");
  // CA-04 P1: an old build's implicit group (its steps before any session) has no row.
  const grouped = shownGroups(groups).map((group) => {
    const key = groupKey(group);
    const kind = groupKind(group);
    const came = turns.filter((step) => group.stepNumbers.includes(step.number) || (kind === "import" && step.sessionId === group.sessionId));
    const mine = came.filter((step) => !step.summary);
    // `sessionGroups` has already turned the client and the model into their labels.
    const model = sessionModelsOf(group);
    const when = kind === "legacy" ? "" : shortDate(group.startedAt);
    return {
      key,
      number: group.number,
      tool: group.tool ?? NO_APP,
      detail: [model, when].filter(Boolean).join(" · "),
      date: when,
      ...(kind === "import" && group.sessionId ? { pickTool: pickTool(group.sessionId) } : null),
      ...(kind === "import" && group.sessionId ? short(group.sessionId, came.length) : null),
      ...(setupCounts[key] ? { setupCount: setupCounts[key] } : null),
      ...(group.goal ? { goal: { line: goalLine(group.goal), reached: group.goal.reached === "reached" } } : null),
      ...(runsWhen[key] ? { runsWhen: runsWhen[key] } : null),
      ...(group.colour ? { colour: group.colour } : null),
      ...(group.title ? { title: group.title } : null),
      ...(group.open ? { open: group.open.problem } : null),
      ...(factsOf(group, audience) ? { facts: factsOf(group, audience) as string } : null),
      ...(sessionDetailLines({ extras: group.extras, run: runOf(group, mine.length) }, audience).length > 0 ? { lines: sessionDetailLines({ extras: group.extras, run: runOf(group, mine.length) }, audience) } : null),
      ...(togetherLine(group.extras, (other) => groups.find((candidate) => groupKey(candidate) === other)?.number) ? { together: togetherLine(group.extras, (other) => groups.find((candidate) => groupKey(candidate) === other)?.number) as string } : null),
      prompts: mine.map((step) => ({
        id: step.id,
        number: step.number,
        title: stepTitle(step),
        isDefault: step.title === null,
        words: firstWords(step.text, 6),
      })),
    };
  });
  const seen = new Set(groups.map(groupKey));
  const waiting: SourceSession[] = [];
  for (const session of inBuild) {
    if (seen.has(session.id)) continue;
    waiting.push({
      key: session.id,
      // SV-05 P1: the next place, from the one numbering (`sessionGroups` already holds every session in the order).
      number: nextSessionNumber([...grouped, ...waiting].map((row) => row.key), NO_SESSION_PARTS),
      tool: toolLabel(session.client) ?? (sessionTools[session.id] ? (toolName(sessionTools[session.id]) ?? sessionTools[session.id]) : NO_APP),
      detail: [session.modelName, shortDate(session.createdAt)].filter(Boolean).join(" · "),
      date: shortDate(session.createdAt),
      pickTool: pickTool(session.id),
      ...short(session.id, 0),
      prompts: [],
    });
  }
  return [...grouped, ...waiting];
}

/** SW-04a: the note for a file sent again with later steps. */
export const SOURCE_FILE_COPY = {
  sentAgain: (steps: readonly string[]) => `sent again with step ${steps.length === 1 ? steps[0] : `${steps.slice(0, -1).join(", ")} and ${steps[steps.length - 1]}`}`,
} as const;

/** The build's files, from its top-level file nodes. */
export function sourceFiles(tree: readonly BuildNode[], groups: readonly SessionGroup[], steps: readonly Step[] = []): SourceFile[] {
  const numbers = new Map(flatten(steps).map((step) => [step.id, step.number]));
  // SW-04: a file sent with a prompt's message, as the List draws it inside that prompt.
  const sentWith = attachmentOwners(tree as readonly NodeTree[]);
  // SW-04a: the steps that sent a file again: a link to it, never a second file, so it is one row.
  const again = new Map<string, string[]>();
  for (const node of tree) {
    const number = numbers.get(node.id);
    if (!number) continue;
    for (const link of sentAgainOf(node.payload)) again.set(link.node_id, [...(again.get(link.node_id) ?? []), number]);
  }
  const withAgain = (id: string, note: string): string => {
    const later = again.get(id);
    return later?.length ? `${note} · ${SOURCE_FILE_COPY.sentAgain(later)}` : note;
  };
  const makers = makersOf(tree);
  return tree
    // CA-04 P4: a session's setup is not a file of the build.
    .filter((node) => node.type === FILE_TYPE && node.parent_id === null && !isSetupPayload(node.payload))
    .map((node) => {
      const payload = (node.payload ?? {}) as Record<string, unknown>;
      const name = typeof payload.title === "string" && payload.title.trim() ? payload.title : "Untitled file";
      const from = typeof payload.session_id === "string" ? groups.find((group) => group.sessionId === payload.session_id) : undefined;
      const maker = makers.get(node.id);
      const made = maker ? numbers.get(maker) : undefined;
      if (made) return { id: node.id, name, note: withAgain(node.id, `made in step ${made}`) };
      const sent = numbers.get(sentWith.get(node.id) ?? "");
      if (sent) return { id: node.id, name, note: withAgain(node.id, `sent with step ${sent}`) };
      return { id: node.id, name, note: from ? `opened in session ${from.number}` : "added by you" };
    });
}

export interface SourceReminder {
  toolId: string;
  /** "Claude Code reads CLAUDE.md". */
  line: string;
  /** The file to add. */
  file: string;
}

/** At most this many setup-file reminders in Sources. */
export const REMINDER_ROWS = 2;

/**
 * A quiet row for each coding tool the build uses that has no file matching its first project file yet
 * ("Claude Code reads CLAUDE.md"), at most two. A row goes once the file is in the build.
 */
export function projectFileReminders(sessions: readonly Pick<SourceSession, "tool">[], files: readonly Pick<SourceFile, "name">[]): SourceReminder[] {
  const seen = new Set<string>();
  const out: SourceReminder[] = [];
  for (const { tool: label } of sessions) {
    const tool = toolFor(label);
    const first = tool?.projectFiles?.[0];
    if (!tool || !first || seen.has(tool.id)) continue;
    seen.add(tool.id);
    if (files.some((file) => matchesProjectFile(file.name, first))) continue;
    out.push({ toolId: tool.id, line: `${tool.name} reads ${first}`, file: first });
    if (out.length === REMINDER_ROWS) break;
  }
  return out;
}

/** "Also in 2 drafts", from the drafts a session is in other than this one; null for none. */
export function alsoInLine(draftIds: readonly string[], buildId: string | null | undefined): string | null {
  const others = draftIds.filter((id) => id !== buildId).length;
  return others === 0 ? null : `Also in ${others} ${others === 1 ? "build" : "builds"}`;
}

/**
 * CA-12: every finished session, newest first as the library lists them: waiting, in this draft, in other drafts, and
 * ones marked expired. None is hidden and "expired" is never shown. One already in this draft says so; one in other
 * drafts keeps its + button and says where else it is.
 */
export function librarySources(library: readonly SessionSummary[], adding: ReadonlySet<string>, now: number, buildId: string | null = null, repeats: ReadonlyMap<string, number> = new Map()): SourceLibraryItem[] {
  return library.map((session) => {
    const ids = session.draftIds ?? (session.buildId ? [session.buildId] : []);
    const date = shortDate(session.createdAt) || sessionDate(session.createdAt, now);
    const app = sessionApp(session);
    return {
      id: session.id,
      label: sessionSource(session),
      name: session.firstPrompt || UNTITLED_SESSION,
      line: [app ?? NO_APP, session.modelName, date, `${session.promptCount} ${session.promptCount === 1 ? "prompt" : "prompts"}`].filter(Boolean).join(" · "),
      adding: adding.has(session.id),
      inThisDraft: buildId !== null && ids.includes(buildId),
      alsoIn: alsoInLine(ids, buildId),
      firstPrompt: session.firstPrompt,
      date,
      promptCount: session.promptCount,
      app: sessionApp(session) ?? UNKNOWN_APP,
      appKnown: sessionApp(session) !== null,
      model: session.modelName,
      createdAt: session.createdAt,
      draftCount: ids.length,
      ...(session.contentHash && repeats.has(session.contentHash) && !(buildId !== null && ids.includes(buildId)) ? { sameAs: repeats.get(session.contentHash) as number } : null),
    };
  });
}

/** CA-12: the imports still arriving, and the ones that did not finish, for the two small groups at the bottom of Sources. */
export function unfinishedSources(list: readonly UnfinishedSession[], now: number): { arriving: SourceUnfinishedItem[]; didntFinish: SourceUnfinishedItem[] } {
  const arriving: SourceUnfinishedItem[] = [];
  const didntFinish: SourceUnfinishedItem[] = [];
  for (const item of list) {
    const label = sessionSource({ modelName: null, client: item.client });
    const sent = shortDate(item.createdAt) || sessionDate(item.createdAt, now);
    if (isArriving(item.status)) arriving.push({ id: item.id, label, line: sent ? `Sent ${sent}` : "Sent" });
    else didntFinish.push({ id: item.id, label, line: item.reason ?? "It didn't finish." });
  }
  return { arriving, didntFinish };
}

const CHAT_EXPORT_CHARS = 400_000;

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

const carriesChat = (item: unknown): boolean => isRecord(item) && ("mapping" in item || "chat_messages" in item);

/** Whether the text of a .json file is a chat export (ChatGPT, Claude or Lovable) rather than a file of the build, such as a workflow. */
export function looksLikeChatExport(text: string): boolean {
  if (detectExportSource(text) === "lovable") return true;
  let root: unknown;
  try {
    root = JSON.parse(text);
  } catch {
    return false;
  }
  if (Array.isArray(root)) return root.some(carriesChat);
  if (!isRecord(root)) return false;
  if (carriesChat(root)) return true;
  return [root.conversations, root.messages].some((list) => Array.isArray(list) && list.some(carriesChat));
}

/** Whether a dropped file is a chat export (it goes to the intake) rather than a file of the build. */
export async function isChatExport(file: Pick<File, "name" | "type"> & Partial<Pick<File, "slice">>): Promise<boolean> {
  if (/\.jsonl$/i.test(file.name)) return true;
  if (!/\.json$/i.test(file.name) && file.type !== "application/json") return false;
  if (typeof file.slice !== "function") return false;
  try {
    return looksLikeChatExport(await file.slice(0, CHAT_EXPORT_CHARS).text());
  } catch {
    return false;
  }
}
