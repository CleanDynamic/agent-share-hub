/**
 * SW-03 P2: a step's snapshot carries its group, and a snapshot is compared with the live group tile by tile.
 *
 * A snapshot of a step (a comment's quote or suggestion, a post's attachment of a draft, a Library item) is the instruction, with
 * the tiles sent with it as its `children`, in order, each with its role and its place in the group (`role`, `at`, `number`), inside
 * the existing `snapshot` jsonb: no migration. `copyOf` (`components/build/savedPiece.ts`) already reads `children`, so the same
 * List draws the group from the copy. Outputs are referenced (`outputs`: id, number, name), never copied. A group that would pass
 * the size limit keeps the instruction and counts the rest (`more`: how many attached tiles were left out).
 *
 * A snapshot made before SW-02 has no roles: it is one tile, compared with the instruction only, so the tiles SW-02's grouping put
 * with it are never changes. Pure.
 */

import type { PieceSnapshot } from "@/lib/social/work";

import type { GroupRole } from "./stepGroups";

/** The key text, the model and the tool: what a tile shows and a suggestion edits (`PieceSnapshot.payload`). */
export type SnapPayload = PieceSnapshot["payload"];

/** One tile of a group, as a snapshot keeps it. */
export interface GroupTileSnap {
  id: string;
  type: string;
  title: string | null;
  note?: string | null;
  payload: SnapPayload;
  role: GroupRole;
  /** Its place in the group: 1 for the instruction, 2 and on for the rest. */
  at: number;
  /** "2.3": the number the page showed it by when the snapshot was made. */
  number: string;
}

/** An output a group snapshot names but does not copy. */
export interface GroupOutputRef {
  id: string;
  number: string;
  name: string;
}

/** The group fields a step snapshot carries beside `PieceSnapshot`'s own. */
export interface GroupFields {
  role?: "instruction";
  at?: 1;
  /** The instruction's own number ("2"), so a change line names tiles by the snapshot's numbers. */
  number?: string;
  children?: GroupTileSnap[];
  outputs?: GroupOutputRef[];
  /** How many tiles sent with it were left out to keep the snapshot under the limit. */
  more?: number;
  /** VW-02: the snapshot kept no title at all (`readSnapshot`), so a field it does not hold is not known, rather than empty. */
  thin?: true;
}

export type GroupSnapshot = PieceSnapshot & GroupFields;

/** The most the tiles of one snapshot may weigh, as Library keeps a piece's nodes (`NODES_MAX_BYTES`). */
export const GROUP_NODES_MAX_BYTES = 120_000;

const bytes = (value: unknown): number => new TextEncoder().encode(JSON.stringify(value)).length;

export const GROUP_SNAPSHOT_COPY = {
  edited: (number: string) => `Step ${number} edited`,
  moved: (number: string) => `Step ${number} moved`,
  takenOut: (number: string) => `Step ${number} taken out`,
  added: (n: number) => `${n} ${n === 1 ? "tile" : "tiles"} added`,
} as const;

/**
 * The snapshot of a step as a group: the instruction's own snapshot, the tiles sent with it as `children` and the outputs named.
 * Over `limit`, the tiles are left out and counted. A group of one is the instruction's snapshot as before, with its role.
 */
