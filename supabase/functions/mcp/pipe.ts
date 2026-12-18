// =============================================================================
// MC-02 — the import pipe's database side
// =============================================================================
// begin, append and finish each used to be several requests, counting in one
// and writing in another (design/audits/mc/mc-02-before.md). Each is now one
// transaction in the database: public.import_begin, import_append, import_seal
// and import_complete, from 20261225120000_mc02_imports_that_hold.sql. This
// file is how index.ts calls them and reads what they say.
//
// UNTIL THE MIGRATION IS APPLIED the functions are not there, and PostgREST
// says so (PGRST202). rateHit is the first call every write tool makes, so it
// is the probe: "absent" sends the tool down its pre-MC-02 path, unchanged.
//
// WHAT AN ERROR MAY CARRY. The functions raise their own SQLSTATEs (BG...)
// with a DETAIL of numbers they computed. Only those are read: a number under
// a known key, and a state from the closed list. Never a message, never a hint,
// never anything else PostgREST passes along.
// =============================================================================

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "./database.types.ts";

type Client = SupabaseClient<Database>;

/** PostgREST's "no such function" and Postgres's own. */
const NOT_APPLIED = new Set(["PGRST202", "42883"]);

/** True when the error says the MC-02 functions are not there yet. */
export function notApplied(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" && NOT_APPLIED.has(code);
}

/** The states import_sessions admits, MC-02's and the older ones. */
export const PIPE_STATES = [
  "open",
  "waiting_for_chunks",
  "sealed",
  "processing",
  "parsed",
  "failed_retryable",
  "failed",
  "expired",
  "quarantined",
  "assembling",
  "claimed",
  "duplicate",
] as const;

/** What a raised import error may be read for. */
export interface PipeFailure {
  code: string | null;
  numbers: Record<string, number>;
  status: string | null;
}

const DETAIL_NUMBERS = ["seq", "projected_chars", "projected_bytes", "max", "held", "expected"] as const;

/** The SQLSTATE and the DETAIL numbers of a function's error. Nothing else is read. */
export function pipeFailure(error: unknown): PipeFailure {
  const e = error as { code?: unknown; details?: unknown } | null;
  const code = typeof e?.code === "string" && /^[A-Z0-9]{5}$|^PGRST\d{3}$/.test(e.code) ? e.code : null;
  const numbers: Record<string, number> = {};
  let status: string | null = null;
  if (typeof e?.details === "string" && e.details.length <= 500) {
    try {
      const parsed = JSON.parse(e.details) as Record<string, unknown>;
      for (const key of DETAIL_NUMBERS) {
        const value = parsed?.[key];
        if (typeof value === "number" && Number.isSafeInteger(value) && value >= 0) numbers[key] = value;
      }
      const s = parsed?.status;
      if (typeof s === "string" && (PIPE_STATES as readonly string[]).includes(s)) status = s;
    } catch {
      // Not ours: nothing is read from it.
    }
  }
  return { code, numbers, status };
}

// -----------------------------------------------------------------------------
// The burst limit, and the probe
// -----------------------------------------------------------------------------

export type RateAnswer = "ok" | "limited" | "absent" | "unavailable";
export type PipeAction = "begin" | "append" | "finish";

/**
 * Counts this call against the builder's and tool's burst limit. "absent" when
 * the migration is not applied (the pre-MC-02 path runs, with no limit);
 * "unavailable" when the count could not be taken, and then the write is
 * refused with a retry, never let through (research 06, section 7).
 */
export async function rateHit(supabase: Client, action: PipeAction): Promise<RateAnswer> {
  try {
    const { data, error } = await supabase.rpc("import_rate_hit", { _action: action });
    if (error) return notApplied(error) ? "absent" : "unavailable";
    return data === true ? "ok" : "limited";
  } catch {
    return "unavailable";
  }
}

// -----------------------------------------------------------------------------
// The four functions
// -----------------------------------------------------------------------------

export interface Opened {
  id: string;
  target_build_id: string | null;
  created_at: string;
  reused: boolean;
}

export interface Appended {
  outcome: "stored" | "same";
  chunk_count: number;
  total_chars: number;
  total_bytes: number;
}

export interface ManifestEntry {
  seq: number;
  stored_sha256: string;
  chars: number;
  bytes: number;
  findings: Array<{ kind: string; count: number }>;
}

export type Sealed =
  | { state: "parsed" }
  | { state: "closed"; status: string }
  | { state: "busy" }
  | { state: "quarantined" }
  | { state: "waiting_for_chunks"; missing: number[]; stored: number; extra: boolean }
  | { state: "processing"; lease: string; attempt: number; manifest: ManifestEntry[] };

