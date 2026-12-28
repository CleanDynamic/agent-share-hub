/* CM-07 (Decision 4): Shared work, every piece shared in a post and its replies, of every size, in the order it was first shared.
   It replaces the Wall, which showed whole builds only and a live draft's "updated 20m ago".

   The same piece and snapshot shared twice show once, with every reply that shared it. A live draft is never shown: a draft's
   piece is the copy taken when it was shared, dated. A hidden post lists nothing; a hidden reply's pieces leave the list. Hiding never
   deletes the source build. Nothing here is a component. */

import { plainWords } from "@/lib/references/references";
import { cardAttachment, repliesDetail, replyHref, topicHref, type CardAttachment, type PostCardData } from "@/components/post/postCardModel";
import { pieceAddress } from "@/lib/build/addresses";
import type { CardExtras, CardWork } from "@/lib/openbuilds/cardWork";
import { isSuggestionSnapshot } from "@/lib/openbuilds/pieceState";
import type { WallBuildFacts } from "@/lib/openbuilds/postPage";
import { isReplyStepSnapshot } from "@/lib/openbuilds/replySteps";
import type { Post, PostAttachment, PostThread } from "@/lib/openbuilds/types";
import { shortAge } from "@/lib/social/time";

import { allReplies, type StepSource } from "./postModel";

export type SharedSize = "build" | "part" | "session" | "step";

export const SHARED_WORK_COPY = {
  tab: (n: number) => `Shared work ${n}`,
  replies: (n: number) => `Replies ${n}`,
  order: "By when it was shared",
  lead: "In the order each piece was first shared.",
  wayIn: "Have a step, session or build to share?",
  attach: "Attach work",
  side: "Shared work",
  size: { build: "Build", part: "Part", session: "Session", step: "Step" } as Record<SharedSize, string>,
  suggestion: (step: string | null, build: string | null) => (step && build ? `Suggested edit to Step ${step} of ${build}` : build ? `Suggested edit to ${build}` : "Suggested edit"),
  rebuilt: (from: string) => `Rebuilt from ${from}`,
  fromDraft: (day: string) => `Shared from a draft on ${day}`,
  sideBy: (what: string, handle: string) => `${what} by ${handle}`,
  sideFromDraft: "from a draft",
  open: { build: "Open build", part: "Open part", session: "Open session", step: "Open step" } as Record<SharedSize, string>,
  viewReply: "View reply",
  copy: "Copy",
  save: "Save",
  addToDraft: "Add to a draft",
  rebuild: "Rebuild",
  compare: "Compare",
  empty: "Nothing shared yet. A step, session or build in a reply shows here.",
  /** CN-06 H9: a space's Work, and why each piece is there. */
  spaceEmpty: "No work here yet. A step, session or build in a post shows here.",
  why: { answers: (topic: string) => `Answers ‘${topic}’`, quoted: (topic: string) => `Quoted in ‘${topic}’`, shared: (topic: string) => `Shared in ‘${topic}’` },
} as const;

/** "16 Dec". */
const dayOf = (iso: string): string => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

export interface SharedCard {
  key: string;
  size: SharedSize;
  title: string;
  /** "@kit", or the name when there is no handle. */
  who: string;
  authorId: string;
  /** "5h". */
  age: string;
  /** The first line of the post or reply that shared it first, quoted on the card. */
  quote: string | null;
  /** "Suggested edit to Step 2 of <build>", "Rebuilt from <build>", "Shared from a draft on 16 Dec". */
  relation: string | null;
  /** VW-08: the rebuild itself, when the relation is "Rebuilt from": pressed, it opens what the rebuild changed. */
  rebuildSlug: string | null;
  /** The side panel's short line: "Suggested edit by @testviewer", "Session by @ana · from a draft". */
  sideLine: string;
  /** The side panel's tag: "Step 2 · Add the redirect URL", the build's or the session's name. */
  tag: string;
  /** Every reply that shared it, in order; the post itself is not a reply. */
  replyIds: string[];
  /** The piece's live address, when it is published. */
  open: string | null;
  rebuildTo: string | null;
  /** A reply's suggestion, for Compare. */
  suggestion: { postId: string; position: number } | null;
  /** What Add to a draft copies, for a step. */
  step: StepSource | null;
  /** The step's words, for Copy. */
  text: string | null;
  /** For Save: a published step's or session's build and id. */
  saveable: { buildId: string; size: "step" | "session"; id: string } | null;
  /** The drawn attachment, for anything else a card needs. */
  drawn: CardAttachment;
}

const firstLine = (text: string): string | null => text.split("\n").map((line) => line.trim()).find((line) => line.length > 0) ?? null;

const sizeOf = (attachment: PostAttachment): SharedSize | null => (attachment.kind === "media" ? null : attachment.kind);

