// =============================================================================
// buildgallery — mcp: someone's collections (RE-17)
// =============================================================================
// No tool of its own: list_my_work lists them, search looks inside one, get_piece and export_reuse read an item.
//
// WHAT IS IN ONE. Builds, read as they are now, and saved pieces, which are COPIES made when they were saved
// (public.saved_items.snapshot) and come back as saved. Whether the source changed since, or is gone, is worked out by the
// rule Library uses (../_shared/library/sourceState.ts). A copy is named `saved:<its id>`, so it is never taken for the
// piece as it is now.
//
// WHOSE. Row security decides: a private collection of someone else's isn't there, and answers as one that doesn't exist.
// A saved copy is private to who saved it, so a public collection gives anyone else its builds, and counts the rest.
//
// THE ORDER is by the words, as openbuilds_search says of itself; with no words, the collection's own.
// =============================================================================

import { NODE_KINDS, type SourceState, type StampRow, statusOf } from "../_shared/library/sourceState.ts";
import { SITE_NAME, SITE_URL } from "../_shared/site.ts";
import { buildLink, contentOf, oneLine, placeLink, publicPayload } from "./published.ts";

/** The most of one collection that is read. The site adds one at a time; the biggest is tens. */
export const COLLECTION_ITEMS_MAX = 200;
const STAMPS_MAX = 5000;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const ERR_COLLECTION_REF = `That isn't a collection's id or its address on ${SITE_NAME}. openbuilds_list_my_work lists the person's own, by title. Nothing was read.`;
export const ERR_COLLECTION_NOT_READ = "No collection there can be read. It may be private, or gone. openbuilds_list_my_work lists the person's own. Nothing was read.";
export const ERR_COLLECTION_FILTERS = "Filters don't work inside a collection. Leave them out, or leave collection out to search every posted build. Nothing was read.";
export const ERR_SEARCH_NOTHING = "Pass query with words to find, or collection to list what is in one. Nothing was read.";
export const ERR_SAVED_NOT_READ = "No saved piece of the person's has that id. Call openbuilds_search with the collection to see what is in it. Nothing was read.";
export const errSavedKind = (kind: string): string =>
  `That is a saved ${kind === "filter_set" ? "set of filters" : kind}, not a piece with content. The person can open it in their Library: ${SITE_URL}/library`;

export const CHANGED_SINCE = "Changed since you saved it. This is the copy as it was saved.";
export const REMOVED_SINCE = "Its builder has removed it since, or it can't be read any more. This is the person's own copy.";
const REMOVED_BUILD = "This build has been removed, or can't be read any more.";

/** A collection's id from its id or its address: /library/collections/<id>, /library/<handle>/collections/<id> or ?collection=<id>. */
export function readCollectionRef(input: string): string | null {
  const value = input.trim();
  if (UUID.test(value)) return value.toLowerCase();
  let url: URL;
  try {
    url = new URL(value, SITE_URL);
  } catch {
    return null;
  }
  if (![new URL(SITE_URL).host, "openbuilds.ai", "www.openbuilds.ai"].includes(url.host) || !/^\/library(\/|$)/.test(url.pathname)) return null;
  const id = url.searchParams.get("collection") ?? /\/collections\/([^/]+)\/?$/.exec(url.pathname)?.[1] ?? "";
  return UUID.test(id) ? id.toLowerCase() : null;
}

export const savedRef = (id: string): string => `saved:${id}`;
export const readSavedRef = (input: string): string | null => {
  const id = /^saved:(.+)$/i.exec(input.trim())?.[1] ?? "";
  return UUID.test(id) ? id.toLowerCase() : null;
};

type Json = Record<string, unknown>;
const obj = (v: unknown): Json => (v && typeof v === "object" && !Array.isArray(v) ? v as Json : {});
const str = (v: unknown): string | null => (typeof v === "string" && v !== "" ? v : null);

export interface SavedRow { id: string; kind: string; build_id: string | null; ref: string | null; snapshot: unknown; source_version: string | null; note: string | null }
export interface BuildRow { id: string; title: string | null; outcome: string | null; slug: string | null; status: string; is_hidden: boolean | null; creator_id: string; facets: string[] | null; published_at: string | null }

/** Kinds whose copy holds something to read; the others are a way back to a place on the site. */
export const READABLE = new Set(["step", "part", "session", "request"]);

export interface SavedPiece { type: string; title: string | null; field: string; text: string; setupKind: string | null }

