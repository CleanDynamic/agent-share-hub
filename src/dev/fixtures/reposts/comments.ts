// RP-08: what is said on the inheritance tax calculator, as rows of `build_comments`, and the work one comment carries, as rows of
// `build_comment_work`: Priya's draft step, which nobody but Priya can open. DEV ONLY, all of it made up.
import { nestNodes } from "@/lib/build/nodes";
import type { NodeTree } from "@/lib/build/types";
import { groupStepSnapshot, withoutAddress } from "@/lib/openbuilds/attach";

import { AMARA, PRIYA, TOM, type PersonRow } from "./people";
import { CALCULATOR_ID, DRAFT_STEP, STEP, ago, checks } from "./work";

export interface CommentRow {
  id: string; build_id: string; node_id: string | null; parent_id: string | null; author_id: string; body: string; is_hidden: boolean; created_at: string; edited_at: string | null;
  work_kind: string | null; session_key: string | null; part_key: string | null; snapshot: Record<string, unknown> | null; media_path: string | null; media_kind: string | null; used_at: string | null; used_by: string | null; deleted_at: string | null;
}
export interface CommentWorkRow {
  comment_id: string; position: number; kind: "build" | "session" | "step"; build_id: string | null; session_key: string | null; node_id: string | null; snapshot: Record<string, unknown> | null; removed: "step" | "session" | "build" | null;
}

const id = (n: number) => `c4000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
export const COMMENT = { priya: id(1), amara: id(2), tom: id(3), added: id(4), withDraft: id(5) } as const;

const DAY = 24 * 60;
const comment = (commentId: string, author: PersonRow, minutes: number, body: string, extra: Partial<CommentRow> = {}): CommentRow => ({
  id: commentId, build_id: CALCULATOR_ID, node_id: null, parent_id: null, author_id: author.id, body, is_hidden: false, created_at: ago(minutes), edited_at: null,
  work_kind: null, session_key: null, part_key: null, snapshot: null, media_path: null, media_kind: null, used_at: null, used_by: null, deleted_at: null, ...extra,
});

export const COMMENTS: readonly CommentRow[] = [
  comment(COMMENT.priya, PRIYA, 21 * DAY, "We run a similar desk in Edinburgh. The pension change from April 2027 was the part our planners kept getting wrong by hand, so the before and after toggle is exactly what we need."),
  comment(COMMENT.amara, AMARA, 21 * DAY - 90, "Thanks. The toggle reads the date of death, so the same estate shows both bills side by side.", { parent_id: COMMENT.priya }),
  comment(COMMENT.tom, TOM, 11 * DAY, "Estates just over £2m hit an edge case in our tests. Worth asking for a check that the taper never takes the residence band below zero.", { node_id: STEP[9] }),
  comment(COMMENT.added, AMARA, 11 * DAY - 40, "Good catch, added to the property tests.", { node_id: STEP[9] }),
  comment(COMMENT.withDraft, PRIYA, 9 * DAY, "We had the same edge. This is the prompt that catches it for us.", { node_id: STEP[9] }),
];

const draft = nestNodes(checks.nodes as never) as NodeTree[];
export const COMMENT_WORK: readonly CommentWorkRow[] = [
  {
    comment_id: COMMENT.withDraft, position: 0, kind: "step", build_id: checks.build.id, session_key: null, node_id: DRAFT_STEP.x1n1, removed: null,
    snapshot: withoutAddress(groupStepSnapshot(draft, draft.find((row) => row.id === DRAFT_STEP.x1n1)!, checks.build as never) as { source?: unknown }) as Record<string, unknown>,
  },
];