/** The same piece and copy is one card: a reference by its ids, a copy by its ids and its words. */
export function sharedKey(attachment: PostAttachment): string {
  const ids = [attachment.kind, attachment.buildId ?? "", attachment.nodeId ?? "", attachment.partKey ?? "", attachment.sessionKey ?? ""].join(":");
  return attachment.snapshot ? `${ids}|${JSON.stringify(attachment.snapshot)}` : ids;
}

export interface SharedExtras {
  work: CardWork;
  facts: ReadonlyMap<string, WallBuildFacts>;
}

function titleOf(drawn: CardAttachment): string {
  if (drawn.kind === "build") return drawn.title;
  if (drawn.kind === "step") return drawn.piece.snapshot.title?.trim() || firstLine(drawn.text) || drawn.head;
  if (drawn.kind === "piece") return drawn.piece.snapshot.title?.trim() || drawn.piece.place;
  return "";
}

function tagOf(drawn: CardAttachment, title: string): string {
  if (drawn.kind === "step") return drawn.piece.badge && drawn.piece.badge !== "·" ? `Step ${drawn.piece.badge} · ${title}` : title;
  return title;
}

/** CM-10: a piece a moderator hid, by where it was shared: "<post>:<position>". */
export const hiddenWorkKey = (postId: string, position: number): string => `${postId}:${position}`;

/** Every piece in the post and its replies (not hidden), once each, by when it was first shared. CM-10: a hidden piece is left out. */
export function sharedWorkOf(thread: PostThread, extras: SharedExtras, now: number, hiddenWork: ReadonlySet<string> = new Set()): SharedCard[] {
  if (thread.hiddenBy) return [];
  const entries = [thread, ...(thread.later ?? []), ...allReplies(thread).filter((reply) => reply.hiddenBy === null)].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const cards = new Map<string, SharedCard>();
  for (const entry of entries) {
    const isReply = entry.parentId !== null && !entry.threadPosition;
    for (const attachment of entry.attachments) {
      const size = sizeOf(attachment);
      if (!size || hiddenWork.has(hiddenWorkKey(entry.id, attachment.position))) continue;
      const key = sharedKey(attachment);
      const held = cards.get(key);
      if (held) {
        if (isReply && !held.replyIds.includes(entry.id)) held.replyIds.push(entry.id);
        continue;
      }
      const drawn = cardAttachment(entry, attachment, extras.work, new Map());
      if (!drawn) continue;
      const card = cardOf(entry, attachment, drawn, size, extras, now);
      cards.set(key, { ...card, replyIds: isReply ? [entry.id] : [] });
    }
  }
  return [...cards.values()];
}

