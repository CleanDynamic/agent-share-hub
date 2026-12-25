// =============================================================================
// copy-step: the order of things (RP-02)
// =============================================================================
// Pure TypeScript, no Deno API, so Vitest can load it. index.ts reads the caller and holds the database; this decides.
//
//   body  { step: "<build_nodes.id>" }
//   200   { ok: true }        the copy is in the database, where check_post_attachment takes it from
//   404   the step isn't posted, or isn't there: one answer for both, so a draft is never told from nothing
//
// The answer never holds the copy, or anything about the step.

import { COPY_MAX_BYTES, type CopySource, stepCopy } from "../_shared/steps/copy.ts";

export const COPY_STEP_COPY = {
  signIn: "Sign in to repost.",
  bad: "Say which step.",
  gone: "That step isn't posted.",
  tooBig: "That step is too long to repost. Repost its session or its build.",
  tooQuick: "You're reposting a lot of steps. Try again in a little while.",
  failed: "We couldn't copy that step. Try again.",
} as const;

export interface CopyDeps {
  withinLimit: () => Promise<boolean>;
  /** `step_copy_source`: null for a draft's step, or none. */
  read: (step: string) => Promise<CopySource | null>;
  /** `keep_step_copy`. */
  keep: (step: string, stamp: string, copy: Record<string, unknown>) => Promise<void>;
}

export type CopyReply = { status: 200; body: { ok: true } } | { status: 400 | 404 | 413 | 429; body: { error: string } };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function copyStep(body: unknown, deps: CopyDeps): Promise<CopyReply> {
  const step = (body as { step?: unknown } | null)?.step;
  if (typeof step !== "string" || !UUID.test(step)) return { status: 400, body: { error: COPY_STEP_COPY.bad } };
  if (!(await deps.withinLimit())) return { status: 429, body: { error: COPY_STEP_COPY.tooQuick } };
  const id = step.toLowerCase();
  const source = await deps.read(id);
  const copy = source ? stepCopy(source, id) : null;
  if (!source || !copy) return { status: 404, body: { error: COPY_STEP_COPY.gone } };
  if (new TextEncoder().encode(JSON.stringify(copy)).length > COPY_MAX_BYTES) return { status: 413, body: { error: COPY_STEP_COPY.tooBig } };
  await deps.keep(id, source.stamp, copy);
  return { status: 200, body: { ok: true } };
}
