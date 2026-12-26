// What a comment can carry: a quote of a piece, a suggested edit of a piece, or an output (CS-07).
//
// Pure: no reads, no writes, no DOM. The database enforces the same rules (supabase/migrations/20261203120000_cs07_comment_work.sql:
// one CHECK per kind and validate_build_comment); `workProblem` is the client's copy of them, run before a request is made, and
// src/lib/social/work.test.ts is written to agree with supabase/tests/cs07-comment-work.sql.
//
// A SNAPSHOT is the piece as it was when the comment was posted, in the shape post_attachments keeps (type, title, note, payload,
// source), cut down to what the comment box shows: the key text, the model and the tool. A suggestion's snapshot is the piece as the
// commenter edited it; the piece it was made from is the quote beside it (`was`).

import { groupChanges, readGroupFields, type GroupFields, type GroupTileSnap } from "@/lib/build/groupSnapshot";

import type { BuildComment } from "./types";

export type WorkKind = "quote" | "suggestion" | "output" | "rebuild";
export type MediaKind = "image" | "video" | "file";

/** The piece a comment is about: a step by its node, a session or a part by its key. */
export type PieceKey = { kind: "step"; id: string } | { kind: "session"; key: string } | { kind: "part"; key: string };

/** SW-03 P2: a step's snapshot also carries its group (`GroupFields`): the tiles sent with it, with their roles, and its outputs named. */
export interface PieceSnapshot extends GroupFields {
  /** A step's kind ("prompt", "agent", "manual", "code" …), or "session" or "part". */
  type: string;
  title: string | null;
  note?: string | null;
  /** The key text, the model and the tool: what a tile shows and a suggestion edits. */
  payload: { text?: string; model?: string | null; tool?: string | null };
  /** A session or part: its steps, as the tile lists them. */
  steps?: { number: string; title: string }[];
  /** Where the piece was. */
  source?: { build_id: string; build_title: string | null; build_slug: string | null };
  /** A suggestion only: the piece as it was before the edit, so the changes can be marked against it. */
  was?: { title: string | null; payload: { text?: string; model?: string | null; tool?: string | null }; /** SW-03a P1: the group as it was, when the suggestion adds or takes out tiles. */ children?: GroupTileSnap[] };
}

/** The most a snapshot may weigh, as `post_attachments_snapshot_size` says it: 256 KiB. */
export const SNAPSHOT_MAX_BYTES = 262_144;

/** The most an output file may weigh before upload: pictures and video follow `uploadMedia`'s limits, a file this. */
export const OUTPUT_FILE_MAX_BYTES = 25 * 1024 * 1024;

export const WORK_COPY = {
  /** The tile's marks. */
  suggestion: "Suggestion",
  used: "Used",
  changedSince: "Changed since this comment",
  /** CN-09 H23: the same line on a post's attachment, and on a step copied into a draft. */
  changedSincePost: "Changed since this post",
  changedSinceAdded: "Changed since you added it",
  seeNow: (place: string) => `See ${place} now`,
  gone: "This piece is no longer in the build.",
  deleted: "Comment deleted",
  /** The box. */
  quoteRemove: "Take the quote off",
  suggestingNote: "Your changes are marked against the original. Add a note for the builder.",
  suggestingNoChange: "Change the text, model or tool to suggest an edit.",
  spansMore: "This edit covers more than one part.",
  rebuildHere: "Rebuild from here",
  suggestText: "Text",
  suggestModel: "Model",
  suggestTool: "Tool",
  /** Output. */
  attachImage: "Image",
  attachFile: "File",
  attachText: "Text",
  outputText: "Paste the text",
  outputTextName: "output.txt",
  fromStep: "From step",
  noStep: "Not from a step",
  removeOutput: "Remove the output",
  outputFrom: (place: string) => `from ${place}`,
  fileKind: { image: "Image", video: "Video", file: "File" } as Record<MediaKind, string>,
  secretFound: (where: string, preview: string) => `${where} contains something that looks like a key: ${preview}. Remove it before posting.`,
  secretWhere: { words: "Your comment", suggestion: "Your suggestion", output: "The output" },
  tooBig: (limit: string) => `Too big. ${limit} max.`,
  uploadFailed: "The file didn't upload.",
  /** Counts on tiles and heads. */
  comments: (n: number) => `${n} ${n === 1 ? "comment" : "comments"}`,
  suggestions: (n: number) => `${n} ${n === 1 ? "suggestion" : "suggestions"}`,
} as const;

