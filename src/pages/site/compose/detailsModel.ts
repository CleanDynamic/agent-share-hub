/* UI-P66 — what the Details panel draws, from the steps the build already has.

   PURE. `buildSteps` and `sessionGroups` (UI-P62) give the steps and their
   numbers; this works out the rows that need more than one step to decide:
   the inputs a step uses, the ones it may add (DATA §3), where its work goes,
   and the five ways an agent runs (CONCEPT §3). */

import { sameFileOf } from "@/lib/build/codeReader";
import { EDGES_COPY, everyStep } from "@/lib/build/stepEdges";
import {
  goesInto,
  groupKey,
  groupOfStep,
  inputRefusal,
  KIND_NAME,
  kindNameOf,
  nameWordsOf,
  madeFileNamesOf,
  madeFilesOf,
  RUNS_COUNT_MAX,
  RUNS_COUNT_MIN,
  SCRIPT_DETAIL_MAX,
  stepTitle,
  UNTIL_DETAIL_MAX,
  WHEN_DETAIL_MAX,
  BACKGROUND_DETAIL_MAX,
  ONGOING_DETAIL_MAX,
  type RunsHow,
  type SessionGroup,
  type Step,
  type Use,
} from "@/lib/build/graph";
import type { NodeTree } from "@/lib/build/types";

/** Rows shown in any list before "Show {n} more" (CONCEPT §7). */
export const DETAILS_ROWS = 6;

/** The field a way of running needs, if it needs one. */
export type RunsField =
  | { kind: "count"; label: string; min: number; max: number }
  | { kind: "text"; label: string; max: number; placeholder: string }
  /** CA-04 P6: a code well, optional. */
  | { kind: "code"; label: string; max: number; placeholder: string };

export interface RunsChoice {
  how: RunsHow;
  label: string;
  field: RunsField | null;
  /** CA-03: listed under "More ways it ran" until it is chosen. */
  more: boolean;
}

/** CA-03 P3: the group's title, and the words around its choices. */
export const RUNS_COPY = {
  title: "How it ran",
  more: "More ways it ran",
  /** An agent in a team runs when work is sent to it. */
  inTeam: "each time work is sent to it",
  atMost: "At most",
  times: "times",
  time: "Time",
  timeHint: "HH:MM",
  presets: "Repeats",
} as const;

/** CA-03 P3: the three always shown, then the two under "More ways it ran". Stored as before (`payload.runs.how`). */
export const RUNS_CHOICES: readonly RunsChoice[] = [
  { how: "once", label: "When I asked", field: null, more: false },
  { how: "schedule", label: "On a schedule", field: { kind: "text", label: "When", max: WHEN_DETAIL_MAX, placeholder: "e.g. Weekdays 07:30" }, more: false },
  { how: "event", label: "When something happened", field: { kind: "text", label: "What happened", max: WHEN_DETAIL_MAX, placeholder: "e.g. a new supplier email" }, more: false },
  { how: "until", label: "Again until a condition was met", field: { kind: "text", label: "The condition", max: UNTIL_DETAIL_MAX, placeholder: "e.g. until the review has no changes" }, more: true },
  { how: "parallel", label: "Several at the same time", field: { kind: "count", label: "How many", min: RUNS_COUNT_MIN, max: RUNS_COUNT_MAX }, more: true },
  /* CA-04 P6: chosen for you when the session has a goal. */
  { how: "goal", label: "Until a goal was reached", field: null, more: true },
  { how: "script", label: "From a script or GitHub", field: { kind: "code", label: "The command or workflow", max: SCRIPT_DETAIL_MAX, placeholder: 'claude -p "Fix the failing tests"' }, more: true },
  /* SV-27 P5. */
  { how: "background", label: "All the time, as a background service", field: { kind: "text", label: "What it listens for", max: BACKGROUND_DETAIL_MAX, placeholder: "e.g. messages on Telegram" }, more: true },
  { how: "ongoing", label: "Keeps working on an ongoing goal", field: { kind: "text", label: "The goal", max: ONGOING_DETAIL_MAX, placeholder: "e.g. Keep my launch on track" }, more: true },
];

