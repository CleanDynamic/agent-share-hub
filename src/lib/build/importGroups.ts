// SW-04: a session from a chat lands as groups, the way the builder pressed Enter.
//
// WHAT A READER SAYS. Each prompt event may carry `payload.items` (`ProposedItem` in the intake envelope): a file, image or
// attachment that travelled with that message. "sent": the builder sent it with the message; "made": the harness wrote or
// returned it in answer; "loose": the reader could not tell which message it belongs to. A proposal stored before readers
// carried items has none: then the names the Claude.ai reader left on the turn ("[files on this turn: a.png]") are read as
// sent, exactly as adding one prompt has always read them.
//
// WHAT LANDS. One group per prompt, written in one batch with it, so a half-written group is never seen:
//   the prompt, its text without the files marker, using each sent file as an input in the export's order;
//   each sent file, an attachment of the prompt (`attachments.ts`: a top-level File with `attached: true`, used by it alone);
//   each made file, a top-level File with `made_by` the prompt, as "made in step n" already reads it;
//   each loose file, a File tile of its own in the session (`step: true`), where the builder can send it with a step.
// The ids are made here, so the prompt's inputs and the files' `made_by` can name each other in the same insert.
//
// An attachment's text (a Claude.ai attachment's extracted_content) stays in the prompt's text under its marker, as the reader
// wrote it: a File node has no place for a file's whole text, and nothing the export carried is dropped. Its first lines are
// the file's preview.
//
// PURE: rows and lists only. `addSession.ts` writes them.

import type { Json } from "@/integrations/supabase/types";

import { ATTACHMENTS_MAX, namedFilesOf } from "./attachments";
import { creditColumn } from "./contributors";
import { REPLY_MAX } from "./composePrompts";
import { FILE_TYPE, previewOf } from "./graph";
import type { BuildNodeInsert } from "./types";

/** One file, image or attachment of a prompt, as the intake envelope carries it. */
export interface ImportItem {
  role: "sent" | "made" | "loose";
  name: string;
  text: string | null;
  mime: string | null;
  size: number | null;
}

const ROLES: ReadonlySet<string> = new Set(["sent", "made", "loose"]);

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

/** An item read from stored JSON, or null when it is not one. Nothing in it is acted on. */
function itemOf(value: unknown): ImportItem | null {
  if (!isRecord(value) || typeof value.role !== "string" || !ROLES.has(value.role)) return null;
  const name = typeof value.name === "string" ? value.name.trim() : "";
  if (!name) return null;
  return {
    role: value.role as ImportItem["role"],
    name,
    text: typeof value.text === "string" && value.text.trim() ? value.text : null,
    mime: typeof value.mime === "string" && value.mime.trim() ? value.mime.trim() : null,
    size: typeof value.size === "number" && Number.isFinite(value.size) && value.size >= 0 ? value.size : null,
  };
}

/** True when the event says where its files went: it carries `items`, even an empty list. */
export const carriesItems = (payload: unknown): boolean => isRecord(payload) && Array.isArray(payload.items);

/**
 * True when the proposal comes from a reader that places files: any of its events carries `items`. Then an event without them
 * has none, even when its text still names a file (a reply whose file went to the prompt it answered).
 */
export const proposalPlacesFiles = (events: readonly { payload?: unknown }[]): boolean => events.some((event) => carriesItems(event.payload));

/**
 * The items of one prompt, in the export's order. A payload with `items` is read as it is. Without them, a proposal that places
 * files (`placed`) has none here; one stored before SW-04 reads the names the files marker left on its text as sent with it.
 */
export function itemsOfPrompt(payload: { text: string; items?: unknown }, placed = false): ImportItem[] {
  if (carriesItems(payload)) return (payload.items as unknown[]).map(itemOf).filter((item): item is ImportItem => item !== null);
  if (placed) return [];
  return namedFilesOf(payload.text).names.map((name) => ({ role: "sent", name, text: null, mime: null, size: null }));
}

/** What one prompt of an import becomes, before ids and places are given. */
export interface PromptGroup {
  text: string;
  reply: string | null;
  sourceRef: { source: string; session_id: string; index: number };
  items: readonly ImportItem[];
}

/** The rows of one group: the prompt first, then what was sent with it, what it made, and any file left loose on its turn. */
export interface GroupRows {
  prompt: BuildNodeInsert;
  files: BuildNodeInsert[];
}

