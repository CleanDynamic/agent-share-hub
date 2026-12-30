/* SV-09: what the Library view draws, worked out from the data, and where the reader is (the address).

   The address holds the kind, the tab, the selected item and the open collection (`?kind=builds&tab=…&item=…&collection=…`),
   so Back and a shared link land where the reader was. Every value is read from it during render; nothing is copied
   into state (`rerender-derived-state-no-effect`). */

import { pieceAddress } from "@/lib/build/addresses";
import type { LibrarySavedItem, SavedKind } from "@/lib/library/savedItems";
import type { PieceKey } from "@/lib/social";
import type { SourceStatus } from "@/lib/library/sourceVersions";
import type { SavedBuild } from "@/lib/social";
import type { ActivityEvent } from "@/lib/feed/activity";
import { shortAgo } from "@/pages/site/home/homeModel";

/* ── the kinds ── */

export type LibraryKind = "all" | "builds" | "parts" | "sessions" | "steps" | "filter-sets" | "topics";

/** The board's order: All saved first, then each kind a reader can keep. */
export const LIBRARY_KINDS: readonly { value: LibraryKind; label: string }[] = [
  { value: "all", label: "All saved" },
  { value: "builds", label: "Builds" },
  { value: "parts", label: "Parts" },
  { value: "sessions", label: "Sessions" },
  { value: "steps", label: "Steps" },
  { value: "filter-sets", label: "Filter sets" },
  // UX-07 P4: saved topics, one more kind.
  { value: "topics", label: "Posts" },
];

/** The kinds with a source: a build is in build_saves, the rest are saved_items (SV-17). */
export const LIVE_KINDS: readonly LibraryKind[] = ["all", "builds", "parts", "sessions", "steps", "filter-sets", "topics"];

