/* UI-P66 — what the Details panel draws, from the steps the build already has.

   PURE. `buildSteps` and `sessionGroups` (UI-P62) give the steps and their
   numbers; this works out the rows that need more than one step to decide:
   the inputs a step uses, the ones it may add (DATA §3), where its work goes,
   and the five ways an agent runs (CONCEPT §3). */

import {
  goesInto,
  groupOfStep,
  inputRefusal,
  KIND_NAME,
  kindNameOf,
  madeFileNamesOf,
  madeFilesOf,
  RUNS_COUNT_MAX,
  RUNS_COUNT_MIN,
  SCRIPT_DETAIL_MAX,
  stepLabel,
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
import { branchOf, branchUse } from "@/lib/build/sessionBranches";
import { EDGES_COPY } from "@/lib/build/stepEdges";
import type { GroupOutput } from "@/lib/build/stepGroups";
import type { NodeTree } from "@/lib/build/types";
import { toolName } from "@/lib/tools/registry";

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

/** TR-04: one version of a piece a step may take in. */
export interface InputVersion {
  key: string;
  use: Use;
  /** The piece's number, "5.2", and the step that made that version, "Step 5". */
  number: string;
  step: string;
}

/** One input a step may add. */
/** LP-03: what a branch in the picker says about itself. */
export const INPUT_OPTION_COPY = { changes: (n: number) => `${n} ${n === 1 ? "step" : "steps"} of changes` } as const;

export interface InputOption extends UseRow {
  key: string;
  /** TR-04: what the picker's row says: the piece's name, its kind, its own number, and the session it is listed under. */
  name?: string;
  kind?: string;
  number?: string;
  group?: { order: number; label: string; /** The session's title: found by a search, not shown. */ title?: string };
  /** LP-03, a branch: how much is on it: "4 steps of changes". */
  note?: string;
  /** TR-04: the versions made before this step, newest first, when there is more than one. The option itself is the newest. */
  versions?: InputVersion[];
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
export function inputRow(use: Use, steps: readonly Step[], groups: readonly SessionGroup[], pieces: Readonly<Record<string, NamedPiece>>): UseRow | null {
  if (use.kind === "output") {
    const from = flatten(steps).find((step) => step.id === use.node_id);
    if (!from) return null;
    const session = sessionNumberOf(from, groups);
    return { use, label: `Step ${from.number}`, sub: [stepTitle(from), session ? `Session ${session}` : null].filter(Boolean).join(" · ") };
  }
  const piece = pieces[use.node_id];
  return piece ? { use, label: piece.name, sub: piece.note } : null;
}

/** The inputs a step lists, in order; one whose target is gone is left out. */
export function inputRows(step: Step, steps: readonly Step[], groups: readonly SessionGroup[], pieces: Readonly<Record<string, NamedPiece>>): UseRow[] {
  return step.uses.flatMap((use) => {
    const row = inputRow(use, steps, groups, pieces);
    const version = step.usedVersions?.[use.node_id];
    return row ? [version ? { ...row, version } : row] : [];
  });
}

/** TR-04: what the build holds besides its steps, for the input picker: each step's pieces, numbered (`groupOutputs`), and which piece is a version of which. */
export interface InputPieces {
  outputs: Readonly<Record<string, readonly GroupOutput[]>>;
  /** The first version of a piece's file, by id; the piece itself where there is only one. */
  firstVersionOf: (id: string) => string;
}

/** TR-04: the head a session's pieces are listed under. */
const sessionHead = (group: SessionGroup | null): InputOption["group"] =>
  group && !group.implicit ? { order: group.number, label: [`Session ${group.number}`, group.tool ? (toolName(group.tool) ?? group.tool) : group.title].filter(Boolean).join(" · "), ...(group.title ? { title: group.title } : null) } : undefined;

/**
 * What a step may add as an input (DATA §3): the outputs of earlier steps, the
 * build's files and its tools. Never itself, its own container, or what it
 * already lists. A later step's output is offered only when that step sits in
 * the same agent or team and its runs is "until" (a checker sending work back).
 * A file a step makes is offered only to the steps it may go into. TR-04: with
 * `held`, every piece an earlier step made is offered too, one row per file at
 * its newest version before this step, and each other session's branch.
 */
export function inputOptions(
  step: Step,
  steps: readonly Step[],
  groups: readonly SessionGroup[],
  files: readonly NamedPiece[],
  tools: readonly NamedPiece[],
  made: ReadonlyMap<string, string> = new Map(),
  held?: InputPieces,
): InputOption[] {
  const all = flatten(steps).filter((candidate) => !isInstructions(candidate));
  const at = all.findIndex((candidate) => candidate.id === step.id);
  const taken = new Set(step.uses.map(keyOf));
  const mine = parentOf(steps, step.id);
  const out: InputOption[] = [];
  const own = groupOfStep(groups, step);
  /* Each piece an earlier step made, by the file it is a version of. */
  const versions = new Map<string, { piece: GroupOutput; maker: Step }[]>();
  for (const maker of held ? all : []) {
    for (const piece of held?.outputs[maker.id] ?? []) {
      const use: Use = { kind: "file", node_id: piece.id };
      if (taken.has(keyOf(use)) || inputRefusal(step.id, [], use, steps, made) !== null) continue;
      const first = held?.firstVersionOf(piece.id) ?? piece.id;
      versions.set(first, [{ piece, maker }, ...(versions.get(first) ?? [])]);
    }
  }
  const newestOf = new Map([...versions.values()].map((list) => [list[0].piece.id, list]));

  all.forEach((from, index) => {
    const session = sessionNumberOf(from, groups);
    const group = sessionHead(groupOfStep(groups, from));
    const offerResult = () => {
      if (from.id === step.id) return;
      // A step does not take in the agent or team that holds it.
      if (mine && from.id === mine.id) return;
      if (index > at) {
        const sameContainer = Boolean(mine) && parentOf(steps, from.id) === mine;
        if (!sameContainer || from.runs?.how !== "until") return;
      }
      const use: Use = { kind: "output", node_id: from.id };
      if (taken.has(keyOf(use))) return;
      out.push({ key: keyOf(use), use, label: `Step ${from.number}`, sub: [stepTitle(from), session ? `Session ${session}` : null].filter(Boolean).join(" · "), name: stepTitle(from), kind: kindNameOf(from), number: from.number, ...(group ? { group } : null) });
    };
    offerResult();
    for (const piece of held?.outputs[from.id] ?? []) {
      const list = newestOf.get(piece.id);
      if (!list) continue;
      const use: Use = { kind: "file", node_id: piece.id };
      const kind = piece.eyebrow?.split(" · ")[0] ?? KIND_NAME.file;
      out.push({
        key: keyOf(use),
        use,
        label: piece.name,
        sub: `${piece.number} · ${kind}`,
        name: piece.name,
        kind,
        number: piece.number,
        ...(group ? { group } : null),
        ...(list.length > 1 ? { versions: list.map(({ piece: one, maker }) => ({ key: keyOf({ kind: "file", node_id: one.id }), use: { kind: "file", node_id: one.id } as Use, number: one.number, step: stepLabel(maker.number) })) } : null),
      });
    }
  });
  const isPiece = new Set(Object.values(held?.outputs ?? {}).flatMap((list) => list.map((piece) => piece.id)));
  for (const file of files) {
    const use: Use = { kind: "file", node_id: file.id };
    if (taken.has(keyOf(use)) || isPiece.has(file.id)) continue;
    const maker = made.get(file.id);
    if (maker) {
      if (inputRefusal(step.id, [], use, steps, made) !== null) continue;
      const number = all.find((candidate) => candidate.id === maker)?.number;
      out.push({ key: keyOf(use), use, label: file.name, sub: number ? `made in step ${number}` : file.note });
      continue;
    }
    out.push({ key: keyOf(use), use, label: file.name, sub: file.note });
  }
  for (const tool of tools) {
    const use: Use = { kind: "tool", node_id: tool.id };
    if (!taken.has(keyOf(use))) out.push({ key: keyOf(use), use, label: tool.name, sub: tool.note });
  }
  if (held) {
    // Another session's branch: a step that joins sessions takes in the branch, whichever session it is. LP-03: a person who merges by hand
    // brings in the branch of the session they are in too.
    for (const group of groups) {
      const name = branchOf(group);
      const use = branchUse(group);
      if (!name || (group === own && step.kind !== "manual") || taken.has(keyOf(use))) continue;
      const head = sessionHead(group);
      const changed = steps.filter((one) => one.id !== step.id && group.stepNumbers.includes(one.number) && (held.outputs[one.id]?.length ?? 0) > 0).length;
      out.push({ key: keyOf(use), use, label: name, ...(changed > 0 ? { note: INPUT_OPTION_COPY.changes(changed) } : null), sub: [EDGES_COPY.branch, head ? `Session ${head.order}` : null].filter(Boolean).join(" · "), name, kind: EDGES_COPY.branch, ...(head ? { group: head } : null) });
    }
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
