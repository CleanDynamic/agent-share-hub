/* MC-15 Part 1: the facts of the build page's line for a build a connected tool composed, and the credit for work copied
   from posted builds.

   COMPOSED. The facts are on `public.composed_drafts` (MC-06), which only the builder may read, so the page asks
   `composed_line(build_id)` (20270103120000_mc15_composed_line.sql): the tool's name and three counts, for a build the
   reader may read, and nothing else. Until that migration is applied the function is missing and the page draws no line.
   A failed read draws no line either: this is a caption, and a page that failed for want of a caption would be the
   wrong trade (as `getCreatedVia` says).

   COPIED. `builds.created_via.reuse` (MC-13) holds each piece an import carried from a posted build: its build's title
   and its builder's handle. It names a piece of another build, never a node of this one, so the credit is one line for
   the build, one entry per source build.

   Everything here is data a tool or an import wrote. The page draws it as text, never as HTML, and never follows the
   stored link. */

import { supabase } from "@/integrations/supabase/client";

/** What the line says: who composed it, and counts. */
export interface ComposedLine {
  /** The connected tool's name as the send named it ("Claude"), or null. */
  composedBy: string | null;
  sessions: number;
  tools: number;
  /** Prompts the AI wrote from memory that are still on the build. */
  rebuilt: number;
  /** RE-09: prompts still as written from the finished project, or quoted from what the builder sent. Null before the function says. */
  written: number | null;
  quoted: number;
  /** "from_output" for a build made from the finished project. */
  approach: string | null;
}

/** One build that work here was copied from. */
export interface ReuseSource {
  buildTitle: string | null;
  handle: string | null;
}

type Answer = PromiseLike<{ data: unknown; error: unknown }>;

/** The slice of the client this read uses, so a test can stand in for it. */
export interface ComposedLineClient {
  rpc: (fn: string, args: Record<string, unknown>) => Answer;
}

const db = (): ComposedLineClient => supabase as unknown as ComposedLineClient;

/** PostgREST answers a function that is not in the schema with PGRST202 (or 404, or Postgres 42883). */
const MISSING_FUNCTION = new Set(["PGRST202", "42883"]);

const count = (value: unknown): number => (typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0);
const name = (value: unknown, max: number): string | null => {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed && trimmed.length <= max ? trimmed : null;
};

/** The function's answer as the line reads it; null when it is not one. */
export function composedLineOf(value: unknown): ComposedLine | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = value as Record<string, unknown>;
  return { composedBy: name(row.composed_by, 64), sessions: count(row.sessions), tools: count(row.tools), rebuilt: count(row.rebuilt),
    written: typeof row.written_prompts === "number" ? count(row.written_prompts) : null, quoted: count(row.quoted_prompts), approach: name(row.approach, 40) };
}

/** One build's composed line: null when nobody composed it, when it cannot be read, and before the migration. */
export async function readComposedLine(buildId: string, client: ComposedLineClient = db()): Promise<ComposedLine | null> {
  try {
    const { data, error } = await client.rpc("composed_line", { _build_id: buildId });
    if (error) {
      const code = (error as { code?: unknown }).code;
      if (typeof code === "string" && MISSING_FUNCTION.has(code)) return null;
      // eslint-disable-next-line no-console -- a code and an id only, never the answer
      console.warn("[readComposedLine] line unreadable", { code: typeof code === "string" ? code : "unknown", buildId });
      return null;
    }
    return composedLineOf(data);
  } catch {
    return null;
  }
}

const HANDLE = /^[A-Za-z0-9_.-]{1,60}$/;

/**
 * The builds that copied work came from, in the order the credits were kept, one per build. Read from the stored
 * `created_via` object as it is, defensively: anything not of its shape is left out.
 */
export function reuseSourcesOf(createdVia: unknown): ReuseSource[] {
  if (!createdVia || typeof createdVia !== "object" || Array.isArray(createdVia)) return [];
  const reuse = (createdVia as { reuse?: unknown }).reuse;
  if (!Array.isArray(reuse)) return [];
  const seen = new Set<string>();
  const out: ReuseSource[] = [];
  for (const entry of reuse.slice(0, 50)) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
    const credit = entry as Record<string, unknown>;
    const buildId = name(credit.build_id, 36);
    if (!buildId || seen.has(buildId)) continue;
    seen.add(buildId);
    const handle = name(credit.creator_handle, 60);
    out.push({ buildTitle: name(credit.build_title, 200), handle: handle && HANDLE.test(handle) ? handle : null });
  }
  return out;
}