/** SV-27 P5: the help lines of How did it run?, and the channel picker's words. */
export const RUNS_HELP = {
  notRunsWhen: "Only when decides which branch goes ahead. When it starts says what starts the agent.",
  goals: "Until a goal was reached stops once it is reached. An ongoing goal keeps going.",
  channels: "Channels that start it",
  noChannel: "Add a channel first",
} as const;

/** "3 at the same time", for the count beside the number field. */
export const atOnce = (count: number): string => `${count} at the same time`;

/* ── a schedule's presets (CA-03 P3): written into the detail as text, nothing new stored ── */

export const SCHEDULE_PRESETS = ["Every day", "Weekdays", "Weekly"] as const;
export type SchedulePreset = (typeof SCHEDULE_PRESETS)[number];

/** A 24-hour time, "07:30". */
export const isClockTime = (value: string): boolean => /^([01]\d|2[0-3]):[0-5]\d$/.test(value.trim());

/** A schedule's detail read as a preset and a time, when it is one ("Weekdays 07:30"); anything typed reads as typed. */
export function scheduleParts(detail: string | null | undefined): { preset: SchedulePreset | null; time: string } {
  const text = (detail ?? "").trim();
  for (const preset of SCHEDULE_PRESETS) {
    if (text === preset) return { preset, time: "" };
    if (text.startsWith(`${preset} `) && isClockTime(text.slice(preset.length + 1))) return { preset, time: text.slice(preset.length + 1) };
  }
  return { preset: null, time: isClockTime(text) ? text : "" };
}

/** The detail a preset and a time write: "Weekdays 07:30", the preset alone, or the time alone. */
export function scheduleDetail(preset: SchedulePreset | null, time: string): string {
  const at = isClockTime(time) ? time.trim() : "";
  return [preset, at].filter(Boolean).join(" ");
}

/** A name for a file, tool or result row: the node's text fields. */
export interface NamedPiece {
  id: string;
  name: string;
  /** "File · opened in session 2" and the like, under the name. */
  note: string;
}

/** One input a step uses, as a row. */
export interface UseRow {
  use: Use;
  label: string;
  sub: string;
  /** AG-01: the earlier version of an agent it used: "v1", or "v1, not kept". */
  version?: string;
}

/** One input a step may add. */
export interface InputOption extends UseRow {
  key: string;
  /** TR-04: how the picker lists it: the piece's name, its number and kind, and the session it is in (null: the build's own files and tools). */
  name: string;
  number: string | null;
  kindName: string;
  session: number | null;
  /** The versions of one file, by the file: a version is offered on a row of its own, the newest before this step first. */
  versionNo?: number;
  file?: string;
}

export interface GoesRow {
  id: string;
  label: string;
}

const flatten = (steps: readonly Step[]): Step[] => steps.flatMap((step) => [step, ...flatten(step.children)]);

/** The agent's instructions are drawn from the agent's own row and are not a step of their own. */
const isInstructions = (step: Pick<Step, "id">): boolean => step.id.endsWith(":instructions");

const keyOf = (use: Use): string => `${use.kind}:${use.node_id}`;

/** The step that holds `id` as a child, if it is one. */
function parentOf(steps: readonly Step[], id: string): Step | undefined {
  return steps.find((step) => step.children.some((child) => child.id === id));
}

/** The session number a step belongs to, when it has one. */
export function sessionNumberOf(step: Step, groups: readonly SessionGroup[]): number | null {
  return groupOfStep(groups, step)?.number ?? null;
}

