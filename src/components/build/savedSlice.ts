/* RP-05 (from CS-13b's `PieceView`): a saved copy as the slice of a build its steps are drawn from, with the numbers they had there. The tile
   on a card, the piece in full and the copy opened all read this, so they agree. Pure. */

import { readGroupFields } from "@/lib/build/groupSnapshot";
import type { SessionGroup } from "@/lib/build/graph";
import type { ReaderStep } from "@/lib/build/readerSteps";
import { parentNumberOf } from "@/lib/build/stepGroups";
import type { PieceKey } from "@/lib/social";
import type { ThemeKey } from "@/lib/theme/resolve";
import { readerViewOf, type ReaderBuildView } from "@/pages/site/build/readerView";

import { sliceOf, type PieceSlice } from "./pieceSlice";
import { copyOf, treeOf, type SavedCopy } from "./savedPiece";

export interface SavedSlice {
  slice: PieceSlice;
  view: ReaderBuildView;
  copy: SavedCopy;
}

const starts = (number: string, from: string): boolean => number === from || number.startsWith(`${from}.`);
const swap = (number: string, from: string, to: string): string => (starts(number, from) ? `${to}${number.slice(from.length)}` : number);

/** A step drawn as `shown`, with everything in it under `to` ("3", "3.1") in place of the copy's own number ("1", "1.1"). */
function renumbered(entry: ReaderStep, from: string, to: string | null, shown: string | null, top = true): ReaderStep {
  /* TR-03: a piece a step brought back, on its own: its number is the copy's ("4.2"), and so is its step's. */
  if (top && entry.step.madeIn) {
    const place = to ?? entry.step.number;
    return { ...entry, step: { ...entry.step, number: place, madeIn: { ...entry.step.madeIn, number: parentNumberOf(place) ?? entry.step.madeIn.number } } };
  }
  const number = top ? (shown ?? entry.step.number) : to ? swap(entry.step.number, from, to) : entry.step.number;
  const inside = entry.step.inside && to ? { ...entry.step.inside, label: entry.step.inside.label.replace(new RegExp(`\\b${from}\\b`), to) } : entry.step.inside;
  const sentWith = entry.sentWith.map((one) => renumbered(one, from, to, null, false));
  return { ...entry, sentWith, step: { ...entry.step, number, ...(inside ? { inside } : null), ...(entry.step.sentWith ? { sentWith: sentWith.map((one) => one.step) } : null) } };
}

/** A session's steps with the numbers its copy keeps for them. A copy with none is drawn from 1, as before. */
function numberedSession(slice: PieceSlice, copy: SavedCopy): PieceSlice {
  const kept = new Map(copy.sessions.flatMap((session) => session.nodes.flatMap((node) => (node.number ? [[node.id, node.number] as const] : []))));
  if (kept.size === 0) return slice;
  const now = new Map(slice.steps.flatMap((entry) => (kept.has(entry.step.id) ? [[entry.step.number, kept.get(entry.step.id) as string] as const] : [])));
  const steps = slice.steps.map((entry) => {
    const to = now.get(entry.step.number);
    return to ? renumbered(entry, entry.step.number, to, to) : entry;
  });
  const was = new Map(slice.steps.map((entry) => [entry.step.id, entry.step.number]));
  const outputs = Object.fromEntries(
    Object.entries(slice.outputs).map(([id, made]) => {
      const from = was.get(id);
      const to = from ? now.get(from) : undefined;
      return [id, from && to ? made.map((one) => ({ ...one, number: swap(one.number, from, to), ...(one.step ? { step: { ...one.step, number: swap(one.step.number, from, to) } } : null) })) : made];
    }),
  );
  const groups = slice.groups.map((group): SessionGroup => ({ ...group, stepNumbers: group.stepNumbers.map((number) => now.get(number) ?? number) }));
  return { ...slice, steps, outputs, groups };
}

/** The copy, ready to draw; null when what was stored is not a copy of that piece. `badge` is the number the place knows for a step. */
export function savedSliceOf(saved: unknown, piece: PieceKey, theme: ThemeKey, { name, badge }: { name?: string | null; badge?: string } = {}): SavedSlice | null {
  const copy = copyOf(saved, piece);
  if (!copy) return null;
  const { tree, making } = treeOf(copy);
  const view = readerViewOf({ making: making as never }, tree, new Map());
  const slice = view ? sliceOf(view, copy.kind === "step" ? { kind: "step", id: copy.step?.id ?? "" } : piece.kind === "session" ? { kind: "session", key: copy.sessions[0]?.key ?? piece.key } : { kind: "part", key: piece.kind === "part" ? piece.key : "" }, theme, copy.title ?? name) : null;
  if (!view || !slice) return null;
  if (copy.kind === "session") return { slice: numberedSession(slice, copy), view, copy };
  if (copy.kind !== "step" || !(badge || copy.step?.made)) return { slice, view, copy };
  /* A lone step's copy has no place in a build: it keeps the number it had, when the place says one. */
  /* SW-03 P2: the tiles sent with it keep theirs under it ("2.1", "Step 2"), never the copy's own "1.1". */
  /* A place with no number for it (Library's "·") reads the number the copy was made with. */
  const head = /^\d/.test(badge ?? "") ? (badge as string) : (readGroupFields(saved).number ?? null);
  return { slice: { ...slice, steps: slice.steps.map((entry) => renumbered(entry, "1", head, badge ?? null)) }, view, copy };
}
