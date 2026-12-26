// sessionViewerCopy: every word the session viewer says that the site does not already say elsewhere (RP-07). Sentence case, no em dashes.

import type { ReadSession } from "@/lib/build/readSession";
import { STEP_WINDOW_COPY } from "@/components/build/stepWindowKit";
import { REPOST_COPY } from "@/lib/reposts/copy";

const steps = (n: number): string => `${n} ${n === 1 ? "step" : "steps"}`;

export const SESSION_VIEWER_COPY = {
  close: "Close",
  /** The bar: where the reader is in the build, and in the session. */
  place: (number: number, of: number) => `Session ${number} of ${of}`,
  step: (number: string, at: number, of: number) => `Step ${number} · ${at} of ${of}`,
  previous: "Previous session",
  next: "Next session",
  end: "End of session",
  result: "Result",
  /** The steps, listed. */
  list: "Steps in this session",
  find: "Find a step",
  none: "No steps match.",
  panel: "The session",
  /** The session's own row. */
  comment: (number: number) => STEP_WINDOW_COPY.commentOn(REPOST_COPY.session(number)),
  copy: "Copy",
  save: "Save",
  unsave: "Unsave",
  noun: ["comment", "comments"],
  /** RP-08: over the conversation, which is the session's until Comment is pressed under a step. "3 comments on Step 4". */
  conversation: (comments: number, suggestions: number, on = "this session") =>
    `${[comments > 0 ? STEP_WINDOW_COPY.comments(comments) : null, suggestions > 0 ? STEP_WINDOW_COPY.suggestions(suggestions) : null].filter(Boolean).join(" · ") || STEP_WINDOW_COPY.none} on ${on}`,
  back: "Back to the session",
  /** Under a step: the two words, and what they are called aloud. */
  under: { comment: "Comment", repost: "Repost" },
  failed: "Couldn't open the session. Try again.",
  gone: "This session isn't in the build any more.",
} as const;

/** "Session 3 · The engine", or "Session 3" for one its builder gave no title. */
export const sessionLine = (session: Pick<ReadSession, "number" | "title">): string => [REPOST_COPY.session(session.number), session.title].filter(Boolean).join(" · ");
/** The dialog's name, read aloud: "Session 3, The engine". */
export const sessionName = (session: Pick<ReadSession, "number" | "title">): string => [REPOST_COPY.session(session.number), session.title].filter(Boolean).join(", ");
/** "Claude Code · Opus 5.5 · 3 steps". */
export const sessionFacts = (session: Pick<ReadSession, "harness" | "model" | "steps">): string => [session.harness, session.model, steps(session.steps.length)].filter(Boolean).join(" · ");
/** "Step 4, Write the engine from the rules table": what a step is called aloud, where it is read and in the list. */
export const stepName = (number: string, title: string): string => `Step ${number}, ${title}`;
