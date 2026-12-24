/* LP-12 Part 2: a group's tasks as a list to look through. PURE. Under the setup each was started from, in the group's order; the ones
   whose setup is not known come last, and a planner's tasks have no setups to stand under. */

import { stepTitle, type Step } from "./graph";
import type { DelegatedGroup, LinkGroup, StartedGroup } from "./linkGroups";

/** A list longer than this opens in its own window, never in the page or in another window. */
export const TASKS_INLINE = 10;

export const GROUP_TASKS_COPY = {
  find: "Find a task",
  none: "No task has these words.",
  other: "Setup not recorded",
  found: (n: number, of: number) => `${n.toLocaleString("en-GB")} of ${of.toLocaleString("en-GB")} tasks`,
} as const;

export type TasksGroup = StartedGroup | DelegatedGroup;
export const holdsTasks = (group: LinkGroup | null | undefined): group is TasksGroup => group?.kind === "started" || group?.kind === "delegated";

export interface TaskRow {
  key: string;
  /** The conversation, to open; null for a task that is words alone. */
  id: string | null;
  number: string;
  name: string;
  detail: string;
}

export type TaskLine = { kind: "setup"; key: string; name: string; count: number } | ({ kind: "task" } & TaskRow);

const pieces = (group: TasksGroup): readonly Step[] => (group.kind === "started" ? group.conversations : group.tasks);

/** How many rows the group's list has: its conversations, and the tasks the builder wrote down. */
export const taskCount = (group: TasksGroup): number => pieces(group).length + (group.kind === "started" ? group.tasks.length : 0);
export const manyTasks = (group: LinkGroup | null | undefined): boolean => holdsTasks(group) && taskCount(group) > TASKS_INLINE;

const rowOf = (step: Step): TaskRow => ({ key: step.id, id: step.id, number: step.number, name: stepTitle(step), detail: step.subagent?.returned ?? "" });

/** The list's lines with these words in them: a setup's name over its tasks. */
export function taskLines(group: TasksGroup, query = ""): TaskLine[] {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const has = (row: TaskRow, setup = "") => words.every((word) => `${row.number} ${row.name} ${row.detail} ${setup}`.toLowerCase().includes(word));
  const lines = (key: string, name: string | null, rows: readonly TaskRow[]): TaskLine[] => {
    const held = rows.filter((row) => has(row, name ?? ""));
    return held.length === 0 ? [] : [...(name === null ? [] : [{ kind: "setup" as const, key: `setup-${key}`, name, count: held.length }]), ...held.map((row) => ({ kind: "task" as const, ...row }))];
  };
  if (group.kind === "delegated") return lines("tasks", null, group.tasks.map(rowOf));
  const written = group.tasks.map((task, at): TaskRow => ({ key: `task-${at}`, id: null, number: String(at + 1), name: task, detail: "" }));
  const placed = new Set<string>();
  const bySetup = group.setups.flatMap((setup) => {
    const own = group.conversations.filter((step) => !placed.has(step.id) && step.uses.some((use) => use.node_id === setup.id));
    own.forEach((step) => placed.add(step.id));
    return lines(setup.id, setup.name, own.map(rowOf));
  });
  const rest = group.conversations.filter((step) => !placed.has(step.id)).map(rowOf);
  return [...bySetup, ...lines("rest", placed.size > 0 ? GROUP_TASKS_COPY.other : null, rest), ...lines("written", null, written)];
}

/** Which lines a list this tall, scrolled this far, has in it, with a few either side; and how far down the first of them starts. */
export function linesInView(heights: readonly number[], top: number, tall: number, spare = 6): { from: number; to: number; before: number; total: number } {
  let [from, to, before, y] = [-1, 0, 0, 0];
  const starts = heights.map((height) => {
    const at = y;
    y += height;
    return at;
  });
  for (const [at, start] of starts.entries()) {
    if (from < 0 && start + heights[at] > top) from = at;
    if (start < top + tall) to = at + 1;
  }
  from = Math.max(0, (from < 0 ? heights.length : from) - spare);
  to = Math.min(heights.length, Math.max(to, from) + spare);
  before = starts[from] ?? 0;
  return { from, to, before, total: y };
}
