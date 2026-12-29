// CM-03: the four kinds of post, their words, and how a title and a kind's answers become the stored words.
//
// PURE. Prompts, models, harness bugs, news, LoRAs and papers are subjects, not kinds: they are tags. A kind changes what the Start
// a post window asks and whether Answered is offered. "What have you tried?" is never required: "I don't know where to start" is a
// good answer.
//
// WHERE THE TITLE LIVES. When supabase/migrations/20261210120000_cm03_kind_title.sql is applied, a root post has `title` and `kind`
// columns and its `body` holds the rest. Until then the first line of `body` is the heading, as it always was, and a missing kind
// reads as Discuss with no kind line. `splitPost` reads either.

import { splitBody, splitPost, headingOf, HEADING_MAX } from "@/components/post/postCardModel";

import { KIND_NAMES, POST_KINDS, isPostKind, kindLine, type PostKind } from "./postKind";

export { POST_KINDS, KIND_NAMES, isPostKind, kindLine, splitPost, headingOf, type PostKind };

export interface KindQuestion {
  key: string;
  label: string;
  optional?: boolean;
  hint?: string;
  /** RE-11: asked for once "Add more detail" is pressed, or once it has an answer. */
  more?: boolean;
}

export interface KindInfo {
  value: PostKind;
  /** The radio row's name, 15. */
  name: string;
  /** Its one line, 13 `--label`. */
  line: string;
  /** Answered is offered for it. Discuss never has it. */
  answerable: boolean;
  /** Work is required: Ask for feedback is about work you share. */
  needsWork: boolean;
  questions: readonly KindQuestion[];
}

export const KIND_COPY: Readonly<Record<PostKind, KindInfo>> = {
  ask_for_help: {
    value: "ask_for_help",
    name: KIND_NAMES.ask_for_help,
    line: "Get unstuck on something you're making.",
    answerable: true,
    needsWork: false,
    questions: [
      { key: "stuck", label: "What are you trying to do, and where are you stuck?" },
      { key: "tried", label: "What have you tried?", optional: true, hint: "It's fine if you don't know where to start." },
      { key: "error", label: "The exact error", optional: true, more: true, hint: "Paste it as it was printed." },
      { key: "madeWith", label: "Made with", optional: true, more: true, hint: "Your harness, model and versions." },
      { key: "example", label: "An example", optional: true, more: true, hint: "The smallest one that shows it." },
      { key: "removed", label: "Taken out for privacy", optional: true, more: true, hint: "In a few words, so people know something is missing." },
    ],
  },
  request_a_build: {
    value: "request_a_build",
    name: KIND_NAMES.request_a_build,
    line: "Find an example, or invite someone to build it.",
    answerable: true,
    needsWork: false,
    questions: [
      { key: "need", label: "What do you need?" },
      { key: "constraints", label: "Constraints", optional: true },
      { key: "have", label: "What you have so far", optional: true },
    ],
  },
  ask_for_feedback: {
    value: "ask_for_feedback",
    name: KIND_NAMES.ask_for_feedback,
    line: "Share work and say what you want feedback on.",
    answerable: true,
    needsWork: true,
    questions: [{ key: "feedback", label: "What would you like feedback on?" }],
  },
  discuss: {
    value: "discuss",
    name: KIND_NAMES.discuss,
    line: "Compare approaches, share news or explore an idea.",
    answerable: false,
    needsWork: false,
    questions: [
      { key: "discuss", label: "What would you like to discuss?" },
      { key: "sources", label: "Options or sources", optional: true },
    ],
  },
};

