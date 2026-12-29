/* RE-12: a build being made, as the database answers (20270120120000_re12_makings.sql). The page and the connector read the same
 * shapes. PURE: no imports. */

/** What is being made of a build. A piece inside a step is made with its step. */
export type MakingWhat = "build" | "part" | "session" | "step";
export type MakingPlace = "harness" | "chat" | "page";
export type MakingStateWord = "making" | "finished" | "put_away";

/** What a Check showed. Never passed or failed: nothing here says a build was tested. */
export const OUTCOMES = ["as_expected", "not_as_expected", "not_looked_at", "skipped"] as const;
export type Outcome = (typeof OUTCOMES)[number];
export type SaidBy = "you" | "your_ai";

export const CHECK_STEP = "eval_run";

/** RE-15: `changed` when it isn't said. */
export const CHANGE_KINDS = ["changed", "left_out", "added"] as const;
export type ChangeKind = (typeof CHANGE_KINDS)[number];

export interface StepChange {
  what: string;
  why?: string;
  kind?: ChangeKind;
  /** The step's words as they were sent in place of the builder's, or an added step's. */
  text?: string;
}

/** One being made, without its steps. */
export interface MakingRow {
  id: string;
  /** Null once the build was deleted. */
  build_id: string | null;
  title: string;
  builder: string | null;
  what: MakingWhat;
  what_key: string | null;
  what_name: string | null;
  place: MakingPlace;
  /** The connected tool that started it, by name. */
  tool: string | null;
  wants: string | null;
  variables: Record<string, string>;
  state: MakingStateWord;
  /** The step they are on: its place in what is being made, from 1. */
  on_step: number;
  step_count: number;
  created_at: string;
  worked_at: string;
  done: number;
  changed: number;
  /** The build can be opened: posted, not hidden and not gone. */
  served: boolean;
  slug: string | null;
  /** The builder changed a piece since it was started. */
  build_changed: boolean;
  /** RE-15: the draft they asked for, then their post. Absent before its migration says it. */
  version?: { id: string; slug: string; posted: boolean } | null;
}

export interface MakingStep {
  at: number;
  /** Its number on the build page. */
  number: number;
  step_id: string;
  type: string;
  title: string | null;
  session: string | null;
  reached: boolean;
  /** Its copy can be fetched: reached already, or the build is still there. */
  can_read: boolean;
  done: boolean;
  changes: StepChange[];
  outcome: Outcome | null;
  got: string | null;
  said_by: SaidBy | null;
  went_on: boolean;
}

/** A piece as it was when they started. */
export interface CopiedPiece {
  id: string;
  type: string;
  title?: string;
  note?: string;
  parent?: string;
  /** The builder marked it as missing. */
  gap?: true;
  payload: Record<string, unknown>;
}

/** A piece of a step: inside it, used by it, made by it or its result. One with no payload is in an earlier step being made: `from`. */
export type StepPiece = Omit<CopiedPiece, "payload"> & { is: "inside" | "used" | "made" | "result"; from?: number; payload?: Record<string, unknown> };

export interface MakingFrame {
  outcome?: string | null;
  sessions?: Record<string, { title?: string; tool?: string; model?: string; part?: string }>;
  /** Which sessions ran side by side. */
  beside?: Record<string, string[]>;
  setup?: CopiedPiece[];
}

export interface MakingState extends MakingRow {
  frame: MakingFrame;
  /** The first step not done from where they are, or null when none is left. */
  next: number | null;
  steps: MakingStep[];
}

/** RE-14: what a making asks for, without any step's words (making_outline). */
export interface MakingOutline {
  variables: { name: string; description: string | null; at: number[] }[];
  /** Tools and setup a step holds or uses, each with the first step that does. */
  needs: (CopiedPiece & { at: number })[];
  runs: { at: number; command: string }[];
  gaps: { at: number; title: string | null }[];
  checks: { at: number; payload: Record<string, unknown> }[];
}

/** A step with its copy. */
export type MakingCopy = Omit<MakingStep, "reached" | "can_read"> & { step: CopiedPiece & { pieces: StepPiece[] } };

/** What recording a step answers. */
export interface Recorded {
  at: number;
  done: boolean;
  changes: StepChange[];
  outcome: Outcome | null;
  said_by: SaidBy | null;
  went_on: boolean;
  /** What the person said they saw was kept over what this call said. */
  stands: boolean;
  next: number | null;
  state: MakingStateWord;
  step_count: number;
  left: number;
  /** RE-15: the build's, once nothing is left and it is still posted. */
  slug?: string | null;
}
