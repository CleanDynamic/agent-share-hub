/* SW-06 Part 1: the progression's model. PURE.

   A progression is a window that asks one question per screen, in an order where each answer narrows the next, and ends on a
   review (README Decision 6). This file knows the questions, which are shown given the answers so far (a later question can
   depend on an earlier one), the screen after and before each, where a window opens, how the head counts, and what the review
   lists. It never says "Step 3 of 7": a step is a build step, so a progression counts questions. */

/** One question of a progression. */
export interface ProgressionQuestion<A = unknown> {
  /** Its key, stable for the window: "harness". */
  id: string;
  /** The question, as the window's title: "Where did it work?". */
  title: string;
  /** One line under the title, when the question needs it. */
  help?: string;
  /** A required question has no Skip, and Next waits for its answer. */
  required?: boolean;
  /** Whether it is asked given the answers so far. Absent: always. */
  shownWhen?: (answers: A) => boolean;
}

/** The screen after the last question. */
export const REVIEW = "review";

export const PROGRESSION_COPY = {
  /** The eyebrow: "Session 2 · Question 3 of 7". */
  counter: (where: string, at: number, total: number) => `${where} · Question ${at} of ${total}`,
  /** What the live region reads on a screen change: "Question 3 of 7, Where did it work?". */
  live: (at: number, total: number, title: string) => `Question ${at} of ${total}, ${title}`,
  /** The review's title, and the eyebrow over it. */
  review: "Review",
  reviewLive: "Review, every answer with Edit",
  back: "Back",
  cancel: "Cancel",
  skip: "Skip",
  next: "Next",
  save: "Save",
  edit: "Edit",
  editOne: (title: string) => `Edit: ${title}`,
  notRecorded: "Not recorded",
  /** Escape with answers not saved: said in the footer, never a second window. */
  discard: "Discard your answers?",
  discardYes: "Discard",
  keepGoing: "Keep going",
  close: "Close",
  /** What an answer came from, after it on its review row. */
  fromImport: "From the import",
  fromDescription: "From your description",
} as const;

/** The questions asked, given the answers so far, in their order. */
export function shownQuestions<A>(questions: readonly ProgressionQuestion<A>[], answers: A): ProgressionQuestion<A>[] {
  return questions.filter((question) => !question.shownWhen || question.shownWhen(answers));
}

/**
 * Where the window opens: a step that already holds answers (or a session that came from an import) opens on the review, never
 * on question 1; a new one on the first question asked. `start` (a dev page's) wins when it names a screen there is.
 */
export function startScreen<A>(questions: readonly ProgressionQuestion<A>[], answers: A, held: boolean, start?: string | null): string {
  const shown = shownQuestions(questions, answers);
  if (start && (start === REVIEW || shown.some((question) => question.id === start))) return start;
  if (held || shown.length === 0) return REVIEW;
  return shown[0].id;
}

/** The screen after `at`: the next question asked, or the review after the last. Opened from the review's Edit, it goes back there. */
export function nextScreen<A>(questions: readonly ProgressionQuestion<A>[], answers: A, at: string, fromReview = false): string {
  if (fromReview || at === REVIEW) return REVIEW;
  const shown = shownQuestions(questions, answers);
  const index = shown.findIndex((question) => question.id === at);
  if (index < 0) return shown[0]?.id ?? REVIEW;
  return shown[index + 1]?.id ?? REVIEW;
}

/** The screen before `at`: the question asked before it, the last question from the review, or null on the first (Cancel). */
export function previousScreen<A>(questions: readonly ProgressionQuestion<A>[], answers: A, at: string): string | null {
  const shown = shownQuestions(questions, answers);
  if (at === REVIEW) return shown[shown.length - 1]?.id ?? null;
  const index = shown.findIndex((question) => question.id === at);
  return index > 0 ? shown[index - 1].id : null;
}

/** Where a question sits among those asked: `{ at: 3, total: 7 }`, counted from 1. The review is past the last. */
export function positionOf<A>(questions: readonly ProgressionQuestion<A>[], answers: A, at: string): { at: number; total: number } {
  const shown = shownQuestions(questions, answers);
  const index = at === REVIEW ? shown.length : shown.findIndex((question) => question.id === at);
  return { at: index < 0 ? 1 : Math.min(index + 1, shown.length), total: shown.length };
}

/** How far the bar is filled: the questions answered or passed, over those asked; full on the review. */
export function shareDone<A>(questions: readonly ProgressionQuestion<A>[], answers: A, at: string): number {
  const { at: index, total } = positionOf(questions, answers, at);
  if (at === REVIEW || total === 0) return 1;
  return (index - 1) / total;
}

/** One row of the review: the question, its answer (null reads Not recorded) and what the answer came from. */
export interface ReviewRow {
  id: string;
  title: string;
  answer: string | null;
  source: string | null;
}

/** The review's rows: one per question asked, in order. */
export function reviewRows<A>(questions: readonly ProgressionQuestion<A>[], answers: A, answerOf: (id: string) => string | null, sourceOf: (id: string) => string | null = () => null): ReviewRow[] {
  return shownQuestions(questions, answers).map((question) => {
    const answer = answerOf(question.id);
    const said = answer !== null && answer.trim() !== "" ? answer : null;
    return { id: question.id, title: question.title, answer: said, source: said === null ? null : sourceOf(question.id) };
  });
}

/** Whether Next can go on: a required question waits for its answer. */
export const canGoOn = (question: ProgressionQuestion<unknown> | undefined, answered: boolean): boolean => !question?.required || answered;
