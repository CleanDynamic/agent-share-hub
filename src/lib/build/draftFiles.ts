/* Files a connected tool uploaded for a draft (MC-06) stay in the private draft-files bucket (`public.draft_files`,
   20261227120000_mc06_composed_drafts.sql). Readers of a posted build cannot open them.

   MC-14: when the builder posts, under their own browser session, each checked file is moved into the build's own media:
   copied with uploadMedia (the File piece of the same name keeps it and points its payload.media_id at it, when exactly one
   has that name; otherwise it is the build's), the private row released (public.release_draft_file, 20270102120000_mc14_post_proposals.sql), and the private
   object removed. Post stops only for a file the move could not take, and says which.

   THE TABLE IS NEWER THAN THE GENERATED TYPES. Before MC-06 is applied it does not exist, no build has such a file, and Post
   goes ahead as before. Before MC-14 is applied release_draft_file is missing: nothing is moved and Post stops for the files
   still private, as it did. */

import { supabase } from "@/integrations/supabase/client";
import { deleteMedia, uploadMedia } from "./media";
import { isMissingTable } from "./sources";

type Answer<T> = PromiseLike<{ data: T | null; error: unknown }>;
type Chain<T> = Answer<T> & Record<string, (...args: unknown[]) => Chain<T>>;

/** The slice of the client this uses: narrow, so a test can stand in for it. */
export interface DraftFilesClient {
  from: (table: string) => Chain<unknown>;
  rpc?: (fn: string, args: Record<string, unknown>) => Answer<unknown>;
  storage?: { from: (bucket: string) => { download: (path: string) => Answer<Blob>; remove: (paths: string[]) => Answer<unknown> } };
}

/** What the move uses besides the client, so a test can stand in for it. */
export interface DraftFilesMover {
  upload: (input: { buildId: string; nodeId: string | null; file: File }) => Promise<{ id: string }>;
  undo: (mediaId: string) => Promise<void>;
}

const db = (): DraftFilesClient => supabase as unknown as DraftFilesClient;
const MOVER: DraftFilesMover = {
  upload: ({ buildId, nodeId, file }) => uploadMedia({ buildId, nodeId, file }),
  undo: (id) => deleteMedia(id),
};

/** Every word Post says about these files. */
export const DRAFT_FILES_COPY = {
  checkFailed: "Could not check this build's files. Try posting again.",
  stillPrivate: (names: string[]) => `${noun(names, "is", "are")} still private to the draft and must be moved into the build before you post it: ${listed(names)}.`,
  notMoved: (names: string[]) => `${noun(names, "could", "could")} not be moved into the build, so nothing was posted: ${listed(names)}. Try posting again, or remove ${names.length === 1 ? "it" : "them"} from the draft.`,
} as const;

function noun(names: string[], one: string, many: string): string {
  return names.length === 1 ? `This file ${one}` : `These files ${many}`;
}

function listed(names: string[]): string {
  const shown = names.slice(0, 3).join(", ");
  return names.length > 3 ? `${shown} and ${names.length - 3} more` : shown;
}

/** What Post says when it could not read the build's files. */
export const CHECK_FAILED = DRAFT_FILES_COPY.checkFailed;

/** One line naming the files to move before Post. The names are the builder's own, shown as text. */
export const privateFilesLine = (names: string[]): string => DRAFT_FILES_COPY.stillPrivate(names);

interface DraftFileRow {
  id: string;
  name: string;
  path: string;
  media_type: string;
}

const codeOf = (error: unknown) => (error as { code?: unknown } | null)?.code ?? null;
const log = (what: string, error: unknown) => {
  // eslint-disable-next-line no-console -- a deliberate, structured log: a code only, never a name
  console.error(`[Post] ${what}`, { code: codeOf(error) });
};

async function readFiles(buildId: string, client: DraftFilesClient): Promise<DraftFileRow[]> {
  const { data, error } = await client
    .from("draft_files")
    .select("id, name, path, media_type")
    .eq("build_id", buildId)
    .eq("state", "checked")
    .order("created_at", { ascending: true });
  if (error) {
    if (isMissingTable(error)) return [];
    log("draft_files read failed", error);
    throw new Error(CHECK_FAILED);
  }
  return (data ?? []) as DraftFileRow[];
}

