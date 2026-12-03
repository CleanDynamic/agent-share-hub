/* SV-09: what the Library view draws, worked out from the data, and where the reader is (the address).

   The address holds the kind, the tab, the selected item and the open collection (`?kind=builds&tab=…&item=…&collection=…`),
   so Back and a shared link land where the reader was. Every value is read from it during render; nothing is copied
   into state (`rerender-derived-state-no-effect`). */

import { pieceAddress } from "@/lib/build/addresses";
import type { LibrarySavedItem, SavedKind } from "@/lib/library/savedItems";
import type { PieceSnapshot } from "@/lib/social";
import type { SourceStatus } from "@/lib/library/sourceVersions";
import type { SavedBuild } from "@/lib/social";
import type { ActivityEvent } from "@/lib/feed/activity";
import { shortAgo } from "@/pages/site/home/homeModel";

/* ── the kinds ── */

export type LibraryKind = "all" | "builds" | "parts" | "sessions" | "steps" | "requests" | "filter-sets" | "topics";

/** The board's order: All saved first, then each kind a reader can keep. */
export const LIBRARY_KINDS: readonly { value: LibraryKind; label: string }[] = [
  { value: "all", label: "All saved" },
  { value: "builds", label: "Builds" },
  { value: "parts", label: "Parts" },
  { value: "sessions", label: "Sessions" },
  { value: "steps", label: "Steps" },
  { value: "requests", label: "Requests" },
  { value: "filter-sets", label: "Filter sets" },
  // UX-07 P4: saved topics, one more kind.
  { value: "topics", label: "Topics" },
];

/** The kinds with a source: a build is in build_saves, the rest are saved_items (SV-17). */
export const LIVE_KINDS: readonly LibraryKind[] = ["all", "builds", "parts", "sessions", "steps", "requests", "filter-sets", "topics"];

/** The saved_items kind a Library kind lists, or null for All saved (which lists them all) and Builds (build_saves). */
export function savedKindOf(kind: LibraryKind): SavedKind | null {
  switch (kind) {
    case "parts": return "part";
    case "sessions": return "session";
    case "steps": return "step";
    case "requests": return "request";
    case "filter-sets": return "filter_set";
    case "topics": return "post";
    default: return null;
  }
}

/** Whether a Library kind reads saved_items at all: every kind but Builds. */
export const readsSavedItems = (kind: LibraryKind): boolean => kind !== "builds";

/** Each kind's own tabs (the board draws Steps: Steps, Changed, Removed). */
export function kindTabs(kind: LibraryKind): { value: string; label: string }[] {
  const label = kind === "all" ? "All saved" : (LIBRARY_KINDS.find((item) => item.value === kind)?.label ?? "Saved");
  return [
    { value: "all", label },
    { value: "changed", label: "Changed" },
    { value: "removed", label: "Removed" },
  ];
}

/* ── the rows ── */

export type ItemState = "same" | "edited" | "removed";

/** CS-13: a saved piece whose source is gone says so in these words, and the snapshot is still shown. */
export const STATE_WORD: Record<ItemState, string> = { same: "Same", edited: "Edited", removed: "No longer in the build" };

export interface LibraryRow {
  id: string;
  title: string;
  /** The line under the title: "Step 7 · Call notes · @maya", or a build's outcome. */
  detail?: string | null;
  /** "Prompt", "Agent", a build's shape. */
  type: string;
  state: ItemState;
  /** Builds it is used in (SV-17). Absent: the column is not drawn. */
  usedIn?: number;
  /** "today", "yesterday", "3d ago", "1w ago", "1mo ago". */
  lastUsed: string;
  /** CS-13: a saved step, part or session, drawn as the shared tile from the snapshot it kept. Absent for the other kinds. */
  tile?: LibraryTile;
  /** CS-13: a saved build, drawn as the build card. */
  card?: LibraryCard;
}

