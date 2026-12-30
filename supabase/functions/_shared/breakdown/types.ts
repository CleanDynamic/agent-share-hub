/* RE-02: what a breakdown holds. A private record of one finished project, for its builder: everything there is to read, each
 * thing that has to be true of a copy, what only the builder can answer, and where each detail went. PURE: no I/O, so the edge
 * function and the site read the same rules. */

/** The nine subjects a project is read for, in the order they are asked. */
export const SUBJECTS = ["does", "looks", "data", "rules", "ai", "connects", "runs", "content", "went_wrong"] as const;
export type Subject = (typeof SUBJECTS)[number];

/** What kind of thing the finished project is. */
export const OUTPUT_KINDS = ["software", "automation", "agent", "document", "spreadsheet", "image", "video_audio", "dataset_model", "physical", "other"] as const;
export type OutputKind = (typeof OUTPUT_KINDS)[number];

export const UNIT_KINDS = ["file", "screen", "node", "agent", "section", "session", "commit", "other"] as const;
export const UNIT_STATES = ["unread", "read", "set_aside"] as const;
export const SET_ASIDE_REASONS = ["dependency", "generated", "binary", "duplicate", "unused", "not_the_builders"] as const;

export interface Unit {
  key: string;
  area: string;
  kind: (typeof UNIT_KINDS)[number];
  name: string;
  /** Of its contents as last listed, when there is one. */
  sha256?: string | null;
  state: (typeof UNIT_STATES)[number];
  /** Why it was set aside. */
  reason?: (typeof SET_ASIDE_REASONS)[number] | null;
  /** Its sha256 when it was read. A different one now means it has changed since. */
  read_sha256?: string | null;
  /** Read, and nothing in it has to be true of a copy. */
  nothing_here?: boolean;
}

export const KNOWN = ["seen", "seen_running", "told", "worked_out"] as const;
export const HOME_WAYS = ["said", "carried", "checked", "set_up", "variable", "kept_back", "not_needed"] as const;
export type HomeWay = (typeof HOME_WAYS)[number];

export interface Home {
  how: HomeWay;
  /** The step or piece that holds it, by its key in the document. Not for `not_needed`. */
  in?: string | null;
  /** For `kept_back` and `not_needed`. */
  why?: string | null;
}

export interface Detail {
  key: string;
  subject: Subject;
  text: string;
  /** Values that have to be the same in a copy. */
  exact?: string[];
  known: (typeof KNOWN)[number];
  /** The units it was found in. */
  from: string[];
  /** Units that say otherwise. */
  against?: string[];
  /** With something in `against`: which side holds. */
  decided?: string | null;
  home?: Home | null;
}

export interface Question {
  key: string;
  text: string;
  guess?: string | null;
  /** The details that wait on it. */
  details: string[];
  answer?: string | null;
  /** Who gave the answer: the builder on OpenBuilds, or through the AI they were talking to. */
  answered_by?: "builder" | "builder_in_chat" | null;
}

/** A subject the reader looked for in an area and found nothing of. */
export interface NoneFound {
  subject: Subject;
  area: string;
}

export interface Breakdown {
  kind: OutputKind;
  units: Unit[];
  details: Detail[];
  questions: Question[];
  none: NoneFound[];
}
