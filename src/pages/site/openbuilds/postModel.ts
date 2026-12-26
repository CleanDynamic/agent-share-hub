// UX-06: the post page, worked out from its data. Pure: no reads, no React.
//
//   * The Thread: replies oldest first, pinned ones before the rest at each level, two levels drawn, a deeper branch as a count.
//   * The step filter (`?step=<node id>`): the replies about that step, wherever they sit, each once.
//   * Compare (CM-08): which suggested edit is open, by `?compare=<post id>:<position>`.
//
// Words a reader sees say "step"; the reply's own editor says "step tile".

import { isReplyStepSnapshot } from "@/lib/openbuilds/replySteps";
import { cardAttachment, cardAttachments, headingOf, splitPost, takeOutOf, withLinks, type CardAttachment } from "@/components/post/postCardModel";
import { isBuiltNode, isContextRepoNode, isSetupRepoNode, kindOfNode, madeKindOf, makersOf } from "@/lib/build/graph";
import { REF_KIND } from "@/lib/build/postRefs";
import { placeNameOf } from "@/lib/build/stepGroups";
import { lightNode, lightSteps, rowNumbersOf, type LightRow } from "@/lib/build/lightRows";
import type { StepToCopy } from "@/lib/openbuilds/addToDraft";
import { isChecking } from "@/lib/openbuilds/pending";
import type { CardNode, CardWork } from "@/lib/openbuilds/cardWork";
import type { Post, PostAttachment, PostThread } from "@/lib/openbuilds/types";
import { REPOST_COPY } from "@/lib/reposts/copy";
import { placeIn } from "@/lib/reposts/threads";
import type { TakeOut } from "@/lib/reposts/types";
import { shortAge } from "@/lib/social/time";

/** CM-07: Replies, or Shared work (which replaced the Wall; `?view=wall` still opens it). */
export type PostTab = "thread" | "shared";

/** The query keys the page reads on. */
export const postPageKey = (id: string) => ["posts", "getPost", id] as const;
export const postExtrasKey = (id: string, viewerId: string | null) => ["posts", "readPostExtras", id, viewerId] as const;

/* ── the address ── */

export interface PostAddress {
  tab: PostTab;
  /** The step the Thread is filtered to. */
  step: string | null;
  /** A deeper branch opened from `View n more replies`. */
  reply: string | null;
  /** CM-08: the suggested edit Compare is open on, `"<post id>:<position>"`. */
  compare: string | null;
}

export function readPostAddress(params: URLSearchParams, defaultView: PostTab): PostAddress {
  const view = params.get("view");
  return {
    tab: view === "wall" || view === "shared" ? "shared" : view === "thread" ? "thread" : defaultView,
    step: params.get("step") || null,
    reply: params.get("reply") || null,
    compare: params.get("compare") || null,
  };
}

/** The address with these changes. A value that is the default leaves it. */
export function postSearch(params: URLSearchParams, change: Partial<PostAddress>, defaultView: PostTab): URLSearchParams {
  const next = new URLSearchParams(params);
  const set = (name: string, value: string | null) => (value ? next.set(name, value) : next.delete(name));
  if (change.tab !== undefined) {
    set("view", change.tab === defaultView ? null : change.tab);
    // The filter and a branch belong to the Thread they were set in.
    if (change.tab === "shared") {
      next.delete("step");
      next.delete("reply");
    }
  }
  if (change.step !== undefined) set("step", change.step);
  if (change.reply !== undefined) set("reply", change.reply);
  if (change.compare !== undefined) set("compare", change.compare);
  // CM-08: Line up steps is gone; an old `lineup=1` is dropped the first time the address changes.
  next.delete("lineup");
  return next;
}

/* ── steps ── */

const kindWord = (node: { type: string; payload?: unknown }): string => {
  const kind = kindOfNode(node) ?? madeKindOf(node);
  return kind ? (REF_KIND[kind] ?? "Step") : "Step";
};

export interface StepEntry {
  id: string;
  number: number;
  kind: string;
  title: string;
  /** "Step 4 · Prompt". */
  label: string;
}

