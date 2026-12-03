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
import { matchNodes } from "./rebuild";
import { changedSince, markChanges, readSnapshot, type PieceSnapshot } from "@/lib/social/work";
import type { BuildComment } from "@/lib/social/types";
import { creditDay } from "./credit";

export const USE_THIS_COPY = {
  /** The one place the word is kept (README Decision 6). */
  button: "Use this",
  twoLine: (place: string, who: string) => `Use @${who}'s suggestion on ${place}`,
  threeLine: (place: string, who: string) => `${place} changed after @${who} suggested this, so all three are shown. Pick one, or edit.`,
  now: (place: string) => `${place} now`,
  suggestionOf: (who: string) => `@${who}'s suggestion`,
  asSuggested: (who: string) => `Prompt · when @${who} suggested`,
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
  const suggestion = readSnapshot(comment.snapshot);
  if (!suggestion || comment.workKind !== "suggestion") return null;
  const now = snapshotOfNode(live);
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
