/* MC-05: the builder's Sources. Every send kept as a source: what it is, where it came from, and its copy with secrets
   removed in the private imports bucket (`public.import_sources`, 20261226120000_mc05_sources.sql).

   THE TABLE IS NEWER THAN THE GENERATED TYPES, and until the migration is applied it does not exist. A read that finds
   it missing says `live: false` and the Drafts page shows sessions as before; nothing here throws for a missing table.

   Deleting is the builder's, from the browser: the row is marked (the database sets the time), every revision's copy
   is removed from the bucket, and then the row's path is cleared. A connected tool is refused by the database. A draft
   made from the source keeps its text: it holds a copy of what it took, never a link to the source's text. */

import { supabase } from "@/integrations/supabase/client";

/** One source, as the Drafts page lists it. Metadata only: the text stays in the bucket. */
export interface SourceSummary {
  id: string;
  /** The harness or app it came from ("Claude Code"), or null when not known. */
  tool: string | null;
  title: string | null;
  /** How it arrived (MC-03's word): export_file, session_log, paste, model_supplied, or null when not said. */
  sourceKind: string | null;
  revision: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface SourcesRead {
  /** The table exists. False until the MC-05 migration is applied. */
  live: boolean;
  /** Sources kept (not deleted). */
  count: number;
  /** The latest few, newest first. */
  latest: SourceSummary[];
}

export const SOURCES_NOT_LIVE: SourcesRead = { live: false, count: 0, latest: [] };

/** The sources the Drafts page lists before the hub (MC-07) shows them all. */
export const LATEST_SOURCES = 4;

/** The table is missing only when the error's code says so: PostgREST PGRST205 (or PGRST200), Postgres 42P01. */
const MISSING_TABLE_CODES = new Set(["PGRST205", "PGRST200", "42P01"]);

export const isMissingTable = (error: unknown): boolean => {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" && MISSING_TABLE_CODES.has(code);
};

interface SourceRow {
  id: string;
  tool: string | null;
  title: string | null;
  source_kind: string | null;
  revision: number | null;
  created_at: string;
  updated_at: string | null;
  deleted_at: string | null;
}

type Answer<T> = PromiseLike<{ data: T | null; error: unknown; count?: number | null }>;

/** The slice of the client these reads use: narrow, so a test can stand in for it. */
export interface SourcesClient {
  from: (table: string) => {
    select: (columns: string, options?: { count?: "exact" }) => {
      eq: (column: string, value: string) => {
        is: (column: string, value: null) => {
          order: (column: string, options: { ascending: boolean }) => { limit: (n: number) => Answer<SourceRow[]> };
        };
      };
    };
    update: (patch: Record<string, unknown>) => {
      eq: (column: string, value: string) => { select: (columns: string) => Answer<Array<{ id: string }>> };
    };
  };
  storage: { from: (bucket: string) => { remove: (paths: string[]) => PromiseLike<{ error: unknown }> } };
}

const db = (): SourcesClient => supabase as unknown as SourcesClient;

const SOURCE_COLUMNS = "id, tool, title, source_kind, revision, created_at, updated_at, deleted_at";

const toSummary = (row: SourceRow): SourceSummary => ({
  id: row.id,
  tool: row.tool,
  title: row.title,
  sourceKind: row.source_kind,
  revision: row.revision ?? 1,
  createdAt: row.created_at,
  updatedAt: row.updated_at ?? row.created_at,
  deletedAt: row.deleted_at,
});

/** The builder's kept sources: how many, and the latest few. `live: false` until the migration is applied. */
export async function listSources(userId: string | null, limit = LATEST_SOURCES, client: SourcesClient = db()): Promise<SourcesRead> {
  if (!userId) return SOURCES_NOT_LIVE;
  const { data, error, count } = await client
    .from("import_sources")
    .select(SOURCE_COLUMNS, { count: "exact" })
    .eq("user_id", userId)
    .is("deleted_at", null)
    .order("updated_at", { ascending: false })
    .limit(limit);
  if (error) {
    if (isMissingTable(error)) return SOURCES_NOT_LIVE;
    throw error;
  }
  const rows = (data ?? []).map(toSummary);
  return { live: true, count: count ?? rows.length, latest: rows };
}

/** The private bucket the copies are in, and a copy's path: the builder's folder, sources/, the import that wrote it. */
export const IMPORTS_BUCKET = "imports";
export const sourceCopyPath = (userId: string, importId: string): string => `${userId}/sources/${importId}.txt`;

/** What deleting needs beyond the client above: the imports whose copies belong to the source. */
export interface ImportsOfSource {
  (sourceId: string): Promise<string[]>;
}

const importsOfSource: ImportsOfSource = async (sourceId) => {
  const { data, error } = await (supabase as unknown as {
    from: (t: string) => { select: (c: string) => { eq: (c: string, v: string) => PromiseLike<{ data: Array<{ id: string }> | null; error: unknown }> } };
  })
    .from("import_sessions")
    .select("id")
    .eq("source_id", sourceId);
  if (error) throw error;
  return (data ?? []).map((row) => row.id);
};

/**
 * Deletes a source: marks it (the database sets the time and refuses a connected tool), removes every revision's copy,
 * then clears the path. Answers false when the row was not the builder's. If the copies cannot be removed the source
 * is still deleted (it is gone from every list) and its path is kept, so a later delete removes them.
 */
export async function deleteSource(
  userId: string,
  sourceId: string,
  client: SourcesClient = db(),
  imports: ImportsOfSource = importsOfSource,
): Promise<boolean> {
  const marked = await client.from("import_sources").update({ deleted_at: new Date().toISOString() }).eq("id", sourceId).select("id");
  if (marked.error) throw marked.error;
  if (!marked.data || marked.data.length === 0) return false;

  const paths = (await imports(sourceId)).map((importId) => sourceCopyPath(userId, importId));
  if (paths.length > 0) {
    const removed = await client.storage.from(IMPORTS_BUCKET).remove(paths);
    if (removed.error) throw removed.error;
  }
  const cleared = await client.from("import_sources").update({ redacted_path: null }).eq("id", sourceId).select("id");
  if (cleared.error) throw cleared.error;
  return true;
}
