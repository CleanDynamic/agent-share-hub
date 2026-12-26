// UX-05 Part 1: a post as the card draws it. Pure: words and shapes from a Post and the work it names, no reads.

import { stepAndOutputCounts, stepsWords } from "@/lib/build/stepAndOutputCounts";
import { outsideReference, plainWords, unfold } from "@/lib/references/references";
import type { StripTileData } from "@/components/vision/StepStripTiles";
import { kindOfNode, madeKindOf } from "@/lib/build/graph";
import { lightFieldsOf, lightNode, lightSteps, lightTree, rowNumbersOf } from "@/lib/build/lightRows";
import { groupCountsOfRows, placeNameOf, STEP_GROUP_COPY } from "@/lib/build/stepGroups";
import { groupCounts } from "@/pages/site/compose/tileRecipes";
import { REF_KIND } from "@/lib/build/postRefs";
import type { CardNode, CardWork, ReplyDigest } from "@/lib/openbuilds/cardWork";
import { isSuggestionSnapshot } from "@/lib/openbuilds/pieceState";
import type { Post, PostAttachment } from "@/lib/openbuilds/types";
import { isHelpRequest, kindLine } from "@/lib/openbuilds/postKind";
import { isReplyStepSnapshot } from "@/lib/openbuilds/replySteps";
import { ownPieces } from "@/lib/reposts/chain";
import { REPOST_COPY } from "@/lib/reposts/copy";
import { dayOf, type OwnWork, type ShownWork } from "@/lib/reposts/ownWork";
import { placeIn, type ThreadPlace } from "@/lib/reposts/threads";
import type { LaterPost, RepostCard, TakeOut } from "@/lib/reposts/types";
import { readSnapshot, type PieceSnapshot } from "@/lib/social/work";
import { shortAge } from "@/lib/social/time";

/** The most characters the heading takes from the body's first line. */
export const HEADING_MAX = 140;
/** The most tiles a build's strip draws. */
export const STRIP_MAX = 5;

/** CN-04: a text's pasted links as cards after its attachments, and the text without the ones that end a line. */
export function withLinks(id: string, text: string, attachments: readonly CardAttachment[]): { text: string; attachments: CardAttachment[] } {
  const unfolded = unfold(text);
  return { text: unfolded.text, attachments: [...attachments, ...unfolded.cards.map((to) => ({ kind: "link" as const, key: `${id}:${to}`, to }))] };
}

/** The body's first line (up to 140 characters) and the rest. A long first line is cut at a space and goes on in the text. */
export function splitBody(body: string): { heading: string; text: string } {
  const trimmed = body.replace(/^\s+/, "");
  const lineEnd = trimmed.indexOf("\n");
  const first = lineEnd === -1 ? trimmed : trimmed.slice(0, lineEnd);
  const rest = lineEnd === -1 ? "" : trimmed.slice(lineEnd + 1);
  // CN-04: a heading is words only (it is itself a link), and a cut never falls inside a reference.
  if (plainWords(first).length <= HEADING_MAX) return { heading: plainWords(first).trim(), text: rest.trim() };
  const cut = first.lastIndexOf(" ", HEADING_MAX);
  const at = outsideReference(first, cut > 40 ? cut : HEADING_MAX);
  return { heading: plainWords(first.slice(0, at)).trim(), text: `${first.slice(at).trim()}${rest ? `\n${rest}` : ""}`.trim() };
}

/**
 * CM-03: a post's heading and the words under it, from whichever form it is stored in: the `title` column and a body that holds only
 * the rest, or (before the migration, and for a post that has no title) a body whose first line is the heading.
 */
export function splitPost(post: { title?: string | null; body: string }): { heading: string; text: string } {
  const title = post.title?.trim();
  if (title) return { heading: title, text: post.body.trim() };
  return splitBody(post.body);
}

export const headingOf = (post: { title?: string | null; body: string }): string => splitPost(post).heading;

export { stepsWords };
export const sessionsWords = (n: number): string => `${n} ${n === 1 ? "session" : "sessions"}`;
export const repliesWords = (n: number): string => `${n} ${n === 1 ? "reply" : "replies"}`;
const buildsWords = (n: number): string => `${n} ${n === 1 ? "build" : "builds"}`;

