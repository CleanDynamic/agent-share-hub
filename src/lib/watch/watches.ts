/* CN-00 Part 4 (H14, H29): watches. A reader's level at a build's or a piece's address, and whether an event tells them.

   `watches (user_id, address, level)` comes from supabase/migrations/20270102120000_cn00_relations_reads_watches.sql (written, not
   applied). There, commenting or suggesting on a build watches that comment's thread at Everything (Decision 4: the thread, not the
   build), and the per-build Mute (`build_mutes`, CS-11) is kept as Muted at the build's address. `commentWatchAddress` and
   `muteWatch` say the same in the app, so the two cannot drift.

   A post's thread keeps CM-09's levels (`post_follows`); these are for builds and their pieces. Pure: no reads. */

import { pieceAddress, buildPath } from "@/lib/build/addresses";
import { normalizeAddress, pathOf } from "@/lib/relations/relations";

/** The four levels, loudest first. */
export const WATCH_LEVELS = ["everything", "suggestions", "mentions", "muted"] as const;
export type WatchLevel = (typeof WATCH_LEVELS)[number];

export const isWatchLevel = (value: string): value is WatchLevel => (WATCH_LEVELS as readonly string[]).includes(value);

export interface Watch {
  address: string;
  level: WatchLevel;
}

/** What an event is about, for the levels: a mention, a suggestion (made or used), or anything else. */
export type EventClass = "mention" | "suggestion" | "other";

const MENTION_KINDS = new Set(["mention", "mentioned", "post_mention"]);
const SUGGESTION_KINDS = new Set(["suggestion", "suggestion_used", "post_suggestion", "post_suggestion_used", "piece_used", "step_edited"]);

/** A notification kind (`rc_notify`'s) as the levels read it. */
export const classOf = (kind: string): EventClass => (MENTION_KINDS.has(kind) ? "mention" : SUGGESTION_KINDS.has(kind) ? "suggestion" : "other");

export interface WatchEvent {
  /** The thread the event is in: a step's, session's or part's address, a build's `#comments`, or the build. */
  address: string;
  /** The notification kind (`comment`, `suggestion`, `post_mention`, …). */
  kind: string;
  /** Said to the reader: on their build, a reply to their comment, or naming them. With no watch, only these are told. */
  direct?: boolean;
}

/** Whether a watch at `watchAddress` covers an event at `eventAddress`: the same address, or the build the event is in. */
export function covers(watchAddress: string, eventAddress: string): boolean {
  const watch = normalizeAddress(watchAddress);
  const event = normalizeAddress(eventAddress);
  return watch === event || (!watch.includes("#") && pathOf(event) === watch);
}

/** Whether the level lets this class of event through. */
export const levelAllows = (level: WatchLevel, kind: EventClass): boolean =>
  level === "everything" ? true : level === "suggestions" ? kind !== "other" : level === "mentions" ? kind === "mention" : false;

/**
 * Whether an event tells the reader, given their watches.
 *
 * - Muted anywhere that covers the event (its thread or its build) says nothing, even to the reader's own build: Mute is the
 *   stronger word, and the per-build Mute keeps working as it did.
 * - Otherwise the nearest watch decides: the thread's, else the build's.
 * - With no watch, only what is said to the reader is told (`direct`).
 */
export function shouldNotify(event: WatchEvent, watches: readonly Watch[]): boolean {
  const covering = watches.filter((watch) => covers(watch.address, event.address));
  if (covering.some((watch) => watch.level === "muted")) return false;
  const nearest = covering.find((watch) => normalizeAddress(watch.address).includes("#")) ?? covering[0];
  if (!nearest) return event.direct === true;
  return levelAllows(nearest.level, classOf(event.kind));
}

/** The thread a comment is in, as the database's watch on commenting writes it: its step, session or part, else the build's comments. */
export function commentWatchAddress(slug: string, comment: { nodeId?: string | null; sessionKey?: string | null; partKey?: string | null }): string | null {
  if (!slug) return null;
  if (comment.nodeId) return pieceAddress(slug, { kind: "node", id: comment.nodeId });
  if (comment.sessionKey) return pieceAddress(slug, { kind: "session", id: comment.sessionKey });
  if (comment.partKey) return pieceAddress(slug, { kind: "part", id: comment.partKey });
  return pieceAddress(slug, { kind: "comments" });
}

/** The per-build Mute, as a watch: Muted at the build's address. */
export const muteWatch = (slug: string): Watch => ({ address: buildPath(slug), level: "muted" });