/** The tile a saved piece is drawn as, and the address of the piece it came from (null when the build is not known). */
export interface LibraryTile {
  snapshot: PieceSnapshot;
  badge: string;
  name: string;
  /** "Café homepage": the build it came from, for the link under the tile. */
  from: string | null;
  href: string | null;
}

/** The build card a saved build is drawn as, linking to its address. */
export interface LibraryCard {
  title: string;
  outcome: string | null;
  href: string;
}

export type ChangeTag = "EDITED" | "REMOVED" | "REBUILD";

export interface LibraryChange {
  id: string;
  tag: ChangeTag;
  item: string;
  detail: string;
  age: string;
}

export interface CollectionEntry {
  id: string;
  name: string;
  /** "Public", "Private", "Public · @kit", "Filter set". */
  meta: string;
  count: number;
}

const DAY = 86_400_000;

/** The board's ages: today, yesterday, 3d ago, 1w ago, 2w ago, 1mo ago, 1y ago. */
export function ageWords(iso: string, now: number): string {
  const at = Date.parse(iso);
  if (!Number.isFinite(at)) return "";
  const days = Math.max(0, Math.floor((now - at) / DAY));
  if (days === 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 7) return `${days}d ago`;
  if (days < 30) return `${Math.floor(days / 7)}w ago`;
  if (days < 365) return `${Math.floor(days / 30)}mo ago`;
  return `${Math.floor(days / 365)}y ago`;
}

const capital = (word: string) => (word ? word[0].toUpperCase() + word.slice(1) : word);

/** A saved build as a table row: its shape as Type, Same or Stale, last used when it was saved. */
export function savedBuildRow({ savedAt, build }: SavedBuild, now: number, edited = false): LibraryRow {
  return {
    id: build.id,
    title: build.title?.trim() || "Untitled build",
    detail: build.outcome?.trim() || null,
    type: capital(build.shape ?? "other"),
    card: { title: build.title?.trim() || "Untitled build", outcome: build.outcome?.trim() || null, href: `/b2/${build.slug}` },
    /* CS-13: a saved build whose steps changed after it was saved says so. */
    state: edited ? "edited" : "same",
    lastUsed: ageWords(savedAt, now),
  };
}

/* ── saved items (SV-17) ── */

const asRecord = (value: unknown): Record<string, unknown> => (value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {});
const text = (value: unknown): string => (typeof value === "string" ? value.trim() : "");

/** The words a saved item is called by: its title, else the first of its text. */
export function itemTitle(item: Pick<LibrarySavedItem, "kind" | "snapshot">): string {
  const snap = item.snapshot;
  const prompts = Array.isArray(snap.prompts) ? (snap.prompts as { text?: unknown }[]) : [];
  const gap = asRecord(snap.gap);
  const first = text(prompts[0]?.text) || text(asRecord(snap.payload).text) || text(asRecord(snap.payload).instructions);
  const own = text(snap.title) || text(snap.name) || text(gap.title);
  const words = (first || (item.kind === "request" ? "Request" : "Untitled")).split(/\s+/).slice(0, 8).join(" ");
  return own || words;
}

const TYPE_WORD: Record<SavedKind, string> = { part: "Part", session: "Session", step: "Step", request: "Request", filter_set: "Filter set", collection: "Collection", post: "Topic" };

/** The row's Type: a step or part by its tile type ("Prompt", "Agent"), the rest by their kind. */
export function itemType(item: LibrarySavedItem): string {
  const tile = text(item.snapshot.type);
  return (item.kind === "step" || item.kind === "part") && tile ? capital(tile.replace(/_/g, " ")) : TYPE_WORD[item.kind];
}

/** The line under the title: where it came from, in the board's order (the build, then what the session was run on). */
export function itemDetail(item: LibrarySavedItem): string | null {
  const snap = item.snapshot;
  const source = asRecord(snap.source);
  const prompts = Array.isArray(snap.prompts) ? snap.prompts.length : 0;
  const parts =
    item.kind === "session"
      ? [text(source.tool), text(snap.model), prompts ? countWords(prompts, "prompt") : "", text(source.buildTitle)]
      : item.kind === "filter_set"
        ? [text(snap.query)]
        : [text(source.buildTitle)];
  return parts.filter(Boolean).join(" · ") || null;
}

