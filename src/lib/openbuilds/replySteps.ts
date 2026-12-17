// CM-06 Part 3 (Decision 6): a reply owns its step. "Add a step" writes a step into the reply box, and on Reply it is stored as the
// reply's own snapshot attachment: a `step` row with no build, whose snapshot says `"reply_step": true`. No draft is made to hold it.
//
// The database takes such a row only once supabase/migrations/20261217120000_cm06_reply_steps.sql is applied (until then
// `post_attachments_step_columns` asks every step for a build). Until it is, the refusal (a check violation, 23514) is caught once,
// remembered for the visit, and the reply is sent the old way, through a draft (`makeReplyDraft`). Nothing says so on screen.

import type { ReplyStepTile } from "./replyDraft";
import type { AttachmentInput } from "./attach";
import { PostError } from "./types";

/** The mark a reply's own step carries in its snapshot. */
export const REPLY_STEP_MARK = "reply_step";

export const isReplyStepSnapshot = (snapshot: unknown): boolean => typeof snapshot === "object" && snapshot !== null && (snapshot as Record<string, unknown>)[REPLY_STEP_MARK] === true;

/** The step as the reply keeps it: the kind, the words (a code step's lines in `source`), the harness and the model, and who wrote it. */
export function replyStepSnapshot(tile: ReplyStepTile, writerId: string | null): Record<string, unknown> {
  const payload: Record<string, unknown> = tile.kind === "code" ? { source: tile.text } : { text: tile.text };
  if (tile.model) payload.model = tile.model;
  if (tile.tool) payload.tool = tile.tool;
  return { type: tile.kind, title: null, note: null, payload, source: { buildId: null, buildTitle: null, buildSlug: null, makerId: writerId }, [REPLY_STEP_MARK]: true };
}

/** What the reply attaches for a step written in it. */
export const replyStepInput = (tile: ReplyStepTile, writerId: string | null): AttachmentInput => ({ kind: "reply_step", snapshot: replyStepSnapshot(tile, writerId) });

/* ── is the migration live ── */

let refused = false;

/** False once the database has refused a reply's own step during this visit: the box then makes a draft, as before CM-06. */
export const replyStepsLive = (): boolean => !refused;

/** The refusal of a build-less step: the step columns' check (23514), before the migration. Remembered for the visit. */
export function isReplyStepRefusal(error: unknown): boolean {
  const hit = error instanceof PostError && error.code === "23514";
  if (hit) refused = true;
  return hit;
}

/** Tests only. */
export const resetReplyStepsLive = (): void => {
  refused = false;
};
