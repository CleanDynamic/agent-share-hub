/* CN-12: signing in from an action comes back to the piece and finishes it: a like, a save, a follow, a comment begun.

   What was pressed is kept for this tab, for half an hour, and is spent once by the place that can do it. It only ever holds what the
   reader pressed; the write goes through the same call as a press while signed in, so the database decides as always. */

import { useEffect, useRef } from "react";

const KEY = "signin:finish:v1";
export const FINISH_WITHIN_MS = 30 * 60_000;

export type FinishKind = "repost" | "like" | "save" | "savePiece" | "follow" | "followTopic" | "likePost" | "join" | "comment" | "discuss" | "askHelp";

interface Kept {
  kind: FinishKind;
  /** What it was pressed on: a build's id, a post's, a person's, a slug. */
  on: string;
  /** Anything else the action needs, as JSON. */
  with?: unknown;
  at: number;
}

/** Keep what was pressed, just before going to sign in. The latest press is the one kept. */
export function finishAfterSignIn(kind: FinishKind, on: string, detail?: unknown): void {
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify({ kind, on, at: Date.now(), ...(detail === undefined ? null : { with: detail }) } satisfies Kept));
  } catch {
    /* storage refused: signing in comes back to the piece, and the action is pressed again */
  }
}

/** The action kept for this place, spent as it is read; null when there is none, it is for somewhere else, or it is old. */
export function takeFinish(kind: FinishKind, on: string, now = Date.now()): { with: unknown } | null {
  try {
    const kept = JSON.parse(window.sessionStorage.getItem(KEY) ?? "null") as Partial<Kept> | null;
    if (!kept || kept.kind !== kind || kept.on !== on) return null;
    window.sessionStorage.removeItem(KEY);
    return typeof kept.at === "number" && now - kept.at < FINISH_WITHIN_MS ? { with: kept.with } : null;
  } catch {
    return null;
  }
}

/** Finish the action kept for this place, once the reader is signed in and the place can do it (`ready`). */
export function useFinishAction(kind: FinishKind, on: string | null | undefined, ready: boolean, finish: (detail: unknown) => void): void {
  const run = useRef(finish);
  run.current = finish;
  useEffect(() => {
    if (!ready || !on) return;
    const kept = takeFinish(kind, on);
    if (kept) run.current(kept.with);
  }, [kind, on, ready]);
}
