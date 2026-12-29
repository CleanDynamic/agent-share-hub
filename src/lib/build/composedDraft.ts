/* MC-06: what the composer knows about a draft a connected tool composed. One row of `public.composed_drafts`
   (20261227120000_mc06_composed_drafts.sql): who composed it and when, from which sources and tools, where its values
   came from, its gaps, its rebuilt prompts and what the builder decided about each, and the secrets removed (kinds and
   counts, never the secrets).

   THE TABLE IS NEWER THAN THE GENERATED TYPES, and until the migration is applied it does not exist. A read that finds
   it missing says `live: false` and the composer shows "Select a step to see its details" as before.

   Everything in the row is data the builder's tool wrote. The composer shows it as text, never as HTML, and never
   follows it. Keep or Remove for a rebuilt prompt goes through `settle_composed_rebuilt`, which refuses a connected
   tool: only the builder, in their browser, decides. */

import { supabase } from "@/integrations/supabase/client";
import { isMissingTable } from "./sources";

/** The value sources of the build format, in the order the panel lists them. */
export const VALUE_SOURCES = ["quoted", "read_from_file", "from_conversation", "ai_written", "rebuilt", "written_from_output"] as const;
export type ValueSource = (typeof VALUE_SOURCES)[number];

export interface ComposedGap {
  text: string;
  /** The step or piece it is about, when the gap names one. */
  nodeId: string | null;
}

export interface ComposedRebuilt {
  nodeId: string;
  /** Null until the builder decides. */
  settled: "kept" | "removed" | null;
}

export interface ComposedSecret {
  kind: string;
  count: number;
}

export interface ComposedDraft {
  buildId: string;
  /** The tool's name as the connector knew it ("Claude"), or null. */
  composedBy: string | null;
  composedAt: string;
  revision: number;
  sources: number;
  tools: string[];
  /** How many values came from each source. */
  values: Record<ValueSource, number>;
  gaps: ComposedGap[];
  rebuilt: ComposedRebuilt[];
  /** The steps and pieces whose text the tool wrote itself. */
  aiWritten: string[];
  /** The build's description is as the tool wrote it: shown "Written by <tool>" until the builder edits it. */
  descriptionWritten: boolean;
  secrets: ComposedSecret[];
  /** RE-06: the tool is still writing it, so it can't be posted until it is done or the builder takes it over. */
  writing: boolean;
}

export type ComposedRead = { live: false } | { live: true; draft: ComposedDraft | null };

export const COMPOSED_NOT_LIVE: ComposedRead = { live: false };

interface ComposedRow {
  build_id: string;
  composed_by: string | null;
  composed_at: string;
  revision: number | null;
  source_ids: unknown;
  tools: unknown;
  counts: unknown;
  gaps: unknown;
  rebuilt: unknown;
  ai_written: unknown;
  description_ai?: unknown;
  secrets: unknown;
  writing_since?: unknown;
}

type Answer<T> = PromiseLike<{ data: T | null; error: unknown }>;

/** The slice of the client these calls use: narrow, so a test can stand in for it. */
export interface ComposedClient {
  from: (table: string) => {
    select: (columns: string) => { eq: (column: string, value: string) => { maybeSingle: () => Answer<ComposedRow> } };
  };
  rpc: (fn: string, args: Record<string, unknown>) => Answer<unknown>;
}

const db = (): ComposedClient => supabase as unknown as ComposedClient;

const COLUMNS = "build_id, composed_by, composed_at, revision, source_ids, tools, counts, gaps, rebuilt, ai_written, description_ai, secrets";
/** Before RE-06's migration the column isn't there, and a read that names it is refused whole. */
const MISSING_COLUMN_CODES = new Set(["42703", "PGRST204"]);

const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const str = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value : null);
const num = (value: unknown): number => (typeof value === "number" && Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0);

/** The row as the panel reads it. Anything malformed is left out rather than shown. */
export function composedOf(row: ComposedRow): ComposedDraft {
  const bySource = ((row.counts as { by_source?: unknown } | null)?.by_source ?? {}) as Record<string, unknown>;
  const values = Object.fromEntries(VALUE_SOURCES.map((s) => [s, num(bySource[s])])) as Record<ValueSource, number>;
  return {
    buildId: row.build_id,
    composedBy: str(row.composed_by),
    composedAt: row.composed_at,
    revision: num(row.revision) || 1,
    sources: list(row.source_ids).length,
    tools: list(row.tools).map(str).filter((t): t is string => t !== null),
    values,
    gaps: list(row.gaps).flatMap((g) => {
      const text = str((g as { text?: unknown } | null)?.text);
      return text ? [{ text, nodeId: str((g as { node_id?: unknown }).node_id) }] : [];
    }),
    rebuilt: list(row.rebuilt).flatMap((r) => {
      const nodeId = str((r as { node_id?: unknown } | null)?.node_id);
      const settled = (r as { settled?: unknown }).settled;
      return nodeId ? [{ nodeId, settled: settled === "kept" || settled === "removed" ? settled : null }] : [];
    }),
    aiWritten: list(row.ai_written).map(str).filter((id): id is string => id !== null),
    descriptionWritten: row.description_ai === true,
    secrets: list(row.secrets).flatMap((s) => {
      const kind = str((s as { kind?: unknown } | null)?.kind);
      return kind ? [{ kind, count: num((s as { count?: unknown }).count) }] : [];
    }),
    writing: str(row.writing_since) !== null,
  };
}

/** The draft's composed record: null when a person made it, not live until the migration is applied. */
export async function readComposedDraft(buildId: string, client: ComposedClient = db()): Promise<ComposedRead> {
  const read = (columns: string) => client.from("composed_drafts").select(columns).eq("build_id", buildId).maybeSingle();
  let { data, error } = await read(`${COLUMNS}, writing_since`);
  if (MISSING_COLUMN_CODES.has(String((error as { code?: unknown } | null)?.code ?? ""))) ({ data, error } = await read(COLUMNS));
  if (error) {
    if (isMissingTable(error)) return COMPOSED_NOT_LIVE;
    throw new Error("composed draft read failed");
  }
  return { live: true, draft: data ? composedOf(data) : null };
}

/** The builder's choice for a rebuilt prompt. Remove deletes the step's prompt from the draft. */
export async function settleRebuilt(buildId: string, nodeId: string, choice: "kept" | "removed", client: ComposedClient = db()): Promise<void> {
  const { error } = await client.rpc("settle_composed_rebuilt", { _draft_id: buildId, _node_id: nodeId, _choice: choice });
  if (error) throw new Error("settle failed");
}

/** RE-06: the builder takes over a draft a tool is still writing. The tool's next change is refused, and it asks them. */
export async function takeOverDraft(buildId: string, client: ComposedClient = db()): Promise<void> {
  const { error } = await client.rpc("set_draft_writing", { _draft_id: buildId, _writing: false });
  if (error) throw new Error("take over failed");
}

/** The composer's query key for a draft's composed record. */
export const composedDraftKey = (buildId: string | null | undefined) => ["openbuilds", "composedDraft", buildId ?? null] as const;