export type Completed =
  | { state: "parsed"; source_revision: number | null; revision_of: string | null; source_id?: string | null }
  | { state: "duplicate"; twin_id: string; twin_created_at: string; source_id?: string | null }
  | { state: "waiting_for_chunks"; missing: number[] }
  | { state: "failed" | "failed_retryable" | "quarantined" };

type Answer<T> = { data: T; error: null } | { data: null; error: unknown };

async function call<T>(supabase: Client, fn: keyof Database["public"]["Functions"], args: Record<string, unknown>): Promise<Answer<T>> {
  // deno-lint-ignore no-explicit-any
  const { data, error } = await (supabase.rpc as any)(fn, args);
  if (error) return { data: null, error };
  return { data: data as T, error: null };
}

export function beginImport(
  supabase: Client,
  args: {
    client: string | null;
    model: string | null;
    source_hint: string | null;
    fingerprint: string | null;
    declared_turns: number | null;
    declared_chars: number | null;
    target_build_id: string | null;
  },
): Promise<Answer<Opened>> {
  return call<Opened>(supabase, "import_begin", {
    _client: args.client,
    _model: args.model,
    _source_hint: args.source_hint,
    _fingerprint: args.fingerprint,
    _declared_turns: args.declared_turns,
    _declared_chars: args.declared_chars,
    _target_build_id: args.target_build_id,
  });
}

export function appendChunk(
  supabase: Client,
  args: {
    import_id: string;
    seq: number;
    sent_sha256: string;
    stored_sha256: string;
    chars: number;
    bytes: number;
    findings: Array<{ kind: string; count: number }>;
  },
): Promise<Answer<Appended>> {
  return call<Appended>(supabase, "import_append", {
    _import_id: args.import_id,
    _seq: args.seq,
    _sent_sha256: args.sent_sha256,
    _stored_sha256: args.stored_sha256,
    _chars: args.chars,
    _bytes: args.bytes,
    _findings: args.findings,
  });
}

export function sealImport(supabase: Client, importId: string, expected: number): Promise<Answer<Sealed>> {
  return call<Sealed>(supabase, "import_seal", { _import_id: importId, _expected_chunks: expected });
}

export function completeImport(
  supabase: Client,
  importId: string,
  lease: string,
  outcome: "parsed" | "failed" | "failed_retryable" | "quarantined" | "waiting_for_chunks",
  result: Record<string, unknown>,
): Promise<Answer<Completed>> {
  return call<Completed>(supabase, "import_complete", {
    _import_id: importId,
    _lease: lease,
    _outcome: outcome,
    _result: result,
  });
}

/**
 * MC-05: import_complete and the source row in one transaction (public.import_complete_source). `source` carries the
 * title, tool, entries, project hints and the redacted copy's path; the function takes the rest from the token and the
 * import row.
 */
export function completeImportWithSource(
  supabase: Client,
  importId: string,
  lease: string,
  result: Record<string, unknown>,
  source: Record<string, unknown>,
): Promise<Answer<Completed>> {
  return call<Completed>(supabase, "import_complete_source", {
    _import_id: importId,
    _lease: lease,
    _outcome: "parsed",
    _result: result,
    _source: source,
  });
}

// -----------------------------------------------------------------------------
// Joining chunks whose secrets were removed one by one
// -----------------------------------------------------------------------------

const MARKER_AT_END = /\[REDACTED:[a-z_]+\]$/;
const TOKEN_RUN_AT_START = /^[A-Za-z0-9_\-+/=.]+/;

/**
 * The chunks in order, as one string.
 *
 * Secrets are removed from each chunk before it is stored, and again from the
 * joined text. A key split across two chunks is whole only once joined, and
 * the joined pass catches it, unless the first half was long enough to be
 * caught on its own: then the first chunk ends in a marker and the second
 * begins with the rest of the key. That rest is dropped here, so no part of a
 * key survives either way. It was already counted with the first half.
 */
export function joinRedacted(parts: string[]): string {
  let joined = "";
  for (const part of parts) {
    joined += MARKER_AT_END.test(joined) ? part.replace(TOKEN_RUN_AT_START, "") : part;
  }
  return joined;
}

/** Findings from several passes, as counts by kind. */
export function sumFindings(...lists: Array<Array<{ kind: string; count: number }>>): Array<{ kind: string; count: number }> {
  const totals = new Map<string, number>();
  for (const list of lists) {
    for (const f of list) {
      if (typeof f?.kind !== "string" || typeof f?.count !== "number") continue;
      totals.set(f.kind, (totals.get(f.kind) ?? 0) + f.count);
    }
  }
  return [...totals].map(([kind, count]) => ({ kind, count }));
}