export function groupSnapshotOf(head: PieceSnapshot, number: string, sent: readonly Omit<GroupTileSnap, "role" | "at">[], outputs: readonly GroupOutputRef[] = [], limit = GROUP_NODES_MAX_BYTES): GroupSnapshot {
  const children: GroupTileSnap[] = sent.map((tile, i) => ({ ...tile, role: "sent", at: i + 2 }));
  const fits = bytes(children) <= limit;
  return {
    ...head,
    role: "instruction",
    at: 1,
    number,
    ...(children.length > 0 && fits ? { children } : null),
    ...(children.length > 0 && !fits ? { more: children.length } : null),
    ...(outputs.length > 0 ? { outputs: [...outputs] } : null),
  };
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const str = (value: unknown): string | null => (typeof value === "string" ? value : null);

const payloadOf = (value: unknown): SnapPayload => {
  const raw = isRecord(value) ? value : {};
  return {
    ...(typeof raw.text === "string" ? { text: raw.text } : null),
    ...(typeof raw.model === "string" ? { model: raw.model } : null),
    ...(typeof raw.tool === "string" ? { tool: raw.tool } : null),
  };
};

/** The group fields of a stored snapshot, read as the code reads them; empty for an old one-tile snapshot. */
export function readGroupFields(raw: unknown): GroupFields {
  if (!isRecord(raw) || raw.role !== "instruction") return {};
  const children = Array.isArray(raw.children)
    ? raw.children.flatMap((child, i): GroupTileSnap[] =>
        isRecord(child) && typeof child.id === "string"
          ? [{ id: child.id, type: str(child.type) ?? "step", title: str(child.title), note: str(child.note), payload: payloadOf(child.payload), role: child.role === "output" ? "output" : "sent", at: typeof child.at === "number" ? child.at : i + 2, number: str(child.number) ?? "" }]
          : [],
      )
    : undefined;
  const outputs = Array.isArray(raw.outputs) ? raw.outputs.flatMap((one): GroupOutputRef[] => (isRecord(one) && typeof one.id === "string" ? [{ id: one.id, number: str(one.number) ?? "", name: str(one.name) ?? "" }] : [])) : undefined;
  return {
    role: "instruction",
    at: 1,
    ...(typeof raw.number === "string" ? { number: raw.number } : null),
    ...(children ? { children } : null),
    ...(outputs ? { outputs } : null),
    ...(typeof raw.more === "number" && raw.more > 0 ? { more: raw.more } : null),
  };
}

/** Whether a snapshot was made with its group (SW-03), or is an old one-tile snapshot. */
export const isGroupSnapshot = (snapshot: GroupFields | null | undefined): boolean => snapshot?.role === "instruction";

/* ── Changed since, for a group ── */

export type GroupChangeKind = "edited" | "added" | "removed" | "moved";

export interface GroupChange {
  kind: GroupChangeKind;
  /** The tile's id: the live one for an added tile, the snapshot's for the rest. */
  id: string;
  /** The number the snapshot gave it ("2.3"); for an added tile, the number it has now. */
  number: string;
  role: GroupRole;
}

interface Tile {
  id: string;
  type: string;
  title: string | null;
  payload: SnapPayload;
  role: GroupRole;
  number: string;
}

const flat = (value: string | null | undefined): string => (value ?? "").replace(/\s+/g, " ").trim();
const factsOf = (tile: Pick<Tile, "title" | "payload">): string => JSON.stringify([flat(tile.title), flat(tile.payload.text), flat(tile.payload.model), flat(tile.payload.tool)]);

const tilesOf = (snapshot: GroupSnapshot, fallbackNumber: string): Tile[] => [
  { id: "", type: snapshot.type, title: snapshot.title, payload: snapshot.payload ?? {}, role: "instruction", number: snapshot.number ?? fallbackNumber },
  ...(snapshot.children ?? []).map((child) => ({ id: child.id, type: child.type, title: child.title, payload: child.payload, role: child.role, number: child.number })),
];

/**
 * VW-02: a thin snapshot (the words alone, with no title kept) against the live piece: what it did not keep is taken from the live
 * piece, so a title, a model or a tool nobody recorded is never read as an edit, nor written over the step's own. Every snapshot the
 * site makes keeps the title and is returned as it is.
 */
export function fillThin<T extends PieceSnapshot>(snapshot: T, live: PieceSnapshot): T {
  if (!snapshot.thin) return snapshot;
  const fill = (payload: SnapPayload): SnapPayload => ({ ...(live.payload.model ? { model: live.payload.model } : null), ...(live.payload.tool ? { tool: live.payload.tool } : null), ...payload });
  return {
    ...snapshot,
    title: snapshot.title ?? live.title,
    payload: fill(snapshot.payload ?? {}),
    ...(snapshot.was ? { was: { ...snapshot.was, title: snapshot.was.title ?? live.title, payload: fill(snapshot.was.payload ?? {}) } } : null),
  };
}

/**
 * What changed between a group snapshot and the live group, tile by tile, in the snapshot's order then the added ones. The
 * instruction is the instruction on both sides. The others pair by id first (a snapshot keeps the ids it was made from), then by
 * kind in order, as `matchNodes` pairs the children of a matched parent. A tile counts as edited when its title, key text, model or
 * tool differ, and as moved when the paired tiles stand in a different order. An old one-tile snapshot is compared with the
 * instruction only, and so is a live piece read as one node. A suggestion's snapshot is the edit: its instruction is compared through `was`.
 */
export function groupChanges(stored: GroupSnapshot, live: GroupSnapshot, liveNumber = live.number ?? ""): GroupChange[] {
  const snapshot = fillThin(stored, live);
  const headNumber = snapshot.number ?? liveNumber;
  // SW-03a P1: a suggestion that adds or takes out tiles keeps the group as it was in `was.children`.
  const was: GroupSnapshot = snapshot.was ? { ...snapshot, title: snapshot.was.title, payload: snapshot.was.payload, ...(snapshot.was.children ? { children: snapshot.was.children } : null) } : snapshot;
  const out: GroupChange[] = [];
  const [beforeHead, ...beforeRest] = tilesOf(was, headNumber);
  const [nowHead, ...nowRest] = tilesOf(live, liveNumber);
  if (factsOf(beforeHead) !== factsOf(nowHead)) out.push({ kind: "edited", id: "", number: headNumber, role: "instruction" });
  // README: a snapshot made before SW-02 holds one tile; what SW-02's grouping put with it is not a change.
  // A live piece read as one node (Use this reads the live node) is compared the same way: only the instruction is known.
  if (!isGroupSnapshot(snapshot) || !isGroupSnapshot(live) || snapshot.more) return out;

  const pairs = new Map<number, number>();
  const taken = new Set<number>();
  beforeRest.forEach((tile, i) => {
    const j = nowRest.findIndex((one, at) => !taken.has(at) && one.id === tile.id && tile.id !== "");
    if (j >= 0) {
      pairs.set(i, j);
      taken.add(j);
    }
  });
  beforeRest.forEach((tile, i) => {
    if (pairs.has(i)) return;
    // A tile a suggestion added is new: it never pairs with a tile of its kind that was taken out.
    if (isAddedTile(tile.id)) return;
    const j = nowRest.findIndex((one, at) => !taken.has(at) && one.type === tile.type && !isAddedTile(one.id));
    if (j >= 0) {
      pairs.set(i, j);
      taken.add(j);
    }
  });
  const paired = [...pairs.entries()].sort(([a], [b]) => a - b);
  const kept = inOrder(paired.map(([, j]) => j));
  paired.forEach(([i, j], rank) => {
    const tile = beforeRest[i];
    if (factsOf(tile) !== factsOf(nowRest[j])) out.push({ kind: "edited", id: tile.id, number: tile.number, role: tile.role });
    else if (!kept.has(rank)) out.push({ kind: "moved", id: tile.id, number: tile.number, role: tile.role });
  });
  beforeRest.forEach((tile, i) => {
    if (!pairs.has(i)) out.push({ kind: "removed", id: tile.id, number: tile.number, role: tile.role });
  });
  nowRest.forEach((tile, j) => {
    if (!taken.has(j)) out.push({ kind: "added", id: tile.id, number: tile.number, role: tile.role });
  });
  return out;
}

/**
 * The places of the longest run that kept its order (a longest increasing subsequence): the tiles outside it are the ones that
 * moved, so swapping two tiles moves one, not both. On a tie the run that ends later is kept.
 */
function inOrder(sequence: readonly number[]): Set<number> {
  const length = sequence.map(() => 1);
  const back = sequence.map(() => -1);
  sequence.forEach((value, i) => {
    for (let k = 0; k < i; k += 1) {
      if (sequence[k] < value && length[k] + 1 > length[i]) {
        length[i] = length[k] + 1;
        back[i] = k;
      }
    }
  });
  let end = -1;
  length.forEach((n, i) => {
    if (end < 0 || n >= length[end]) end = i;
  });
  const out = new Set<number>();
  for (let i = end; i >= 0; i = back[i]) out.add(i);
  return out;
}

/** "Step 2.3 edited, 1 tile added": what changed, by the snapshot's numbers. Empty when nothing did. */
export function groupChangesLine(changes: readonly GroupChange[]): string {
  const named = changes.flatMap((change) =>
    change.kind === "edited" ? [GROUP_SNAPSHOT_COPY.edited(change.number)] : change.kind === "moved" ? [GROUP_SNAPSHOT_COPY.moved(change.number)] : change.kind === "removed" ? [GROUP_SNAPSHOT_COPY.takenOut(change.number)] : [],
  );
  const added = changes.filter((change) => change.kind === "added").length;
  return [...named, ...(added > 0 ? [GROUP_SNAPSHOT_COPY.added(added)] : [])].join(", ");
}

/* ── A suggestion that adds or takes out tiles (SW-03a P1) ── */

/** The id a suggestion gives a tile it adds: it has no node yet, and never pairs with a live tile by kind. */
export const ADDED_TILE_PREFIX = "added-";
export const isAddedTile = (id: string): boolean => id.startsWith(ADDED_TILE_PREFIX);

/** A tile the commenter adds in the suggestion box: its kind (the composer's add menu key and node type), its name and its words. */
export interface SuggestedTile {
  key: string;
  type: string;
  name: string;
  text: string;
}

/** What the suggestion box changes in a group beside the instruction's words. */
export interface GroupEdit {
  added: readonly SuggestedTile[];
  /** The ids of the tiles taken out. */
  takenOut: readonly string[];
}

export const NO_GROUP_EDIT: GroupEdit = { added: [], takenOut: [] };

/**
 * The group a suggestion proposes, from the live group: the tiles taken out are absent, the kept ones keep their numbers, and each
 * added tile is a `sent` tile at its place after them ("2.4"), with an `added-` id. The live group is kept as `was.children`, so
 * `groupChanges` reads the edit as Added and Removed. A live snapshot with no group (an old one, or one over the limit) takes no
 * tile edits.
 */
export function suggestedGroupOf(live: GroupSnapshot, edit: GroupEdit): Pick<GroupFields, "children"> & { wasChildren?: GroupTileSnap[] } {
  if (!isGroupSnapshot(live) || live.more) return {};
  const before = live.children ?? [];
  const kept = before.filter((tile) => !edit.takenOut.includes(tile.id));
  const head = live.number ?? "";
  const added: GroupTileSnap[] = edit.added.map((tile, i) => {
    const at = before.length + 2 + i;
    return { id: `${ADDED_TILE_PREFIX}${i + 1}`, type: tile.type, title: tile.name.trim() || null, note: null, payload: tile.text.trim() ? { text: tile.text } : {}, role: "sent", at, number: head ? `${head}.${at - 1}` : String(at) };
  });
  const children = [...kept, ...added];
  if (children.length === before.length && edit.added.length === 0) return {};
  return { children, wasChildren: before };
}

/** What a suggestion changes, tile by tile: the instruction Edited, a tile Added or Removed. Empty when it changes nothing. */
export function suggestionChanges(snapshot: GroupSnapshot): GroupChange[] {
  if (!snapshot.was) return [];
  const before: GroupSnapshot = { ...snapshot, was: undefined, title: snapshot.was.title, payload: snapshot.was.payload, children: snapshot.was.children ?? snapshot.children };
  const after: GroupSnapshot = { ...snapshot, was: undefined };
  return groupChanges(before, after, snapshot.number ?? "");
}
