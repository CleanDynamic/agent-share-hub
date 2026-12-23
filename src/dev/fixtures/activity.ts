/* UI-P35 — Activity's sample data, as `ActivityView` takes it.

   DEV ONLY (imported from `src/pages/dev/**` and `src/dev/**` alone). This is
   where `design/fixtures/sample-data.json → activity` becomes rows: each row is
   [kind, initials, who, title, detail, when, unread], its times are "12m", "1h",
   and its days are the board's own. Nothing here reaches a production bundle.

   THE SAMPLE CARRIES NO HUES, SKIES OR SERIES for this board, so the three are
   written down below as the Activity board draws them: each actor's avatar hue,
   each row's cover sky. They are sample pictures, not data. */

import type { DesignState } from "@/dev/useDesignTheme";
import type { ActivityViewProps } from "@/pages/site/activity/ActivityView";
import type { ActivityDay, ActivityGroup, ActivityKind, ActivityRow, KindCounts } from "@/pages/site/activity/activityModel";

import { FIXTURE_NOW, fixtures } from "../designFixtures";

type SampleRow = [kind: string, initials: string, who: string, title: string, detail: string, when: string, unread: boolean];

interface ActivitySample {
  unread: number;
  groups: Record<string, SampleRow[]>;
  kind_counts: Record<ActivityKind, number>;
  ran_this_week: number;
}

const sample = fixtures.activity as unknown as ActivitySample;

/** UX-11: the sample still draws the two request kinds the board predates; the page no longer does. */
const RETIRED = new Set(["solution", "solved"]);

const UNIT_MS = { m: 60_000, h: 3_600_000, d: 86_400_000 } as const;

/** "12m" → the instant that long before the moment the mockups were drawn. */
function atOf(when: string): string {
  const match = /^(\d+)([mhd])$/.exec(when);
  const ms = match ? Number(match[1]) * UNIT_MS[match[2] as keyof typeof UNIT_MS] : 0;
  return new Date(FIXTURE_NOW.getTime() - ms).toISOString();
}

/** Each actor's hue on this board, by their initials. */
const HUE: Record<string, number> = { AD: 3, KO: 0, TO: 2, IN: 4, LE: 5, SA: 1, MA: 1 };

/** Each row's cover sky on this board, in the sample's order; null where the row is about no build. */
const SKY: ReadonlyArray<number | null> = [0, 4, 1, 3, 3, null, 0];

/** CN-09 H14: why each kind is there, and the thread its menu mutes. */
const REASON: Record<string, Pick<ActivityRow, "why" | "buildId" | "thread" | "muted">> = {
  rebuilt: { why: "Your build", buildId: "b1" },
  comment: { why: "Your build", buildId: "b1", thread: { kind: "build", key: "/b2/sample#comments", muted: false } },
  reply: { why: "You commented here", buildId: "b2", thread: { kind: "build", key: "/b2/sample#node-1", muted: false } },
  like: { why: "Your build", buildId: "b1" },
  published: { why: "You asked for new builds", buildId: "b3" },
};

export function activityGroups(): ActivityGroup[] {
  let index = 0;
  return Object.entries(sample.groups).map(([day, rows]) => ({
    day: day as ActivityDay,
    rows: rows.flatMap(([kind, initials, who, title, detail, when, unread]): ActivityRow[] => {
      const sky = SKY[index] ?? null;
      const id = `sample-activity-${index++}`;
      if (RETIRED.has(kind)) return [];
      return [{
        id,
        kind: kind as ActivityKind,
        at: atOf(when),
        actor: { id: initials, name: initials, hue: HUE[initials] },
        who,
        title: title || null,
        detail: detail || null,
        cover: sky === null ? null : { src: null, seed: id, sky },
        unread,
        href: "#",
        ...REASON[kind],
      }];
    }),
  }));
}

const noop = () => undefined;

/**
 * UI-P37 — the same page in its other three states, from the same sample. Loading has
 * the list waiting; empty is nothing to catch up on; error has
 * the list failing.
 */
function inState(base: Omit<ActivityViewProps, "fit">, state: DesignState): Omit<ActivityViewProps, "fit"> {
  if (state === "loading") {
    return {
      ...base,
      list: { ...base.list, status: "loading", groups: [] },
      unread: null,
    };
  }
  if (state === "empty") {
    return {
      ...base,
      list: { ...base.list, groups: [] },
      unread: 0,
      kindCounts: Object.fromEntries(Object.keys(base.kindCounts).map((kind) => [kind, 0])) as unknown as KindCounts,
    };
  }
  if (state === "error") {
    return {
      ...base,
      list: { ...base.list, status: "error", groups: [] },
      unread: null,
    };
  }
  return base;
}

export function activityFixture(state: DesignState = "populated"): Omit<ActivityViewProps, "fit"> {
  return inState({
    now: FIXTURE_NOW.getTime(),
    list: { status: "ready", groups: activityGroups(), hasMore: false, loadingMore: false, onMore: noop, onRetry: noop },
    unread: Object.values(sample.groups).flat().filter(([kind, , , , , , unread]) => unread && !RETIRED.has(kind)).length,
    live: true,
    kindCounts: Object.fromEntries(Object.entries(sample.kind_counts).filter(([kind]) => !RETIRED.has(kind))) as unknown as KindCounts,
    onOpen: noop,
    onMarkAllRead: noop,
    onMute: noop,
    onMuteThread: noop,
  }, state);
}
