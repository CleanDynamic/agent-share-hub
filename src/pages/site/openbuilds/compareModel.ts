/* CM-08 Part 2: Compare, a suggested edit beside the step it came from. PURE: the thread and the page's work in, the window's view out.

   MATCHING. The original is the suggestion's own target: the attachment's `build_id` and `node_id`, and the step as it was kept in the
   snapshot's `was`. Never a step number, never a place in a run (`matchNodes` is not asked). The live step is the one the page already
   read by that id (`readCardWork` reads every attached step by id); a step the build no longer has is simply not there.

   THREE STATES. The target unchanged since the edit: Original and Suggested. Changed since: Original as it was, Suggested and Original
   now, as CS-08's Use this offers them. Removed: the kept snapshot, with "This step has since been removed". */

import { cardAttachment, type CardAttachment } from "@/components/post/postCardModel";
import type { CardNode, CardWork } from "@/lib/openbuilds/cardWork";
import { isSuggestionSnapshot } from "@/lib/openbuilds/pieceState";
import type { PostThread } from "@/lib/openbuilds/types";
import { readSnapshot, type PieceSnapshot } from "@/lib/social/work";

export const COMPARE_COPY = {
  title: "Compare",
  place: (name: string) => `Suggested edit in reply to ${name}`,
  choices: "Show",
  changes: "Changes",
  original: "Original",
  originalWas: "Original as it was",
  suggested: "Suggested",
  originalNow: "Original now",
  against: "Compared against",
  originalRow: (step: string, name: string) => `${step} as ${name} posted it`,
  suggestedRow: (handle: string) => `${handle}'s edit`,
  changed: "Changed",
  nowRow: (step: string) => `${step} as it is now`,
  changedSince: "The original changed after this edit was suggested, so all three are shown.",
  gone: "This step has since been removed",
  nothing: "Nothing changed",
  removed: "Removed",
  added: "Added",
  unchanged: (name: string) => `Original unchanged until ${name} uses it`,
  used: (name: string) => `${name} used this edit`,
  use: "Use this in a draft",
  missing: "This suggested edit is no longer here.",
} as const;

/** The fields a suggested edit can change, in the order Changes lists them. */
export type CompareField = "title" | "prompt" | "code" | "model" | "harness" | "tiles";

export const FIELD_WORDS: Record<CompareField, string> = {
  title: "Title",
  prompt: "Prompt",
  code: "Code",
  model: "Model",
  harness: "Harness",
  tiles: "Tiles",
};

/** "The prompt", "The model and the harness". */
export function changedSentence(fields: readonly CompareField[]): string {
  if (fields.length === 0) return COMPARE_COPY.nothing;
  const words = fields.map((field) => `the ${FIELD_WORDS[field].toLowerCase()}`);
  const joined = words.length === 1 ? words[0] : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
  return joined.charAt(0).toUpperCase() + joined.slice(1);
}

/** One line of a field's change: removed, added, or kept around them. */
export interface CompareLine {
  mark: "removed" | "added" | "same";
  text: string;
}

export interface FieldChange {
  field: CompareField;
  label: string;
  lines: CompareLine[];
}

/** A version of the step, as the Original and Suggested choices draw it. */
export interface CompareVersion {
  title: string | null;
  /** "Prompt" or "Code": the words' field. */
  wordsLabel: string;
  text: string;
  model: string | null;
  harness: string | null;
  tiles: string[];
}

export interface CompareView {
  postId: string;
  position: number;
  /** "Step 2 · Prompt". */
  eyebrow: string;
  /** "Step 2", for the fact rows. */
  step: string;
  title: string;
  /** Who the reply answers, for the place line. */
  inReplyTo: string;
  /** The builder of the target, by name, for "as Maya posted it" and the footer. */
  builder: string;
  builderId: string | null;
  /** The person who suggested it, as "@ana". */
  author: string;
  /** When the original was posted (the build's posting), and when the edit was suggested. */
  originalAt: string | null;
  suggestedAt: string;
  /** same: the target as it was; changed: it changed since; gone: it was removed. */
  state: "same" | "changed" | "gone";
  original: CompareVersion;
  suggested: CompareVersion;
  /** The target as it is now, only when it changed since. */
  now: CompareVersion | null;
  changes: FieldChange[];
  /** The fields that changed, for the "Changed" row. */
  fields: CompareField[];
  /** CS-08's Use this, for the builder: `/compose/<build>?use=reply:<post>:<position>`. Null when it cannot be used from here. */
  buildId: string | null;
  /** The address of the step on its build, when it can be read. */
  slug: string | null;
}