/** A build's top-level steps, in order, with the reader's words. */
export function stepsOf(nodes: readonly LightRow[]): StepEntry[] {
  const tops = lightSteps(nodes);
  return tops.map((node, index) => {
    const kind = kindWord(node);
    return { id: node.id, number: index + 1, kind, title: node.title?.trim() || kind, label: `Step ${index + 1} · ${kind}` };
  });
}

/**
 * SW-03a P5: the tiles inside the build's steps, labelled by their place in the group ("2.4 · Dataset · Step 2"), so a reply on one
 * reads "On Step 2.4" and the Thread narrowed to it "Replies on Step 2.4".
 */
export function tileLabelsOf(nodes: readonly LightRow[]): Map<string, string> {
  const numbers = rowNumbersOf(nodes);
  const out = new Map<string, string>();
  for (const node of nodes) {
    const inner = numbers.get(node.id);
    if (inner?.parent) out.set(node.id, placeNameOf(inner.number, kindWord(lightNode(node))));
  }
  return out;
}

/**
 * SW-03a P5: the ids a step's group holds: the step, the tiles nested in it, and what it made. A tile inside a step is a group
 * of one here: a reply on it is on that tile alone.
 */
export function groupIdsOf(nodes: readonly LightRow[], id: string): string[] {
  const node = nodes.find((candidate) => candidate.id === id);
  if (!node || node.parent_id !== null) return [id];
  const inside = (parent: string): string[] => nodes.filter((candidate) => candidate.parent_id === parent).flatMap((child) => [child.id, ...inside(child.id)]);
  const made = [...makersOf(nodes.map(lightNode))].filter(([, maker]) => maker === id).map(([piece]) => piece);
  return [...new Set([id, ...inside(id), ...made])];
}

/** The build the post is about or attaches: its id and its steps. */
export function postBuildOf(post: Post, work: CardWork): { buildId: string | null; steps: StepEntry[] } {
  const buildId = post.attachments.find((attachment) => attachment.kind === "build" && attachment.buildId && !attachment.snapshot)?.buildId ?? post.aboutBuildId ?? null;
  return { buildId, steps: buildId ? stepsOf(work.nodes.get(buildId) ?? []) : [] };
}

/* ── the Thread ── */

/** Every reply under the post, at any depth. RP-06: under every post of its thread, whose own later posts are not replies. */
export function allReplies(thread: PostThread): PostThread[] {
  return [...thread.replies.flatMap((reply) => [reply, ...allReplies(reply)]), ...(thread.later ?? []).flatMap(allReplies)];
}

/** RP-06: which post of the thread each reply is under, as it says it, by the reply's id. Nothing for a reply to the first. */
export function answeringIn(thread: PostThread): Map<string, string> {
  return new Map(
    (thread.later ?? []).flatMap((post) => {
      const place = placeIn(thread.later, post.id);
      const words = place ? REPOST_COPY.thread.replyingTo(place.n) : REPOST_COPY.thread.replyingToRemoved;
      return post.replies.map((reply) => [reply.id, words] as const);
    }),
  );
}

/** Pinned first (in the order they were pinned), then the rest oldest first. */
export function threadOrder<T extends Pick<Post, "pinnedBy" | "pinnedAt" | "createdAt">>(replies: readonly T[]): T[] {
  const pinned = replies.filter((reply) => reply.pinnedBy !== null).sort((a, b) => (a.pinnedAt ?? "").localeCompare(b.pinnedAt ?? ""));
  const rest = replies.filter((reply) => reply.pinnedBy === null).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  return [...pinned, ...rest];
}

export interface ReplyItem {
  id: string;
  depth: 0 | 1;
  author: { id: string; name: string; handle: string | null; avatarUrl: string | null };
  age: string;
  body: string;
  /** "Step 4 · Prompt": the step the reply is about. */
  about: string | null;
  attachments: CardAttachment[];
  likes: number;
  liked: boolean;
  /** "@maya", or "someone". */
  pinnedBy: string | null;
  /** An attached build's page and its rebuild, when it is published. */
  build: { to: string; rebuildTo: string } | null;
  /** An attached step, for Add to a draft. */
  step: StepSource | null;
  children: ReplyItem[];
  /** Replies deeper than two levels, not drawn: `View n more replies`. */
  more: number;
  canPin: boolean;
  canHide: boolean;
  /** UX-09 P8: Report, for everyone but the reply's author. */
  canReport: boolean;
  /** CM-02: the author's own reply, sent and not yet through the check. Nobody else has it. */
  checking?: boolean;
  /** MC-14: "Mostly written with AI. Reviewed and posted by @kit", when its author labelled it so. */
  aiLabel?: string;
  /** RP-06: "Replying to post 2", under a later post of a thread. */
  answering?: string;
  /** RP-09: the work in it that its builder can take out. */
  takeOut?: TakeOut[];
}

