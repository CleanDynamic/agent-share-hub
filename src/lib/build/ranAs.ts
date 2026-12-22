/* RT-07 Part 4, Decision 5: the model that answered, when it was not the one asked for, and who served it.

   What the maker said (`payload.ran_as`) always wins. Else a model the registry marks as redirected is read as the model its
   requests went to, for a step dated on or after the day the redirect was known. A stored `ran_as` that names the model asked for
   says there was no redirect, so nothing is shown. Pure: no I/O. */

import { modelById, modelLabel, normaliseModel } from "@/lib/models/registry";
import { toolFor } from "@/lib/tools/registry";

import type { RouteBuild } from "./route";
import type { RouteRef } from "./routeShape";
import type { Step } from "./graph";

export interface RanAs {
  model: string;
  from: "maker" | "registry";
}

/** Today as a stored date: "2026-12-22". */
export const today = (): string => new Date().toISOString().slice(0, 10);

/** The model that answered, or null when it was the one asked for. `date`: the step's day; null leaves the registry out of it. */
export function ranAsShown(asked: string | null, stored: string | undefined, date: string | null): RanAs | null {
  const name = asked ? modelLabel(asked) : "";
  if (stored) {
    const ran = modelLabel(stored) || stored;
    return ran.toLowerCase() === name.toLowerCase() ? null : { model: ran, from: "maker" };
  }
  const to = normaliseModel(asked)?.redirectsTo;
  const version = to && date && date.slice(0, 10) >= to.since ? modelById(to.id) : null;
  return version ? { model: version.name, from: "registry" } : null;
}

const findStep = (steps: readonly Step[], id: string): Step | null => {
  for (const step of steps) {
    const found = step.id === id ? step : findStep([...step.children, ...(step.sentWith ?? []), ...(step.made ?? [])], id);
    if (found) return found;
  }
  return null;
};

/** Who served the model, by name; null when nobody said, or when the tile it names has gone. */
export function servedByName(ref: RouteRef | undefined, build: RouteBuild): string | null {
  if (!ref) return null;
  if (typeof ref !== "string") return ref.name;
  return findStep(build.steps, ref)?.tool ?? build.names?.[ref] ?? toolFor(ref)?.name ?? null;
}
