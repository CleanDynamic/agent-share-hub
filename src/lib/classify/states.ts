/* CL-00 Part 2: the four states of a classification answer (CL Decision 5). They are states of an answer, never values
   in a list. They are the step windows' four (WD Decision 9), so the constant and the words are WD's own:
   `DATASET_STATES` and `DATASET_STATE_LABEL` in `src/lib/build/sourceTiles.ts`. PURE. */

import { DATASET_STATES, DATASET_STATE_LABEL, type DatasetState } from "@/lib/build/sourceTiles";

export const ANSWER_STATES = DATASET_STATES;
export type AnswerState = DatasetState;

/** The words on screen: Not recorded, Unknown, Not applicable, Not shared. */
export const STATES_COPY: Readonly<Record<AnswerState, string>> = DATASET_STATE_LABEL;

/** The spellings that mean "nobody said", from the audits and from today's lists. */
const NOT_RECORDED = new Set(["not_recorded", "not_stated", "cost-not-stated"]);
/** The audits' word for an answer that was given: not a state. */
const ANSWERED = "stated";

/**
 * The state a stored or imported word stands for, or null when it is an answer (the audits' `stated`) or not a state.
 * Reads the four states, the audits' spellings (`not stated`, `not-stated`, `not_stated`, any case) and today's values
 * that meant a missing answer (`cost-not-stated`).
 */
export function stateOf(raw: unknown): AnswerState | null {
  if (typeof raw !== "string") return null;
  const word = raw.trim().toLowerCase();
  if (word === "cost-not-stated") return "not_recorded";
  const key = word.replace(/[\s-]+/g, "_");
  if (key === ANSWERED) return null;
  if (NOT_RECORDED.has(key)) return "not_recorded";
  return (ANSWER_STATES as readonly string[]).includes(key) ? (key as AnswerState) : null;
}
