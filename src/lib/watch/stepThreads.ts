/* CN-05 H4: the step threads a reader wrote in, with what is new in each, for Home's Your threads.

   A step's thread is the comments on that step and the replies under them. A reply carries only the comment it answers (`parent_id`),
   so its step is its comment's. The read point is CN-00's (`thread_reads`), under the step's address: until that migration is applied
   nothing can be called unseen, and this answers null.

   The reads, in order: the reader's comments; the comments their replies answer; then every comment on those steps' builds with the
   builds' and the steps' names, together. Ids, authors and times only, never the words. */

import { pieceAddress } from "@/lib/build/addresses";
import { currentUserId, db, socialError } from "@/lib/social/types";

import { readThreadReads, threadReadsLive } from "./threadReads";

/** The most of the reader's comments looked at, and the most comments read back on their builds. */
const MINE_MAX = 200;
const COMMENTS_MAX = 1000;

export interface StepThreadRow {
  id: string;
  build_id: string;
  node_id: string | null;
  parent_id: string | null;
  author_id: string | null;
  created_at: string;
  is_hidden?: boolean | null;
}

export interface StepThread {
  /** The thread's address, and the key its read point is kept under. */
  address: string;
  buildId: string;
  build: string;
  step: string;
  slug: string;
  /** Unseen comments by others: always at least one. */
  unseen: number;
  /** The first of them, where the row opens. */
  firstUnseen: string;
  /** When the newest of them was written. */
  at: string;
}

const stepKey = (buildId: string, nodeId: string): string => `${buildId}|${nodeId}`;

/** PURE: the threads the reader wrote in that hold comments they have not seen. `reads` is by address. */
export function stepThreadsOf(
  rows: readonly StepThreadRow[],
  names: { builds: ReadonlyMap<string, { slug: string; title: string }>; steps: ReadonlyMap<string, string> },
  reads: ReadonlyMap<string, string>,
  me: string,
): StepThread[] {
  const byId = new Map(rows.map((row) => [row.id, row]));
  const threads = new Map<string, StepThreadRow[]>();
  for (const row of rows) {
    const node = row.node_id ?? (row.parent_id ? byId.get(row.parent_id)?.node_id : null);
    if (!node) continue;
    const key = stepKey(row.build_id, node);
    threads.set(key, [...(threads.get(key) ?? []), row]);
  }
  return [...threads].flatMap(([key, held]): StepThread[] => {
    const own = held.filter((row) => row.author_id === me).map((row) => Date.parse(row.created_at));
    if (own.length === 0) return [];
    const [buildId, nodeId] = key.split("|");
    const build = names.builds.get(buildId);
    const address = pieceAddress(build?.slug, { kind: "node", id: nodeId });
    if (!build || !address) return [];
    // With no read point yet, what was there when the reader last wrote was on the page as they wrote.
    const read = reads.get(address);
    const since = read ? Date.parse(read) : Math.max(...own);
    const fresh = held.filter((row) => row.author_id !== me && !row.is_hidden && Date.parse(row.created_at) > since).sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
    if (fresh.length === 0) return [];
    return [{ address, buildId, build: build.title, step: names.steps.get(nodeId) ?? "A step", slug: build.slug, unseen: fresh.length, firstUnseen: fresh[0].id, at: fresh[fresh.length - 1].created_at }];
  });
}

const COLUMNS = "id, build_id, node_id, parent_id, author_id, created_at, is_hidden";

/** The reader's step threads with something new in them. Null while the read points cannot be known (signed out, or before CN-00). */
export async function listStepThreads(): Promise<StepThread[] | null> {
  if (threadReadsLive() === false) return null;
  const me = await currentUserId();
  if (!me) return null;

  const mine = await db.from("build_comments").select(COLUMNS).eq("author_id", me).order("created_at", { ascending: false }).limit(MINE_MAX);
  if (mine.error) throw socialError("listStepThreads", mine);
  const own = (mine.data ?? []) as StepThreadRow[];

  const answered = [...new Set(own.flatMap((row) => (!row.node_id && row.parent_id ? [row.parent_id] : [])))];
  const parents = answered.length ? await db.from("build_comments").select("id, node_id").in("id", answered).limit(answered.length) : { data: [], error: null };
  if (parents.error) throw socialError("listStepThreads", parents);
  const nodeOf = new Map(((parents.data ?? []) as { id: string; node_id: string | null }[]).map((row) => [row.id, row.node_id]));

  /** Each step's build. */
  const steps = new Map<string, string>();
  for (const row of own) {
    const node = row.node_id ?? (row.parent_id ? nodeOf.get(row.parent_id) : null);
    if (node) steps.set(node, row.build_id);
  }
  const builds = [...new Set(steps.values())];
  if (steps.size === 0) {
    // Nothing to ask the read points about, so ask whether they are there at all with no thread of the reader's.
    await readThreadReads(["/b2/none"]);
    return threadReadsLive() === true ? [] : null;
  }

  const [comments, buildRows, stepRows] = await Promise.all([
    db.from("build_comments").select(COLUMNS).in("build_id", builds).order("created_at", { ascending: false }).limit(COMMENTS_MAX),
    db.from("builds").select("id, slug, title").in("id", builds).in("status", ["published", "gallery"]).limit(builds.length),
    db.from("build_nodes").select("id, title").in("id", [...steps.keys()]).limit(steps.size),
  ]);
  for (const response of [comments, buildRows, stepRows]) if (response.error) throw socialError("listStepThreads", response);

  const names = {
    builds: new Map(((buildRows.data ?? []) as { id: string; slug: string; title: string | null }[]).map((row) => [row.id, { slug: row.slug, title: row.title?.trim() || "Untitled build" }])),
    steps: new Map(((stepRows.data ?? []) as { id: string; title: string | null }[]).flatMap((row) => (row.title?.trim() ? [[row.id, row.title.trim()] as const] : []))),
  };
  const addresses = [...steps].flatMap(([node, build]) => {
    const address = pieceAddress(names.builds.get(build)?.slug, { kind: "node", id: node });
    return address ? [address] : [];
  });
  const reads = await readThreadReads(addresses.length ? addresses : ["/b2/none"]);
  if (threadReadsLive() !== true) return null;
  return stepThreadsOf((comments.data ?? []) as StepThreadRow[], names, reads, me);
}
