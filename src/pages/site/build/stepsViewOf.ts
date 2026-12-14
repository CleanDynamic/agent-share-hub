/* MV-07: the build page's view of a draft's tree, so the composer's Map tab draws the Map the build page draws
   (source/stepsViewOf.ts.txt). Built on `readerViewOf`, the build page's own, so the two never differ. Null for a draft with
   no steps. */
import type { NodeTree } from "@/lib/build/types";

import type { BuildStepsView } from "./buildModel";
import { readerViewOf } from "./readerView";

export function stepsViewOf(tree: readonly NodeTree[], making: unknown): BuildStepsView | null {
  const read = readerViewOf({ making } as never, tree, new Map());
  if (!read) return null;
  return { ...read, groups: read.map.groups, focus: null, onCopy: async () => true, resolveMedia: () => undefined, otherBody: () => null };
}