/* ── lines ── */

const linesOf = (value: string): string[] => (value === "" ? [] : value.replace(/\r\n/g, "\n").split("\n"));

/** The lines that turn `before` into `after`, by their longest run in common: removed lines, then added ones, where they differ. */
export function lineChanges(before: string, after: string): CompareLine[] {
  const a = linesOf(before);
  const b = linesOf(after);
  const width = b.length + 1;
  const table = new Uint32Array((a.length + 1) * width);
  for (let i = a.length - 1; i >= 0; i -= 1) {
    for (let j = b.length - 1; j >= 0; j -= 1) {
      table[i * width + j] = a[i] === b[j] ? table[(i + 1) * width + j + 1] + 1 : Math.max(table[(i + 1) * width + j], table[i * width + j + 1]);
    }
  }
  const out: CompareLine[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      out.push({ mark: "same", text: a[i] });
      i += 1;
      j += 1;
    } else if (i < a.length && (j === b.length || table[(i + 1) * width + j] >= table[i * width + j + 1])) {
      out.push({ mark: "removed", text: a[i] });
      i += 1;
    } else {
      out.push({ mark: "added", text: b[j] });
      j += 1;
    }
  }
  return out;
}

/* ── versions ── */

const clean = (value: unknown): string => (typeof value === "string" ? value : "");
const orNull = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value : null);

const wordsField = (type: string): "prompt" | "code" => (type === "code" ? "code" : "prompt");

/** The tiles of a group, by title, in their order. */
const tileNames = (children: readonly { title?: string | null; type?: string }[] | undefined): string[] =>
  (children ?? []).map((child) => (child.title?.trim() ? child.title.trim() : (child.type ?? "Tile")));

function versionOf(type: string, title: string | null, payload: PieceSnapshot["payload"], tiles: string[]): CompareVersion {
  return { title: orNull(title), wordsLabel: FIELD_WORDS[wordsField(type)], text: clean(payload.text), model: orNull(payload.model), harness: orNull(payload.tool), tiles };
}

/** The live node as the snapshot reads it. A code step keeps its lines in `payload.source`. */
function liveSnapshot(node: CardNode): PieceSnapshot {
  const payload = (node.payload && typeof node.payload === "object" && !Array.isArray(node.payload) ? node.payload : {}) as Record<string, unknown>;
  const text = node.text ?? (clean(payload.text) || clean(payload.source));
  const model = node.model ?? orNull(payload.model);
  const tool = node.tool ?? orNull(payload.tool);
  return { type: node.type, title: node.title, payload: { text, ...(model ? { model } : null), ...(tool ? { tool } : null) } };
}

/** What changed from one version to the other, field by field, in Changes' order. */
export function fieldChanges(type: string, before: CompareVersion, after: CompareVersion): FieldChange[] {
  const out: FieldChange[] = [];
  const add = (field: CompareField, a: string, b: string) => {
    if (a === b) return;
    out.push({ field, label: FIELD_WORDS[field], lines: lineChanges(a, b) });
  };
  add("title", before.title ?? "", after.title ?? "");
  add(wordsField(type), before.text, after.text);
  add("model", before.model ?? "", after.model ?? "");
  add("harness", before.harness ?? "", after.harness ?? "");
  add("tiles", before.tiles.join("\n"), after.tiles.join("\n"));
  return out;
}

/* ── finding it ── */

/** A post of the thread, at any depth. */
function findPost(thread: PostThread, id: string): PostThread | null {
  if (thread.id === id) return thread;
  for (const reply of thread.replies) {
    const found = findPost(reply, id);
    if (found) return found;
  }
  return null;
}

/** The parent of a post in the thread, at any depth. */
function parentOf(thread: PostThread, id: string): PostThread | null {
  for (const reply of thread.replies) {
    if (reply.id === id) return thread;
    const found = parentOf(reply, id);
    if (found) return found;
  }
  return null;
}

