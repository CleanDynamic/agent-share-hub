// RP-03: what a build's tile inside a repost says besides its title and its builder: its picture, and how much is in it. The tiles of one
// screen ask together, so ten of them are one read.

import type { GalleryBuild } from "@/lib/build";
import { getGalleryBuildsByIds } from "@/lib/build/gallery";
import { db, postLayerError } from "@/lib/openbuilds/types";

export interface BuildFacts {
  build: GalleryBuild;
  sessions: number;
  steps: number;
}

type Wait = { id: string; done: (facts: BuildFacts | null) => void; failed: (error: unknown) => void };
let waiting: Wait[] = [];

async function countsOf(ids: string[]): Promise<Map<string, { sessions: number; steps: number }>> {
  const answer = await db.from("builds").select("id, step_count, session_count").in("id", ids).limit(ids.length);
  // SV-23's columns may be missing: the tile then says no counts.
  if (answer.error) {
    if ((answer.error as { code?: string }).code === "42703") return new Map();
    throw postLayerError("readBuildFacts", answer);
  }
  return new Map(((answer.data ?? []) as { id: string; step_count: number | null; session_count: number | null }[]).map((row) => [row.id, { sessions: row.session_count ?? 0, steps: row.step_count ?? 0 }]));
}

async function flush(): Promise<void> {
  const asked = waiting;
  waiting = [];
  const ids = [...new Set(asked.map((one) => one.id))];
  try {
    const [builds, counts] = await Promise.all([getGalleryBuildsByIds(ids), countsOf(ids)]);
    const byId = new Map<string, BuildFacts>(builds.map((build) => [build.id, { build, ...(counts.get(build.id) ?? { sessions: 0, steps: 0 }) }]));
    for (const one of asked) one.done(byId.get(one.id) ?? null);
  } catch (error) {
    for (const one of asked) one.failed(error);
  }
}

/** One build's picture and counts, read with every other tile that asked in the same moment. Null when there is no such posted build. */
export function readBuildFacts(id: string): Promise<BuildFacts | null> {
  return new Promise((done, failed) => {
    waiting.push({ id, done, failed });
    if (waiting.length === 1) queueMicrotask(() => void flush());
  });
}
