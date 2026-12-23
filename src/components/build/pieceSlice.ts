/* CS-13b: a piece's slice of a build, for the List. The steps are the build's own `ReaderStep`s, so a step keeps its live number;
   the groups are the sessions the piece holds. Pure. */

import { groupKey, shownGroups, type SessionGroup } from "@/lib/build/graph";
import type { ReaderBuilt, ReaderStep } from "@/lib/build/readerSteps";
import type { GroupOutput } from "@/lib/build/stepGroups";
import type { PieceKey } from "@/lib/social";
import type { ListPart } from "@/pages/site/compose/BuildList";
import { listPartsOf } from "@/pages/site/compose/partsModel";
import type { ThemeKey } from "@/lib/theme/resolve";

export interface SliceSource {
  steps: readonly ReaderStep[];
  making: unknown;
  map: { groups?: readonly SessionGroup[]; outputs?: Readonly<Record<string, readonly GroupOutput[]>> };
  /** TR-03: the pieces the build's steps brought back. */
  made?: readonly ReaderBuilt[];
}

export interface PieceSlice {
  /** The top-level steps the piece holds, in the build's order. */
  steps: ReaderStep[];
  /** The sessions the piece holds. */
  groups: SessionGroup[];
  /** A part: its outline's entry (from the build's parts, or made for a build with one). */
  part: ListPart | null;
  /** TR-03: what each of those steps brought back, by the step's id, as the build page draws it. */
  outputs: Record<string, GroupOutput[]>;
  /** TR-03: those pieces' own entries, for Copy. */
  made: ReaderStep[];
  /** How many steps the piece holds, nested ones included, for "Show 12 steps". */
  count: number;
}

const countOf = (steps: readonly ReaderStep[]): number => steps.reduce((sum, entry) => sum + 1 + countOf(entry.children) + countOf(entry.sentWith), 0);

function find(steps: readonly ReaderStep[], id: string): ReaderStep | null {
  for (const entry of steps) {
    if (entry.step.id === id) return entry;
    const inside = find(entry.children, id) ?? find(entry.sentWith, id);
    if (inside) return inside;
  }
  return null;
}

const stepsOf = (all: readonly ReaderStep[], groups: readonly SessionGroup[]): ReaderStep[] => {
  const numbers = new Set(groups.flatMap((group) => group.stepNumbers));
  return all.filter((entry) => numbers.has(entry.step.number));
};

/** TR-03: what the slice's steps brought back, taken from the build. */
const broughtBack = (source: SliceSource, steps: readonly ReaderStep[]): Pick<PieceSlice, "outputs" | "made"> => {
  const all = source.map.outputs ?? {};
  const outputs = Object.fromEntries(steps.flatMap((entry) => (all[entry.step.id]?.length ? [[entry.step.id, [...all[entry.step.id]]]] : [])));
  const ids = new Set(Object.values(outputs).flatMap((list) => list.map((one) => one.id)));
  return { outputs, made: (source.made ?? []).map((piece) => piece.entry).filter((entry) => ids.has(entry.step.id)) };
};

/** The slice a piece is in this build, or null when the build does not have it. */
export function sliceOf(source: SliceSource, piece: PieceKey, theme: ThemeKey, name?: string | null): PieceSlice | null {
  const groups = shownGroups(source.map.groups ?? []);
  if (piece.kind === "step") {
    // TR-03: a piece inside a step is found too, and drawn alone.
    const found = find(source.steps, piece.id) ?? (source.made ?? []).find((one) => one.entry.step.id === piece.id)?.entry ?? null;
    return found ? { steps: [found], groups: [], part: null, count: countOf([found]), ...broughtBack(source, [found]) } : null;
  }
  if (piece.kind === "session") {
    const group = groups.find((candidate) => groupKey(candidate) === piece.key);
    if (!group) return null;
    const steps = stepsOf(source.steps, [group]);
    return { steps, groups: [group], part: null, count: countOf(steps), ...broughtBack(source, steps) };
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
  return { steps, groups: held, part, count: countOf(steps), ...broughtBack(source, steps) };
}
