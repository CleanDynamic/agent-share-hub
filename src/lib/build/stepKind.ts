/**
 * SW-05 Part 4 (README Decision 4): one word for the instruction. The instruction tile is a Prompt for every harness (a chat harness, a
 * coding harness, a script, a builder, an image tool); a step started by an event, with no words, is a Trigger. The names live here
 * only, so that one name per harness kind (Message, Prompt, Request, Change, Generation) is a one-line change. No screen names the
 * instruction by its harness today (Part 0 found none, and no `BACK_KIND`).
 */

import type { Step } from "./graph";

export const STEP_KIND_COPY = {
  prompt: "Prompt",
  trigger: "Trigger",
  /** SW-05a Part 5: the Prompt window's folded line, and the field it opens. */
  startedBy: "Started by an event",
  whatStarted: "What started it",
} as const;

/** "Prompt", or "Trigger" for a step an event started with no words. Any harness: the harness is named after it in the place line. */
export const instructionWord = (step: Pick<Step, "trigger">): string => (step.trigger ? STEP_KIND_COPY.trigger : STEP_KIND_COPY.prompt);