/** What a copy holds, in order: its own words, then everything saved inside it. */
export function savedPieces(row: Pick<SavedRow, "kind" | "snapshot">): SavedPiece[] {
  const snapshot = obj(row.snapshot);
  const out: SavedPiece[] = [];
  const add = (node: Json, top: boolean) => {
    const payload = publicPayload(str(node.type) ?? "", obj(node.payload));
    const content = Object.keys(payload).length ? contentOf(payload) : null;
    // A part or a session is what is in it; a step with nothing of its own still says so.
    if (content && (!top || row.kind !== "part" || content.field !== "payload")) {
      out.push({ type: str(node.type) ?? "step", title: str(node.title), field: content.field, text: content.text, setupKind: str(obj(payload.setup).kind) });
    }
    for (const child of Array.isArray(node.children) ? node.children : []) add(obj(child), false);
  };
  if (row.kind === "session") {
    const nodes = Array.isArray(snapshot.nodes) ? snapshot.nodes : null;
    if (nodes?.length) nodes.forEach((node) => add(obj(node), false));
    else for (const one of Array.isArray(snapshot.prompts) ? snapshot.prompts : []) if (str(obj(one).text)) out.push({ type: "prompt", title: null, field: "text", text: str(obj(one).text) as string, setupKind: null });
  } else if (row.kind === "request") {
    const text = str(snapshot.text) ?? str(snapshot.prompt) ?? str(snapshot.title);
    if (text) out.push({ type: "request", title: str(snapshot.title), field: "text", text, setupKind: null });
  } else if (READABLE.has(row.kind)) {
    add(snapshot, true);
  }
  return out;
}

/** A copy as one text: its words exactly when it is one piece, else each piece under its title, in order. */
export function savedContent(row: Pick<SavedRow, "kind" | "snapshot">): { field: string; text: string } {
  const pieces = savedPieces(row);
  if (pieces.length === 1) return { field: pieces[0].field, text: pieces[0].text };
  return { field: "pieces", text: pieces.map((p, i) => `## ${i + 1}. ${oneLine(p.title) || "Untitled"} (${p.type})\n\n${p.text}`).join("\n\n") };
}

// -----------------------------------------------------------------------------
// Words
// -----------------------------------------------------------------------------

export interface Word { said: string; kind: "word" | "quoted" | "code"; count: number }

const SMALL = new Set(["a", "an", "and", "are", "as", "at", "be", "by", "for", "from", "in", "is", "it", "my", "of", "on", "or", "that", "the", "this", "to", "with"]);