const nameOf = (author: PostThread["author"]): string => author?.name?.trim() || (author?.handle ? `@${author.handle}` : "") || "Someone";
const handleOf = (author: PostThread["author"]): string => (author?.handle ? `@${author.handle}` : author?.name?.trim() || "Someone");

/** `"<post id>:<position>"` from the address, or null. */
export function parseCompareKey(value: string | null): { postId: string; position: number } | null {
  if (!value) return null;
  const at = value.lastIndexOf(":");
  if (at <= 0) return null;
  const position = Number(value.slice(at + 1));
  return Number.isInteger(position) && position >= 0 ? { postId: value.slice(0, at), position } : null;
}
export const compareKey = (postId: string, position: number): string => `${postId}:${position}`;

/**
 * The window's view of one reply's suggested edit, or null when the post or its attachment is not a suggestion in this thread.
 * The original is read from the attachment's own target and kept snapshot; the live step by the same id.
 */
export function compareOf(thread: PostThread, work: CardWork, postId: string, position: number): CompareView | null {
  const reply = findPost(thread, postId);
  const attachment = reply?.attachments.find((entry) => entry.position === position);
  if (!reply || !attachment || attachment.kind !== "step" || !isSuggestionSnapshot(attachment.snapshot)) return null;
  const snapshot = readSnapshot(attachment.snapshot);
  if (!snapshot) return null;

  const facts = attachment.buildId ? work.builds.get(attachment.buildId) : undefined;
  const node = attachment.buildId && attachment.nodeId ? (work.nodes.get(attachment.buildId) ?? []).find((candidate) => candidate.id === attachment.nodeId) : undefined;
  const drawn: CardAttachment | null = cardAttachment(reply, attachment, work, new Map());
  const piece = drawn && (drawn.kind === "step" || drawn.kind === "piece") ? drawn.piece : null;

  const was = snapshot.was ?? { title: snapshot.title, payload: snapshot.payload };
  const original = versionOf(snapshot.type, was.title, was.payload, tileNames(snapshot.was?.children ?? snapshot.children));
  const suggested = versionOf(snapshot.type, snapshot.title, snapshot.payload, tileNames(snapshot.children));

  // The target as it is now, by its own id. A build the reader can read with the step gone from it: removed. Its tiles are not read
  // here, so "changed since" is the step's own words, model, harness and title.
  const live = node ? liveSnapshot(node) : null;
  const liveVersion = live ? versionOf(live.type, live.title, live.payload, original.tiles) : null;
  const state: CompareView["state"] = liveVersion ? (fieldChanges(snapshot.type, original, liveVersion).length > 0 ? "changed" : "same") : facts ? "gone" : "same";
  const now = state === "changed" ? liveVersion : null;

  const changes = fieldChanges(snapshot.type, original, suggested);
  const step = piece?.badge && piece.badge !== "·" ? `Step ${piece.badge}` : "The step";
  const parent = parentOf(thread, reply.id);
  const builderName = facts?.builder ? `@${facts.builder}` : piece?.builder ? `@${piece.builder}` : "the builder";
  // The post's starter is usually the builder; when they are, their name reads as the picture does ("as Maya posted it").
  const builder = facts?.builderId && facts.builderId === thread.authorId ? nameOf(thread.author).split(/\s+/)[0] : builderName;

  return {
    postId,
    position,
    eyebrow: piece?.place ?? step,
    step,
    title: original.title ?? suggested.title ?? piece?.place ?? step,
    inReplyTo: nameOf((parent ?? thread).author),
    builder,
    builderId: facts?.builderId ?? piece?.builderId ?? null,
    author: handleOf(reply.author),
    originalAt: facts?.published_at ?? null,
    suggestedAt: reply.createdAt,
    state,
    original,
    suggested,
    now,
    changes,
    fields: changes.map((change) => change.field),
    buildId: state === "gone" ? null : (attachment.buildId ?? null),
    slug: facts?.slug && facts.status !== "draft" ? facts.slug : null,
  };
}

/** "16 Dec, 09:12", in the reader's own time. */
export function compareTime(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  const day = date.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  const time = date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  return `${day}, ${time}`;
}