/** A saved item as a table row. Used in is the count of builds with a tile from it and (UX-09 P4) of topics that attach a saved step;
    absent for kinds that are not put in a build. */
export function savedItemRow(item: LibrarySavedItem, usedIn: ReadonlyMap<string, number>, now: number, sources: ReadonlyMap<string, SourceStatus> = new Map()): LibraryRow {
  const counted = item.kind === "part" || item.kind === "step" || item.kind === "session";
  return {
    id: item.id,
    title: itemTitle(item),
    detail: itemDetail(item),
    type: itemType(item),
    state: sources.get(item.id)?.state ?? "same",
    ...(counted ? { usedIn: usedIn.get(item.id) ?? 0 } : null),
    lastUsed: ageWords(item.lastUsedAt, now),
    ...(tileOf(item) ? { tile: tileOf(item) } : null),
  };
}

const methodText = (payload: Record<string, unknown>): string => text(payload.text) || text(payload.instructions) || text(payload.system_prompt);

/** CS-13: a saved step, part or session as the shared tile, from its snapshot: the key text, the model and the tool, or the steps
    a part or session holds. The snapshot is what was saved, so a source that is gone or edited still draws. */
export function tileOf(item: Pick<LibrarySavedItem, "kind" | "ref" | "snapshot">): LibraryTile | undefined {
  if (item.kind !== "step" && item.kind !== "part" && item.kind !== "session") return undefined;
  const snap = item.snapshot;
  const source = asRecord(snap.source);
  const slug = text(source.buildSlug);
  const href = slug && item.ref ? pieceAddress(slug, { kind: item.kind === "session" ? "session" : "node", id: item.ref }) : null;
  const from = text(source.buildTitle) || null;
  const payload = asRecord(snap.payload);
  const model = text(item.kind === "session" ? snap.model : payload.model) || null;
  const tool = text(payload.tool) || text(source.tool) || null;
  if (item.kind === "session") {
    const prompts = Array.isArray(snap.prompts) ? (snap.prompts as { text?: unknown }[]) : [];
    const steps = prompts.map((prompt, at) => ({ number: String(at + 1), title: text(prompt.text).split(/\s+/).slice(0, 8).join(" ") || "Prompt" }));
    return { snapshot: { type: "session", title: text(snap.title) || null, payload: { model, tool }, steps }, badge: "S", name: "Session", from, href };
  }
  if (item.kind === "part") {
    const children = Array.isArray(snap.children) ? (snap.children as { title?: unknown; type?: unknown }[]) : [];
    const steps = children.map((child, at) => ({ number: String(at + 1), title: text(child.title) || text(child.type) || "Step" }));
    return { snapshot: { type: text(snap.type) || "part", title: text(snap.title) || null, payload: { text: methodText(payload), model, tool }, ...(steps.length > 0 ? { steps } : null) }, badge: "P", name: "Part", from, href };
  }
  return { snapshot: { type: text(snap.type) || "prompt", title: text(snap.title) || null, payload: { text: methodText(payload), model, tool } }, badge: "·", name: "Step", from, href };
}

/** What Copy puts on the clipboard for a saved item: its text, with a prompt per line for a session. */
export function itemCopyText(item: LibrarySavedItem): string {
  const snap = item.snapshot;
  if (Array.isArray(snap.prompts)) return (snap.prompts as { text?: unknown }[]).map((prompt) => text(prompt.text)).filter(Boolean).join("\n\n");
  const payload = asRecord(snap.payload);
  return text(payload.text) || text(payload.instructions) || text(snap.query) || itemTitle(item);
}