/** The words of a search as RE-11 reads them: quoted text and codes as written, the rest as words. */
export function wordsOf(query: string): Word[] {
  const out: Word[] = [];
  const seen = new Set<string>();
  const add = (said: string, kind: Word["kind"]) => {
    const key = said.toLowerCase();
    if (!key || seen.has(key) || out.length >= 30) return;
    seen.add(key);
    out.push({ said: key, kind, count: kind === "quoted" ? key.split(/\s+/).length : 1 });
  };
  const rest = query.replace(/"([^"]+)"/g, (_all, quoted: string) => { add(quoted.trim(), "quoted"); return " "; });
  for (const token of rest.split(/\s+/)) {
    const bare = token.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
    if (/[\d._/\\-]/.test(bare) && bare.length > 1) add(bare, "code");
    else for (const word of bare.split(/[^\p{L}\p{N}']+/u)) if (!SMALL.has(word.toLowerCase())) add(word, "word");
  }
  return out;
}

/** A word without its ending, so "letters" finds "letter" and "posting" finds "posted". Never shorter than three. */
const stem = (word: string): string => {
  const cut = word.replace(/(ies|ing|ed|es|s|y|e)$/, "");
  return cut.length >= 3 ? cut : word;
};

const holds = (text: string, word: Word): boolean => {
  const all = text.toLowerCase();
  if (word.kind !== "word") return all.includes(word.said);
  const root = stem(word.said);
  return all.split(/[^\p{L}\p{N}']+/u).some((one) => one === word.said || stem(one) === root);
};

const count = (text: string, words: readonly Word[]): number => words.reduce((n, w) => n + (holds(text, w) ? w.count : 0), 0);

// -----------------------------------------------------------------------------
// The items
// -----------------------------------------------------------------------------

export interface CollectionItem {
  kind: "build" | "piece";
  /** `saved:<id>` for a copy, null for a build. */
  piece_id: string | null;
  piece_type: string | null;
  title: string | null;
  build_id: string;
  build_title: string;
  creator_id: string | null;
  creator_handle: string | null;
  link: string;
  posted_at: string | null;
  licence_status: string;
  state: SourceState;
  /** What the person wrote about it when they saved it. */
  note: string | null;
  /** Head words, then everything. */
  words: { head: string; note: string; body: string };
}

const licenceOf = (facets: string[] | null): string => {
  // public.build_licence_status, word for word.
  const has = (key: string) => (facets ?? []).includes(`reuse-terms:${key}`);
  return has("permission-required") ? "restricted" : has("different-terms-for-different-parts") ? "mixed" : has("reuse-terms-stated") ? "explicit" : "not_recorded";
};

const shown = (build: BuildRow | undefined, viewer: string): build is BuildRow =>
  build !== undefined && (build.creator_id === viewer || (build.status !== "draft" && build.is_hidden !== true));

export const itemOfBuild = (id: string, build: BuildRow | undefined, viewer: string): CollectionItem => {
  const there = shown(build, viewer);
  return {
    kind: "build", piece_id: null, piece_type: null, title: there ? build.title : null, build_id: id, build_title: there ? build.title ?? "" : "", creator_id: there ? build.creator_id : null, creator_handle: null,
    link: there && build.slug ? buildLink(build.slug) : `${SITE_URL}/library`, posted_at: there ? build.published_at : null, licence_status: there ? licenceOf(build.facets) : "not_recorded",
    state: there ? "same" : "removed", note: null, words: { head: there ? build.title ?? "" : "", note: "", body: there ? build.outcome ?? "" : "" },
  };
};

export const itemOfSaved = (row: SavedRow, build: BuildRow | undefined, stamps: { rows: readonly StampRow[]; complete: boolean }, viewer: string): CollectionItem => {
  const snapshot = obj(row.snapshot);
  const source = obj(snapshot.source);
  const there = shown(build, viewer);
  const state = row.build_id && !there ? "removed" : statusOf({ kind: row.kind, ref: row.ref, buildId: row.build_id, sourceVersion: row.source_version, snapshot }, stamps.rows.filter((s) => s.build_id === row.build_id), stamps.complete).state;
  const slug = (there ? build.slug : null) ?? null;
  const pieces = savedPieces(row);
  return {
    kind: "piece", piece_id: savedRef(row.id), piece_type: row.kind, title: str(snapshot.title), build_id: row.build_id ?? str(source.buildId) ?? "", build_title: (there ? build.title : null) ?? str(source.buildTitle) ?? "",
    creator_id: str(source.makerId) ?? (there ? build.creator_id : null), creator_handle: null,
    link: slug && state !== "removed" ? (row.ref && NODE_KINDS.has(row.kind) ? placeLink(slug, { kind: row.kind === "session" ? "session" : "node", key: row.ref }) : buildLink(slug)) : `${SITE_URL}/library`,
    posted_at: there ? build.published_at : null, licence_status: there ? licenceOf(build.facets) : "not_recorded", state, note: row.note,
    words: { head: str(snapshot.title) ?? "", note: [str(snapshot.note), row.note].filter(Boolean).join("\n"), body: pieces.map((p) => [p.title, p.text].filter(Boolean).join("\n")).join("\n\n") },
  };
};

export interface FoundItem { item: CollectionItem; held: number; asked: number; exact: string[]; place: string }

/** What in a collection holds the words, closest first. With no words, all of it in its own order. */
export function findIn(items: readonly CollectionItem[], query: string | undefined, kinds: readonly string[]): FoundItem[] {
  const wanted = items.filter((item) => kinds.includes(item.kind));
  const words = wordsOf(query ?? "");
  const asked = words.reduce((n, w) => n + w.count, 0);
  if (!query?.trim()) return wanted.map((item) => ({ item, held: 0, asked: 0, exact: [], place: "" }));
  return wanted
    .map((item) => {
      const { head, note, body } = item.words;
      const all = `${head}\n${note}\n${body}`;
      const place = count(head, words) ? "title" : count(body, words) ? (item.kind === "build" ? "description" : "content") : "note";
      return { item, held: count(all, words), asked, exact: words.filter((w) => w.kind !== "word" && holds(all, w)).map((w) => w.kind), place, top: count(head, words) };
    })
    .filter((one) => one.held > 0)
    .sort((a, b) => b.held - a.held || b.top - a.top)
    .map(({ top: _top, ...one }) => one);
}

/** At most 240 characters around the first word found, or the start. */
export function excerptOf(item: CollectionItem, query: string | undefined): string {
  const text = [item.words.body, item.words.note].filter(Boolean).join("\n") || item.words.head;
  const at = wordsOf(query ?? "").reduce((best, w) => {
    const i = text.toLowerCase().indexOf(w.kind === "word" ? stem(w.said) : w.said);
    return i >= 0 && (best < 0 || i < best) ? i : best;
  }, -1);
  const from = Math.max(0, at - 60);
  return `${from ? "…" : ""}${text.slice(from, from + 238)}${from + 238 < text.length ? "…" : ""}`;
}

export const stateLine = (item: CollectionItem): string | null =>
  item.state === "edited" ? "Changed since you saved it." : item.state === "removed" ? (item.kind === "build" ? REMOVED_BUILD : "Removed by its builder since. The saved copy can still be read.") : null;

// -----------------------------------------------------------------------------
// Reads
// -----------------------------------------------------------------------------

type Query = PromiseLike<{ data: unknown; error: unknown; count?: number | null }> & Record<string, (...a: unknown[]) => Query>;
export type Table = (name: string) => Query;

export interface CollectionRead { id: string; title: string; mine: boolean; public: boolean; items: CollectionItem[]; not_readable: number; cut: boolean }

const must = async (q: Query): Promise<unknown[]> => {
  const { data, error } = await q;
  if (error) throw error;
  return Array.isArray(data) ? data : [];
};

const BUILD_COLUMNS = "id, title, outcome, slug, status, is_hidden, creator_id, facets, published_at";
const SAVED_COLUMNS = "id, kind, build_id, ref, snapshot, source_version, note";
const STAMP_COLUMNS = "id, build_id, parent_id, type, updated_at, session:payload->>session, import_session:source_ref->>import_session_id";

/** Whose it is, or null when this person can't read it. Asked before anything in it is. */
export async function collectionHead(table: Table, viewer: string, id: string): Promise<{ id: string; title: string; mine: boolean; public: boolean } | null> {
  const [row] = await must(table("collections").select("id, owner_id, title, is_public").eq("id", id).limit(1)) as Array<{ id: string; owner_id: string; title: string; is_public: boolean }>;
  // Row security lets an administrator read every collection on the site. Their connected tool does not get to.
  if (!row || (row.owner_id !== viewer && row.is_public !== true)) return null;
  return { id: row.id, title: row.title, mine: row.owner_id === viewer, public: row.is_public };
}

async function sourcesOf(table: Table, buildIds: string[], withStamps: string[]): Promise<{ builds: Map<string, BuildRow>; stamps: { rows: StampRow[]; complete: boolean } }> {
  const ids = [...new Set(buildIds)];
  const [builds, rows] = await Promise.all([
    ids.length ? must(table("builds").select(BUILD_COLUMNS).in("id", ids).limit(ids.length)) : [],
    withStamps.length ? must(table("build_nodes").select(STAMP_COLUMNS).in("build_id", [...new Set(withStamps)]).limit(STAMPS_MAX)) : [],
  ]);
  return { builds: new Map((builds as BuildRow[]).map((b) => [b.id, b])), stamps: { rows: rows as StampRow[], complete: rows.length < STAMPS_MAX } };
}

/** What is in a collection, in its own order. */
export async function readCollection(table: Table, viewer: string, head: { id: string; title: string; mine: boolean; public: boolean }): Promise<CollectionRead> {
  const rows = await must(table("collection_items").select("id, item_kind, build_id, saved_item_id, position").eq("collection_id", head.id).order("position", { ascending: true }).limit(COLLECTION_ITEMS_MAX + 1)) as Array<{ build_id: string | null; saved_item_id: string | null }>;
  const cut = rows.length > COLLECTION_ITEMS_MAX;
  const kept = rows.slice(0, COLLECTION_ITEMS_MAX);
  const savedIds = head.mine ? kept.flatMap((r) => (r.saved_item_id ? [r.saved_item_id] : [])) : [];
  const saved = new Map((savedIds.length ? await must(table("saved_items").select(SAVED_COLUMNS).eq("user_id", viewer).in("id", savedIds).limit(savedIds.length)) as SavedRow[] : []).map((s) => [s.id, s]));
  const savedBuilds = [...saved.values()].flatMap((s) => (s.build_id ? [s.build_id] : []));
  const { builds, stamps } = await sourcesOf(table, [...kept.flatMap((r) => (r.build_id ? [r.build_id] : [])), ...savedBuilds], savedBuilds);
  const items: CollectionItem[] = [];
  let hidden = 0;
  for (const row of kept) {
    const copy = row.saved_item_id ? saved.get(row.saved_item_id) : undefined;
    if (copy) items.push(itemOfSaved(copy, copy.build_id ? builds.get(copy.build_id) : undefined, stamps, viewer));
    else if (!row.saved_item_id && row.build_id && (head.mine || shown(builds.get(row.build_id), viewer))) items.push(itemOfBuild(row.build_id, builds.get(row.build_id), viewer));
    else hidden += 1;
  }
  return { ...head, items, not_readable: hidden, cut };
}

/** One saved copy of the person's own, with what became of its source; null when they have none with that id. */
export async function readSaved(table: Table, viewer: string, id: string): Promise<{ row: SavedRow; item: CollectionItem } | null> {
  const [row] = await must(table("saved_items").select(SAVED_COLUMNS).eq("user_id", viewer).eq("id", id).limit(1)) as SavedRow[];
  if (!row) return null;
  const { builds, stamps } = await sourcesOf(table, row.build_id ? [row.build_id] : [], row.build_id ? [row.build_id] : []);
  return { row, item: itemOfSaved(row, row.build_id ? builds.get(row.build_id) : undefined, stamps, viewer) };
}
