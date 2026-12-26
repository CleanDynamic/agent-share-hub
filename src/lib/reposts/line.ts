// RP-03: the one line over a card that someone passed on: "Tom Okafor reposted". What it says, and who is under it when it is opened.

import { REPOST_COPY } from "./copy";
import type { RepostPerson } from "./types";

/** Someone who reposted it, and when. */
export interface Reposter extends RepostPerson {
  at: string;
}

export interface Reposters {
  /** The newest few, newest first: the feed sends three at most. */
  people: Reposter[];
  /** How many of the reader's circle have, those included. */
  count: number;
}

export interface RepostLineWords {
  text: string;
  /** When, for one person. More than one have their times beside their names. */
  at: string | null;
  /** Who is under it, when there is more than one. */
  people: Reposter[];
  /** Those who have and aren't named. */
  more: number;
}

const nameOf = (person: Reposter): string => person.name?.trim() || (person.handle ? `@${person.handle}` : REPOST_COPY.someone);

/** The line's words; null when nobody is left to name. */
export function repostLine({ people, count }: Reposters, { me, builderId }: { me?: string | null; builderId?: string | null }): RepostLineWords | null {
  if (people.length === 0) return null;
  const total = Math.max(count, people.length);
  const said = (person: Reposter, first: boolean): string => (me && person.id === me ? (first ? REPOST_COPY.you : REPOST_COPY.youWithin) : nameOf(person));
  const [first, second] = people;
  const more = total - people.length;
  if (total === 1) {
    const text = me && first.id === me ? REPOST_COPY.line([REPOST_COPY.you], 0) : builderId && first.id === builderId ? REPOST_COPY.byBuilder : REPOST_COPY.line([nameOf(first)], 0);
    return { text, at: first.at, people: [], more: 0 };
  }
  const text = total === 2 && second ? REPOST_COPY.line([said(first, true), said(second, false)], 0) : REPOST_COPY.line([said(first, true)], total - 1);
  return { text, at: null, people, more };
}

/** The line as it stands now: the reader's own name goes the moment they take their repost back, and nobody else's moves. */
export function withoutMine(reposters: Reposters, me: string | null, undone: boolean): Reposters {
  if (!me || !undone || !reposters.people.some((person) => person.id === me)) return reposters;
  return { people: reposters.people.filter((person) => person.id !== me), count: Math.max(0, reposters.count - 1) };
}
