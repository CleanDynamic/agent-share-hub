// =============================================================================
// MC-05 — every send kept as a source
// =============================================================================
// A finish used to parse the joined, redacted text into a proposal and then
// throw the text away. Now the redacted copy is written to the private imports
// bucket at {user}/sources/{import}.txt and a row in public.import_sources says
// what it is, in the same transaction as the proposal
// (public.import_complete_source, 20261226120000_mc05_sources.sql).
//
// WHAT THIS FILE DECIDES. Only what the database cannot know: the title, the
// tool, the manifest of entries. Everything else is the server's own: the
// connected tool's client_id is read from the verified token inside the
// function, the findings and the revision from the import row, how it arrived
// and the known losses from MC-03's provenance.
//
// UNTIL THE MIGRATION IS APPLIED the table is not there; sourcesLive says so
// and the finish keeps no copy, as before. import_raw_overdue is the same: an
// absent function is an empty list.
//
// NOTHING HERE READS CONTENT BEYOND THE PROPOSED TITLE, which the reader
// already wrote into the proposal. Paths are ids.
// =============================================================================

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "./database.types.ts";

type Client = SupabaseClient<Database>;

/** PostgREST's "no such table" (newer and older) and Postgres's own. */
const NO_TABLE = new Set(["PGRST205", "PGRST200", "42P01"]);

/** The longest title a source keeps (the column's CHECK). */
export const SOURCE_TITLE_MAX = 200;

/** The redacted copy's path: the builder's folder, sources/, named by the import that wrote it. */
export function sourcePath(userId: string, importId: string): string {
  return `${userId}/sources/${importId}.txt`;
}

/** The harness a reader names, when it names one: the source came from that tool, whoever carried it. */
const READER_TOOL: Record<string, string> = {
  chatgpt: "ChatGPT",
  claude: "Claude",
  "claude-code": "Claude Code",
  codex: "Codex",
  comfyui: "ComfyUI",
  "gemini-cli": "Gemini CLI",
  lovable: "Lovable",
  n8n: "n8n",
  // MC-12: a notebook is Jupyter's or Colab's; the reader's id does not say which, so the send's client names it.
};

/** The connected tool a send named at begin (the six the import_sessions CHECK admits). */
const CLIENT_TOOL: Record<string, string> = {
  claude: "Claude",
  "claude-code": "Claude Code",
  chatgpt: "ChatGPT",
  cursor: "Cursor",
};

/**
 * The tool a source came from: the reader's harness when it names one, else the connected tool the send named, else
 * null. Nothing maps an OAuth client_id to a name yet (design/audits/mc/mc-05-before.md); the id is stored beside it.
 */
export function toolOf(readerId: string, client: string | null | undefined): string | null {
  return READER_TOOL[readerId] ?? CLIENT_TOOL[client ?? ""] ?? null;
}

/** One line, at most SOURCE_TITLE_MAX characters, or null. */
export function sourceTitle(proposed: string | null | undefined, hint: string | null | undefined): string | null {
  for (const candidate of [proposed, hint]) {
    const line = (candidate ?? "").replace(/\s+/g, " ").trim();
    if (line) return line.length > SOURCE_TITLE_MAX ? `${line.slice(0, SOURCE_TITLE_MAX - 1).trimEnd()}…` : line;
  }
  return null;
}

/** An entry of a source's manifest: never its contents. */
export interface SourceEntry {
  name: string;
  media_type: string;
  size: number;
  sha256: string;
}

/** What import_complete_source is handed beside the result. */
export interface SourceFacts {
  title: string | null;
  tool: string | null;
  entries: SourceEntry[];
  project_hints: Record<string, unknown>;
  redacted_path: string;
}

/** The entry name for the joined text: the sender's hint when it reads as a file name, else "session.txt". */
export function entryName(hint: string | null | undefined): string {
  const line = (hint ?? "").trim();
  return /^[\w .()\-]{1,120}\.[A-Za-z0-9]{1,8}$/.test(line) ? line : "session.txt";
}

/**
 * True when public.import_sources is there. "absent" when the migration is not applied; "unknown" when the probe
 * failed for another reason, and then the finish keeps no copy rather than failing the send.
 */
export async function sourcesLive(supabase: Client): Promise<"live" | "absent" | "unknown"> {
  try {
    // deno-lint-ignore no-explicit-any
    const { error } = await (supabase.from as any)("import_sources").select("id").limit(1);
    if (!error) return "live";
    const code = (error as { code?: unknown }).code;
    return typeof code === "string" && NO_TABLE.has(code) ? "absent" : "unknown";
  } catch {
    return "unknown";
  }
}

/**
 * The caller's chunk objects that should already be gone (their import finished, or ran past its seven days), by
 * path. Empty when the function is not there, or could not be read.
 */
export async function rawOverdue(supabase: Client): Promise<string[]> {
  try {
    // deno-lint-ignore no-explicit-any
    const { data, error } = await (supabase.rpc as any)("import_raw_overdue", {});
    if (error) return [];
    return Array.isArray(data) ? data.filter((p): p is string => typeof p === "string") : [];
  } catch {
    return [];
  }
}
