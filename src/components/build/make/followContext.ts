/* RE-13: what the step viewer's bar reads while a build is being made on its page. Null anywhere else. */
import { createContext, useContext } from "react";

import type { Asked } from "@/lib/making/pageSteps";
import type { CopiedPiece, Outcome, StepPiece } from "../../../../supabase/functions/_shared/making/types.ts";

export interface FollowStep {
  at: number;
  number: number;
  stepId: string;
  type: string;
  title: string;
  done: boolean;
  outcome: Outcome | null;
  got: string | null;
  wentOn: boolean;
}

export interface Follow {
  /** The page number of a step is said beside its place when it isn't the whole build. */
  whole: boolean;
  of: number;
  step: FollowStep;
  /** The viewer is on something that isn't one of these steps. */
  away: boolean;
  /** Its words, as they are copied; undefined while they are read. */
  copy: (CopiedPiece & { pieces?: StepPiece[] }) | undefined;
  asks: readonly Asked[];
  values: Readonly<Record<string, string>>;
  /** They haven't been asked for them yet. */
  asksFirst: boolean;
  /** No step is left. */
  finished: boolean;
  /** Goes up each time the bar moves, so the viewer goes where it says. */
  moves: number;
  kept: "account" | "browser";
  slug: string;
  fill: (values: Record<string, string>) => void;
  done: () => void;
  said: (outcome: Outcome, got: string) => void;
  /** Past a Check that wasn't as expected: theirs to say. */
  goOn: () => void;
  goTo: (at: number) => void;
  /** The step the viewer shows now. */
  look: (stepId: string | null) => void;
  /** Ask for help with this step. */
  help: () => void;
  signIn: () => void;
  post: () => void;
}

export const FollowContext = createContext<Follow | null>(null);
export const useFollow = (): Follow | null => useContext(FollowContext);