/** Where a step to copy comes from: published (read again as it is now), or the copy a reply carries. */
/** `ownStep`: CM-06, a step written in the reply itself (its action reads Save to a draft). */
export type StepSource = StepToCopy & { name: string; ownStep?: boolean };

export interface ThreadContext {
  work: CardWork;
  signed: ReadonlyMap<string, string>;
  liked: ReadonlySet<string>;
  now: number;
  /** The step labels of the post's build, by node id. */
  stepLabels: ReadonlyMap<string, string>;
  /** "@ola" for a profile id, when known. */
  handleOf: (userId: string) => string | null;
  /** The reader may pin (the post's author or a moderator) and hide (a moderator). */
  canPin: boolean;
  canHide: boolean;
  /** UX-09 P8: the reader (null signed out), so a reply's author is not offered Report. Absent: Report is not offered. */
  viewerId?: string | null;
  /** MC-14: the posts labelled "Mostly written with AI". */
  labelled?: ReadonlySet<string>;
}

/** MC-14: the line beside a post its author labelled when they posted it from a prepared post. */
export const aiLabelLine = (handle: string | null): string => `Mostly written with AI. Reviewed and posted by ${handle ? `@${handle}` : "its author"}`;

const buildLinks = (attachment: PostAttachment, work: CardWork): ReplyItem["build"] => {
  const facts = attachment.buildId ? work.builds.get(attachment.buildId) : undefined;
  return facts?.slug && facts.status !== "draft" ? { to: `/b2/${facts.slug}`, rebuildTo: `/rebuild/${facts.slug}` } : null;
};

const stepSourceOf = (attachment: PostAttachment, drawn: CardAttachment | undefined, replyId: string): StepSource | null => {
  if (attachment.kind !== "step") return null;
  const name = drawn?.kind === "step" ? drawn.head : "Step";
  // CM-06 Part 3: a step written in the reply is saved to a draft with its source naming the reply.
  if (attachment.snapshot && isReplyStepSnapshot(attachment.snapshot)) {
    const source = (attachment.snapshot.source && typeof attachment.snapshot.source === "object" ? attachment.snapshot.source : {}) as Record<string, unknown>;
    return { kind: "copy", snapshot: { ...attachment.snapshot, source: { ...source, replyId } }, name, ownStep: true };
  }
  if (attachment.snapshot) return { kind: "copy", snapshot: attachment.snapshot, name };
  return attachment.buildId && attachment.nodeId ? { kind: "published", buildId: attachment.buildId, nodeId: attachment.nodeId, name } : null;
};

