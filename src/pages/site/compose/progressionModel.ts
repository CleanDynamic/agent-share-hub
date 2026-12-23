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
  /** AG-02: a screen before the questions ("What are you recording?"): it picks them, so it is not counted and the review does not list it. */
  lead?: boolean;
  /** AG-02: not asked. The review lists it under More detail, with Edit. */
  aside?: boolean;
}

/**
 * AG-02: what is being recorded, and the questions each answer asks, in order. The count beside each answer is the length of its
 * list. The Team progression's own five are listed here too, so the two cannot differ (`AddTeamDialog.test.tsx`).
 */
export const AGENT_PATHS = {
  used: ["work", "where", "approvals", "produced"],
  made: ["named", "instructions", "where", "tools", "approvals"],
  change: ["which", "changed"],
  ownRun: ["whichOrNew", "starts", "scheduleEnds", "finishes", "memory", "produced"],
  inside: ["step", "asked"],
  team: ["agents", "together", "where", "when", "finish"],
} as const satisfies Record<string, readonly string[]>;

export type AgentPath = keyof typeof AGENT_PATHS;

/** AG-09: the questions of a path that wait for an answer: a schedule's end, for one that starts on a schedule or all the time. */
export const PATH_WAITS: readonly string[] = ["scheduleEnds"];

/** AG-03: what an agent read from its file is asked: the questions of one the builder made, then what no file answers. AG-09: when
    its schedule ends and what it remembers only once the start, or the file, calls for them. */
export const PASTED_ASKS = [...AGENT_PATHS.made, "starts", "scheduleEnds", "memory", "produced"] as const;

/** How many questions follow an answer: the least, and the most once every one that waits is asked. */
export const pathCount = (path: AgentPath): [least: number, most: number] => {
  const asks: readonly string[] = AGENT_PATHS[path];
  return [asks.filter((id) => !PATH_WAITS.includes(id)).length, asks.length];
};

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
  /** AG-04: a grouped review's missing answer. */
  answer: "Answer",
  answerOne: (title: string) => `Answer: ${title}`,
  /** A question's second row and those after it. */
  editPart: (label: string, title: string) => `Edit ${label}: ${title}`,
  answerPart: (label: string, title: string) => `Answer ${label}: ${title}`,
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
  return questions.filter((question) => !question.aside && (!question.shownWhen || question.shownWhen(answers)));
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

/** Where a question sits among those asked: `{ at: 3, total: 7 }`, counted from 1. The review is past the last. A lead is not counted. */
export function positionOf<A>(questions: readonly ProgressionQuestion<A>[], answers: A, at: string): { at: number; total: number } {
  const counted = shownQuestions(questions, answers).filter((question) => !question.lead);
  const index = at === REVIEW ? counted.length : counted.findIndex((question) => question.id === at);
  return { at: index < 0 ? 1 : Math.min(index + 1, counted.length), total: counted.length };
}

/** How far the bar is filled: the questions answered or passed, over those asked; full on the review. A lead takes a share of its own, filled from the start. */
export function shareDone<A>(questions: readonly ProgressionQuestion<A>[], answers: A, at: string): number {
  const lead = shownQuestions(questions, answers).some((question) => question.lead) ? 1 : 0;
  const { at: index, total } = positionOf(questions, answers, at);
  if (at === REVIEW || total + lead === 0) return 1;
  if (total === 0) return 0; // nothing picked yet, so nothing to pass
  return (index - 1 + lead) / (total + lead);
}

/** AG-04: the groups an agent's or a team's review lists its answers in, always in this order. */
export const REVIEW_GROUPS = ["setup", "work", "access", "output"] as const;
export type ReviewGroup = (typeof REVIEW_GROUPS)[number];
export const REVIEW_GROUP_LABEL: Record<ReviewGroup, string> = { setup: "Setup", work: "Work", access: "Access", output: "Output" };

/** AG-04: one line of a grouped review. A question can have several ("Harness" and "Model"). */
export interface ReviewEntry {
  id: string;
  group: ReviewGroup;
  /** A short label: "Harness". */
  label: string;
  /** Null reads Not recorded, with Answer. */
  answer: string | null;
  /** Where it came from, at the right: "From the file". */
  source: string | null;
}

/** One row of the review: the question, its answer (null reads Not recorded) and what the answer came from. */
export interface ReviewRow {
  id: string;
  title: string;
  answer: string | null;
  source: string | null;
}

/** The review's rows: one per question asked, in order. A lead picks the questions, so it is not one. */
export function reviewRows<A>(questions: readonly ProgressionQuestion<A>[], answers: A, answerOf: (id: string) => string | null, sourceOf: (id: string) => string | null = () => null): ReviewRow[] {
  return shownQuestions(questions, answers).filter((question) => !question.lead).map((question) => {
    const answer = answerOf(question.id);
    const said = answer !== null && answer.trim() !== "" ? answer : null;
    return { id: question.id, title: question.title, answer: said, source: said === null ? null : sourceOf(question.id) };
  });
}

/** Whether Next can go on: a required question waits for its answer. */
export const canGoOn = (question: ProgressionQuestion<unknown> | undefined, answered: boolean): boolean => !question?.required || answered;
