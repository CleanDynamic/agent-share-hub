// What the analytics page says about each build, in words (RC-P23). Pure: no
// request, no clock.
//
// NEEDS YOU is the short list of builds that are waiting on their maker
// ⟦better-layout › Order by importance⟧ ⟦critique-information-density ›
// Content Prioritisation⟧, one line each:
//
//   open      topics are still open on it: somebody asked and is waiting for an answer
//
// CS-14: the run-based reasons (a failing run, a stale claim) are gone with the
// reproductions they read. YOUR BUILDS orders its table newest first.

import type { BuildStatRow } from "./buildStats";

export type NeedsYouReason = { kind: "open"; count: number };

export interface NeedsYouLine {
  build: BuildStatRow;
  reasons: NeedsYouReason[];
}

/** Why this build needs its maker; empty when it does not. */
export function needsYouReasons(build: BuildStatRow): NeedsYouReason[] {
  return build.still_open >= 1 ? [{ kind: "open", count: build.still_open }] : [];
}

/** The builds that need their maker, one line each, in the table's order. */
export function needsYou(builds: readonly BuildStatRow[]): NeedsYouLine[] {
  return orderForTable(builds)
    .map((build) => ({ build, reasons: needsYouReasons(build) }))
    .filter((line) => line.reasons.length > 0);
}

/** A reason, as its line says it. */
export function reasonText(reason: NeedsYouReason): string {
  return `${reason.count} ${reason.count === 1 ? "request" : "requests"} for help`;
}

function time(value: string | null): number {
  const at = value ? Date.parse(value) : NaN;
  return Number.isFinite(at) ? at : -Infinity;
}

/** Newest published first; then title. */
export function orderForTable(builds: readonly BuildStatRow[]): BuildStatRow[] {
  return [...builds].sort((a, b) => time(b.published_at) - time(a.published_at) || a.title.localeCompare(b.title));
}