/** The strip's second half: "· 3 builds · latest from @kit 20m ago". Empty when there is nothing to say. */
export function repliesDetail(digest: ReplyDigest | undefined, now: number): string {
  if (!digest) return "";
  const parts = [
    ...(digest.builds > 0 ? [buildsWords(digest.builds)] : []),
    ...(digest.latest ? [`latest from ${digest.latest.handle ? `@${digest.latest.handle}` : "someone"} ${shortAge(digest.latest.at, now)} ago`.replace(/ now ago$/, " just now")] : []),
  ];
  return parts.join(" · ");
}

/* ── the view's shapes ── */

export type CardAttachment =
  | { kind: "build"; key: string; title: string; harness: string | null; steps: number; /** Synth 11: the sessions its steps came from, once each. */ sessions: number; tiles: StripTileData[]; to: string | null; /** RP-05: the build as its builder's own work. */ work?: OwnWork }
  | { kind: "step"; key: string; head: string; text: string; piece: AttachedPiece }
  /** CS-13b: a session or a part attached to a post, drawn in full (`PieceView`). */
  | { kind: "piece"; key: string; piece: AttachedPiece }
  /** CN-04: a pasted link to a build or a piece of one, drawn as its card (`UnfoldedPiece`). */
  | { kind: "link"; key: string; to: string }
  | { kind: "line"; key: string; text: string }
  /** RP-09: work that was here and has gone. */
  | { kind: "gone"; key: string; text: string }
  | { kind: "picture"; key: string; path: string; mediaKind: "image" | "video"; src: string | null }
  | { kind: "file"; key: string; name: string; href: string | null };

/** CS-10: a step attached to a post or reply, as the composer's tile and its menu draw it. */
export interface AttachedPiece {
  postId: string;
  position: number;
  buildId: string | null;
  nodeId: string | null;
  slug: string | null;
  builderId: string | null;
  /** The number badge: "4", or "·" when the step's place is not known. */
  badge: string;
  /** "Step 4 · Prompt". */
  place: string;
  snapshot: PieceSnapshot;
  /** "from Café homepage by @ana"; null when the build is not known. */
  origin: string | null;
  /** A reply's suggested edit of the step: `snapshot` is the edit and keeps the piece as it was in `was`. */
  suggestion: boolean;
  /** CS-13b: what the attachment is. A step unless it says otherwise. */
  size?: "step" | "session" | "part";
  /** CS-13b: the session's or part's key. */
  pieceKey?: string | null;
  /** CS-13b: the copy as stored, for a draft's session or part and for a piece the build no longer has. */
  raw?: unknown;
  /** CS-13b: the build's title as the card knows it, for "Open in". */
  buildTitle?: string | null;
  /** The builder's handle, for the credit line. */
  builder?: string | null;
  /** CN-09 H23: the work was edited after the post that carries it. */
  changed?: boolean;
  /** RP-05: the piece as its writer's own work: a copy of a draft's piece, or posted work. Absent on a suggested edit and on a step written in a reply. */
  work?: OwnWork;
}

export const PIECE_COPY = {
  origin: (title: string, handle: string | null) => `from ${title}${handle ? ` by @${handle}` : ""}`,
} as const;

