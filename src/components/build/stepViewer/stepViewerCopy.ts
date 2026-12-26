// stepViewerCopy: every word the step viewer says that the site does not already say elsewhere (ST-02, ST-05). The actions' words are
// STEP_WINDOW_COPY's, the build's pills VIEWER_COPY's, the Response's REPLY_KIND_COPY's. Sentence case, no em dashes.

import { FULL_PROMPT_COPY } from "@/components/build/FullPromptWindow";
import { STEP_WINDOW_COPY } from "@/components/build/stepWindowKit";
import { metaLine } from "@/components/post/media/viewerCopy";
import type { StepViewerItem, StepViewerPlace, StepViewerStep } from "@/lib/build/stepViewer";

const steps = (n: number): string => `${n} ${n === 1 ? "step" : "steps"}`;

export const STEP_VIEWER_COPY = {
  close: "Close",
  previous: "Previous step",
  next: "Next step",
  panel: "The step",
  /** The four lines of what a step takes in and gives. */
  sentWith: "Sent with it",
  made: "Made",
  madeBy: "Came back from",
  usedIn: "Used in",
  /** The Result: the last item. */
  result: "Result",
  noResult: "No result recorded.",
  end: "End",
  endOfBuild: (n: number) => `End of the build · ${steps(n)}`,
  /** Under a check, an agent and a decision, where a prompt has its Response. */
  checkResult: "Result",
  passed: (passed: number, total: number) => `${passed} of ${total} met`,
  /** The site says no "run" (SW-07a): the List's own word for when an agent starts. */
  trigger: "Trigger",
  answer: "Answer",
  code: "Code",
  failed: "Couldn't open the step. Try again.",
  copy: "Copy",
  save: "Save",
  unsave: "Unsave",
  closeSheet: "Close the comments",
  commentOn: (number: string) => STEP_WINDOW_COPY.commentOn(`Step ${number}`),
  /** The session a step is in, in its place line. RP-08: a link to it. */
  session: (number: number) => `Session ${number}`,
  /** The nouns a count is read with: "Suggest an edit, 1 suggestion". */
  nouns: { comment: ["comment", "comments"], suggestion: ["suggestion", "suggestions"] },
} as const;

/** The dialog's title: "Step 6, Write the engine from the rules table", or "Result". */
export const itemTitle = (item: StepViewerItem): string => (item.kind === "step" ? `Step ${item.number}, ${item.title}` : STEP_VIEWER_COPY.result);

/** The context line: "Step 6 of 19 · Session 3 · Claude Code". */
export const placeLine = (place: StepViewerPlace): string => [`Step ${place.at} of ${place.of}`, place.session !== null ? STEP_VIEWER_COPY.session(place.session) : null, place.harness].filter(Boolean).join(" · ");

/** The meta line: "25 Nov · 70 words"; null for a step with no day and no words. */
export const stepMeta = (item: StepViewerStep): string | null => metaLine([item.place.day, item.entry.step.words > 0 ? FULL_PROMPT_COPY.wordCount(item.entry.step.words) : null]);

/** "6 / 19" on a step, "End" on the Result. */
export const itemCounter = (item: StepViewerItem): string => (item.kind === "step" ? `${item.place.at} / ${item.place.of}` : STEP_VIEWER_COPY.end);