/** The names of the files this build still holds in private draft storage, oldest first. Empty until MC-06 is applied. */
export async function filesStillPrivate(buildId: string, client: DraftFilesClient = db()): Promise<string[]> {
  return (await readFiles(buildId, client)).map((row) => row.name);
}

const MISSING_FUNCTION = new Set(["PGRST202", "42883"]);
const NO_FILE = "00000000-0000-0000-0000-000000000000";

/** Whether the move is live: release_draft_file answers for a file nobody has. */
async function moveLive(client: DraftFilesClient): Promise<boolean> {
  if (!client.rpc || !client.storage) return false;
  const { error } = await client.rpc("release_draft_file", { _file_id: NO_FILE });
  if (!error) return true;
  if (!MISSING_FUNCTION.has(String(codeOf(error)))) log("release_draft_file probe failed", error);
  return false;
}

interface Piece {
  id: string;
  payload: Record<string, unknown>;
}

/** The File piece of this name, when exactly one has it. */
async function pieceNamed(buildId: string, name: string, client: DraftFilesClient): Promise<Piece | null> {
  const { data, error } = await client.from("build_nodes").select("id, payload").eq("build_id", buildId).eq("type", "document").eq("payload->>title", name).limit(2);
  if (error) return null;
  const rows = (data ?? []) as Array<{ id: string; payload: unknown }>;
  if (rows.length !== 1) return null;
  const payload = rows[0].payload && typeof rows[0].payload === "object" && !Array.isArray(rows[0].payload) ? (rows[0].payload as Record<string, unknown>) : {};
  return { id: rows[0].id, payload };
}

/** The piece's payload, written whole. False when the write was refused. */
async function setPayload(piece: Piece, payload: Record<string, unknown>, client: DraftFilesClient): Promise<boolean> {
  const { error } = await client.from("build_nodes").update({ payload }).eq("id", piece.id);
  if (error) log("file piece write failed", error);
  return !error;
}

/**
 * One file into the build's media. False when it could not be taken; the private copy is then left as it was.
 *
 * The File piece of the same name is pointed at the copy (payload.media_id), so the posted build shows its name, size and
 * Download, as readerSteps reads a File piece. A file a step made keeps the reader's rule: kept, named, never downloaded.
 */
async function moveOne(buildId: string, row: DraftFileRow, client: DraftFilesClient, mover: DraftFilesMover): Promise<boolean> {
  const bucket = client.storage!.from("draft-files");
  const blob = await bucket.download(row.path);
  if (blob.error || !blob.data) {
    log("draft file download failed", blob.error);
    return false;
  }
  const piece = await pieceNamed(buildId, row.name, client);
  let media: { id: string };
  try {
    media = await mover.upload({ buildId, nodeId: piece?.id ?? null, file: new File([blob.data], row.name, { type: row.media_type }) });
  } catch (error) {
    // uploadMedia refuses a type or size the build's media does not take; the file stays private and is named.
    log("draft file upload failed", error);
    return false;
  }
  if (piece && !(await setPayload(piece, { ...piece.payload, media_id: media.id }, client))) {
    await mover.undo(media.id).catch(() => undefined);
    return false;
  }
  const released = await client.rpc!("release_draft_file", { _file_id: row.id });
  if (released.error || typeof released.data !== "string") {
    if (released.error) log("release_draft_file failed", released.error);
    // The piece goes back to what it held before, and the copy is taken back.
    if (piece) await setPayload(piece, piece.payload, client);
    await mover.undo(media.id).catch(() => undefined);
    return false;
  }
  // The row is gone and the build has its copy; an object left behind is unreadable and holds nothing new.
  const removed = await bucket.remove([released.data]);
  if (removed.error) log("draft file remove failed", removed.error);
  return true;
}

/**
 * Moves the build's private files into its own media, then throws a line naming any that could not be moved. Before MC-14's
 * migration nothing is moved and it throws for every file still private, as before.
 */
export async function refusePrivateFiles(buildId: string, client: DraftFilesClient = db(), mover: DraftFilesMover = MOVER): Promise<void> {
  const rows = await readFiles(buildId, client);
  if (rows.length === 0) return;
  if (!(await moveLive(client))) throw new Error(privateFilesLine(rows.map((row) => row.name)));
  const left: string[] = [];
  for (const row of rows) if (!(await moveOne(buildId, row, client, mover))) left.push(row.name);
  if (left.length > 0) throw new Error(DRAFT_FILES_COPY.notMoved(left));
}