export interface PostCardData {
  id: string;
  to: string;
  author: { id: string; name: string; handle: string | null; avatarUrl: string | null };
  age: string;
  spaces: { slug: string; name: string }[];
  /** CM-03: "Ask for help" and the other kinds, above the title. Null when the post has no kind. */
  kind?: string | null;
  heading: string;
  text: string;
  attachments: CardAttachment[];
  stillOpen: boolean;
  /**
   * CM-04: the state line under a request for help: Not answered, or Answered and who marked it (the starter: only they can). Absent
   * on Discuss, on replies, and where the card does not know (`stillOpen` then keeps its old line).
   */
  state?: { answered: boolean; by: string } | null;
  tags: string[];
  replies: { count: number; people: { id: string; name: string; avatarUrl: string | null }[]; detail: string; to: string } | null;
  pinned: boolean;
  /** Shown to moderators only: the post is hidden. */
  hidden: { by: string; reason: string | null } | null;
  /** MC-14: "Mostly written with AI", the short form of the post page's line, when its author labelled it so. */
  aiLabel?: string | null;
  /**
   * RP-04: this post is a repost with words: the words whole (they have no heading), and what is under them. RP-05: and the work its writer
   * attached, which comes after it. Absent on every other post.
   */
  repost?: {
    words: string;
    under: RepostCard;
    own?: ShownWork[];
    /** RP-06: the rest of its thread, in order. One whose words are gone keeps its place, which only the thread's own page shows. */
    later?: LaterPost[];
    /** RP-06: it is a later post of a thread, on its own here: where it stands, and the thread at it. */
    part?: ThreadPlace & { to: string };
    /** RP-06: the post it is about is one of a thread's, and where that stands. */
    aboutPlace?: ThreadPlace;
    /** RP-06: its words are gone, and its place is kept for the replies under it. */
    removed?: boolean;
  };
  /** RP-09: the work in it that its builder can take out, whoever wrote the post. */
  takeOut?: TakeOut[];
  /** The build the card's engagement row acts on. */
  engagementBuild: { id: string; slug: string; title: string; rebuild_count: number | null } | null;
}

/* ── tiles ── */

const kindWord = (node: Pick<CardNode, "type"> & { payload?: unknown }): string => {
  // TR-03: a piece a step brought back has a kind too, though it is no step of its own.
  const kind = kindOfNode(node) ?? madeKindOf(node);
  return kind ? (REF_KIND[kind] ?? "Step") : "Step";
};

/** A build's top-level steps as tiles, five at most centred on the open one; `openId` marks the step still open. */
export function tilesOf(nodes: readonly CardNode[], openId: string | null): { tiles: StripTileData[]; count: number } {
  const tops = lightSteps(nodes);
  const rows = nodes.map(lightNode);
  const at = openId ? tops.findIndex((node) => node.id === openId) : -1;
  const start = Math.max(0, Math.min((at < 0 ? 0 : at) - Math.floor(STRIP_MAX / 2), tops.length - STRIP_MAX));
  const tiles = tops.slice(start, start + STRIP_MAX).map((node, index) => {
    const kind = kindWord(node);
    // SW-03 P1: the strip draws the instruction only and counts the rest of its group (`GROUP_VARIANT_RULE`).
    const counts = groupCounts(groupCountsOfRows(rows, node));
    return { id: node.id, number: `Step ${start + index + 1}`, kind, title: node.title?.trim() || kind, open: node.id === openId, ...(counts ? { counts } : null) };
  });
  return { tiles, count: stepAndOutputCounts(lightTree(nodes)).steps };
}

const textOf = (value: unknown): string => (typeof value === "string" ? value : "");
const snapshotOf = (attachment: PostAttachment): Record<string, unknown> => attachment.snapshot ?? {};
const sourceOf = (snapshot: Record<string, unknown>): Record<string, unknown> => (snapshot.source && typeof snapshot.source === "object" ? (snapshot.source as Record<string, unknown>) : {});

/** CN-09 H23: whether any of these steps, read as they are now, was edited after `since`. */
const editedAfter = (nodes: readonly (CardNode | undefined)[], since: string | undefined): boolean => Boolean(since) && nodes.some((node) => Boolean(node?.updated_at) && Date.parse(node?.updated_at as string) > Date.parse(since as string));

