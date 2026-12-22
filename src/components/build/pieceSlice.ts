/* CS-13b: a piece's slice of a build, for the List. The steps are the build's own `ReaderStep`s, so a step keeps its live number;
   the groups are the sessions the piece holds. Pure. */

import { groupKey, shownGroups, type SessionGroup } from "@/lib/build/graph";
import { countsOfSteps } from "@/lib/build/stepGroups";
import type { ReaderStep } from "@/lib/build/readerSteps";
import type { PieceKey } from "@/lib/social";
import type { ListPart } from "@/pages/site/compose/BuildList";
import { listPartsOf } from "@/pages/site/compose/partsModel";
import type { ThemeKey } from "@/lib/theme/resolve";

export interface SliceSource {
  steps: readonly ReaderStep[];
  making: unknown;
  map: { groups?: readonly SessionGroup[] };
}

export interface PieceSlice {
  /** The top-level steps the piece holds, in the build's order. */
  steps: ReaderStep[];
  /** The sessions the piece holds. */
  groups: SessionGroup[];
  /** A part: its outline's entry (from the build's parts, or made for a build with one). */
  part: ListPart | null;
  /** How many steps the piece holds, for "Show 12 steps". */
  count: number;
}

/** TR-02: the one count (tile rule, Decision 4): steps, never the pieces inside them. */
const countOf = (steps: readonly ReaderStep[]): number => countsOfSteps(steps.map((entry) => entry.step)).steps;

function find(steps: readonly ReaderStep[], id: string): ReaderStep | null {
  for (const entry of steps) {
    if (entry.step.id === id) return entry;
    const inside = find(entry.children, id) ?? find(entry.sentWith, id) ?? find(entry.made, id);
    if (inside) return inside;
  }
  return null;
}

const stepsOf = (all: readonly ReaderStep[], groups: readonly SessionGroup[]): ReaderStep[] => {
  const numbers = new Set(groups.flatMap((group) => group.stepNumbers));
  return all.filter((entry) => numbers.has(entry.step.number));
};

/** The slice a piece is in this build, or null when the build does not have it. */
export function sliceOf(source: SliceSource, piece: PieceKey, theme: ThemeKey, name?: string | null): PieceSlice | null {
  const groups = shownGroups(source.map.groups ?? []);
  if (piece.kind === "step") {
    const found = find(source.steps, piece.id);
    return found ? { steps: [found], groups: [], part: null, count: countOf([found]) } : null;
  }
  if (piece.kind === "session") {
    const group = groups.find((candidate) => groupKey(candidate) === piece.key);
    if (!group) return null;
    const steps = stepsOf(source.steps, [group]);
    return { steps, groups: [group], part: null, count: countOf(steps) };
  }
  const model = listPartsOf(source.making, groups, theme);
  const entry = model?.list.find((part) => part.view.key === piece.key);
  // A build with one part has no part outline of its own: its sessions are the part, named as the saved copy names it.
  const held = entry ? groups.filter((group) => entry.sessions.includes(groupKey(group))) : model ? [] : groups;
  if (held.length === 0) return null;
  const part: ListPart = entry ?? {
    title: name?.trim() || "Part",
    sessions: held.map((group) => groupKey(group)),
    startsAfterChoices: [],
    view: { key: piece.key, label: "Part", name: name?.trim() || undefined, nameColour: "", sessions: held.length, collapsed: false },
  };
  const steps = stepsOf(source.steps, held);
  return { steps, groups: held, part, count: countOf(steps) };
}