/** An input a step has, as a row: "Step 1" over "Homepage copy · Session 2". */
export function inputRow(use: Use, steps: readonly Step[], groups: readonly SessionGroup[], pieces: Readonly<Record<string, NamedPiece>>, branches?: ReadonlyMap<string, string>): UseRow | null {
  if (use.kind === "branch") {
    const branch = branches?.get(use.node_id);
    const at = groups.find((group) => groupKey(group) === use.node_id)?.number;
    return branch ? { use, label: branch, sub: [EDGES_COPY.branch, at ? `Session ${at}` : null].filter(Boolean).join(" · ") } : null;
  }
  if (use.kind === "output") {
    const from = everyStep(steps).find((step) => step.id === use.node_id);
    if (!from) return null;
    // TR-04: what a step made is named by its own name and number.
    if (from.isOutput) return { use, label: stepTitle(from), sub: [from.number, kindNameOf(from)].join(" · ") };
    const session = sessionNumberOf(from, groups);
    return { use, label: `Step ${from.number}`, sub: [stepTitle(from), session ? `Session ${session}` : null].filter(Boolean).join(" · ") };
  }
  const piece = pieces[use.node_id];
  return piece ? { use, label: piece.name, sub: piece.note } : null;
}

/** The inputs a step lists, in order; one whose target is gone is left out. */
export function inputRows(step: Step, steps: readonly Step[], groups: readonly SessionGroup[], pieces: Readonly<Record<string, NamedPiece>>, branches?: ReadonlyMap<string, string>): UseRow[] {
  return step.uses.flatMap((use) => {
    const row = inputRow(use, steps, groups, pieces, branches);
    const version = step.usedVersions?.[use.node_id];
    return row ? [version ? { ...row, version } : row] : [];
  });
}

/**
 * What a step may add as an input (DATA §3): the outputs of earlier steps, the
 * build's files and its tools. Never itself, its own container, or what it
 * already lists. A later step's output is offered only when that step sits in
 * the same agent or team and its runs is "until" (a checker sending work back).
 * A file a step makes is offered only to the steps it may go into.
 * TR-04: so is every other piece a step made (code, a command, a text), each version of a file on its own, and the branch of every
 * other session. Every session of the build is reached.
 */
