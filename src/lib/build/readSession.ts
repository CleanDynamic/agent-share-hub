/**
 * RP-07: a session read from its first step to its last. Which sessions a build has to read, what each is called, and which step is being
 * read at a place in the scroll.
 *
 * Nothing is numbered again: a session has the number the build page gives it, and a step has its own.
 *
 * PURE.
 */

import { modelLabel } from "@/lib/models/registry";
import { toolName } from "@/lib/tools/registry";

import { groupKey, shownGroups, type SessionGroup } from "./graph";
import type { ReaderStep } from "./readerSteps";

export interface ReadSession {
  key: string;
  /** "Session 3". */
  number: number;
  /** The build's sessions, as the build page counts them. */
  of: number;
  title: string | null;
  /** Its harness, by its key, for its mark. */
  tool: string | null;
  harness: string | null;
  model: string | null;
  /** The numbered steps in it, in the build's order. */
  steps: ReaderStep[];
}

/** The model as the site names it: the import's label is kept where the list has none. */
const modelOf = (group: SessionGroup): string | null => (group.model ? modelLabel(group.model) || group.model : null);

export const readSessionOf = (group: SessionGroup, of: number, steps: readonly ReaderStep[]): ReadSession => {
  const numbers = new Set(group.stepNumbers);
  return {
    key: groupKey(group),
    number: group.number,
    of,
    title: group.title?.trim() || null,
    tool: group.tool,
    harness: group.tool ? (toolName(group.tool) ?? group.tool) : null,
    model: modelOf(group),
    steps: steps.filter((entry) => numbers.has(entry.step.number)),
  };
};

/** The sessions with something to read, in the build's order. One with no steps keeps its number and is passed over. */
export function readSessionsOf(view: { steps: readonly ReaderStep[]; map: { groups?: readonly SessionGroup[] } }): ReadSession[] {
  const groups = shownGroups(view.map.groups ?? []);
  return groups.map((group) => readSessionOf(group, groups.length, view.steps)).filter((session) => session.steps.length > 0);
}

/* ── the step being read ── */

export interface ReadingPlace {
  /** How far down each step starts, from the top of what is seen. */
  tops: readonly number[];
  /** Where reading is: the current step is the last that starts above it. */
  line: number;
  scrollTop: number;
  height: number;
  total: number;
}

/** The nearest the end counts as the end: a phone's browser stops a fraction short. */
const NEAR = 4;

/** Which step is being read. At the very end it is the last one, however short it is. */
export function readingAt({ tops, line, scrollTop, height, total }: ReadingPlace): number {
  if (tops.length === 0) return 0;
  // Everything is on the screen at once: there is no end to have come to.
  const scrolls = total - height > NEAR;
  if (scrolls && scrollTop + height >= total - NEAR) return tops.length - 1;
  let at = 0;
  for (let i = 1; i < tops.length && tops[i] <= line; i += 1) at = i;
  return at;
}

/** The order the steps are drawn in: the one asked for, then the ones either side of it, then the rest outwards. */
export function drawOrder(count: number, from: number): number[] {
  const order = from >= 0 && from < count ? [from] : [];
  for (let by = 1; order.length < count && by < count + 1; by += 1) {
    if (from + by < count) order.push(from + by);
    if (from - by >= 0) order.push(from - by);
  }
  return order;
}

/** The steps a search finds, by number or by words of the title. */
export function findSteps<T extends { number: string; title: string }>(steps: readonly T[], words: string): T[] {
  const wanted = words.trim().toLowerCase();
  if (!wanted) return [...steps];
  const number = /^(?:step\s*)?(\d+)$/.exec(wanted)?.[1];
  return steps.filter((step) => (number !== undefined && step.number.startsWith(number)) || step.title.toLowerCase().includes(wanted));
}