/** The saved_items kind a Library kind lists, or null for All saved (which lists them all) and Builds (build_saves). */
export function savedKindOf(kind: LibraryKind): SavedKind | null {
  switch (kind) {
    case "parts": return "part";
    case "sessions": return "session";
    case "steps": return "step";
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

/** What a saved piece is drawn from (`PieceView`): the piece, its saved copy, and the build it came from (null when it is not known). */
export interface LibraryTile {
  piece: PieceKey;
  /** The copy as it was saved. */
  saved: unknown;
  /** A saved part is a tile with its steps kept inside it: it is drawn from its copy, never read from the build. */
  fromCopy: boolean;
  badge: string;
  name: string;
  /** "Café homepage": the build it came from. */
  from: string | null;
  buildId: string | null;
  slug: string | null;
  href: string | null;
}

/** The build card a saved build is drawn as, linking to its address. */
export interface LibraryCard {
  title: string;
  outcome: string | null;
  href: string;
}

export type ChangeTag = "EDITED" | "REMOVED";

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

const TYPE_WORD: Record<SavedKind, string> = { part: "Part", session: "Session", step: "Step", request: "Request", filter_set: "Filter set", collection: "Collection", post: "Post" };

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


/** CS-13, CS-13b: what a saved step, part or session is drawn from. The copy is what was saved, so a source that is gone or edited still draws. */
export function tileOf(item: Pick<LibrarySavedItem, "kind" | "ref" | "snapshot" | "buildId">): LibraryTile | undefined {
  if (item.kind !== "step" && item.kind !== "part" && item.kind !== "session") return undefined;
  const source = asRecord(item.snapshot.source);
  const slug = text(source.buildSlug) || null;
  const ref = item.ref ?? "";
  const href = slug && item.ref ? pieceAddress(slug, { kind: item.kind === "session" ? "session" : "node", id: item.ref }) : null;
  const common = { saved: item.snapshot, from: text(source.buildTitle) || null, buildId: item.buildId ?? (text(source.buildId) || null), slug, href };
  if (item.kind === "session") return { ...common, piece: { kind: "session", key: ref }, fromCopy: false, badge: "S", name: "Session" };
  if (item.kind === "part") return { ...common, piece: { kind: "part", key: ref }, fromCopy: true, badge: "P", name: "Part" };
  return { ...common, piece: { kind: "step", id: ref }, fromCopy: false, badge: "·", name: "Step" };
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
  /** RE-12: the build being made whose panel is open. */
  making: string | null;
}

export function readAddress(params: URLSearchParams): LibraryAddress {
  const kind = params.get("kind");
  return {
    kind: LIBRARY_KINDS.some((item) => item.value === kind) ? (kind as LibraryKind) : "all",
    tab: params.get("tab") ?? "all",
    item: params.get("item"),
    collection: params.get("collection"),
    making: params.get("making"),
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
    search.delete("making");
  }
  if (next.kind !== undefined) search.delete("collection");
  set("kind", next.kind, "all");
  set("collection", next.collection);
  if (next.tab !== undefined) search.delete("item");
  set("tab", next.tab, "all");
  set("item", next.item);
  set("making", next.making);
  // One thing is selected at a time.
  if (next.item) search.delete("making");
  if (next.making) search.delete("item");
  return search;
}


/* ── the changes (SV-15; CN-09 H12: a saved piece's edits, removals and lost access, and nothing else) ── */

/** How far back the changes list looks. The Library has no "last visit" of its own, and Home's marker moves on every visit. */
export const CHANGES_WINDOW_DAYS = 14;

export const CHANGES_COPY = {
  changes: (n: number): string => `${n} ${n === 1 ? "change" : "changes"}`,
  window: `Last ${CHANGES_WINDOW_DAYS} days`,
  edited: (n: number): string => `${n} edited`,
  removed: (n: number): string => `${n} removed`,
  lines: (n: number): string => `${n} ${n === 1 ? "line" : "lines"} changed`,
  kept: "your saved copy is kept",
  /** Under the two versions: "1 line changed since you saved it on 12 Oct". */
  sinceSaved: (n: number, on: string): string => `${n > 0 ? CHANGES_COPY.lines(n) : "Edited"} since you saved it on ${on}`,
} as const;

/** How many lines two versions differ by: a line that was reworded counts once. */
export function linesChanged(diff: { saved: readonly { change?: string }[]; current: readonly { change?: string }[] }): number {
  const marked = (lines: readonly { change?: string }[]) => lines.filter((line) => line.change).length;
  return Math.max(marked(diff.saved), marked(diff.current));
}

/** "12 Oct", with the year when it is not this one. */
export function savedOn(iso: string, now: number): string {
  const at = new Date(iso);
  return at.toLocaleDateString("en-GB", { day: "numeric", month: "short", ...(at.getFullYear() === new Date(now).getFullYear() ? null : { year: "numeric" }) });
}

/** The changes to the reader's saved pieces, as the list draws them. `lines`: how many lines changed, by saved item, where it is known. */
export function libraryChanges(events: readonly ActivityEvent[], now: number, lines: ReadonlyMap<string, number> = new Map()): LibraryChange[] {
  return events.flatMap((event): LibraryChange[] => {
    if (event.role !== "saver") return [];
    if (event.kind === "edited") {
      const n = lines.get(event.item.id) ?? 0;
      return [{ id: event.id, tag: "EDITED", item: itemTitle(event.item), detail: n > 0 ? CHANGES_COPY.lines(n) : "", age: shortAgo(event.at, now) }];
    }
    // Nothing records when a source went, so a removal carries no age.
    if (event.kind === "removed") return [{ id: event.id, tag: "REMOVED", item: itemTitle(event.item), detail: CHANGES_COPY.kept, age: "" }];
    return [];
  });
}

/** The figure and meta for the list: "2 changes", "Last 14 days · 1 edited · 1 removed". */
export function changesFigure(rows: readonly LibraryChange[]): { figure: string; parts: { text: string; tone?: "evidence" | "lit" }[] } {
  const count = (tag: ChangeTag) => rows.filter((row) => row.tag === tag).length;
  const [edited, removed] = [count("EDITED"), count("REMOVED")];
  return {
    figure: CHANGES_COPY.changes(rows.length),
    parts: [{ text: CHANGES_COPY.window }, ...(edited ? [{ text: CHANGES_COPY.edited(edited) }] : []), ...(removed ? [{ text: CHANGES_COPY.removed(removed) }] : [])],
  };
}
