// RP-04: what is being written in the repost window, and the draft kept on this device for one person and one thing.
//
// It goes back in the window the next time Repost is pressed on that thing. It goes for good when it is posted or discarded. Nothing about
// anyone's work is in it but its id.

import type { RepostTarget } from "./types";
import { targetKey } from "./types";

export interface Written {
  /** One per post: the database answers the same post for the same one, so trying again never posts twice. */
  clientId: string;
  /** What is reposted. It can differ from what was pressed (What). */
  target: RepostTarget;
  words: string;
}

export const newWritten = (target: RepostTarget): Written => ({ clientId: crypto.randomUUID(), target, words: "" });

export const hasWords = (written: Pick<Written, "words">): boolean => written.words.trim().length > 0;

const PREFIX = "reposts:draft:v1:";
const keyOf = (userId: string, pressed: RepostTarget): string => `${PREFIX}${userId}:${targetKey(pressed)}`;

const isTarget = (value: unknown): value is RepostTarget => {
  const one = value as Partial<Record<string, unknown>> | null;
  if (!one || typeof one !== "object") return false;
  if (one.kind === "post") return typeof one.postId === "string";
  if (typeof one.buildId !== "string") return false;
  return one.kind === "build" || (one.kind === "session" && typeof one.sessionKey === "string") || (one.kind === "step" && typeof one.nodeId === "string");
};

/** The draft kept for this thing, or null. A browser that refuses storage keeps none. */
export function readDraft(userId: string | null, pressed: RepostTarget): Written | null {
  if (!userId) return null;
  try {
    const kept = JSON.parse(window.localStorage.getItem(keyOf(userId, pressed)) ?? "null") as Partial<Written> | null;
    if (!kept || typeof kept.clientId !== "string" || typeof kept.words !== "string" || !isTarget(kept.target)) return null;
    return { clientId: kept.clientId, target: kept.target, words: kept.words };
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
