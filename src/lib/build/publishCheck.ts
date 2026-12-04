// What a build still needs before it can be posted: a title, and at least one step.
//
// That is the whole check. Nothing is scored, stored or shown as a number: each missing thing is one plain line with a way to
// the place it is fixed, and a build with both can be posted. Every Post step uses this one function (the composer, the
// rebuild's Post step beside `rebuildReadiness`, and the old composer's sheet), so no two of them tell a different story.

import type { NodeTree } from "./types";

/** SV-07 P8: the title a new draft is given until its maker names it. A build with it, or with none, is not posted. */
export const UNTITLED_TITLE = "Untitled build";

/** SV-07 P8: whether a build has a title of its own: not empty, and not the one a new draft is given. */
export const hasTitle = (title: string | null | undefined): boolean => {
  const trimmed = (title ?? "").trim();
  return trimmed !== "" && trimmed !== UNTITLED_TITLE;
};

/** The lines under Post. One constant, so the words change in one place. */
export const PUBLISH_CHECK_COPY = {
  title: "Add a title",
  step: "Add a step",
} as const;

export type PublishNeedKey = keyof typeof PUBLISH_CHECK_COPY;

/** The order they are listed in, and the order they are fixed in. */
export const PUBLISH_NEED_ORDER: readonly PublishNeedKey[] = ["title", "step"];

/** The id of the part of the composer where each is fixed. A line links to `#<id>`. */
export const PUBLISH_NEED_ANCHOR: Record<PublishNeedKey, string> = {
  title: "compose-title",
  step: "compose-steps",
};

/** One thing missing: a key to match it by, and the line to show. */
export interface PublishNeed {
  key: PublishNeedKey;
  copy: string;
}

/** The slice of a node the check reads, so a caller can pass a stub. */
interface StepLike {
  is_gap?: boolean | null;
  children?: readonly StepLike[] | null;
}

/**
 * Whether the placed tree holds at least one step. A gap is the builder saying "this part is missing", so it is not a step; tray
 * nodes are not in the placed tree at all.
 */
export function hasPlacedStep(tree: readonly StepLike[] | readonly NodeTree[]): boolean {
  const some = (nodes: readonly StepLike[]): boolean => nodes.some((node) => !node.is_gap || some(node.children ?? []));
  return some(tree as readonly StepLike[]);
}

/** What is missing, in order. Empty when the build can be posted. */
export function publishNeeds(input: { title: string | null | undefined; hasStep: boolean }): PublishNeed[] {
  const open: Record<PublishNeedKey, boolean> = { title: !hasTitle(input.title), step: !input.hasStep };
  return PUBLISH_NEED_ORDER.filter((key) => open[key]).map((key) => ({ key, copy: PUBLISH_CHECK_COPY[key] }));
}

/** The address a line links to, on a page whose composer lives at `base` ("/compose/<id>"). */
export const publishNeedHref = (key: PublishNeedKey, base: string): string => `${base}#${PUBLISH_NEED_ANCHOR[key]}`;
