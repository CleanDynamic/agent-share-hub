// How the attach picker names work (UX-05 Part 4), one read each for the nodes, the sessions' `making` and the makers.
//
//   * A draft's step uses the composer's labels: "Step 4 · Prompt · Session 2 · Scorer split", "Step 3 · Code · Rubric" (CS-16: "Step n", the kind after it).
//   * Published work uses the reader's: "Step 3 · Code · Rubric", "Session 2 · Claude Code", "Part B · Support agent".
//   * Another person's is credited: "@kit · Resume screener".

import { kindOfNode, madeKindOf } from "@/lib/build/graph";
import { LIGHT_COLUMNS, lightNode, rowNumbersOf, type LightFields } from "@/lib/build/lightRows";
import { outputChoiceLabel, placeNameOf } from "@/lib/build/stepGroups";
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

interface NodeRow extends LightFields {
  id: string;
  build_id: string;
  parent_id: string | null;
  type: string;
  title: string | null;
  position: number | null;
}

const NODE_COLUMNS = `id, build_id, parent_id, type, title, position, ${LIGHT_COLUMNS}`;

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

  const numbered = new Map<string, ReturnType<typeof rowNumbersOf>>();
  const numbersOf = (buildId: string) => {
    const known = numbered.get(buildId) ?? rowNumbersOf(byBuild.get(buildId) ?? []);
    numbered.set(buildId, known);
    return known;
  };
  const numberIn = (buildId: string, id: string): string => numbersOf(buildId).get(id)?.number ?? "";

  /* SW-03a P4, TR-03: a step brings the tiles inside it, sent with it or brought back, so the picker can list each step and then its tiles under it. */
  const seen = new Set(works.map((work) => `${work.buildId}|${work.nodeId}`));
  const expanded = works.flatMap((work) => {
    if (work.size !== "step" || !work.nodeId) return [work];
    const inside = (byBuild.get(work.buildId) ?? []).filter((row) => row.parent_id === work.nodeId || row.made_by === work.nodeId).sort((a, b) => numberIn(work.buildId, a.id).localeCompare(numberIn(work.buildId, b.id), "en", { numeric: true }) || (a.position ?? 0) - (b.position ?? 0));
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
      // RP-05: its number too, so its tick in Attach work says which session it is ("Session 2 · The engine").
      return { ...work, ...(number > 0 ? { number: String(number) } : null), handle: credit, label: named(title ? `${head} · ${title}` : head), context: work.buildTitle };
    }

    // A step: its place among the build's top-level steps; a tile inside one, its place in that step's group (SW-03a P4).
    const rows = byBuild.get(work.buildId) ?? [];
    const place = work.nodeId ? (numbersOf(work.buildId).get(work.nodeId) ?? null) : null;
    const inner = place?.parent ? place : null;
    const row = place ? rows.find((candidate) => candidate.id === work.nodeId) : undefined;
    const kindKey = row ? (kindOfNode(lightNode(row)) ?? madeKindOf(row)) : undefined;
    const kind = kindKey ? (REF_KIND[kindKey] ?? "Step") : "Step";
    const number = place?.number ?? null;
    const placed = { number, partOf: inner?.parent ?? null };
    if (work.origin === "draft" && !inner) {
      const session = row?.session ? Object.keys(meta).indexOf(row.session) + 1 : 0;
      const head = number === null ? "Step" : [`Step ${number}`, kind, session ? `Session ${session}` : null].filter(Boolean).join(" · ");
      return { ...work, ...placed, handle: credit, label: named(title ? `${head} · ${title}` : head), context: work.buildTitle };
    }
    // TR-03: a piece inside a step is named by where it is, "2.1 · Code · Step 2".
    const head = number === null ? "Step" : placeNameOf(number, kind);
    // LC-08 (R1): it is listed indented under Step 2, so its side says the build as a step's does, not "Step 2" again.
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
 * picking the step attaches the whole group, picking a tile attaches that tile ("Step 2").
 */
export const attachRowLabel = (work: LabelledWork): string => outputChoiceLabel({ name: work.label, badge: work.number ?? "", title: null });