/** One attachment as the card draws it, or null when what it names cannot be read (it is then left out). */
export function cardAttachment(post: Pick<Post, "id" | "stillOpen" | "aboutNodeId"> & { createdAt?: string }, attachment: PostAttachment, work: CardWork, signed: ReadonlyMap<string, string>): CardAttachment | null {
  const key = `${post.id}:${attachment.position}`;
  const facts = attachment.buildId ? work.builds.get(attachment.buildId) : undefined;
  const nodes = attachment.buildId ? (work.nodes.get(attachment.buildId) ?? []) : [];
  const snapshot = snapshotOf(attachment);

  if (attachment.kind === "media") {
    const name = attachment.mediaPath?.split("/").pop() ?? "File";
    const src = attachment.mediaPath ? (signed.get(attachment.mediaPath) ?? null) : null;
    return attachment.mediaKind === "image" || attachment.mediaKind === "video" ? { kind: "picture", key, path: attachment.mediaPath ?? "", mediaKind: attachment.mediaKind, src } : { kind: "file", key, name, href: src };
  }

  /* RP-05: a copy keeps its draft's title until the draft is posted; then the build's own title opens it, and the copy stays as it was. */
  const posted = Boolean(facts?.slug && facts.status !== "draft");
  const copy = attachment.snapshot && !isSuggestionSnapshot(attachment.snapshot) && !isReplyStepSnapshot(attachment.snapshot) ? snapshot : null;
  const buildTitle = (posted || !copy ? textOf(facts?.title) : "").trim() || textOf(sourceOf(snapshot).buildTitle).trim();
  const workOf = (of: OwnWork["of"], ref: string | null): { work?: OwnWork } =>
    attachment.snapshot && !copy ? {} : { work: { key, of, ref, buildId: attachment.buildId, slug: posted ? (facts?.slug ?? null) : null, title: buildTitle || null, copy, day: copy && post.createdAt ? dayOf(post.createdAt) : null } };

  if (attachment.kind === "build") {
    const copied = Array.isArray(snapshot.children) ? (snapshot.children as { id: string; type: string; title: string | null; payload?: Record<string, unknown> }[]) : null;
    const rows: CardNode[] = copied
      ? copied.map((child, index) => ({ id: child.id, build_id: attachment.buildId ?? "", parent_id: null, type: child.type, title: child.title, position: index, is_gap: false, ...lightFieldsOf(child.payload) } as CardNode))
      : nodes;
    const openId = post.stillOpen ? (post.aboutNodeId ?? null) : null;
    const { tiles, count } = tilesOf(rows, openId);
    const title = (facts?.title || textOf(snapshot.title) || textOf(sourceOf(snapshot).buildTitle)).trim() || "Untitled build";
    if (!facts && !copied) return null;
    const sessionKeys = copied ? copied.map((child) => child.payload?.session) : nodes.map((node) => node.session);
    const sessions = new Set(sessionKeys.filter((value): value is string => typeof value === "string" && value.length > 0)).size;
    return {
      kind: "build",
      key,
      title,
      harness: facts?.madeWith?.trim() || null,
      steps: count,
      sessions,
      tiles,
      to: facts?.slug && facts.status !== "draft" ? `/b2/${facts.slug}` : null,
      ...workOf("build", null),
    };
  }

  if (attachment.kind === "step") {
    const node = nodes.find((candidate) => candidate.id === attachment.nodeId);
    const type = node?.type ?? textOf(snapshot.type);
    if (!node && !attachment.snapshot) return null;
    const kind = type ? kindWord({ type, payload: node ? { tested: node.tested, setup: node.setup, step: node.step } : snapshot.payload }) : "Step";
    /* SW-03a P4: a tile inside a step is "2.3 · Dataset · Step 2"; a draft's copy keeps the number it was copied with. */
    const place = node ? (rowNumbersOf(nodes).get(node.id) ?? null) : null;
    const copiedNumber = !node && typeof snapshot.number === "string" && snapshot.number ? snapshot.number : null;
    const number = place?.number ?? copiedNumber;
    const payload = (snapshot.payload && typeof snapshot.payload === "object" ? snapshot.payload : {}) as Record<string, unknown>;
    // UX-06: a copied code step keeps its lines in `payload.source`.
    const text = node ? (node.text ?? (textOf(node.payload?.source) || node.title) ?? "") : textOf(payload.text) || textOf(payload.source) || textOf(snapshot.note) || textOf(snapshot.title);
    // TR-03: "Step 4 · Prompt", "4.2 · Code · Step 4".
    const head = number ? placeNameOf(number, kind) : `Step · ${kind}`;
    const suggestion = isSuggestionSnapshot(attachment.snapshot);
    // The tile's words: a reply's suggestion is the edit; a published step is read as it is now; a draft's copy is as it was copied.
    const read = suggestion
      ? readSnapshot(attachment.snapshot)
      : node
        ? readSnapshot({ type: node.type, title: node.title, ...(place?.parent ? { note: STEP_GROUP_COPY.partOf(place.parent) } : null), payload: { text: node.text ?? "", model: node.model ?? undefined, tool: node.tool ?? undefined } })
        : readSnapshot({ ...snapshot, payload: { ...payload, text: textOf(payload.text) || textOf(payload.source) } });
    const title = buildTitle;
    return {
      kind: "step",
      key,
      head,
      text,
      piece: {
        postId: post.id,
        position: attachment.position,
        buildId: attachment.buildId,
        nodeId: attachment.nodeId,
        slug: facts?.slug && facts.status !== "draft" ? facts.slug : null,
        builderId: facts?.builderId ?? null,
        badge: number ?? "·",
        place: head,
        snapshot: read ?? { type: type || "step", title: null, payload: { text } },
        origin: title ? PIECE_COPY.origin(title, facts?.builder ?? null) : null,
        suggestion,
        buildTitle: title || null,
        builder: facts?.builder ?? null,
        changed: !suggestion && editedAfter([node], post.createdAt),
        // CS-16: the step whole, for the tile drawn before (or without) the live read: a code step keeps its lines, as on the build page.
        raw: suggestion ? null : node ? { type: node.type, title: node.title, payload: node.payload ?? { text: node.text ?? "" } } : attachment.snapshot ? snapshot : null,
        ...workOf("step", attachment.nodeId),
      },
    };
  }

  if (attachment.kind === "session" || attachment.kind === "part") {
    const size = attachment.kind;
    const pieceKey = size === "session" ? attachment.sessionKey : attachment.partKey;
    // A draft's piece goes with its copy; a published one is read from the build. With neither there is nothing to draw.
    if (!attachment.snapshot && (!facts || !pieceKey)) return null;
    const published = Boolean(facts?.slug && facts.status !== "draft");
    const title = buildTitle;
    return {
      kind: "piece",
      key,
      piece: {
        postId: post.id,
        position: attachment.position,
        buildId: attachment.buildId,
        nodeId: null,
        slug: published ? (facts?.slug ?? null) : null,
        builderId: facts?.builderId ?? null,
        badge: size === "session" ? "S" : "P",
        place: size === "session" ? "Session" : "Part",
        snapshot: readSnapshot({ ...snapshot, type: size }) ?? { type: size, title: null, payload: {} },
        origin: title ? PIECE_COPY.origin(title, facts?.builder ?? null) : null,
        suggestion: false,
        size,
        pieceKey: pieceKey ?? null,
        raw: attachment.snapshot ? snapshot : null,
        buildTitle: title || null,
        builder: facts?.builder ?? null,
        // A copy stays as it was taken: nothing has changed in it.
        changed: published && !copy && size === "session" && editedAfter(nodes.filter((node) => node.session === pieceKey), post.createdAt),
        ...workOf(size, pieceKey ?? null),
      },
    };
  }
  return null;
}

