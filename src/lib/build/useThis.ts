/* CS-08: Use this. Taking a suggestion into the builder's own build.

   Pure: no reads, no writes. The composer's panel (`UseThisPanel`) draws what this decides; `SandboxPage` writes the result as one
   history step, so Undo puts it back like any other edit.

   PAIRING. A suggestion names a step by node id and keeps the piece as it was (`snapshot.was`). If that node is still in the build it
   is the pair; if not (the builder deleted and re-made it) `matchNodes` pairs the kept piece with the live tree, the way a rebuild
   pairs steps. Nothing pairs: the suggestion has nowhere to go and the panel says so.

   TWO OR THREE VERSIONS. Unchanged since the suggestion: "Step 4 now" and the suggestion. Changed: the piece as it was, the suggestion
   and the piece as it is now, with three ways to take it. "Use the suggestion and keep my later edit" is offered only when the two
   edits touch different words (`mergeWords`). Nothing is overwritten silently: every choice is named on a button. */

import type { BuildNode, NodeTree } from "@/lib/build";
import { COMMAND_TYPE, TEXT_TYPE, usesOf } from "./graph";
import { fillThin, groupSnapshotOf, suggestionChanges, type GroupChange, type GroupSnapshot, type GroupTileSnap } from "./groupSnapshot";
import { matchNodes } from "./rebuild";
import { changedSince, markChanges, readSnapshot, type PieceSnapshot } from "@/lib/social/work";
import type { BuildComment } from "@/lib/social/types";
import { creditDay } from "./credit";

export const USE_THIS_COPY = {
  /** The one place the word is kept (README Decision 6). */
  button: "Use this",
  /** VW-02: the suggestion viewer's two versions (the other is `column.suggestion`), its line and its tick. */
  current: "Current",
  changed: (place: string, who: string) => `${place} changed after @${who} suggested this.`,
  keepLater: "Keep my later edit",
  twoLine: (place: string, who: string) => `Use @${who}'s suggestion on ${place}`,
  threeLine: (place: string, who: string) => `${place} changed after @${who} suggested this, so all three are shown. Pick one, or edit.`,
  now: (place: string) => `${place} now`,
  suggestionOf: (who: string) => `@${who}'s suggestion`,
  asSuggested: (who: string) => `when @${who} suggested`,
  yourEdit: (day: string) => (day ? `Your edit, ${day}` : "Your edit"),
  keepMine: "Keep mine",
  suggestionOnly: "Use the suggestion only",
  both: "Use the suggestion and keep my later edit",
  use: "Use the suggestion",
  gone: "This step is no longer in your build, so the suggestion has nowhere to go.",
  used: "You used this suggestion.",
  failed: "Couldn't use the suggestion. Try again.",
  notYours: "Only the builder can use a suggestion.",
  after: (place: string, who: string) => `After posting: ${place} shows "Suggested by @${who}", the suggestion shows Used.`,
  footer: (n: number) => `${n} ${n === 1 ? "suggestion" : "suggestions"} used`,
  /* SW-03a P2: a suggestion that changes tiles of the group. */
  tilesLine: (place: string) => `Take or leave each change to ${place}. Only what you take is used.`,
  take: "Take",
  leave: "Leave",
  takeOrLeave: (tile: string) => `${tile}: take or leave`,
  useTaken: "Use what you took",
  leftAll: "You left every change, so nothing was used.",
  instruction: "The words",
  column: { was: "As it was", suggestion: "Suggested", now: "Now" },
  added: "Added",
  takenOut: "Taken out",
  edited: "Changed",
  moved: "Moved",
  none: "Not there",
  alreadyGone: "Already taken out",
  afterTiles: (place: string, who: string) => `After posting: each tile you took in ${place} shows "Suggested by @${who}", the suggestion shows Used.`,
} as const;

/**
 * CN-02 H22: the same panel, for a rebuild whose source changed a step after the rebuild (`sourceChanges.ts`). Only the words differ:
 * "when you rebuilt" stands where "when @kofi suggested" does, the source now where the suggestion does, yours where the step now does.
 */
