// TEST ONLY (VW-00 Part 2). None of this is real and none of it belongs in the product: only the walks in this folder read it.
//
// What the suggestion walk adds to the BP fixture (`e2e/build-page/build.ts`): Amara edited Step 6 after Tom suggested (so all
// three versions show), Priya suggested on "Build the desk calculator as an artifact" (unchanged since: two versions), and the
// thread on Tom's suggestion.
import { AMARA, COMMENTS, N, PRIYA, STEP9, TOM, nodes, posted } from "../build-page/build";

export const STEP9_NOW = STEP9.replace("show me five estates in full", "show me ten estates in full");
export const sgNodes = nodes.map((node) => (node.id === N[9] ? { ...node, payload: { ...node.payload, text: STEP9_NOW } } : node));

const s17 = String(nodes.find((node) => node.id === N[17])?.payload.text ?? "");
const S17 = s17.replace("the residence band taper drawn as a line,", "the residence band taper drawn as a line with £2m and £2.35m marked,");

const blank = { work_kind: null, session_key: null, part_key: null, snapshot: null, media_path: null, media_kind: null, used_at: null, used_by: null, deleted_at: null, is_hidden: false, edited_at: null };

/** The two suggestions, in time order: Tom's on Step 6 (in the BP fixture) and Priya's, added here. */
export const TOMS = "40000000-0000-4000-8000-000000000003";
export const PRIYAS = "40000000-0000-4000-8000-000000000006";

export const sgComments = [
  ...COMMENTS,
  { ...blank, id: "40000000-0000-4000-8000-000000000004", build_id: posted.id, node_id: null, parent_id: TOMS, author_id: AMARA.id, author: AMARA, body: "Good catch. I changed five estates to ten since, so the check would sit after that line.", created_at: "2026-12-05T09:20:00Z" },
  { ...blank, id: "40000000-0000-4000-8000-000000000005", build_id: posted.id, node_id: null, parent_id: TOMS, author_id: TOM.id, author: TOM, body: "That works. The check only touches the taper, so both edits can stand together.", created_at: "2026-12-05T11:02:00Z" },
  { ...blank, id: PRIYAS, build_id: posted.id, node_id: N[17], parent_id: null, author_id: PRIYA.id, author: PRIYA, work_kind: "suggestion", snapshot: { payload: { text: S17 }, was: { payload: { text: s17 } } }, body: "Our bankers always ask where the band runs out. Marking both points answers it on the page.", created_at: "2026-12-06T16:30:00Z" },
];
