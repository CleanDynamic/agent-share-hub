// SW-04a — an export added to the ticket router build (`grouped.ts`) as Session 4, for `?shot=imports&build=grouped`. Its three
// prompts carry what the reader read: menu.md sent with Step 1 of the session and sent again with Step 2 (the same content, so
// the same hash), notes.txt the reader could not place, and card.pdf made by Step 3. The rows are written by `groupRows`, as an
// import writes them. DEV ONLY.

import { filesByHash, groupRows, rowsOfGroups } from "@/lib/build/importGroups";
import type { ProposedEvent, TranscriptProposal } from "@/lib/build/intake";
import type { Making } from "@/lib/build/making";
import type { NodeTree } from "@/lib/build/types";

import { GROUPED_PART, groupedMaking, groupedTree } from "./grouped";

/** The session the export becomes. */
export const IMPORT_SESSION = "0e0e0e0e-0000-4000-8000-0000000000e4";
const MENU_HASH = "4b7c1d2e9f0a3b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8b9c";
const NOTES_HASH = "9a8b7c6d5e4f3a2b1c0d9e8f7a6b5c4d3e2f1a0b9c8d7e6f5a4b3c2d1e0f9a8b";

const MENU = "# Menu\n\nRefunds: billing\nLate parcels: delivery\nBugs: product";

const event = (ordinal: number, text: string, items: NonNullable<ProposedEvent["payload"]["items"]>): ProposedEvent => ({
  ordinal,
  kind: "prompt",
  visibility: "public",
  occurred_at: null,
  payload: { text, response_summary: null, items },
  source_ref: { source: "claude", session_id: IMPORT_SESSION, index: ordinal * 2 - 1 } as ProposedEvent["source_ref"],
  inferred: false,
  inferred_reason: null,
});

/** The export, as the review on /compose/start receives it. */
export const groupedImportProposal: TranscriptProposal = {
  events: [
    event(1, "Draft the routing card from menu.md, one line per team.", [{ role: "sent", name: "menu.md", text: MENU, mime: "text/markdown", size: MENU.length, hash: MENU_HASH }]),
    event(2, "Tighten it: same menu, shorter lines.", [
      { role: "sent", name: "menu.md", text: MENU, mime: "text/markdown", size: MENU.length, hash: MENU_HASH },
      { role: "loose", name: "notes.txt", text: "Ask Sam about refunds over 100.", mime: "text/plain", size: 31, hash: NOTES_HASH },
    ]),
    event(3, "Make a print version.", [{ role: "made", name: "card.pdf", text: null, mime: "application/pdf", size: 48_000, hash: null }]),
  ],
  nodes: [],
  summary: {
    session_id: IMPORT_SESSION,
    source_hint: "claude",
    detected_format: "claude",
    detected_labels: { user: [], assistant: [] },
    turn_count: 6,
    user_turn_count: 3,
    assistant_turn_count: 3,
    event_count: 3,
    node_count: 0,
    character_count: 0,
    line_count: 0,
    proposed_title: null,
    proposed_outcome: null,
  },
  warnings: [],
};

/** CN-07 (`&reads=1`): a fourth prompt that names card.pdf, which Step 3 made: it arrives as its input, tagged. */
const READS_CARD = event(4, "Check card.pdf against the menu, then list what is missing.", []);

/** The build after the export lands: the ticket router, then Session 4 written as an import writes it. */
export function groupedImportTree(reads = false): NodeTree[] {
  const from = Math.max(...groupedTree.map((node) => node.position ?? 0)) + 1;
  let n = 0;
  const rows = rowsOfGroups(
    groupRows({
      buildId: "router",
      importId: IMPORT_SESSION,
      model: "Opus 5.5",
      from,
      newId: () => `i${++n}`,
      known: filesByHash(groupedTree),
      prompts: [...groupedImportProposal.events, ...(reads ? [READS_CARD] : [])].map((one) => ({ text: one.payload.text, reply: null, sourceRef: one.source_ref, items: (one.payload.items ?? []).map((item) => ({ ...item, hash: item.hash ?? null })) })),
    }),
  );
  const added = rows.map(
    (row) =>
      ({
        ...row,
        payload: { ...(row.payload as Record<string, unknown>), session: IMPORT_SESSION },
        note: null,
        event_id: null,
        is_gap: false,
        created_at: "2026-11-05T09:00:00.000Z",
        updated_at: "2026-11-05T09:00:00.000Z",
        children: [],
      }) as unknown as NodeTree,
  );
  return [...groupedTree, ...added];
}

/** The ticket router's making with Session 4 in it. */
export const groupedImportMaking: Making = {
  ...groupedMaking,
  session_order: [...(groupedMaking.session_order ?? []), IMPORT_SESSION],
  sessions_meta: { ...groupedMaking.sessions_meta, [IMPORT_SESSION]: { tool: "claude", model: "Opus 5.5", date: "2026-11-05", title: "Routing card", workstream: GROUPED_PART } },
} as Making;