export const SOURCE_CHANGE_COPY = {
  line: (source: string, place: string) => `${source} changed ${place} after you rebuilt it.`,
  was: "when you rebuilt",
  now: (source: string) => `${source} now`,
  yours: "yours",
  both: "Take it, keep my edit",
  only: "Take it",
  keepMine: "Keep mine",
  /** The history step's sentence, so Undo says what it puts back. */
  took: (source: string, place: string) => `Took ${source}'s change to ${place}`,
  failed: "Couldn't take the change. Try again.",
  gone: "This step is no longer in your build or its source, so there is nothing to take.",
} as const;

type Words = { text?: string; model?: string | null; tool?: string | null };

const clean = (value: unknown): string => (typeof value === "string" ? value : "");
const squash = (value: string): string => value.replace(/\s+/g, " ").trim();

/** A live node as a piece snapshot: the key text, the model and the tool. */
export function snapshotOfNode(node: Pick<BuildNode, "type" | "title" | "payload">): PieceSnapshot {
  const payload = (typeof node.payload === "object" && node.payload !== null && !Array.isArray(node.payload) ? node.payload : {}) as Record<string, unknown>;
  const tool = typeof payload.tool === "string" ? payload.tool : null;
  const model = typeof payload.model === "string" ? payload.model : null;
  return { type: node.type, title: node.title ?? null, payload: { text: clean(payload.text), ...(model ? { model } : null), ...(tool ? { tool } : null) } };
}

/* ── Pairing ── */

/** The live node a suggestion is for, or null. The node id first; else `matchNodes` pairs the piece as it was with the tree. */
export function pairSuggestion(comment: Pick<BuildComment, "nodeId" | "snapshot">, tree: NodeTree[]): BuildNode | null {
  if (!comment.nodeId) return null;
  const flat: NodeTree[] = [];
  const walk = (nodes: NodeTree[]) => nodes.forEach((node) => (flat.push(node), walk(node.children)));
  walk(tree);
  const direct = flat.find((node) => node.id === comment.nodeId);
  if (direct) return direct;
  const snapshot = readSnapshot(comment.snapshot);
  if (!snapshot) return null;
  const was = snapshot.was ?? { title: snapshot.title, payload: snapshot.payload };
  // The kept piece, as the only node of a source tree: matchNodes pairs it by title, then by place in the run of its type.
  const source = [{ id: comment.nodeId, build_id: "", type: snapshot.type, title: was.title, payload: was.payload, children: [] }] as unknown as NodeTree[];
  const pairs = matchNodes(source, tree).pairs.filter((pair) => pair.source.id === comment.nodeId);
  const draft = pairs[0]?.draft;
  const found = draft ? (flat.find((node) => node.id === draft.id) ?? null) : null;
  // matchNodes also pairs a renamed step by its place in the run. A suggestion does not take that guess: the title or the text must agree.
  if (!found) return null;
  const live = snapshotOfNode(found);
  return squash(clean(live.title)) === squash(clean(was.title)) || squash(clean(live.payload.text)) === squash(clean(was.payload.text)) ? found : null;
}

/* ── Versions ── */

export interface Versions {
  /** "two": the piece now and the suggestion. "three": as it was, the suggestion and as it is now. */
  kind: "two" | "three";
  /** As it was when suggested. Always known: the snapshot kept it. */
  was: PieceSnapshot;
  suggestion: PieceSnapshot;
  now: PieceSnapshot;
  /** The suggestion against the piece as it was (two) or as it was when suggested (three). */
  marked: ReturnType<typeof markChanges>;
  /** Their own later edit against as it was, for the third tile. */
  markedNow: ReturnType<typeof markChanges> | null;
  /** The words of both edits together, or null when they touch the same words. Three versions only. */
  merged: Words | null;
}

