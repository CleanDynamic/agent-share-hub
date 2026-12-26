// suggestionViewerCopy: what the suggestion viewer says that the site does not already say elsewhere (VW-02). The versions' names,
// the bar's line and its buttons are USE_THIS_COPY's; Copy, Copy link and Open Step 6 are the piece menu's. Sentence case, no em dashes.

import { WORK_COPY } from "@/lib/social/work";

const replies = (n: number): string => `${n} ${n === 1 ? "reply" : "replies"}`;

export const SUGGESTION_VIEWER_COPY = {
  close: "Close",
  previous: "Previous suggestion",
  next: "Next suggestion",
  panel: "The suggestion",
  /** The dialog's title: "Suggestion on Step 6, Tom Okafor". */
  title: (context: string, who: string) => `${context}, ${who}`,
  context: (place: string | null) => (place ? `${WORK_COPY.suggestion} on ${place}` : WORK_COPY.suggestion),
  changedSince: (place: string) => `${place} changed since`,
  /** The tablist's name, and the group the two versions stand in. */
  versions: "Two versions of the step",
  /** The bar, to a screen reader. */
  decide: "What to do with the suggestion",
  /** The step's name when the page gives none. */
  step: "Step",
  someone: "Someone",
  report: "Report",
  replies: "Replies",
  /** The count, as a fact: "2 replies", "No replies". */
  replyCount: (n: number) => (n === 0 ? "No replies" : replies(n)),
  replyTo: (who: string) => `Reply to ${who}`,
  nouns: { reply: ["reply", "replies"] },
  failed: "Couldn't open the suggestion. Try again.",
  gone: "This suggestion is no longer there.",
} as const;