/* ── What the client refuses, as the database does ── */

export type WorkProblem =
  | "quote_needs_piece"
  | "suggestion_needs_snapshot"
  | "suggestion_one_piece"
  | "output_needs_media"
  | "output_media_not_yours"
  | "snapshot_too_large"
  | "used_is_builders";

export interface WorkInput {
  workKind?: WorkKind | null;
  nodeId?: string | null;
  sessionKey?: string | null;
  partKey?: string | null;
  snapshot?: Record<string, unknown> | null;
  mediaPath?: string | null;
  mediaKind?: MediaKind | null;
  usedAt?: string | null;
  usedBy?: string | null;
}

const bytes = (value: unknown): number => new TextEncoder().encode(JSON.stringify(value)).length;

/** The path prefix an output must sit under: the author's own folder in the entries bucket (src/lib/openbuilds/media.ts). */
export const outputPrefix = (authorId: string): string => `entries/${authorId}/`;

/**
 * The first rule a comment's work breaks, or null. The same rules as the database: a quote needs a piece; a suggestion needs a
 * snapshot and exactly one piece; an output needs a media path (and kind) under the author's own folder; the snapshot weighs at
 * most 256 KiB; used_at and used_by are the builder's alone, so a new comment carries neither.
 */
export function workProblem(input: WorkInput, authorId: string): WorkProblem | null {
  const kind = input.workKind ?? null;
  if (input.snapshot && bytes(input.snapshot) > SNAPSHOT_MAX_BYTES) return "snapshot_too_large";
  if (input.usedAt || input.usedBy) return "used_is_builders";
  const pieces = [input.nodeId, input.sessionKey, input.partKey].filter((value) => Boolean(value)).length;
  if (kind === "quote") {
    if (!input.snapshot) return "suggestion_needs_snapshot";
    return pieces === 0 ? "quote_needs_piece" : null;
  }
  if (kind === "suggestion") {
    if (!input.snapshot) return "suggestion_needs_snapshot";
    return pieces === 1 ? null : "suggestion_one_piece";
  }
  if (kind === "output") {
    if (!input.mediaPath || !input.mediaKind) return "output_needs_media";
    return input.mediaPath.startsWith(outputPrefix(authorId)) ? null : "output_media_not_yours";
  }
  return null;
}

/* ── The piece a comment names ── */

/** The piece a comment is about, from whichever of its three references is set, or null when it is about the build. */
export function pieceKeyOf(comment: Pick<BuildComment, "nodeId" | "sessionKey" | "partKey">): PieceKey | null {
  if (comment.nodeId) return { kind: "step", id: comment.nodeId };
  if (comment.sessionKey) return { kind: "session", key: comment.sessionKey };
  if (comment.partKey) return { kind: "part", key: comment.partKey };
  return null;
}

/** A comment's deleted-but-kept state: its words and work are gone and its replies stand. */
export const isDeleted = (comment: Pick<BuildComment, "deletedAt">): boolean => Boolean(comment.deletedAt);

/** The word for a piece's size in a label: "Step 4", "Session 2", "Part 1 · Design". */
export interface PieceName {
  /** "Step 4", "Session 2" or "Part 1 · Design". */
  name: string;
}

/** "on Step 4", "on Session 2", "on Part 1 · Design". Never "on part 7". */
export const placeLabel = (name: string | null | undefined): string => (name ? `on ${name}` : "on a piece");

/* ── Changed since ── */

const text = (value: unknown): string => (typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "");

/** What decides whether a piece has changed: its title, its key text, its model and its tool, and a session's or part's steps in order. Never their numbers: a step added before them moves the numbers, not the piece (TR-04). */
function facts(snapshot: Pick<PieceSnapshot, "title" | "payload" | "steps">): string {
  const payload = snapshot.payload ?? {};
  return JSON.stringify([text(snapshot.title), text(payload.text), text(payload.model), text(payload.tool), (snapshot.steps ?? []).map((step) => text(step.title))]);
}

