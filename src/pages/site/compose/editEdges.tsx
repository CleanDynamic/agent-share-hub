/* WD-04: the build's steps and names, given to a window's Inputs and Outputs so they read `stepEdgesOf` as the tile's tabs do. The
   composer's edit window and the prompt window provide it; where nothing does (a dev page, a unit test) the rows are read from
   the view alone. */

import { createContext, useContext } from "react";

import { everyStep, stepEdgesOf, type EdgeContext, type EdgeRow, type MadeFile, type StepEdges } from "@/lib/build/stepEdges";
import type { Step } from "@/lib/build/graph";

export interface EdgeInputs {
  steps?: readonly Step[];
  names?: Readonly<Record<string, string>>;
  /** TR-04: what each step made, numbered: an input names a piece by its own number. */
  outputs?: EdgeContext["outputs"];
  /** LP-03: the build's sessions: an input of a join says which it came from. */
  groups?: EdgeContext["groups"];
}

export const EditEdges = createContext<EdgeInputs>({});

/** The step's inputs and outputs as its tile reads them; null where the page gave no steps. */
export function useStepEdges(id: string, made: readonly MadeFile[] = []): StepEdges | null {
  const { steps, names, outputs, groups } = useContext(EditEdges);
  if (!steps) return null;
  const step = everyStep(steps).find((candidate) => candidate.id === id);
  return step ? stepEdgesOf(step, { steps, names: names ?? {}, outputs, groups }, made) : null;
}

/** A row read from the view alone: its colour is its place in the list. */
export function rowFromView(id: string, label: string, place: string, at: number, use?: EdgeRow["use"]): EdgeRow {
  return { key: `u-${id}`, id, name: label, place, number: null, kind: place, note: null, order: at, open: id, sent: false, use, usedIn: [], usedInIds: [] };
}
