/* RP-09: whether a step is still the one that was passed on. The copy under someone's words and the live step are made into the same kind of
   copy (`partSnapshot`, which is the database's own to the letter), named by the piece directory and compared as a quote of a step is
   (`CommentWork`): its title, words, model and tool, and the pieces sent with it. Where it stands in the build isn't part of it. Pure. */

import { savedSliceOf } from "@/components/build/savedSlice";
import type { BuildReading } from "@/components/build/useBuildReader";
import type { NodeTree } from "@/lib/build/types";
import { partSnapshot } from "@/lib/library/savedItems";
import { changedSince, type PieceSnapshot } from "@/lib/social";
import { buildPieceDirectory } from "@/pages/site/build/commentPieces";

type Read = Pick<BuildReading, "state" | "published" | "build" | "tree">;

function find(tree: readonly NodeTree[], id: string): NodeTree | null {
  for (const node of tree) {
    const found = node.id === id ? node : find(node.children ?? [], id);
    if (found) return found;
  }
  return null;
}

/** Whether a build that has been read has the step: null until it is read, or where it can't be. */
export function hasStep({ state, tree }: Read, id: string): boolean | null {
  if (state === "found" && tree) return find(tree, id) !== null;
  return state === "missing" ? false : null;
}

/** The step as a repost would copy it now, or null when the build doesn't have it. */
export function copyNow({ build, tree }: Read, id: string): Record<string, unknown> | null {
  const node = tree && build ? find(tree, id) : null;
  return node && build ? (partSnapshot(node, { id: build.id, title: build.title, slug: build.slug, creator_id: build.builderId } as never) as unknown as Record<string, unknown>) : null;
}

/** A copy as the directory names a step, for the comparison. */
function compared(copy: unknown, id: string): PieceSnapshot | null {
  // The theme colours a part's name and nothing that is compared.
  const drawn = savedSliceOf(copy, { kind: "step", id }, "dusk");
  const step = drawn?.slice.steps[0]?.step.id;
  if (!drawn || !step) return null;
  const { steps, map, making, made } = drawn.view;
  return buildPieceDirectory({ steps, groups: map.groups ?? [], making, build: { id: "", slug: null }, files: map.files, outputs: map.outputs, made }).get({ kind: "step", id: step })?.snapshot ?? null;
}

/** Whether two copies of one step differ in anything a reader would call the step. One that can't be read isn't called changed. */
export function copiesDiffer(was: unknown, now: unknown, id: string): boolean {
  const [before, after] = [compared(was, id), compared(now, id)];
  return before !== null && after !== null && changedSince(before, after) === "changed";
}

/** Whether the live step is no longer what `saved` has. */
export const stepChanged = (saved: unknown, reading: Read, id: string): boolean => {
  const now = saved ? copyNow(reading, id) : null;
  return now !== null && copiesDiffer(saved, now, id);
};
