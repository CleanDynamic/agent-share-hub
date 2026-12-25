// CA-13 Part 15: a copy keeps the METHOD, not the EVIDENCE. The rules are in supabase/functions/_shared/steps/method.ts since RP-02, so that
// the edge function that copies a step someone passes on follows the same ones.

import { EVIDENCE_KEYS, methodOf, SOURCE_KEYS } from "../../../supabase/functions/_shared/steps/method.ts";
import { DECISION_TYPE, checkLine, decisionOf } from "./decision";

export { EVIDENCE_KEYS, methodOf, SOURCE_KEYS };

type Payload = Record<string, unknown>;

// --- CA-13 Part 16: a ready-made check -------------------------------------------------------------------------------------

/** A Check (CA-12) for each copied Decision that has an expected answer, ready for the copier to run: not yet run (0 of 0). */
export function readyChecks(rows: readonly { id: string; type: string; parent_id: string | null; position: number; title?: string | null; payload: unknown }[], newId: () => string): { id: string; type: string; position: number; title: null; payload: Payload }[] {
  const top = rows.reduce((max, row) => Math.max(max, row.parent_id === null ? row.position : 0), 0);
  const out: { id: string; type: string; position: number; title: null; payload: Payload }[] = [];
  for (const row of rows) {
    if (row.type !== DECISION_TYPE || row.parent_id !== null) continue;
    const facts = decisionOf(row.payload);
    const known = facts?.expected ?? facts?.answer;
    if (!facts || !known) continue;
    const lines = facts.questions.flatMap((question) => (known[question.id] ? [checkLine(question, known[question.id])] : []));
    if (lines.length === 0) continue;
    out.push({
      id: newId(),
      type: "eval_run",
      position: top + out.length + 1,
      title: null,
      payload: { tested: `${row.title?.trim() || "The decision"} on the original's example`, passing: lines.join(" "), passed: 0, total: 0, uses: [{ kind: "output", node_id: row.id }] },
    });
  }
  return out;
}
