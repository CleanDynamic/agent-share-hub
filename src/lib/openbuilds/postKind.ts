// CM-03: the four kinds, as values. No imports: the post type reads this, and the words and rules are `kinds.ts`.

export const POST_KINDS = ["ask_for_help", "request_a_build", "ask_for_feedback", "discuss"] as const;
export type PostKind = (typeof POST_KINDS)[number];

export const isPostKind = (value: unknown): value is PostKind => typeof value === "string" && (POST_KINDS as readonly string[]).includes(value);

/** The kind as a person reads it: the name above a title, and the radio row's name. */
export const KIND_NAMES: Readonly<Record<PostKind, string>> = {
  ask_for_help: "Ask for help",
  request_a_build: "Request a build",
  ask_for_feedback: "Ask for feedback",
  discuss: "Discuss",
};

/** The kind line above a title. Nothing before the migration is applied (no kind is known), and nothing on a reply. */
export const kindLine = (post: { kind?: PostKind | null; parentId?: string | null }): string | null => (post.kind && !post.parentId ? KIND_NAMES[post.kind] : null);

/** CM-04: the three kinds that ask for something, so offer Answered and are Requests for help. Discuss never is. */
export const ANSWERABLE_KINDS: readonly PostKind[] = ["ask_for_help", "request_a_build", "ask_for_feedback"];

/**
 * CM-04: a root post that is a request for help. With kinds live, by its kind; before the CM-03 migration (no kind known), a post
 * marked still open was one, as the migration maps it.
 */
export const isHelpRequest = (post: { kind?: PostKind | null; parentId?: string | null; stillOpen?: boolean }): boolean =>
  !post.parentId && (post.kind ? ANSWERABLE_KINDS.includes(post.kind) : Boolean(post.stillOpen));
