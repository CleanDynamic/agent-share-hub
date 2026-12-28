/**
 * VW-03 Part 1: what the output viewer shows: every file the build's steps made, in step order, and the comment's output it was
 * opened from. Code is the code viewer's (`codeFiles.ts`). A command, a text, a plan and a workflow keep their own windows.
 *
 * Nothing is numbered again here: a piece's number and its maker are `madePieces`' (placement.ts).
 *
 * PURE.
 */

import type { BuildComment } from "@/lib/social/types";
import { buildSteps, fileKindOf, type Step } from "./graph";
import { BUILD_MEDIA_BUCKET, type MediaRef } from "./media";
import { madePieces } from "./placement";
import type { BuildMedia, NodeTree } from "./types";

/** What draws an output on the stage. `file`: nothing here can, so it is the file's card. */
export type OutputStage = "text" | "html" | "picture" | "document" | "audio" | "video" | "file";

export interface OutputItem {
  /** The node, or the comment for a comment's output. */
  id: string;
  from: "step" | "comment";
  /** "2.1"; null when no step is known to have made it, and for a comment's output. */
  number: string | null;
  /** The step that made it, or the one a comment's output came from. Null: nobody said. */
  step: { id: string; number: string } | null;
  /** The file name; null for a comment's output, which keeps none. */
  name: string | null;
  /** The file's ending ("md"), or "". */
  ending: string;
  stage: OutputStage;
  /** Bytes, when known. */
  size: number | null;
  /** What the builder said it is. */
  words: string | null;
  /** The stored file, which `outputSource` signs; null when only its name was added. */
  source: MediaRef | null;
  /** Its picture: a video's still, a document's first page, an artifact's picture. */
  poster: MediaRef | null;
  width: number | null;
  height: number | null;
}

type Media = Pick<BuildMedia, "id" | "bucket" | "path" | "kind" | "mime" | "bytes" | "width" | "height" | "poster_path">;

const payloadOf = (node: NodeTree | undefined): Record<string, unknown> => (node?.payload && typeof node.payload === "object" && !Array.isArray(node.payload) ? (node.payload as Record<string, unknown>) : {});
const str = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value.trim() : null);
const flat = (tree: readonly NodeTree[]): NodeTree[] => tree.flatMap((node) => [node, ...flat(node.children ?? [])]);

export const endingOf = (name: string): string => (/\.([a-z0-9]+)$/i.exec(name)?.[1] ?? "").toLowerCase();

const AUDIO: ReadonlySet<string> = new Set(["mp3", "m4a", "wav", "ogg", "oga", "flac", "aac"]);
const VIDEO: ReadonlySet<string> = new Set(["mp4", "webm", "mov", "m4v"]);
/** Endings `fileKindOf` does not call text, whose bytes are. */
const PLAIN: ReadonlySet<string> = new Set(["csv", "tsv"]);
/** Text longer than this is a file to download: reading it in would hold up the page. */
export const TEXT_STAGE_MAX_BYTES = 1024 * 1024;

/** What draws a file, by its name and type. HTML is told by its name first: storage is told it is plain text. */
export function outputStageOf(name: string, mime: string | null, size: number | null = null): OutputStage {
  const ending = endingOf(name);
  const type = (mime ?? "").toLowerCase();
  if (ending === "html" || ending === "htm" || type.startsWith("text/html")) return "html";
  if (type.startsWith("audio/") || AUDIO.has(ending)) return "audio";
  if (type.startsWith("video/") || VIDEO.has(ending)) return "video";
  const kind = fileKindOf(name, mime);
  if (kind === "picture") return "picture";
  if (kind === "pdf") return "document";
  if (kind === "text" || kind === "code" || PLAIN.has(ending)) return size !== null && size > TEXT_STAGE_MAX_BYTES ? "file" : "text";
  return "file";
}

/** Whether the output viewer opens a piece: a made file with no reader of its own. */
export const isOutputFile = (step: Pick<Step, "kind" | "workflow">): boolean => step.kind === "file" && !step.workflow;

/** In step order, then as each step made them; what no step is known to have made comes last. */
export function inStepOrder<T extends { madeBy: { id: string; number: string } | null }>(pieces: readonly T[], steps: readonly Step[]): T[] {
  const at = new Map(steps.map((step, i) => [step.id, i]));
  const placeOf = (piece: T) => (piece.madeBy ? (at.get(piece.madeBy.id) ?? steps.length) : steps.length + 1);
  return pieces.map((piece, i) => ({ piece, i })).sort((a, b) => placeOf(a.piece) - placeOf(b.piece) || a.i - b.i).map(({ piece }) => piece);
}

export function outputItemsOf(tree: readonly NodeTree[], media: readonly Media[], comment?: BuildComment | null): OutputItem[] {
  const steps = buildSteps(tree);
  const nodes = new Map(flat(tree).map((node) => [node.id, node]));
  const files = new Map(media.map((row) => [row.id, row]));
  const made = madePieces(tree, steps);
  const items = inStepOrder(made.filter((piece) => isOutputFile(piece.step)), steps).map(({ step, madeBy }): OutputItem => {
    const payload = payloadOf(nodes.get(step.id));
    const file = files.get(str(payload.media_id) ?? "") ?? null;
    const name = str(payload.title) ?? step.title ?? step.defaultTitle;
    const size = typeof payload.size === "number" && payload.size >= 0 ? payload.size : (file?.bytes ?? null);
    return {
      id: step.id,
      from: "step",
      number: step.number || null,
      step: madeBy,
      name,
      ending: endingOf(name),
      stage: file ? outputStageOf(name, str(payload.mime) ?? file.mime, size) : "file",
      size,
      words: str(payload.summary),
      source: file ? { bucket: file.bucket, path: file.path, kind: file.kind } : null,
      poster: file?.poster_path ? { bucket: file.bucket, path: file.poster_path, kind: "image" } : null,
      width: file?.width ?? null,
      height: file?.height ?? null,
    };
  });
  const extra = comment ? commentOutputOf(comment, steps, new Map(made.map((piece) => [piece.step.id, piece.madeBy]))) : null;
  if (!extra) return items;
  // After what its step made; with no step named, or a step that made nothing, after everything of the steps before it.
  const at = new Map(steps.map((step, i) => [step.id, i]));
  const place = extra.step ? (at.get(extra.step.id) ?? Infinity) : Infinity;
  const after = items.filter((item) => item.step && (at.get(item.step.id) ?? Infinity) <= place).length;
  return place === Infinity ? [...items, extra] : [...items.slice(0, after), extra, ...items.slice(after)];
}

/** A comment's output as an item; null for a comment that carries none, and for one taken away. */
function commentOutputOf(comment: BuildComment, steps: readonly Step[], makerOf: ReadonlyMap<string, { id: string; number: string } | null>): OutputItem | null {
  const path = comment.mediaPath;
  if (!path || comment.workKind !== "output" || comment.isHidden || comment.deletedAt) return null;
  const kind = comment.mediaKind ?? "file";
  const step = steps.find((one) => one.id === comment.nodeId);
  return {
    id: comment.id,
    from: "comment",
    number: null,
    // On a piece a step made, it is that step's.
    step: step ? { id: step.id, number: step.number } : (makerOf.get(comment.nodeId ?? "") ?? null),
    name: null,
    ending: endingOf(path),
    stage: kind === "image" ? "picture" : kind === "video" ? "video" : outputStageOf(path, null),
    size: null,
    words: null,
    source: { bucket: BUILD_MEDIA_BUCKET, path, kind },
    poster: null,
    width: null,
    height: null,
  };
}
