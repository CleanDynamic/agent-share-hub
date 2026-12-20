/* CN-02 H24: a rebuild's edit log, the dated Δ lines of what it changed from its source. Pure.

   Behind `EDIT_LOG_ENABLED`, off until Miles answers Decision 6 (design/audits/cn/cn-02-before.md). While it is off no page gives
   the build menu an `edits` action, so the Edits entry is left out and nothing is read or drawn. The lines are
   `serialiseChangeSet`'s; each is dated by when its step was last written (`build_nodes.updated_at`, SV-19), a line with no step
   (the title, the outcome) by the build's own date. Newest first. */

import type { BuildRecord } from "./types";
import { changeSet, serialiseChangeSet, type ChangeLine } from "./rebuild";

/** Off: Decision 6 is not answered. */
export const EDIT_LOG_ENABLED = false;

export interface EditLogLine extends ChangeLine {
  /** ISO time, or null where nothing dates it. */
  at: string | null;
}

/** The node id a line's key names, where it names one (`changed:<id>`, `added:<id>` …). */
const nodeOf = (key: string): string | null => {
  const at = key.indexOf(":");
  return at < 0 ? null : key.slice(at + 1).split(":")[0] || null;
};

export function editLogOf(source: BuildRecord, rebuild: BuildRecord, stamps: ReadonlyMap<string, string | null>): EditLogLine[] {
  const fallback = (rebuild.build as { updated_at?: string | null }).updated_at ?? rebuild.build.created_at ?? null;
  const lines = serialiseChangeSet(changeSet(source, rebuild)).map((line) => {
    const node = nodeOf(line.key);
    return { ...line, at: (node ? stamps.get(node) : null) ?? fallback };
  });
  return lines.sort((a, b) => (b.at ?? "").localeCompare(a.at ?? ""));
}