export function inputOptions(
  step: Step,
  steps: readonly Step[],
  groups: readonly SessionGroup[],
  files: readonly NamedPiece[],
  tools: readonly NamedPiece[],
  made: ReadonlyMap<string, string> = new Map(),
  branches: ReadonlyMap<string, string> = new Map(),
): InputOption[] {
  const all = flatten(steps).filter((candidate) => !isInstructions(candidate));
  const at = all.findIndex((candidate) => candidate.id === step.id);
  const taken = new Set(step.uses.map(keyOf));
  const mine = parentOf(steps, step.id);
  const out: InputOption[] = [];

  all.forEach((from, index) => {
    if (from.id === step.id) return;
    // A step does not take in the agent or team that holds it.
    if (mine && from.id === mine.id) return;
    if (index > at) {
      const sameContainer = Boolean(mine) && parentOf(steps, from.id) === mine;
      if (!sameContainer || from.runs?.how !== "until") return;
    }
    const use: Use = { kind: "output", node_id: from.id };
    if (taken.has(keyOf(use))) return;
    const session = sessionNumberOf(from, groups);
    out.push({ key: keyOf(use), use, name: nameWordsOf(from), number: from.number, kindName: kindNameOf(from), session, label: `Step ${from.number}`, sub: [stepTitle(from), session ? `Session ${session}` : null].filter(Boolean).join(" · ") });
  });
  // TR-04: what earlier steps made. A made file is among `files` already.
  const sameFile = sameFileOf(steps);
  all.forEach((from, index) => {
    if (index >= at) return;
    for (const piece of from.made ?? []) {
      const use: Use = { kind: "output", node_id: piece.id };
      if (piece.kind === "file" || taken.has(keyOf(use))) continue;
      const chain = piece.codeView?.chain ?? [];
      out.push({ key: keyOf(use), use, name: stepTitle(piece), number: piece.number, kindName: kindNameOf(piece), session: sessionNumberOf(from, groups), label: stepTitle(piece), sub: [piece.number, kindNameOf(piece)].join(" · "), ...(piece.kind === "code" ? { file: sameFile(piece.id), versionNo: Math.max(1, chain.indexOf(piece.id) + 1) } : null) });
    }
  });
  for (const file of files) {
    const use: Use = { kind: "file", node_id: file.id };
    if (taken.has(keyOf(use))) continue;
    const maker = made.get(file.id);
    if (maker) {
      if (inputRefusal(step.id, [], use, steps, made) !== null) continue;
      const from = all.find((candidate) => candidate.id === maker);
      const number = from?.number;
      const piece = from?.made?.find((one) => one.id === file.id);
      if (taken.has(`output:${file.id}`)) continue;
      out.push({ key: keyOf(use), use, name: file.name, number: piece?.number ?? null, kindName: KIND_NAME.file, session: from ? sessionNumberOf(from, groups) : null, label: file.name, sub: number ? `made in step ${number}` : file.note });
      continue;
    }
    out.push({ key: keyOf(use), use, name: file.name, number: null, kindName: KIND_NAME.file, session: null, label: file.name, sub: file.note });
  }
  for (const tool of tools) {
    const use: Use = { kind: "tool", node_id: tool.id };
    if (!taken.has(keyOf(use))) out.push({ key: keyOf(use), use, name: tool.name, number: null, kindName: KIND_NAME.tool, session: null, label: tool.name, sub: tool.note });
  }
  const own = groupOfStep(groups, step);
  for (const group of groups) {
    const key = groupKey(group);
    const branch = branches.get(key);
    const use: Use = { kind: "branch", node_id: key };
    if (!branch || (own && groupKey(own) === key) || taken.has(keyOf(use))) continue;
    out.push({ key: keyOf(use), use, name: branch, number: null, kindName: EDGES_COPY.branch, session: group.number, label: branch, sub: `${EDGES_COPY.branch} · Session ${group.number}` });
  }
  return out;
}

/** Where a step's work goes: its derived "Goes into" rows (DATA §3), with the result when it feeds one. */
export function goesIntoRows(steps: readonly Step[], id: string, intoResult: ReadonlySet<string>): GoesRow[] {
  const rows = goesInto(steps, id).map((step) => ({ id: step.id, label: `${step.number} · ${stepTitle(step)}` }));
  if (intoResult.has(id)) rows.push({ id: "result", label: "Result" });
  return rows;
}

/** The first `shown` rows, and how many are held back. */
export function firstRows<T>(rows: readonly T[], shown = DETAILS_ROWS): { visible: T[]; hidden: number } {
  return { visible: rows.slice(0, shown), hidden: Math.max(0, rows.length - shown) };
}

/** "3 prompts", "1 agent": what is inside an agent or a team. */
export function insideCounts(step: Pick<Step, "kind" | "children">): string {
  const count = step.kind === "agent" ? step.children.filter((child) => !isInstructions(child)).length : step.children.length;
  const noun = step.kind === "agent" ? (count === 1 ? "prompt" : "prompts") : count === 1 ? "agent" : "agents";
  return `${count} ${noun}`;
}

/** One line of a session's checklist. */
export interface ChecklistRow {
  ordinal: number;
  /** The prompt's title if it is in the build, else the start of its text. */
  label: string;
  /** The step that has it, when ticked. */
  stepId: string | null;
}

/** The start of a prompt's text as a checklist label. */
export function textLabel(text: string, max = 60): string {
  const line = text.replace(/\s+/g, " ").trim();
  return line.length > max ? `${line.slice(0, max - 1)}…` : line;
}