/** The versions the panel shows for a suggestion and the live node, or null when the comment is not a suggestion. */
export function versionsOf(comment: Pick<BuildComment, "snapshot" | "workKind">, live: Pick<BuildNode, "type" | "title" | "payload">): Versions | null {
  const kept = readSnapshot(comment.snapshot);
  if (!kept || comment.workKind !== "suggestion") return null;
  const now = snapshotOfNode(live);
  const suggestion = fillThin(kept, now);
  const was: PieceSnapshot = { ...suggestion, title: suggestion.was?.title ?? suggestion.title, payload: suggestion.was?.payload ?? suggestion.payload };
  const unchanged = changedSince(suggestion, now) === "same";
  const marked = markChanges(was.payload.text ?? "", suggestion.payload.text ?? "");
  if (unchanged) return { kind: "two", was, suggestion, now, marked, markedNow: null, merged: null };
  const merged = mergeWords(was.payload, suggestion.payload, now.payload);
  return { kind: "three", was, suggestion, now, marked, markedNow: markChanges(was.payload.text ?? "", now.payload.text ?? ""), merged };
}

/* ── Merging the words ── */

interface Hunk {
  /** Token range of the original that the edit replaces; empty (start = end) for an insertion. */
  start: number;
  end: number;
  put: string;
}

const tokens = (value: string): string[] => value.match(/\s+|\S+/g) ?? [];

/** The edits that turn `original` into `edited`, as hunks over the original's tokens. */
function hunksOf(original: string, edited: string): Hunk[] {
  const out: Hunk[] = [];
  let at = 0;
  let open: Hunk | null = null;
  for (const piece of markChanges(original, edited)) {
    const count = tokens(piece.text).length;
    if (piece.mark === "same") {
      open = null;
      at += count;
    } else if (piece.mark === "removed") {
      if (!open) out.push((open = { start: at, end: at, put: "" }));
      open.end += count;
      at += count;
    } else {
      if (!open) out.push((open = { start: at, end: at, put: "" }));
      open.put += piece.text;
    }
  }
  return out;
}

/**
 * Do two hunks of different edits meet? Replaced words overlap, or an insertion lands inside the other's replaced words, or both
 * insert at the same place. An insertion at the very edge of the other's replaced words does not: its place (before or after) is clear.
 */
function meets(a: Hunk, b: Hunk): boolean {
  const empty = (h: Hunk) => h.start === h.end;
  if (empty(a) && empty(b)) return a.start === b.start;
  if (empty(a)) return a.start > b.start && a.start < b.end;
  if (empty(b)) return b.start > a.start && b.start < a.end;
  return a.start < b.end && b.start < a.end;
}

/** Both edits, applied together, when they touch different words; null when they meet (`meets`), so a merge never guesses. */
export function mergeText(original: string, theirs: string, mine: string): string | null {
  if (theirs === mine) return theirs;
  if (theirs === original) return mine;
  if (mine === original) return theirs;
  const a = hunksOf(original, theirs).map((hunk) => ({ ...hunk, from: "theirs" as const }));
  const b = hunksOf(original, mine).map((hunk) => ({ ...hunk, from: "mine" as const }));
  const all = [...a, ...b].sort((x, y) => x.start - y.start || x.end - y.end);
  for (const x of a) for (const y of b) if (meets(x, y)) return null;
  const words = tokens(original);
  let out = "";
  let at = 0;
  for (const hunk of all) {
    out += words.slice(at, hunk.start).join("") + hunk.put;
    at = hunk.end;
  }
  return out + words.slice(at).join("");
}

/** Model and tool: a side that changed one and a side that left it can merge; both changing it differently cannot. */
function mergeField(was: string | null | undefined, theirs: string | null | undefined, mine: string | null | undefined): { ok: true; value: string | null } | { ok: false } {
  const [w, t, m] = [was ?? null, theirs ?? null, mine ?? null];
  if (t === m) return { ok: true, value: t };
  if (t === w) return { ok: true, value: m };
  if (m === w) return { ok: true, value: t };
  return { ok: false };
}

/** Words, model and tool of both edits together, or null when any of the three meets. */
export function mergeWords(was: Words, theirs: Words, mine: Words): Words | null {
  const text = mergeText(clean(was.text), clean(theirs.text), clean(mine.text));
  const model = mergeField(was.model, theirs.model, mine.model);
  const tool = mergeField(was.tool, theirs.tool, mine.tool);
  if (text === null || !model.ok || !tool.ok) return null;
  return { text, model: model.value, tool: tool.value };
}

