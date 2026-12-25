// RP-02: the copy of a posted step that a repost keeps. Pure, so Vitest holds it to the browser's own `partSnapshot`
// (src/lib/library/savedItems.ts), which every card already draws: the same step gives the same copy from either.

import { methodOf } from "./method.ts";

type Payload = Record<string, unknown>;

export interface CopyRow {
  id: string;
  parent_id: string | null;
  position: number;
  type: string;
  title: string | null;
  note: string | null;
  payload: unknown;
  contributor_id: string | null;
}

/** What `step_copy_source` answers: the build's facts, the step and the tiles inside it, and a stamp of exactly that. */
export interface CopySource {
  stamp: string;
  build: { id: string; title: string | null; slug: string | null; creator_id: string | null };
  nodes: CopyRow[];
}

interface CopyChild {
  id: string;
  type: string;
  title: string | null;
  note: string | null;
  payload: Payload;
  children: CopyChild[];
}

/** `post_attachments_snapshot_size` and `step_copies_snapshot`: what the database keeps at most. */
export const COPY_MAX_BYTES = 262_144;

const asPayload = (value: unknown): Payload => (value && typeof value === "object" && !Array.isArray(value) ? (value as Payload) : {});

/** The copy of the step `id`, or null when the rows don't hold it. */
export function stepCopy(source: CopySource, id: string): Record<string, unknown> | null {
  const top = source.nodes.find((row) => row.id === id);
  if (!top) return null;
  const inside = (parent: string): CopyChild[] =>
    source.nodes
      .filter((row) => row.parent_id === parent)
      .sort((a, b) => a.position - b.position)
      .map((row) => ({ id: row.id, type: row.type, title: row.title ?? null, note: row.note ?? null, payload: methodOf(asPayload(row.payload)), children: inside(row.id) }));
  return {
    type: top.type,
    title: top.title ?? null,
    note: top.note ?? null,
    payload: methodOf(asPayload(top.payload)),
    source: { buildId: source.build.id, buildTitle: source.build.title ?? null, buildSlug: source.build.slug ?? null, makerId: top.contributor_id ?? source.build.creator_id ?? null, nodeId: top.id },
    children: inside(top.id),
  };
}
