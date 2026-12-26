// RP-01: whether reposts are there. ONE CHECK FOR THE WHOLE SITE.
//
// The tables come from RP-02's migrations (supabase/migrations/20270115120000 to 20270115120400). Until something has asked for them and
// been answered, `repostsLive()` is false, and every row, menu and build line is what it was before the series: no Repost button and
// nothing new anywhere. The answer is learned once and shared, the way `postFollowsLive` (src/lib/openbuilds/follows.ts) learns about
// its table. design/audits/rp/rp-10-before.md says how to take this check out, and Rebuild's old place in the row with it.
//
// A component never keeps a flag of its own. It asks for `useRepostsLive()`, or passes what it was given through `useLiveRepost`, so
// the change from the old row to the new one happens everywhere at the same moment.

import { useSyncExternalStore } from "react";

/** What a Repost button needs: whether the reader has reposted the thing, how many have, and what a press does. */
export interface RepostAction {
  on: boolean;
  count: number;
  onPress: () => void;
  /** RP-03: whether the database has answered for it. Not yet, `on` is only a guess. */
  known?: boolean;
}

/** null: nobody has asked yet. */
let live: boolean | null = null;
const listeners = new Set<() => void>();

const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** Whether the tables are known to be there. Not known yet is no. */
export const repostsLive = (): boolean => live === true;

/** Whether anyone has been answered: true, false, or null when nobody has asked. */
export const repostsKnown = (): boolean | null => live;

/** Say what was learned. The first read of the tables calls this. */
export function learnReposts(answer: boolean): void {
  if (live === answer) return;
  live = answer;
  for (const listener of listeners) listener();
}

/** For tests: forget what was learned. */
export function forgetReposts(): void {
  live = null;
  for (const listener of listeners) listener();
}

export const useRepostsLive = (): boolean => useSyncExternalStore(subscribe, repostsLive, repostsLive);

/** The Repost action a row was given, or nothing while reposts aren't live. */
export function useLiveRepost(repost: RepostAction | undefined): RepostAction | undefined {
  return useRepostsLive() ? repost : undefined;
}
