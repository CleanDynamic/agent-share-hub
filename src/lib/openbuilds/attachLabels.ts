// How the attach picker names work (UX-05 Part 4), one read each for the nodes, the sessions' `making` and the makers.
//
//   * A draft's step uses the composer's labels: "Step 4 · Prompt · Session 2 · Scorer split", "Step 3 · Code · Rubric" (CS-16: "Step n", the kind after it).
//   * Published work uses the reader's: "Step 3 · Code · Rubric", "Session 2 · Claude Code", "Part B · Support agent".
//   * Another person's is credited: "@kit · Resume screener".

import { kindOfNode, numberedSteps } from "@/lib/build/graph";
import { nestedNumberOf, outputChoiceLabel } from "@/lib/build/stepGroups";
import { partLabelsOf, sessionsMetaOf, storedWorkstreamsOf, toolLabel } from "@/lib/build/making";
import { REF_KIND } from "@/lib/build/postRefs";
import { workstreamLabel } from "@/lib/build/workstreams";

import type { AttachableWork } from "./attachable";
import { db, postKey, postLayerError, unique, type WorkSize } from "./types";

export interface LabelledWork extends AttachableWork {
  /** The row's name, at the left. */
  label: string;
  /** The row's context, at the right, in `--label`. */
  context: string;
  /** UX-06: another maker's @handle (without the @), for Mention instead in a reply. Null for the reader's own. */
  handle: string | null;
  /** SW-03a P4: a step's number ("2", "2.3"), and for a tile inside a step the step's ("2"); null when its place is not known. */
  number?: string | null;
  partOf?: string | null;
}

interface NodeRow {
  id: string;
  build_id: string;
  parent_id: string | null;
  type: string;
  title: string | null;
  position: number | null;
  tested: unknown;
  setup: unknown;
  step: unknown;
  session: string | null;
  /** SW-05: read so that a piece built in a session or a repository placed as setup is not counted among the numbered steps. */
  made_by?: string | null;
  usage?: unknown;
  own_step?: unknown;
}

const NODE_COLUMNS = "id, build_id, parent_id, type, title, position, tested:payload->tested, setup:payload->setup, step:payload->step, session:payload->>session, made_by:payload->>made_by, usage:payload->usage, own_step:payload->own_step";

export async function labelAttachable(works: readonly AttachableWork[]): Promise<LabelledWork[]> {
  if (works.length === 0) return [];
  const stepBuilds = unique(works.filter((work) => work.size === "step").map((work) => work.buildId));
  const makingBuilds = unique(works.filter((work) => work.size === "step" || work.size === "session" || work.size === "part").map((work) => work.buildId));
  const credited = unique(works.filter((work) => work.origin === "others").map((work) => work.makerId));

  const [nodes, making, people] = await Promise.all([
    /* SW-03a P4: the nested rows too, so a tile inside a step is named by its place in the group. */
    stepBuilds.length ? db.from("build_nodes").select(NODE_COLUMNS).in("build_id", stepBuilds).order("position", { ascending: true }).limit(400 * stepBuilds.length) : { data: [], error: null },
    makingBuilds.length ? db.from("builds").select("id, making").in("id", makingBuilds).limit(makingBuilds.length) : { data: [], error: null },
    credited.length ? db.from("profiles").select("id, username").in("id", credited).limit(credited.length) : { data: [], error: null },
  ]);
  for (const response of [nodes, making, people]) if (response.error) throw postLayerError("labelAttachable", response);

  const byBuild = new Map<string, NodeRow[]>();
  for (const row of (nodes.data ?? []) as NodeRow[]) byBuild.set(row.build_id, [...(byBuild.get(row.build_id) ?? []), row]);
  const makingOf = new Map(((making.data ?? []) as { id: string; making: unknown }[]).map((row) => [row.id, row.making]));
  const handleOf = new Map(((people.data ?? []) as { id: string; username: string | null }[]).map((row) => [row.id, row.username]));

  /* SW-03a P4: a step brings the tiles inside it, so the picker can list each step and then its tiles under it. */
  const seen = new Set(works.map((work) => `${work.buildId}|${work.nodeId}`));
  const expanded = works.flatMap((work) => {
    if (work.size !== "step" || !work.nodeId) return [work];
    const inside = (byBuild.get(work.buildId) ?? []).filter((row) => row.parent_id === work.nodeId).sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
    const tiles = inside.flatMap((row) => {
      const key = `${work.buildId}|${row.id}`;
      if (seen.has(key)) return [];
      seen.add(key);
      return [{ ...work, nodeId: row.id, title: row.title ?? "" }];
    });
    return [work, ...tiles];
  });

  return expanded.map((work) => {
    const credit = work.origin === "others" ? (handleOf.get(work.makerId) ?? null) : null;
    const named = (label: string) => (credit ? `@${credit} · ${label}` : label);
    const title = work.title.trim();
    const meta = sessionsMetaOf(makingOf.get(work.buildId));

    if (work.size === "build") return { ...work, handle: credit, label: named(title || "Untitled build"), context: "" };

    if (work.size === "part") {
      const stored = storedWorkstreamsOf(makingOf.get(work.buildId));
      const at = stored.findIndex((part) => part.key === work.partKey);
      const mark = at >= 0 ? workstreamLabel(at, partLabelsOf(makingOf.get(work.buildId))) : "Part";
      return { ...work, handle: credit, label: named(title ? `${mark} · ${title}` : mark), context: work.buildTitle };
    }

    if (work.size === "session") {
      const number = Object.keys(meta).indexOf(work.sessionKey ?? "") + 1;
      const tool = toolLabel(meta[work.sessionKey ?? ""]?.tool);
      const head = [number > 0 ? `Session ${number}` : "Session", tool].filter(Boolean).join(" · ");
      return { ...work, handle: credit, label: named(title ? `${head} · ${title}` : head), context: work.buildTitle };
    }

    // A step: its place among the build's top-level steps; a tile inside one, its place in that step's group (SW-03a P4).
    const rows = byBuild.get(work.buildId) ?? [];
    const shaped = rows.map((row) => ({ ...row, payload: { tested: row.tested, setup: row.setup, step: row.step, made_by: row.made_by, usage: row.usage, own_step: row.own_step, session: row.session } }));
    const tops = numberedSteps(shaped);
    const at = tops.findIndex((row) => row.id === work.nodeId);
    const inner = at < 0 && work.nodeId ? nestedNumberOf(rows, tops, work.nodeId) : null;
    const row = at >= 0 ? tops[at] : inner ? shaped.find((candidate) => candidate.id === work.nodeId) : undefined;
    const kindKey = row ? kindOfNode(row) : undefined;
    const kind = kindKey ? (REF_KIND[kindKey] ?? "Step") : "Step";
    const number = inner ? inner.number : at >= 0 ? String(at + 1) : null;
    const placed = { number, partOf: inner?.parent ?? null };
    if (work.origin === "draft" && !inner) {
      const session = row?.session ? Object.keys(meta).indexOf(row.session) + 1 : 0;
      const head = number === null ? "Step" : [`Step ${number}`, kind, session ? `Session ${session}` : null].filter(Boolean).join(" · ");
      return { ...work, ...placed, handle: credit, label: named(title ? `${head} · ${title}` : head), context: work.buildTitle };
    }
    const head = number === null ? "Step" : `Step ${number} · ${kind}`;
    // LC-08 (R1): a tile inside a step is named "Step 2.2 · …", indented under Step 2, so its side says the build as a step's does, not "Part of Step 2".
    return { ...work, ...placed, handle: credit, label: named(title ? `${head} · ${title}` : head), context: work.buildTitle };
  });
}

