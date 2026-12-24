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
//   a file an earlier prompt made that this one reads: an input of the prompt (CN-07, H34), so its tag and the maker's "Used in"
//   are there from the start. It reads it when it was sent the same content again, or names the file word for word;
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
import { isContentHash, type ImportItem } from "./importItems";
import type { SentAgain } from "./attachments";
import { creditColumn } from "./contributors";
import { REPLY_MAX } from "./composePrompts";
import { FILE_TYPE, previewOf } from "./graph";
import { namesFile } from "./suggest";
import type { BuildNode, BuildNodeInsert } from "./types";

export { carriesItems, itemsOfPrompt, proposalPlacesFiles, type ImportItem } from "./importItems";

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

/** CN-07: the files the steps of one imported session made, name to the latest by place, for adding its prompts one at a time. */
export function madeNamesOfSession(tree: readonly Pick<BuildNode, "id" | "type" | "parent_id" | "position" | "payload" | "source_ref">[], importId: string): Map<string, string> {
  const from = new Set(tree.filter((node) => isRecord(node.source_ref) && node.source_ref.import_session_id === importId).map((node) => node.id));
  const files = tree.filter((node) => node.type === FILE_TYPE && node.parent_id === null && isRecord(node.payload) && typeof node.payload.made_by === "string" && from.has(node.payload.made_by));
  const out = new Map<string, string>();
  for (const node of [...files].sort((a, b) => (a.position ?? 0) - (b.position ?? 0))) {
    const title = (node.payload as { title?: unknown }).title;
    if (typeof title === "string" && title.trim()) out.set(nameKey(title), node.id);
  }
  return out;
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
  /** RT-10: the subagents the prompt started, inside it, each after the one that started it. */
  inside?: BuildNodeInsert[];
  files: BuildNodeInsert[];
  /** LP-08: a tile's id in its import, for what the import says of it. */
  localId?: string;
}

const rowsOfGroup = (group: GroupRows): BuildNodeInsert[] => [group.prompt, ...(group.inside ?? []), ...group.files];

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
  /** SW-04a: the build's files already holding a content hash (`filesByHash`): a file sent again links to one of them. */
  known?: ReadonlyMap<string, string>;
  /** CN-07: the ids among `known` a step made, when every step of the build stands before this session: sent again, one is an input. */
  knownMade?: ReadonlySet<string>;
}

/** A made file as a later prompt can read it. */
const nameKey = (name: string): string => name.trim().toLowerCase();

/**
 * CN-07 (H34): the made files a prompt reads because its words name them, exactly. `made` is every file name to the latest file of
 * that name made before it; a name the prompt brought a file of its own for (`sent`) is that file, not the made one.
 */
export function madeFilesNamed(text: string, made: ReadonlyMap<string, string>, sent: readonly string[] = []): string[] {
  const own = new Set(sent.map(nameKey));
  return [...made].filter(([name]) => !own.has(name) && namesFile(text, name)).map(([, id]) => id);
}

/**
 * SW-04a: the build's top-level files that carry a content hash (`source_ref.content_hash`), hash to the first one's id by
 * position. A build made before SW-04a has none, so nothing in it is ever linked or changed.
 */
