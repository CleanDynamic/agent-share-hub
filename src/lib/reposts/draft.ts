// RP-04: what is being written in the repost window, and the draft kept on this device for one person and one thing.
//
// It goes back in the window the next time Repost is pressed on that thing. It goes for good when it is posted or discarded. Nothing about
// anyone's work is in it but its id. RP-05: the writer's own work is kept by its id too, with the name it was chosen by, and is copied when it
// is posted.

import { isWork, type OwnPiece } from "./ownWork";
import { MAX_THREAD_POSTS } from "./types";
import type { RepostTarget } from "./types";
import { targetKey } from "./types";

export interface Written {
  /** One per post: the database answers the same post for the same one, so trying again never posts twice. */
  clientId: string;
  /** What is reposted. It can differ from what was pressed (What). */
  target: RepostTarget;
  words: string;
  /** RP-05: work of the writer's own, in the order it was chosen. */
  own: OwnPiece[];
  /** RP-06: the posts after the first, in order. */
  later: WrittenPost[];
}

/** One post of what is being written. */
export interface WrittenPost {
  /** Its place in the window, so taking one out leaves the others as they are. */
  id: string;
  words: string;
  own: OwnPiece[];
}

export const newWritten = (target: RepostTarget): Written => ({ clientId: crypto.randomUUID(), target, words: "", own: [], later: [] });
export const newPost = (): WrittenPost => ({ id: crypto.randomUUID(), words: "", own: [] });

const postHasSome = (post: Pick<WrittenPost, "words" | "own">): boolean => post.words.trim().length > 0 || post.own.length > 0;

/** Words or work, in any of its posts: with either it is a post, and leaving it asks first. */
export const hasSome = (written: Pick<Written, "words" | "own"> & { later?: readonly WrittenPost[] }): boolean => postHasSome(written) || (written.later ?? []).some(postHasSome);

/** RP-06: the posts as they will be posted, first post first. An empty one is left out, so what follows an empty first post is the first. */
export const postsOf = (written: Written): Pick<WrittenPost, "words" | "own">[] =>
  [{ words: written.words, own: written.own }, ...written.later].filter(postHasSome).map((post) => ({ words: post.words.trim(), own: post.own }));

const PREFIX = "reposts:draft:v1:";
const keyOf = (userId: string, pressed: RepostTarget): string => `${PREFIX}${userId}:${targetKey(pressed)}`;

const isTarget = (value: unknown): value is RepostTarget => {
  const one = value as Partial<Record<string, unknown>> | null;
  if (!one || typeof one !== "object") return false;
  if (one.kind === "post") return typeof one.postId === "string";
  if (typeof one.buildId !== "string") return false;
  return one.kind === "build" || (one.kind === "session" && typeof one.sessionKey === "string") || (one.kind === "step" && typeof one.nodeId === "string");
};

const isOwn = (value: unknown): value is OwnPiece => {
  const { input, name } = (value ?? {}) as { input?: Partial<Record<string, unknown>> | null; name?: unknown };
  if (!input || typeof input !== "object" || typeof input.buildId !== "string" || (name !== null && typeof name !== "string")) return false;
  const ref = input.kind === "step" ? input.nodeId : input.kind === "session" ? input.sessionKey : input.kind === "part" ? input.partKey : "";
  return isWork(input as unknown as OwnPiece["input"]) && typeof ref === "string";
};

const ownOf = (value: unknown): OwnPiece[] => (Array.isArray(value) ? value.filter(isOwn) : []);
const isPost = (value: unknown): value is WrittenPost => {
  const post = value as Partial<WrittenPost> | null;
  return typeof post?.id === "string" && typeof post.words === "string";
};

/** The draft kept for this thing, or null. A browser that refuses storage keeps none. */
export function readDraft(userId: string | null, pressed: RepostTarget): Written | null {
  if (!userId) return null;
  try {
    const kept = JSON.parse(window.localStorage.getItem(keyOf(userId, pressed)) ?? "null") as Partial<Written> | null;
    if (!kept || typeof kept.clientId !== "string" || typeof kept.words !== "string" || !isTarget(kept.target)) return null;
    return { clientId: kept.clientId, target: kept.target, words: kept.words, own: ownOf(kept.own), later: Array.isArray(kept.later) ? kept.later.filter(isPost).slice(0, MAX_THREAD_POSTS - 1).map((post) => ({ id: post.id, words: post.words, own: ownOf(post.own) })) : [] };
  } catch {
    return null;
  }
}

export function keepDraft(userId: string | null, pressed: RepostTarget, written: Written): void {
  if (!userId) return;
  try {
    window.localStorage.setItem(keyOf(userId, pressed), JSON.stringify(written));
  } catch {
    /* the words are still in the window; only the next visit goes without them */
  }
}

export function dropDraft(userId: string | null, pressed: RepostTarget): void {
  if (!userId) return;
  try {
    window.localStorage.removeItem(keyOf(userId, pressed));
  } catch {
    /* nothing was kept */
  }
}