/** RP-09: a post's pieces in the places they have: each as the card draws it, and a line where one has gone. */
export function cardAttachments(post: Post, work: CardWork, signed: ReadonlyMap<string, string>): CardAttachment[] {
  const drawn = post.attachments.flatMap((attachment) => {
    const one = cardAttachment(post, attachment, work, signed);
    return one ? [{ position: attachment.position, one }] : [];
  });
  const gone = (post.gone ?? []).map(({ position, kind, removed }) => ({ position, one: { kind: "gone" as const, key: `${post.id}:${position}`, text: REPOST_COPY.withheldWork(kind, removed) } }));
  return gone.length === 0 ? drawn.map(({ one }) => one) : [...drawn, ...gone].sort((a, b) => a.position - b.position).map(({ one }) => one);
}

/**
 * RP-09: who can take each piece out: the build's builder, and whoever made a contributed step or session, as the database has it
 * (remove_my_work). An edit someone suggested, a step written in a reply and a file are their writer's, so nobody can.
 */
export function takeOutOf(post: Pick<Post, "attachments">, work: CardWork): TakeOut[] {
  return post.attachments.flatMap(({ position, kind, buildId, sessionKey, snapshot }) => {
    if (kind === "media" || !buildId || isSuggestionSnapshot(snapshot) || isReplyStepSnapshot(snapshot)) return [];
    const facts = work.builds.get(buildId);
    const sessions = (facts?.making as { sessions_meta?: Record<string, { contributor_id?: unknown } | null> } | null | undefined)?.sessions_meta;
    const contributor = kind === "session" && sessionKey ? sessions?.[sessionKey]?.contributor_id : null;
    const by = [facts?.builderId, sourceOf(snapshot ?? {}).makerId, contributor].filter((id): id is string => typeof id === "string" && id !== "");
    return by.length > 0 ? [{ position, by: [...new Set(by)] }] : [];
  });
}

