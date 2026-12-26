// RP-03: what a press shows before the database answers.
//
// It is written to every list that holds the thing, as `updateEngagement` does for a like, so Home, a profile and a post's page can't
// disagree. A failure puts back what was there. Apart from the reads (state.ts), because the provider at the root needs only this.

import type { QueryClient } from "@tanstack/react-query";

import type { RepostState } from "./types";

export const REPOST_STATE_KEY = ["reposts", "state"] as const;

type States = Record<string, RepostState>;

const next = (was: RepostState, on: boolean): RepostState => (was.on === on ? was : { on, count: Math.max(0, was.count + (on ? 1 : -1)) });

/** Show it as reposted, or not, everywhere it is on the page. Answers how to put it back. */
export function showRepost(queryClient: QueryClient, key: string, on: boolean): () => void {
  // A read already on its way would answer from before the press.
  void queryClient.cancelQueries({ queryKey: REPOST_STATE_KEY });
  let was: boolean | null = null;
  const write = (to: boolean) =>
    queryClient.setQueriesData<States | null>({ queryKey: REPOST_STATE_KEY }, (states) => {
      if (!states?.[key]) return states;
      was ??= states[key].on;
      return { ...states, [key]: next(states[key], to) };
    });
  write(on);
  return () => {
    if (was !== null) write(was);
  };
}

/** One more, or one fewer, post that carries it as its original: a repost with words counts too, and isn't the arrows' own. */
export function countRepost(queryClient: QueryClient, key: string, by: 1 | -1): void {
  queryClient.setQueriesData<States | null>({ queryKey: REPOST_STATE_KEY }, (states) => (states?.[key] ? { ...states, [key]: { ...states[key], count: Math.max(0, states[key].count + by) } } : states));
}