export const KIND_WORDS = {
  choose: "What would you like to do?",
  post: "Your post",
  title: "What is your post about?",
  optional: "Optional",
  moreDetail: "Add more detail",
  work: "Work",
  attach: "Attach work",
  addFile: "Add a file",
  draftScope: "You are sharing this step only. The rest of your draft stays private.",
  where: "Where",
  space: "Space",
  /** CM-11: no home space: the post shows in All posts only (was "Everyone"). */
  noSpace: "All posts",
  spaceNote: (name: string) => `Started from ${name}. One home space; the post can be linked from others.`,
  aboutWork: "About this work",
  tools: "Tools",
  model: "Model",
  tags: "Tags",
  tagsPlaceholder: "scoring, cv",
  explain: "Explain terms",
  explainValue: "Please explain any technical terms",
  explainNote: "Shown to people replying",
  notRecorded: "Not recorded",
  fromWork: "From attached work",
  related: "Related posts you may want to read",
  different: "My question is different",
  footNote: "Checked for keys before anyone sees it",
  start: "Start a post",
  eyebrow: "OpenBuilds",
  place: (space: string) => `Posting in ${space}`,
  /** CM-11: the place line with no home space. */
  placeNone: "Posting to All posts",
  post_button: "Post",
  needKind: "Choose what you would like to do.",
  needTitle: "Say what your post is about.",
  needAnswer: (label: string) => `Answer "${label}"`,
  needWork: "Attach the work you want feedback on.",
} as const;

/** The paragraph "Explain terms" adds. It is words in the post, so people replying read it where they read the rest. */
export const EXPLAIN_TERMS_LINE = "Please explain any technical terms.";

/** What the migration maps `still_open` to, for a root post that has no kind yet. Mirrored in the SQL and tested against it. */
export const kindFromStillOpen = (stillOpen: boolean): PostKind => (stillOpen ? "ask_for_help" : "discuss");

/** A kind as a post carries it: a missing one reads as Discuss. */
export const kindOf = (post: { kind?: PostKind | null }): PostKind => post.kind ?? "discuss";

/** Whether Answered is offered on a post: only the three kinds that ask for something. Before the migration a post is Discuss. */
export const offersAnswered = (post: { kind?: PostKind | null }): boolean => KIND_COPY[kindOf(post)].answerable;

/* ── composing a post ── */

export interface PostAnswers {
  kind: PostKind;
  title: string;
  /** By question key. */
  answers: Readonly<Record<string, string>>;
  explainTerms: boolean;
}

/**
 * The stored words: each answered question as a plain paragraph under its label on a line of its own, so readers see one readable
 * post and never a form (the post draws plain text, so a label is a line, not markup). An empty optional answer is left out, and a
 * kind with one question has no label at all.
 */
export function bodyOf({ kind, answers, explainTerms }: Pick<PostAnswers, "kind" | "answers" | "explainTerms">): string {
  const asked = KIND_COPY[kind].questions;
  const given = asked.filter((question) => (answers[question.key] ?? "").trim() !== "");
  const lone = given.length === 1 && asked.length === 1;
  const parts = given.map((question) => (lone ? answers[question.key].trim() : `${question.label}\n${answers[question.key].trim()}`));
  if (explainTerms) parts.push(EXPLAIN_TERMS_LINE);
  return parts.join("\n\n");
}

/** What the window still needs before Post, in the order it asks, or null when nothing. */
export function missingForPost(input: PostAnswers & { workCount: number }): string | null {
  if (!input.kind) return KIND_WORDS.needKind;
  if (input.title.trim() === "") return KIND_WORDS.needTitle;
  if (input.title.trim().length > HEADING_MAX) return `Keep the title to ${HEADING_MAX} characters.`;
  const first = KIND_COPY[input.kind].questions.find((question) => !question.optional);
  if (first && (input.answers[first.key] ?? "").trim() === "") return KIND_WORDS.needAnswer(first.label);
  if (KIND_COPY[input.kind].needsWork && input.workCount === 0) return KIND_WORDS.needWork;
  return null;
}

/**
 * The words and title as they go to the database. With the columns live: the title is its own field and the body is the rest. Before
 * the migration: one body, title first, as the code has always stored a post.
 */
export function storedWords(title: string, body: string, live: boolean): { title: string | null; body: string } {
  const heading = title.trim();
  return live ? { title: heading, body } : { title: null, body: body ? `${heading}\n${body}` : heading };
}

/** A draft that came from words only (a failed run, a build's Start a post): the first line is the title, the rest the first answer. */
export function answersFromWords(body: string, kind: PostKind = "ask_for_help"): { title: string; answers: Record<string, string> } {
  const { heading, text } = splitBody(body);
  const first = KIND_COPY[kind].questions[0];
  return { title: heading, answers: text ? { [first.key]: text } : {} };
}
