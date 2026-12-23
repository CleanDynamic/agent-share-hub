/* CS-13b: a build as the reader gets it: its steps, results, what you need, counts and map. One function for the build page and for
   every piece drawn elsewhere (`PieceView`), so a step is numbered and drawn the same wherever it appears. Pure. */

import type { Build, NodeTree } from "@/lib/build/types";
import { shownGroups } from "@/lib/build/graph";
import { readerSeesMap } from "@/lib/build/making";
import { madeByOfNodes } from "@/lib/build/mapMoments";
import { makingWithAllGroupColours, treeWithGroupColours } from "@/lib/build/referenceGroups";
import { buildCounts, readerBuilt, readerChanged, readerMadeCode, readerMap, readerResults, readerSteps, whatYouNeed, type ReaderMedia } from "@/lib/build/readerSteps";
import { sessionNumbersOf, setupEntriesOf } from "@/lib/build/placement";
import { setupItemViews } from "@/lib/build/setupWindow";
import { asMaking } from "./buildModel";

export function readerViewOf(build: Pick<Build, "making">, tree: readonly NodeTree[], files: ReadonlyMap<string, ReaderMedia>) {
  // CA-19 P5: members of a group are drawn in its colour, through the helpers a single colour takes.
  const drawnMaking = makingWithAllGroupColours(build.making);
  const drawnTree = treeWithGroupColours(tree as NodeTree[], build.making);
  const making = asMaking(drawnMaking);
  const steps = readerSteps(drawnTree, making, files);
  if (steps.length === 0) return null;
  const map = readerMap(drawnTree, making, files);
  return {
    // AG-07: the build's tiles, for an agent's window: its sources, its states and what it could reach are in its payload.
    tree: drawnTree,
    steps,
    // SW-05: what each session built (below its steps, unnumbered), and each session's Setup row (its items, and repositories by Usage).
    built: readerBuilt(drawnTree, making, files),
    // AG-01: the agents each session changed, listed with what it made.
    changed: readerChanged(drawnTree, making, files),
    // WD-14: the code each step made: it opens its window, and no List or Map draws it.
    madeCode: readerMadeCode(drawnTree, making, files),
    setup: Object.fromEntries(setupEntriesOf(tree)),
    // SW-05a Part 4: what a setup name opens: the read-only window built from its payload.
    setupItems: setupItemViews(tree, sessionNumbersOf(tree, making)),
    results: readerResults(tree, files),
    need: whatYouNeed(steps, tree, making, files),
    counts: buildCounts(steps),
    map,
    making: drawnMaking,
    // MV-02: output id to the step that made it, files and code alike (`map.files` lists files only), for the Map's placement.
    madeBy: Object.fromEntries(madeByOfNodes(tree)),
    // CA-17 P6: two or more sessions, and the maker has put the map on the build page (a build from before the map has it on).
    mapAvailable: shownGroups(map.groups).length >= 2 && readerSeesMap(build.making),
  };
}

export type ReaderBuildView = NonNullable<ReturnType<typeof readerViewOf>>;