/** The buttons the panel offers for these versions, in order. "Keep mine" only with three versions; the combined choice only when they merge. */
export type Choice = "use" | "both" | "only" | "mine";

export function choicesOf(versions: Versions): Choice[] {
  if (versions.kind === "two") return ["use"];
  return [...(versions.merged ? (["both"] as const) : []), "only", "mine"];
}

/**
 * VW-02: a choice made in the suggestion viewer, on its way to the composer. It travels in the history entry's state and never in the
 * address, so no link someone else writes can change a build: an address alone still only opens the panel.
 */
export const carryChoice = (comment: string, choice: Choice) => ({ useThis: { comment, choice } });

/** The choice the state carries for this suggestion, or null. `useUseThis` takes it only while `choicesOf` still offers it. */
export function carriedChoice(state: unknown, comment: string | null): Choice | null {
  const carried = (state as { useThis?: { comment?: unknown; choice?: unknown } } | null)?.useThis;
  if (!comment || carried?.comment !== comment) return null;
  return (["use", "both", "only"] as const).find((choice) => choice === carried.choice) ?? null;
}

/** What the step holds after a choice: its words, model and tool; null for "mine", which writes nothing: no credit, and the suggestion stays open. */
export function resultOf(versions: Versions, choice: Choice): Words | null {
  if (choice === "mine") return null;
  if (choice === "both") return versions.merged;
  return { text: versions.suggestion.payload.text ?? "", model: versions.suggestion.payload.model ?? null, tool: versions.suggestion.payload.tool ?? null };
}

/** Does the choice change anything in the step? Taking a suggestion that the step already holds is not an edit. */
export function isEdit(versions: Versions, choice: Choice): boolean {
  const result = resultOf(versions, choice);
  if (!result) return false;
  const now = versions.now.payload;
  return squash(clean(result.text)) !== squash(clean(now.text)) || (result.model ?? null) !== (now.model ?? null) || (result.tool ?? null) !== (now.tool ?? null);
}

/* ── Credit ── */

/** What the step's payload gains (`payload.credit`). Stored on the build; deleting the comment later never removes it. */
export function creditPayload(comment: Pick<BuildComment, "id" | "author" | "authorId">, usedAt: string, note?: string): Record<string, unknown> {
  const handle = comment.author?.username || comment.author?.displayName || "";
  return { kind: "suggested", by: handle, by_id: comment.authorId, comment_id: comment.id, at: usedAt, ...(note?.trim() ? { reason: note.trim() } : null) };
}

/** "Suggested by @kofi · used 2 Dec" is `creditLine`; the tile's footer says only this. */
export function usedFooter(count: number): string | null {
  return count > 0 ? USE_THIS_COPY.footer(count) : null;
}

export { creditDay };

/* ── A suggestion that changes tiles of the group (SW-03a P2) ── */

const flatTree = (tree: readonly NodeTree[]): NodeTree[] => tree.flatMap((node) => [node, ...flatTree(node.children ?? [])]);

/**
 * The live group of a step, as a snapshot: the tiles nested in it in their order, then a prompt's attachments, each with its number
 * ("2.3"), as `buildPieceDirectory` makes a step's snapshot. So the suggestion's tiles line up with the live ones by id.
 */
export function liveGroupOf(node: NodeTree, tree: readonly NodeTree[], number: string): GroupSnapshot {
  const head = snapshotOfNode(node);
  // TR-02: a command or a text in the step came back from it: it is not one of the tiles sent with it.
  const nested = (node.children ?? []).filter((child) => child.type !== COMMAND_TYPE && child.type !== TEXT_TYPE).sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
  const files = flatTree(tree);
  const attached = usesOf(node).flatMap((use) => (use.kind === "file" ? files.filter((file) => file.id === use.node_id) : []));
  const tiles = [...nested, ...attached].map((tile, i) => {
    const own = snapshotOfNode(tile);
    return { id: tile.id, type: tile.type, title: own.title, note: null, payload: own.payload, number: `${number}.${i + 1}` };
  });
  return groupSnapshotOf(head, number, tiles);
}

