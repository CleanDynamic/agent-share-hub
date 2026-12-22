/* CN-05 H6, H28: why a card is in the reader's feed, in a word or two after its time. One reason a card, or none.

   On Everyone: the space of the topic a build answers; a person the reader follows; a rebuild of a build they saved. On Following every
   card is there because of a person, which says nothing, so only a followed topic is named. Reasons never order the feed. */

import { followedAmong } from "@/lib/profile/follow";
import { getMySaves } from "@/lib/social/saves";

export const REASON_COPY = { following: "Following", savedRebuild: "Rebuild of a saved build" } as const;

export interface ReaderTies {
  /** Of the feed's people, those the reader follows. */
  followed: ReadonlySet<string>;
  /** Of the builds the feed's rebuilds started from, those the reader saved. */
  saved: ReadonlySet<string>;
}

export const NO_TIES: ReaderTies = { followed: new Set(), saved: new Set() };

export interface ReasonInput {
  scope: "everyone" | "following";
  authorId: string;
  /** The space of the topic the card answers. */
  space?: string | null;
  /** The build a rebuild started from. */
  parentBuildId?: string | null;
  /** The followed topic that brought the card (its name). Nothing follows topics until CN-08. */
  topic?: string | null;
}

/** PURE: the card's one reason, or null. */
export function cardReason(input: ReasonInput, ties: ReaderTies): string | null {
  if (input.space) return input.space;
  if (input.scope === "following") return input.topic ?? null;
  if (ties.followed.has(input.authorId)) return REASON_COPY.following;
  if (input.parentBuildId && ties.saved.has(input.parentBuildId)) return REASON_COPY.savedRebuild;
  return null;
}

/** What ties the reader to a feed's cards: two requests, together. */
export async function readReaderTies(readerId: string, people: readonly string[], parentBuildIds: readonly string[]): Promise<ReaderTies> {
  const [followed, saved] = await Promise.all([followedAmong(readerId, people), getMySaves(parentBuildIds)]);
  return { followed, saved };
}