/** One reply as the Thread draws it, with its own replies when it is at the first level. */
export function replyItem(reply: PostThread, depth: 0 | 1, context: ThreadContext): ReplyItem {
  const drawnPairs = reply.attachments.map((attachment) => ({ attachment, drawn: cardAttachment(reply, attachment, context.work, context.signed) ?? undefined }));
  const build = drawnPairs.find(({ attachment }) => attachment.kind === "build");
  const step = drawnPairs.find(({ attachment }) => attachment.kind === "step");
  const children = depth === 0 ? threadOrder(reply.replies).map((child) => replyItem(child, 1, context)) : [];
  const words = withLinks(reply.id, reply.body.trim(), cardAttachments(reply, context.work, context.signed));
  const takeOut = takeOutOf(reply, context.work);
  const pinnerHandle = reply.pinnedBy ? context.handleOf(reply.pinnedBy) : null;
  return {
    id: reply.id,
    depth,
    author: { id: reply.authorId, name: reply.author?.name?.trim() || reply.author?.handle || "Someone", handle: reply.author?.handle ?? null, avatarUrl: reply.author?.avatarUrl ?? null },
    age: shortAge(reply.createdAt, context.now),
    body: words.text,
    about: reply.aboutNodeId ? (context.stepLabels.get(reply.aboutNodeId) ?? null) : null,
    attachments: words.attachments,
    likes: reply.likeCount,
    liked: context.liked.has(reply.id),
    pinnedBy: reply.pinnedBy ? (pinnerHandle ? `@${pinnerHandle}` : "someone") : null,
    build: build ? buildLinks(build.attachment, context.work) : null,
    step: step ? stepSourceOf(step.attachment, step.drawn, reply.id) : null,
    children,
    // At the first level the drawn children carry their own counts; at the second, everything under the reply is deeper.
    more: depth === 1 ? reply.replyCount : 0,
    canPin: context.canPin,
    canHide: context.canHide,
    canReport: context.viewerId !== undefined && reply.authorId !== context.viewerId,
    ...(takeOut.length > 0 ? { takeOut } : null),
    ...(isChecking(reply) ? { checking: true } : null),
    ...(context.labelled?.has(reply.id) ? { aiLabel: aiLabelLine(reply.author?.handle ?? null) } : null),
  };
}

/** The Thread: every first-level reply in order, or, filtered to a step, each reply about it once (under a matching parent if it has one). */
export function threadItems(thread: PostThread, context: ThreadContext, step: string | null, within: readonly string[] = step ? [step] : []): ReplyItem[] {
  // RP-06: the replies to every post of a thread are one list, in time order.
  const answering = answeringIn(thread);
  const item = (reply: PostThread): ReplyItem => {
    const words = answering.get(reply.id);
    return { ...replyItem(reply, 0, context), ...(words ? { answering: words } : null) };
  };
  const top = [...thread.replies, ...(thread.later ?? []).flatMap((post) => post.replies)];
  if (!step) return threadOrder(top).map(item);
  const out: ReplyItem[] = [];
  const walk = (replies: readonly PostThread[]) => {
    for (const reply of threadOrder(replies)) {
      // SW-03a P5: Show replies on a step shows the replies on any tile of its group (`within`, from `groupIdsOf`).
      if (reply.aboutNodeId && within.includes(reply.aboutNodeId)) out.push(item(reply));
      else walk(reply.replies);
    }
  };
  walk(top);
  return out;
}

/** How many replies are about each step, at any depth. */
export function repliesByStep(thread: PostThread): Map<string, number> {
  const counts = new Map<string, number>();
  for (const reply of allReplies(thread)) if (reply.aboutNodeId) counts.set(reply.aboutNodeId, (counts.get(reply.aboutNodeId) ?? 0) + 1);
  return counts;
}

/**
 * SW-03a P5: a step's reply count is the sum over its group, from the counts `repliesByStep` already made (nothing is read again);
 * a tile inside a step keeps its own. Nothing at zero.
 */
export function repliesByGroup(byStep: ReadonlyMap<string, number>, nodes: readonly LightRow[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const node of nodes) {
    const sum = groupIdsOf(nodes, node.id).reduce((total, id) => total + (byStep.get(id) ?? 0), 0);
    if (sum > 0) out.set(node.id, sum);
  }
  for (const [id, n] of byStep) if (!out.has(id) && n > 0) out.set(id, n);
  return out;
}

/** "People replying": the people who replied, once each. */
export const peopleReplying = (thread: PostThread): number => new Set(allReplies(thread).map((reply) => reply.authorId)).size;

/* ── the post's own words ── */

/** The heading the reply's draft is named after: `Reply: <heading>`. */
export const replyDraftTitle = (post: { body: string; title?: string | null }): string => `Reply: ${headingOf(post) || "a post"}`.slice(0, 140);

/** "6 replies"-style counts for the switch: `Thread · 6`, `Wall · 3 builds`. */
/** CM-07: the switch reads "Replies 5" and "Shared work 3". */
export const threadLabel = (replies: number): string => `Replies ${replies}`;
export const sharedLabel = (pieces: number): string => `Shared work ${pieces}`;