export function filesByHash(tree: readonly Pick<BuildNode, "id" | "type" | "parent_id" | "position" | "source_ref">[]): Map<string, string> {
  const out = new Map<string, string>();
  const files = tree.filter((node) => node.type === FILE_TYPE && node.parent_id === null).sort((a, b) => (a.position ?? Number.MAX_SAFE_INTEGER) - (b.position ?? Number.MAX_SAFE_INTEGER));
  for (const node of files) {
    const hash = isRecord(node.source_ref) ? node.source_ref.content_hash : undefined;
    if (isContentHash(hash) && !out.has(hash)) out.set(hash, node.id);
  }
  return out;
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
export function groupRows({ buildId, importId, model, prompts, from, credit = null, newId = uuid, known = new Map(), knownMade = new Set() }: GroupRowsInput): GroupRows[] {
  let position = from;
  // SW-04a: every file with a content hash, the build's and this session's as they are written: the first place a file was sent.
  const seen = new Map(known);
  // CN-07: what the steps before have made: every id, and each name's latest file in this session.
  const made = new Set(knownMade);
  const madeNames = new Map<string, string>();
  return prompts.map((prompt) => {
    const promptId = newId();
    // Where the files were read: the turn, kept as provenance. Not `index`, which names the prompt a tile was picked from.
    const fileRef = { source: prompt.sourceRef.source, session_id: prompt.sourceRef.session_id, import_session_id: importId, turn: prompt.sourceRef.index } as unknown as Json;
    const row = (id: string, item: ImportItem, payload: Record<string, Json>): BuildNodeInsert => {
      if (item.hash && !seen.has(item.hash)) seen.set(item.hash, id);
      const source_ref = (item.hash ? { ...(fileRef as Record<string, Json>), content_hash: item.hash } : fileRef) as Json;
      return { ...creditColumn(credit), id, build_id: buildId, parent_id: null, position: position++, type: FILE_TYPE, title: null, payload: payload as Json, source_ref };
    };

    const promptRow: BuildNodeInsert = { ...creditColumn(credit), id: promptId, build_id: buildId, parent_id: null, position: position++, type: "prompt", title: null, payload: {} as Json, source_ref: { ...prompt.sourceRef, import_session_id: importId } as unknown as Json };
    const files: BuildNodeInsert[] = [];
    const uses: { kind: "file"; node_id: string }[] = [];
    const sentAgain: SentAgain[] = [];

    prompt.items
      .filter((candidate) => candidate.role === "sent")
      .slice(0, ATTACHMENTS_MAX)
      .forEach((item, at) => {
        // SW-04a: the same content sent before, in this build: a link to that file, never a second copy.
        const first = item.hash ? seen.get(item.hash) : undefined;
        if (first && made.has(first)) {
          if (!uses.some((use) => use.node_id === first)) uses.push({ kind: "file", node_id: first });
          return;
        }
        if (first) {
          sentAgain.push({ node_id: first, at });
          return;
        }
        const id = newId();
        uses.push({ kind: "file", node_id: id });
        files.push(row(id, item, { ...filePayload(item), attached: true }));
      });
    const text = namedFilesOf(prompt.text).text;
    for (const id of madeFilesNamed(text, madeNames, prompt.items.filter((item) => item.role === "sent").map((item) => item.name))) {
      if (!uses.some((use) => use.node_id === id)) uses.push({ kind: "file", node_id: id });
    }
    for (const item of prompt.items.filter((candidate) => candidate.role === "made")) {
      const id = newId();
      files.push(row(id, item, { ...filePayload(item), made_by: promptId }));
      made.add(id);
      madeNames.set(nameKey(item.name), id);
    }
    for (const item of prompt.items.filter((candidate) => candidate.role === "loose")) files.push(row(newId(), item, { ...filePayload(item), step: true, unplaced: true }));

    promptRow.payload = {
      text,
      ...(model ? { model } : null),
      ...(prompt.reply ? { reply: prompt.reply.slice(0, REPLY_MAX) } : null),
      ...(uses.length > 0 ? { uses } : null),
      ...(sentAgain.length > 0 ? { sent_again: sentAgain } : null),
    } as unknown as Json;
    return { prompt: promptRow, files };
  });
}

/** The groups' rows flat, in order. */
export const rowsOfGroups = (groups: readonly GroupRows[]): BuildNodeInsert[] => groups.flatMap(rowsOfGroup);

/**
 * The rows in batches of at most `max`, a group never split across two: a group bigger than `max` is a batch of its own.
 * Each batch says how many prompts it holds, for the count the page shows.
 */
export function groupBatches(groups: readonly GroupRows[], max: number): { rows: BuildNodeInsert[]; prompts: number }[] {
  const batches: { rows: BuildNodeInsert[]; prompts: number }[] = [];
  let current: { rows: BuildNodeInsert[]; prompts: number } = { rows: [], prompts: 0 };
  for (const group of groups) {
    const rows = rowsOfGroup(group);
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
