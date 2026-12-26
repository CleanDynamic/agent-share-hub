// RP-04: what to store from what was pressed, worked out once.
//
// Under new words there is one original, whatever is stacked above it, and the words between are the earlier posts, nearest first. Someone
// who passed a thing on without words isn't in it: their row acts on the thing itself, so they never reach here. The database works out the
// same from the same press and has the last word (create_repost, 20270115120300_rp02_*); this is what the window, the card being checked and
// Start a post show.

import { isHelpRequest, isPostKind, type PostKind } from "@/lib/openbuilds/postKind";
import type { EarlierWords, OriginalWork, RepostCard, RepostOriginal, RepostTarget } from "./types";

/** `get_repost_cards` gives this many earlier posts. */
export const EARLIER_MAX = 10;

type Words = Extract<EarlierWords, { state: "ok" }>;
export type WorkTarget = Exclude<RepostTarget, { kind: "post" }>;

/** A post that was pressed: its words, and what is under them. */
export interface PressedPost {
  words: Words;
  /** Null for a post that isn't a repost with words. */
  card: RepostCard | null;
}

export interface Stored {
  /** The one thing at the foot of the card. */
  original: RepostTarget;
  /** The post whose words are straight above it, or null when it was pressed on its own. */
  earlier: string | null;
}

/** The thing an original is, or null when it isn't there to be reposted. */
export function targetOfOriginal(original: RepostOriginal | null | undefined): RepostTarget | null {
  if (!original || original.state !== "ok") return null;
  if (original.of === "post") return { kind: "post", postId: original.id };
  if (original.of === "build") return { kind: "build", buildId: original.buildId };
  if (original.of === "session") return original.sessionKey ? { kind: "session", buildId: original.buildId, sessionKey: original.sessionKey } : null;
  return original.nodeId ? { kind: "step", buildId: original.buildId, nodeId: original.nodeId } : null;
}

/** The work a post's words are about, for What: null when they are about another post, or it is gone. */
export function workUnder(card: RepostCard | null | undefined): WorkTarget | null {
  const target = targetOfOriginal(card?.original);
  return target && target.kind !== "post" ? target : null;
}

/**
 * What a repost of `pressed` stores. A step, a session or a build is itself, never what holds it. A post with words over something is the
 * earlier post, and its original is the original. Any other post is itself the original, and so is one whose original has gone.
 */
export function storedOf(pressed: RepostTarget, post: PressedPost | null = null): Stored {
  if (pressed.kind !== "post") return { original: pressed, earlier: null };
  const under = targetOfOriginal(post?.card?.original);
  return under ? { original: under, earlier: pressed.postId } : { original: pressed, earlier: null };
}

/** What the new card has under its words. `work` is the thing pressed, where it isn't a post. */
export function cardUnder(post: PressedPost | null, work: Extract<OriginalWork, { state: "ok" }> | null): RepostCard {
  if (work) return { earlier: [], original: work };
  if (!post) return { earlier: [], original: null };
  if (!targetOfOriginal(post.card?.original)) return { earlier: [], original: { ...post.words, of: "post" } };
  return { earlier: [post.words, ...(post.card?.earlier ?? [])].slice(0, EARLIER_MAX), original: post.card?.original ?? null };
}

/** The request for help under someone's words, or null: replies there go to the request. */
export function requestUnder(card: RepostCard | null | undefined): { id: string; kind: PostKind; name: string; replyCount: number } | null {
  const under = card?.original;
  if (!under || under.of !== "post" || under.state !== "ok" || under.id !== under.rootId || !isPostKind(under.kind) || !isHelpRequest({ kind: under.kind, parentId: null })) return null;
  return { id: under.id, kind: under.kind, name: (under.author.name?.trim() || under.author.handle || "").split(/\s+/)[0], replyCount: under.replyCount };
}

/**
 * What its writer attached of their own: everything after what is under the words. The earlier post, when there is one, and the original come
 * first (create_repost).
 */
export const ownPieces = <P extends { position: number }>(pieces: readonly P[], under: Pick<RepostCard, "earlier">): P[] => pieces.filter((piece) => piece.position >= (under.earlier.length > 0 ? 2 : 1));
