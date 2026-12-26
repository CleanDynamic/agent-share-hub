/* What the step viewer reads (ST-02, ST-04): one build, as the page that opened it already holds it. The build page gives its own; a
   post, a comment or a reply that carries a step reads the build (`BuildViewer`). */

import { createContext, useContext } from "react";

import type { RowEngagement } from "@/components/social/EngagementRow";
import type { PieceDirectory } from "@/components/social/pieces";
import type { Making } from "@/lib/build/making";
import type { NodeTree } from "@/lib/build/types";
import type { RepostPerson } from "@/lib/reposts/types";
import type { BuildStepsView } from "@/pages/site/build/buildModel";

export interface StepViewerBuild {
  id: string;
  slug: string;
  title: string | null;
  builderId: string | null;
  /** A draft has no comments, no rebuilds and nothing to save. */
  published: boolean;
  rebuildCount: number;
  /** LP-10: the builder's handle, for the credit a group's Copy keeps. */
  by?: string | null;
  /** RP-07: who built it, as a session's panel names them. */
  builder?: RepostPerson | null;
}

/** The build as the viewer needs it: its record, its tree, and the reader's view of it. */
export interface StepViewerSource {
  build: StepViewerBuild;
  tree: readonly NodeTree[];
  making: Making | null;
  /** What each piece is called and looks like now: the comment box's own directory. */
  pieces: PieceDirectory | null;
  /** The build's counts, live, where the page has read them. Absent: the viewer reads them. */
  engagement?: RowEngagement | null;
}

/** The reader's view of it: the page's own `BuildStepsView`, or `readerViewOf`'s. */
export type StepViewerView = Pick<BuildStepsView, "steps" | "making" | "map" | "results" | "built" | "made" | "setupItems"> & Partial<Pick<BuildStepsView, "tree" | "changed" | "setup" | "madeBy">>;

/**
 * Inside the viewer: goes to a step of the same build in place of opening a second viewer. True when it did. A step drawn in the
 * viewer's own conversation (a suggestion's tile) uses it.
 */
const Go = createContext<((slug: string, id: string) => boolean) | null>(null);
export const StepViewerGoProvider = Go.Provider;
export const useStepViewerGo = () => useContext(Go);