function cardOf(entry: PostThread, attachment: PostAttachment, drawn: CardAttachment, size: SharedSize, extras: SharedExtras, now: number): Omit<SharedCard, "replyIds"> {
  const handle = entry.author?.handle ? `@${entry.author.handle}` : entry.author?.name?.trim() || "Someone";
  const title = titleOf(drawn) || SHARED_WORK_COPY.size[size];
  const snapshot = attachment.snapshot;
  const suggestion = isSuggestionSnapshot(snapshot);
  const ownStep = isReplyStepSnapshot(snapshot);
  const fromDraft = Boolean(snapshot) && !suggestion && !ownStep;

  // The relation: a suggestion's target, a rebuild's source, or the day a draft's copy was taken. A new build has none.
  let relation: string | null = null;
  let rebuilt = false;
  let short: string = SHARED_WORK_COPY.size[size];
  if (suggestion && (drawn.kind === "step" || drawn.kind === "piece")) {
    relation = SHARED_WORK_COPY.suggestion(drawn.piece.badge !== "·" ? drawn.piece.badge : null, drawn.piece.buildTitle ?? null);
    short = "Suggested edit";
  } else if (fromDraft) {
    relation = SHARED_WORK_COPY.fromDraft(dayOf(entry.createdAt));
  } else if (attachment.kind === "build" && attachment.buildId) {
    const facts = extras.facts.get(attachment.buildId);
    if (facts?.parentBuildId) {
      const parent = extras.facts.get(facts.parentBuildId)?.title?.trim() || extras.work.builds.get(facts.parentBuildId)?.title?.trim();
      relation = SHARED_WORK_COPY.rebuilt(parent || (facts.sourceHandle ? `@${facts.sourceHandle}'s build` : "another build"));
      short = "Rebuild";
      rebuilt = true;
    }
  }

  // Where it opens: a published build's page, or its piece's address. A draft's copy has none.
  const live = attachment.buildId ? extras.work.builds.get(attachment.buildId) : undefined;
  const slug = !snapshot && live?.slug && live.status !== "draft" ? live.slug : null;
  const open =
    drawn.kind === "build"
      ? drawn.to
      : slug && attachment.kind === "step" && attachment.nodeId
        ? pieceAddress(slug, { kind: "node", id: attachment.nodeId })
        : slug && attachment.kind === "session" && attachment.sessionKey
          ? pieceAddress(slug, { kind: "session", id: attachment.sessionKey })
          : slug && attachment.kind === "part" && attachment.partKey
            ? pieceAddress(slug, { kind: "part", id: attachment.partKey })
            : null;
  const buildSlug = drawn.kind === "build" && drawn.to ? drawn.to.replace(/^\/b2\//, "") : null;

  const stepText = drawn.kind === "step" ? drawn.text : null;
  const step: StepSource | null =
    attachment.kind === "step"
      ? snapshot
        ? { kind: "copy", snapshot: ownStep ? { ...snapshot, source: { ...((snapshot.source as Record<string, unknown> | undefined) ?? {}), replyId: entry.id } } : snapshot, name: title }
        : attachment.buildId && attachment.nodeId
          ? { kind: "published", buildId: attachment.buildId, nodeId: attachment.nodeId, name: title }
          : null
      : null;

  return {
    key: sharedKey(attachment),
    size,
    title,
    who: handle,
    authorId: entry.authorId,
    age: shortAge(entry.createdAt, now),
    quote: firstLine(plainWords(entry.parentId === null ? (entry.title ?? entry.body) : entry.body)),
    relation,
    rebuildSlug: rebuilt ? buildSlug : null,
    sideLine: [SHARED_WORK_COPY.sideBy(short, handle), fromDraft ? SHARED_WORK_COPY.sideFromDraft : null].filter(Boolean).join(" · "),
    tag: tagOf(drawn, title),
    open,
    rebuildTo: buildSlug ? `/rebuild/${buildSlug}` : null,
    suggestion: suggestion ? { postId: entry.id, position: attachment.position } : null,
    step,
    text: stepText,
    saveable: slug && attachment.buildId && attachment.kind === "step" && attachment.nodeId ? { buildId: attachment.buildId, size: "step", id: attachment.nodeId } : slug && attachment.buildId && attachment.kind === "session" && attachment.sessionKey ? { buildId: attachment.buildId, size: "session", id: attachment.sessionKey } : null,
    drawn,
  };
}

/* ── CN-06 H9: a space's Work ── */

/** What a space's Work is read from (`listSpaceWork`): its topics, and their posts and replies that attach something. */
export interface SpaceWorkRead {
  topics: ReadonlyMap<string, { heading: string; replies: number }>;
  posts: readonly Post[];
  extras: Pick<CardExtras, "work" | "digests" | "labelled">;
}

/** Why the piece is here: a build in a reply answers the topic, a build on the topic itself is shared in it, and a smaller piece is quoted in it. */
export const workLine = (size: SharedSize, isReply: boolean, topic: string): string =>
  size === "build" ? (isReply ? SHARED_WORK_COPY.why.answers(topic) : SHARED_WORK_COPY.why.shared(topic)) : SHARED_WORK_COPY.why.quoted(topic);

/**
 * A space's Work as post cards, newest first: the piece's name, and how it got here. The same piece and copy shows once, where it was
 * last attached. The heading opens the topic or the reply the piece stands in; the strip counts the topic's replies.
 */
export function spaceWorkOf(read: SpaceWorkRead, now: number, hiddenWork: ReadonlySet<string> = new Set()): PostCardData[] {
  const seen = new Set<string>();
  return [...read.posts]
    .filter((post) => post.hiddenBy === null && read.topics.has(post.rootId))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .flatMap((post) =>
      post.attachments.flatMap((attachment) => {
        const size = sizeOf(attachment);
        const key = sharedKey(attachment);
        if (!size || seen.has(key) || hiddenWork.has(hiddenWorkKey(post.id, attachment.position))) return [];
        const drawn = cardAttachment(post, attachment, read.extras.work, new Map());
        if (!drawn) return [];
        seen.add(key);
        const topic = read.topics.get(post.rootId)!;
        const isReply = post.parentId !== null;
        const digest = read.extras.digests.get(post.rootId);
        return [
          {
            id: hiddenWorkKey(post.id, attachment.position),
            to: isReply ? replyHref(post.rootId, post.id) : topicHref(post.rootId),
            author: { id: post.authorId, name: post.author?.name?.trim() || post.author?.handle || "Someone", handle: post.author?.handle ?? null, avatarUrl: post.author?.avatarUrl ?? null },
            age: shortAge(post.createdAt, now),
            spaces: [],
            heading: tagOf(drawn, titleOf(drawn) || SHARED_WORK_COPY.size[size]),
            text: workLine(size, isReply, topic.heading),
            attachments: [],
            stillOpen: false,
            tags: [],
            replies: topic.replies > 0 ? { count: topic.replies, people: digest?.people ?? [], detail: repliesDetail(digest, now), to: topicHref(post.rootId) } : null,
            pinned: false,
            hidden: null,
            engagementBuild: null,
          },
        ];
      }),
    );
}