/**
 * Does the live piece still match the snapshot a comment kept? `same`, `changed`, or `gone` when the piece is no longer in the
 * build (live is null). A quote or suggestion shows its snapshot either way; "changed" and "gone" add a line and a link.
 */
export function changedSince(snapshot: PieceSnapshot | null, live: PieceSnapshot | null): "same" | "changed" | "gone" {
  if (!live) return "gone";
  if (!snapshot) return "same";
  // SW-03 P2: a step is a group, compared tile by tile; an old one-tile snapshot with the instruction only.
  if (snapshot.type !== "session" && snapshot.type !== "part") return groupChanges(snapshot, live).length > 0 ? "changed" : "same";
  // A suggestion's snapshot is the edit, so it is compared against the piece it was made from.
  const was = snapshot.was ? { title: snapshot.was.title, payload: snapshot.was.payload, steps: snapshot.steps } : snapshot;
  return facts(was) === facts(live) ? "same" : "changed";
}

/** The snapshot as the code reads it: what was stored may be anything. Null when it is not a snapshot. */
export function readSnapshot(raw: unknown): PieceSnapshot | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return null;
  const value = raw as Record<string, unknown>;
  const payload = typeof value.payload === "object" && value.payload !== null && !Array.isArray(value.payload) ? (value.payload as Record<string, unknown>) : {};
  const shape = (source: Record<string, unknown>) => ({
    ...(typeof source.text === "string" ? { text: source.text } : null),
    ...(typeof source.model === "string" ? { model: source.model } : null),
    ...(typeof source.tool === "string" ? { tool: source.tool } : null),
  });
  const wasRaw = typeof value.was === "object" && value.was !== null && !Array.isArray(value.was) ? (value.was as Record<string, unknown>) : null;
  const steps = Array.isArray(value.steps)
    ? value.steps.flatMap((step) => (typeof step === "object" && step !== null && typeof (step as { number?: unknown }).number === "string" ? [{ number: String((step as { number: string }).number), title: String((step as { title?: unknown }).title ?? "") }] : []))
    : undefined;
  /* VW-02: what the piece was compared from. The site always stores its title, a null one too: no title at all is a snapshot of the words alone. */
  const thin = !("title" in (wasRaw ?? value));
  return {
    type: typeof value.type === "string" ? value.type : "step",
    title: typeof value.title === "string" ? value.title : null,
    note: typeof value.note === "string" ? value.note : null,
    payload: shape(payload),
    ...(steps ? { steps } : null),
    ...readGroupFields(raw),
    ...(thin ? { thin: true as const } : null),
    ...(wasRaw ? { was: { title: typeof wasRaw.title === "string" ? wasRaw.title : null, payload: shape(typeof wasRaw.payload === "object" && wasRaw.payload !== null ? (wasRaw.payload as Record<string, unknown>) : {}), ...(Array.isArray(wasRaw.children) ? { children: readGroupFields({ role: "instruction", children: wasRaw.children }).children ?? [] } : null) } } : null),
  };
}

/* ── Marking changes against the original ── */

export type MarkedWord = { text: string; mark: "same" | "removed" | "added" };

/** Words and the spaces between them, each its own piece, so a rebuilt string equals the text. */
const tokens = (value: string): string[] => value.match(/\s+|\S+/g) ?? [];

/** The most tokens either side may have before the diff gives up and marks the whole text. */
const DIFF_LIMIT = 1500;

/**
 * The edit marked against the original, word by word: words only in the original are `removed` (struck out), words only in the edit
 * are `added` (highlighted), the rest `same`. The longest common run of words decides; ties keep the original's order.
 */