export interface CardContext {
  work: CardWork;
  signed: ReadonlyMap<string, string>;
  digests: ReadonlyMap<string, ReplyDigest>;
  now: number;
  /** The address a post opens: the view the space sets as default. */
  hrefOf: (post: Post) => string;
  /** Whether the reader may see that a post is hidden (a moderator). */
  moderator?: (post: Post) => boolean;
  /** The handle of a moderator, for "Hidden by @ola". */
  handleOf?: (userId: string) => string | null;
  /** Replies strips belong to lists. */
  strip?: boolean;
  /** MC-14: the posts their authors labelled "Mostly written with AI". */
  labelled?: ReadonlySet<string>;
  /** RP-04: what is under each repost's words, by post. */
  reposts?: ReadonlyMap<string, RepostCard>;
  /** RP-06: the later posts of each thread, by its first post. */
  threads?: ReadonlyMap<string, readonly Post[]>;
}

/** "Maya" from "Maya Chen": the state line names the starter as the reference does. */
export const firstName = (name: string): string => name.trim().split(/\s+/)[0] || name;

/** CM-04: the state line's words. */
export const STATE_COPY = {
  notAnswered: "Not answered",
  answered: (by: string) => `Answered · ${by} marked it`,
  /** CM-11: under the step a request for help is about (was "Still open"). */
  requested: "Help requested for this step",
  /** MC-14: the short form of the post page's "Mostly written with AI. Reviewed and posted by @name". */
  aiLabel: "Mostly written with AI",
} as const;

/** RP-06: a post after a thread's first, as the card draws it. */
const laterOf = (post: Post, context: Pick<CardContext, "work" | "signed">): LaterPost => ({
  id: post.id,
  to: replyHref(post.rootId, post.id),
  words: post.body.trim(),
  own: ownIn(post, context),
  ...takeOutIn(post, context.work),
  ...(post.deletedAt ? { removed: true } : null),
});
const takeOutIn = (post: Post, work: CardWork): { takeOut?: TakeOut[] } => {
  const takeOut = takeOutOf(post, work);
  return takeOut.length > 0 ? { takeOut } : {};
};

/**
 * RP-05: the writer's own work in a post, in the order they chose it. RP-09: with a line where a piece has gone. A build taken back to a draft
 * counts as gone, and is here again once it is posted.
 */
const ownIn = (post: Post, { work, signed }: Pick<CardContext, "work" | "signed">, own: (piece: { position: number }) => boolean = () => true): ShownWork[] =>
  [...post.attachments.map((piece) => ({ piece, removed: null })), ...(post.gone ?? []).map((piece) => ({ piece, removed: piece.removed }))]
    .filter(({ piece }) => own(piece))
    .sort((a, b) => a.piece.position - b.piece.position)
    .flatMap(({ piece, removed }): ShownWork[] => {
      if (piece.kind === "media") return [];
      const key = `${post.id}:${piece.position}`;
      if (removed) return [{ key, gone: REPOST_COPY.withheldWork(piece.kind, removed) }];
      const drawn = cardAttachment(post, piece as PostAttachment, work, signed);
      const [one] = drawn ? workIn(drawn) : [];
      if (one && (one.copy || one.slug)) return [one];
      const { buildId } = piece as PostAttachment;
      if (!buildId || !work.asked?.has(buildId)) return one ? [one] : [];
      return [{ key, gone: REPOST_COPY.withheldWork(piece.kind, one || !work.builds.has(buildId) ? "build" : "step") }];
    });

