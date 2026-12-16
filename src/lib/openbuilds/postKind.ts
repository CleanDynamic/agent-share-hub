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