export function markChanges(original: string, edited: string): MarkedWord[] {
  const a = tokens(original);
  const b = tokens(edited);
  if (original === edited) return a.length ? [{ text: original, mark: "same" }] : [];
  if (a.length > DIFF_LIMIT || b.length > DIFF_LIMIT) {
    return [...(original ? [{ text: original, mark: "removed" as const }] : []), ...(edited ? [{ text: edited, mark: "added" as const }] : [])];
  }
  const width = b.length + 1;
  const table = new Uint16Array((a.length + 1) * width);
  for (let i = a.length - 1; i >= 0; i -= 1) {
    for (let j = b.length - 1; j >= 0; j -= 1) {
      table[i * width + j] = a[i] === b[j] ? table[(i + 1) * width + j + 1] + 1 : Math.max(table[(i + 1) * width + j], table[i * width + j + 1]);
    }
  }
  const out: MarkedWord[] = [];
  const push = (word: string, mark: MarkedWord["mark"]) => {
    const last = out[out.length - 1];
    if (last && last.mark === mark) last.text += word;
    else out.push({ text: word, mark });
  };
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      push(a[i], "same");
      i += 1;
      j += 1;
    } else if (j < b.length && (i === a.length || table[i * width + j + 1] >= table[(i + 1) * width + j])) {
      push(b[j], "added");
      j += 1;
    } else {
      push(a[i], "removed");
      i += 1;
    }
  }
  return out;
}

/** Did the edit change anything the suggestion can change: the text, the model or the tool? */
export function suggestionChanged(original: PieceSnapshot, edited: PieceSnapshot): boolean {
  return facts({ title: original.title, payload: original.payload }) !== facts({ title: edited.title, payload: edited.payload });
}

/* ── Counts ── */

export interface PieceCount {
  comments: number;
  suggestions: number;
}

/** Counts by piece, as the tiles and heads draw them. */
export interface PieceCounts {
  node: Record<string, PieceCount>;
  session: Record<string, PieceCount>;
  part: Record<string, PieceCount>;
}

export const emptyCounts = (): PieceCounts => ({ node: {}, session: {}, part: {} });

type Countable = Pick<BuildComment, "nodeId" | "sessionKey" | "partKey" | "workKind" | "deletedAt">;

/** Add one comment to the counts: a suggestion counts as a suggestion and a comment of any other kind as a comment. A deleted one counts for nothing. */
export function countComment(counts: PieceCounts, comment: Countable, delta = 1): PieceCounts {
  if (isDeleted(comment)) return counts;
  const key = pieceKeyOf(comment);
  if (!key) return counts;
  const group = key.kind === "step" ? "node" : key.kind;
  const id = key.kind === "step" ? key.id : key.key;
  const before = counts[group][id] ?? { comments: 0, suggestions: 0 };
  const field = comment.workKind === "suggestion" ? "suggestions" : "comments";
  const next = { ...before, [field]: Math.max(0, before[field] + delta) };
  const copy = { ...counts, [group]: { ...counts[group] } };
  if (next.comments === 0 && next.suggestions === 0) delete copy[group][id];
  else copy[group][id] = next;
  return copy;
}

export function countsOf(rows: readonly Countable[]): PieceCounts {
  return rows.reduce<PieceCounts>((counts, row) => countComment(counts, row), emptyCounts());
}

/**
 * SW-03a P5: one count for many pieces: a step's group (the step, the tiles sent with it, its outputs), summed from the counts the
 * page already fetched, so no tile is read again. Null at zero.
 */
export function sumCounts(counts: Record<string, PieceCount>, ids: readonly string[]): PieceCount | null {
  const total = [...new Set(ids)].reduce((sum, id) => ({ comments: sum.comments + (counts[id]?.comments ?? 0), suggestions: sum.suggestions + (counts[id]?.suggestions ?? 0) }), { comments: 0, suggestions: 0 });
  return total.comments > 0 || total.suggestions > 0 ? total : null;
}

/** "3 comments · 1 suggestion": each part only when it is more than none; null at zero, so nothing is drawn. */
export function countsLine(count: PieceCount | null | undefined): string | null {
  if (!count) return null;
  const parts = [count.comments > 0 ? WORK_COPY.comments(count.comments) : null, count.suggestions > 0 ? WORK_COPY.suggestions(count.suggestions) : null].filter((part): part is string => part !== null);
  return parts.length ? parts.join(" · ") : null;
}