/** RP-06: a repost's part of the card: its words over what they are about, and its thread. Nothing for any other post. */
function repostOf(post: Post, context: CardContext): PostCardData["repost"] {
  const words = [post.title?.trim(), post.body.trim()].filter(Boolean).join("\n");
  const nothing: RepostCard = { earlier: [], original: null };
  if (post.deletedAt) return { words: "", under: nothing, removed: true };
  if (post.threadPosition) {
    const place = placeIn(context.threads?.get(post.rootId), post.id);
    const own = ownIn(post, context);
    return { words, under: nothing, ...(own.length > 0 ? { own } : null), ...(place ? { part: { ...place, to: replyHref(post.rootId, post.id) } } : null) };
  }
  const under = context.reposts?.get(post.id);
  if (!under?.original) return undefined;
  /* RP-05: what the writer attached of their own, in the order they chose it. The card being checked has it from the window. */
  const own = post.attachments.length > 0 || post.gone ? ownIn(post, context, (piece) => ownPieces([piece], under).length > 0) : (under.own ?? []);
  const later = context.threads?.get(post.id)?.map((one) => laterOf(one, context)) ?? under.later ?? [];
  const about = under.original.of === "post" && under.original.state === "ok" ? placeIn(context.threads?.get(under.original.rootId), under.original.id) : null;
  return { words, under, ...(own.length > 0 ? { own } : null), ...(later.length > 0 ? { later } : null), ...(about ? { aboutPlace: about } : null) };
}

const workIn = (attachment: CardAttachment): OwnWork[] => {
  const work = attachment.kind === "build" ? attachment.work : attachment.kind === "step" || attachment.kind === "piece" ? attachment.piece.work : undefined;
  return work ? [work] : [];
};

/** A post as the card draws it. */
export function toCardData(post: Post, context: CardContext): PostCardData {
  const { heading, text: words } = splitPost(post);
  const attached = cardAttachments(post, context.work, context.signed);
  const { text, attachments } = withLinks(post.id, words, attached);
  const digest = context.digests.get(post.id);
  const name = post.author?.name?.trim() || post.author?.handle || "Someone";
  const buildFacts = post.attachments.map((attachment) => (attachment.kind === "build" && attachment.buildId ? context.work.builds.get(attachment.buildId) : undefined)).find(Boolean);
  const href = context.hrefOf(post);
  const repost = repostOf(post, context);
  return {
    id: post.id,
    to: href,
    ...(repost ? { repost } : null),
    ...takeOutIn(post, context.work),
    author: { id: post.authorId, name, handle: post.author?.handle ?? null, avatarUrl: post.author?.avatarUrl ?? null },
    age: shortAge(post.createdAt, context.now),
    spaces: post.spaces.map((space) => ({ slug: space.slug, name: space.name })),
    kind: kindLine(post),
    heading,
    text,
    attachments,
    stillOpen: post.stillOpen,
    state: isHelpRequest(post) ? { answered: Boolean(post.answeredAt), by: firstName(name) } : null,
    tags: post.tags,
    replies: context.strip !== false && post.replyCount > 0 ? { count: post.replyCount, people: digest?.people ?? [], detail: repliesDetail(digest, context.now), to: href } : null,
    pinned: post.pinnedBy !== null,
    aiLabel: context.labelled?.has(post.id) ? STATE_COPY.aiLabel : null,
    hidden: post.hiddenBy !== null && context.moderator?.(post) ? { by: context.handleOf?.(post.hiddenBy) ? `@${context.handleOf(post.hiddenBy)}` : "a moderator", reason: post.hiddenReason } : null,
    engagementBuild: buildFacts?.slug && buildFacts.status !== "draft" ? { id: buildFacts.id, slug: buildFacts.slug, title: buildFacts.title ?? "", rebuild_count: null } : null,
  };
}

/** A topic's address (UX-06 draws the page). A reply opens its topic with the reply in view: `?reply=<reply id>`. */
export const topicHref = (rootId: string, options: { replyId?: string; view?: "thread" | "shared" } = {}): string => {
  const query = [...(options.view === "shared" ? ["view=shared"] : []), ...(options.replyId ? [`reply=${encodeURIComponent(options.replyId)}`] : [])].join("&");
  return `/openbuilds/topics/${rootId}${query ? `?${query}` : ""}`;
};

/** UX-07: a reply in its topic, scrolled to on arrival (`#reply-<id>`, the id the Thread gives each reply). */
export const replyHref = (rootId: string, replyId: string): string => `${topicHref(rootId)}#reply-${encodeURIComponent(replyId)}`;