export interface GroupRowsInput {
  buildId: string;
  importId: string;
  model: string | null;
  prompts: readonly PromptGroup[];
  /** The first top-level position. */
  from: number;
  credit?: string | null;
  /** Makes a node id; `crypto.randomUUID` unless a test gives its own. */
  newId?: () => string;
}

const uuid = (): string => crypto.randomUUID();

/** The File's payload: its name, and what the export said of it. */
function filePayload(item: ImportItem): Record<string, Json> {
  const payload: Record<string, Json> = { title: item.name };
  if (item.size !== null) payload.size = item.size;
  if (item.mime) payload.mime = item.mime;
  const preview = item.text ? previewOf(item.text) : [];
  if (preview.length > 0) payload.preview = preview;
  return payload;
}

/**
 * Every prompt of a session as a group of rows, placed one after another from `from`: each prompt, then its files. Sent files
 * past `ATTACHMENTS_MAX` on one prompt are not written, as the one-prompt add never wrote them.
 */
export function groupRows({ buildId, importId, model, prompts, from, credit = null, newId = uuid }: GroupRowsInput): GroupRows[] {
  let position = from;
  return prompts.map((prompt) => {
    const promptId = newId();
    // Where the files were read: the turn, kept as provenance. Not `index`, which names the prompt a tile was picked from.
    const fileRef = { source: prompt.sourceRef.source, session_id: prompt.sourceRef.session_id, import_session_id: importId, turn: prompt.sourceRef.index } as unknown as Json;
    const row = (id: string, payload: Record<string, Json>): BuildNodeInsert => ({ ...creditColumn(credit), id, build_id: buildId, parent_id: null, position: position++, type: FILE_TYPE, title: null, payload: payload as Json, source_ref: fileRef });

    const promptRow: BuildNodeInsert = { ...creditColumn(credit), id: promptId, build_id: buildId, parent_id: null, position: position++, type: "prompt", title: null, payload: {} as Json, source_ref: { ...prompt.sourceRef, import_session_id: importId } as unknown as Json };
    const files: BuildNodeInsert[] = [];
    const uses: { kind: "file"; node_id: string }[] = [];

    for (const item of prompt.items.filter((candidate) => candidate.role === "sent").slice(0, ATTACHMENTS_MAX)) {
      const id = newId();
      uses.push({ kind: "file", node_id: id });
      files.push(row(id, { ...filePayload(item), attached: true }));
    }
    for (const item of prompt.items.filter((candidate) => candidate.role === "made")) files.push(row(newId(), { ...filePayload(item), made_by: promptId }));
    for (const item of prompt.items.filter((candidate) => candidate.role === "loose")) files.push(row(newId(), { ...filePayload(item), step: true }));

    promptRow.payload = {
      text: namedFilesOf(prompt.text).text,
      ...(model ? { model } : null),
      ...(prompt.reply ? { reply: prompt.reply.slice(0, REPLY_MAX) } : null),
      ...(uses.length > 0 ? { uses } : null),
    } as Json;
    return { prompt: promptRow, files };
  });
}

/** The groups' rows flat, in order. */
export const rowsOfGroups = (groups: readonly GroupRows[]): BuildNodeInsert[] => groups.flatMap((group) => [group.prompt, ...group.files]);

/**
 * The rows in batches of at most `max`, a group never split across two: a group bigger than `max` is a batch of its own.
 * Each batch says how many prompts it holds, for the count the page shows.
 */
export function groupBatches(groups: readonly GroupRows[], max: number): { rows: BuildNodeInsert[]; prompts: number }[] {
  const batches: { rows: BuildNodeInsert[]; prompts: number }[] = [];
  let current: { rows: BuildNodeInsert[]; prompts: number } = { rows: [], prompts: 0 };
  for (const group of groups) {
    const rows = [group.prompt, ...group.files];
    if (current.rows.length > 0 && current.rows.length + rows.length > max) {
      batches.push(current);
      current = { rows: [], prompts: 0 };
    }
    current.rows.push(...rows);
    current.prompts += 1;
  }
  if (current.rows.length > 0) batches.push(current);
  return batches;
}

/** How many files the groups place: sent with a prompt, made by one, and left loose. */
export function itemCounts(prompts: readonly Pick<PromptGroup, "items">[]): { sent: number; made: number; loose: number } {
  const counts = { sent: 0, made: 0, loose: 0 };
  for (const prompt of prompts) for (const item of prompt.items) counts[item.role] += 1;
  return counts;
}