/** The files attached to a prompt (its `file` uses): taking one out drops the use and the file, not a nested tile. */
export const attachedIdsOf = (node: Pick<BuildNode, "payload">): ReadonlySet<string> => new Set(usesOf(node).flatMap((use) => (use.kind === "file" ? [use.node_id] : [])));

/** One change of the suggestion to the group, lined up across the three versions, with whether it is still there to take. */
export interface TileVersion {
  /** "instruction", or the tile's id: what the Take/Leave choice is kept by. */
  key: string;
  change: GroupChange;
  was: GroupTileSnap | null;
  suggested: GroupTileSnap | null;
  now: GroupTileSnap | null;
  /** Nothing to do: a tile to take out that the builder has already taken out. */
  done: boolean;
}

/**
 * The suggestion's changes to the group, tile by tile, from `groupChanges` (through `suggestionChanges`): the tile as it was, as
 * suggested and as it is now. The instruction's own change is first when it has one. Empty for a suggestion of the words alone.
 */
export function tileVersionsOf(comment: Pick<BuildComment, "snapshot" | "workKind">, live: GroupSnapshot): TileVersion[] {
  const suggestion = readSnapshot(comment.snapshot) as GroupSnapshot | null;
  if (!suggestion || comment.workKind !== "suggestion") return [];
  const changes = suggestionChanges(suggestion);
  if (!changes.some((change) => change.role !== "instruction")) return [];
  const was = suggestion.was?.children ?? [];
  const suggested = suggestion.children ?? [];
  const now = live.children ?? [];
  return changes.map((change) => {
    if (change.role === "instruction") return { key: "instruction", change, was: null, suggested: null, now: null, done: false };
    const before = was.find((tile) => tile.id === change.id) ?? null;
    const after = suggested.find((tile) => tile.id === change.id) ?? null;
    const current = now.find((tile) => tile.id === change.id) ?? null;
    return { key: change.id, change, was: before, suggested: after, now: current, done: change.kind === "removed" && current === null };
  });
}

/** Take or leave, by `TileVersion.key`. Take is the default: a key not in the map is taken. */
export type Takes = Readonly<Record<string, "take" | "leave">>;

export const isTaken = (takes: Takes, key: string): boolean => takes[key] !== "leave";

/** What Use this writes for the tiles taken: the words (or null), the tiles to add under the step, the tiles to take out. */
export interface GroupPlan {
  words: Words | null;
  add: { type: string; title: string | null; payload: Record<string, unknown> }[];
  /** `attachment`: a file attached to the prompt (its use and the file go); else a tile nested in the step (it is removed). */
  remove: { id: string; attachment: boolean }[];
}

/**
 * Only what was taken. The words follow the panel's first choice for them (`choicesOf`): the merge of both edits when there is one,
 * else the suggestion. Null when nothing was taken (leave all), so nothing is written.
 */
export function planOf(versions: Versions | null, tiles: readonly TileVersion[], takes: Takes, attached: ReadonlySet<string>): GroupPlan | null {
  const words = versions && tiles.some((tile) => tile.key === "instruction") && isTaken(takes, "instruction") ? resultOf(versions, choicesOf(versions)[0]) : null;
  const add: GroupPlan["add"] = [];
  const remove: GroupPlan["remove"] = [];
  for (const tile of tiles) {
    if (tile.key === "instruction" || tile.done || !isTaken(takes, tile.key)) continue;
    if (tile.change.kind === "added" && tile.suggested) add.push({ type: tile.suggested.type, title: tile.suggested.title, payload: { ...tile.suggested.payload } });
    if (tile.change.kind === "removed") remove.push({ id: tile.change.id, attachment: attached.has(tile.change.id) });
  }
  return words || add.length > 0 || remove.length > 0 ? { words, add, remove } : null;
}