/** "{n} B", "{n} KB", "{n.n} MB". */
export function fileSize(bytes: number | null | undefined): string | null {
  if (typeof bytes !== "number" || !Number.isFinite(bytes) || bytes < 0) return null;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** The steps that name a file, a tool or an output in their uses, as "Used by" rows. */
export function usedBy(steps: readonly Step[], use: Use): GoesRow[] {
  return flatten(steps)
    .filter((step) => !isInstructions(step) && step.uses.some((entry) => keyOf(entry) === keyOf(use)))
    .map((step) => ({ id: step.id, label: `${step.number} · ${stepTitle(step)}` }));
}

/** A file a step makes, as a row of its Makes list. */
export interface MakesRow {
  id: string;
  name: string;
}

/** The files `stepId` makes, in the order the build holds them. */
export function makesRows(stepId: string, tree: readonly NodeTree[]): MakesRow[] {
  const names = madeFileNamesOf(tree);
  return [...madeFilesOf(tree)].filter(([, maker]) => maker === stepId).map(([id]) => ({ id, name: names.get(id) ?? "Untitled file" }));
}

/* ── TR-04 Part 1b: the picker's list ── */

export const INPUT_PICKER_COPY = {
  find: "Find a piece or branch",
  none: "No piece or branch has that name.",
  session: (n: number) => `Session ${n}`,
  rest: "Files and tools",
  version: (n: number) => `Version ${n}`,
  newest: "newest before this step",
} as const;

export interface InputGroup {
  key: string;
  head: string;
  items: { value: string; name: string; line: string; number: string | null }[];
}

/**
 * The options by session, newest last, each session's pieces by their number and its branch after them; the build's own files and
 * tools last. A file with more than one version before this step has a row for each, the newest first and marked. `query` matches a
 * name, a number, a kind or a branch.
 */
export function inputGroups(options: readonly InputOption[], query = ""): InputGroup[] {
  const newest = new Map<string, number>();
  const several = new Map<string, number>();
  for (const option of options) {
    if (!option.file || !option.versionNo) continue;
    newest.set(option.file, Math.max(newest.get(option.file) ?? 0, option.versionNo));
    several.set(option.file, (several.get(option.file) ?? 0) + 1);
  }
  const words = query.trim().toLowerCase();
  const by = new Map<number | null, InputOption[]>();
  for (const option of options) {
    if (words && ![option.name, option.number ?? "", option.kindName, option.sub].some((part) => part.toLowerCase().includes(words))) continue;
    by.set(option.session, [...(by.get(option.session) ?? []), option]);
  }
  const place = (number: string | null) => (number ? number.split(".").map(Number) : [Number.MAX_SAFE_INTEGER]);
  const compare = (a: InputOption, b: InputOption) => {
    const [x, y] = [place(a.number), place(b.number)];
    for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) - (y[i] ?? 0);
    return 0;
  };
  /** By number; a file's versions stay together where its first one is, the newest first. */
  const ordered = (items: readonly InputOption[]) => {
    const inOrder = [...items].sort(compare);
    return inOrder.flatMap((item) => {
      if (!item.file) return [item];
      const versions = inOrder.filter((other) => other.file === item.file);
      return versions[0] === item ? versions.sort((a, b) => (b.versionNo ?? 0) - (a.versionNo ?? 0)) : [];
    });
  };
  return [...by.keys()]
    .sort((a, b) => (a ?? Number.MAX_SAFE_INTEGER) - (b ?? Number.MAX_SAFE_INTEGER))
    .map((session) => ({
      key: session === null ? "rest" : `s${session}`,
      head: session === null ? INPUT_PICKER_COPY.rest : INPUT_PICKER_COPY.session(session),
      items: ordered(by.get(session) as InputOption[]).map((option) => ({
        value: option.key,
        name: option.name,
        number: option.number,
        line: [option.kindName, option.file && (several.get(option.file) ?? 0) > 1 && option.versionNo ? INPUT_PICKER_COPY.version(option.versionNo) : null, option.file && (several.get(option.file) ?? 0) > 1 && option.versionNo === newest.get(option.file) ? INPUT_PICKER_COPY.newest : null].filter(Boolean).join(" · "),
      })),
    }));
}
