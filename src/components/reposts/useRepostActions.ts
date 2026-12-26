// RP-03: the Repost button of every row on a page.

import { useCallback, useMemo, useRef } from "react";

import type { RepostAction } from "@/lib/reposts/live";
import { useRepostStates } from "@/lib/reposts/state";
import { targetKey, type RepostTarget } from "@/lib/reposts/types";

import { useReposts, type RepostThing } from "./repostsContext";

/**
 * The Repost button of each of these things, by its key: one read for them all. Nothing without a provider. What it returns goes to a
 * row as `repost`, and the row shows it only while reposts are live.
 */
export function useRepostActions(things: readonly RepostThing[]): (target: RepostTarget) => RepostAction | undefined {
  const reposts = useReposts();
  const states = useRepostStates(reposts ? things.map((thing) => thing.target) : NOTHING);
  const held = useRef<ReadonlyMap<string, RepostThing>>(new Map());
  held.current = useMemo(() => new Map(things.map((thing) => [targetKey(thing.target), thing])), [things]);
  return useCallback(
    (target) => {
      if (!reposts) return undefined;
      const key = targetKey(target);
      const { on, count } = states[key] ?? { on: false, count: 0 };
      return {
        on,
        count,
        known: key in states,
        onPress: () => {
          const thing = held.current.get(key) ?? { target };
          if (on) reposts.undo(thing);
          else reposts.open(thing);
        },
      };
    },
    [reposts, states],
  );
}

const NOTHING: readonly RepostTarget[] = [];