/**
 * SW-03a P4: the step rows in the picker's order: each step, then the tiles inside it, wherever the search found them. A tile whose
 * step is not listed stays where it was.
 */
export function stepsThenTiles<T extends LabelledWork>(rows: readonly T[]): T[] {
  const tiles = rows.filter((row) => row.partOf);
  const placed = new Set<T>();
  const out: T[] = [];
  for (const row of rows) {
    if (placed.has(row)) continue;
    if (row.partOf && rows.some((other) => !other.partOf && other.buildId === row.buildId && other.number === row.partOf)) continue;
    out.push(row);
    placed.add(row);
    if (row.partOf || row.number === null || row.number === undefined) continue;
    const inside = tiles.filter((tile) => tile.buildId === row.buildId && tile.partOf === row.number).sort((a, b) => Number((a.number ?? "").split(".").pop()) - Number((b.number ?? "").split(".").pop()));
    for (const tile of inside) {
      out.push(tile);
      placed.add(tile);
    }
  }
  return out;
}

/** The picker's groups, in order, each only when it has rows. */
export const ATTACH_GROUPS: readonly { origin: AttachableWork["origin"]; title: string }[] = [
  { origin: "draft", title: "Your drafts" },
  { origin: "published", title: "Your posted builds" },
  { origin: "earlier_post", title: "Your posts and replies" },
  { origin: "others", title: "Other people's" },
];

export function groupAttachable<T extends AttachableWork>(works: readonly T[]): { title: string; rows: T[] }[] {
  return ATTACH_GROUPS.flatMap((group) => {
    const rows = works.filter((work) => work.origin === group.origin);
    return rows.length ? [{ title: group.title, rows }] : [];
  });
}

/** SW-03b P1: the cache key of the attach picker's list for a user, a size and a query. */
export const attachableKey = (userId: string, size: WorkSize, query: string) => postKey("listAttachableWork", userId, size, query);

/**
 * SW-03a P4: a row's name. A step's tiles follow it, indented, as the comment's output picker lists them (`outputChoiceLabel`):
 * picking the step attaches the whole group, picking a tile attaches that tile ("Part of Step 2").
 */
export const attachRowLabel = (work: LabelledWork): string => outputChoiceLabel({ name: work.label, badge: work.number ?? "", title: null });