/** "Saved by 14 people", or nothing when nobody else has kept it. */
export const savedByWords = (count: number | undefined): string | null => (count && count > 0 ? `saved by ${count} ${count === 1 ? "person" : "people"}` : null);

/** "Public" or "Private": a reader's own collection. */
export const privacyWord = (isPrivate: boolean) => (isPrivate ? "Private" : "Public");

export const countWords = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** UX-09 P4: the detail's Used in: "3 builds", and the topics that attach a saved step after it: "3 builds · 1 topic". */
export function usedInWords(use: { builds: number; topics: number } | undefined): string {
  const builds = countWords(use?.builds ?? 0, "build");
  return use?.topics ? `${builds} · ${countWords(use.topics, "topic")}` : builds;
}

/* ── the address ── */

export interface LibraryAddress {
  kind: LibraryKind;
  tab: string;
  item: string | null;
  collection: string | null;
}

export function readAddress(params: URLSearchParams): LibraryAddress {
  const kind = params.get("kind");
  return {
    kind: LIBRARY_KINDS.some((item) => item.value === kind) ? (kind as LibraryKind) : "all",
    tab: params.get("tab") ?? "all",
    item: params.get("item"),
    collection: params.get("collection"),
  };
}

/** The search for a new place. A new kind or collection starts on its first tab with nothing chosen. */
export function addressSearch(params: URLSearchParams, next: Partial<LibraryAddress>): URLSearchParams {
  const search = new URLSearchParams(params);
  const set = (key: string, value: string | null | undefined, fallback?: string) => {
    if (value === undefined) return;
    if (value === null || value === fallback) search.delete(key);
    else search.set(key, value);
  };
  if (next.kind !== undefined || next.collection !== undefined) {
    search.delete("tab");
    search.delete("item");
  }
  if (next.kind !== undefined) search.delete("collection");
  set("kind", next.kind, "all");
  set("collection", next.collection);
  if (next.tab !== undefined) search.delete("item");
  set("tab", next.tab, "all");
  set("item", next.item);
  return search;
}


/* ── the changes (SV-15) ── */

/** How far back the changes list looks. The Library has no "last visit" of its own, and Home's marker moves on every visit. */
export const CHANGES_WINDOW_DAYS = 14;

const handleOf = (person: { handle: string | null; name: string }) => (person.handle ? `@${person.handle}` : person.name);

/** The changes on the reader's SAVED builds, as the list draws them. Builds they made are Home's and Builds' to report. */
export function libraryChanges(events: readonly ActivityEvent[], now: number): LibraryChange[] {
  return events
    /* Run-based events (a run, a stale build) are not drawn: the Library reports what happened to what was saved. */
    .filter((event) => event.role === "saver" && event.kind !== "run" && event.kind !== "stale")
    .map((event): LibraryChange => {
      const age = shortAgo(event.at, now);
      switch (event.kind) {
        case "rebuild":
          return { id: event.id, tag: "REBUILD", item: event.buildTitle, detail: `rebuilt by ${handleOf(event.rebuilder)}`, age };
        case "edited":
          return { id: event.id, tag: "EDITED", item: itemTitle(event.item), detail: "its source was edited after you saved it", age };
        case "removed":
          return { id: event.id, tag: "REMOVED", item: itemTitle(event.item), detail: "its source is gone; your saved copy still works", age };
      }
    });
}

/** The figure and meta for the list: "3 changes", "1 rebuilt". */
export function changesFigure(rows: readonly LibraryChange[]): { figure: string; parts: { text: string; tone?: "evidence" | "lit" }[] } {
  const count = (tag: ChangeTag) => rows.filter((row) => row.tag === tag).length;
  const parts: { text: string; tone?: "evidence" | "lit" }[] = [];
  if (count("REBUILD")) parts.push({ text: `${count("REBUILD")} rebuilt` });
  return { figure: `${rows.length} ${rows.length === 1 ? "change" : "changes"}`, parts: [{ text: `Last ${CHANGES_WINDOW_DAYS} days` }, ...parts] };
}
