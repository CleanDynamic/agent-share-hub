/* RE-08: /drafts?breakdown=<id>, one breakdown: its reads and its writes. Loaded when one is opened.
 *
 * It is read again the way the hub is: when the page is looked at again and what it has is over a minute old, and after each change. */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

import { PageState } from "@/components/pagestate/PageState";
import { answerQuestion, deleteBreakdown, joinDraft, placeDetails, readBreakdown, type OpenedBreakdown } from "@/lib/breakdown/breakdowns";
import { deleteNode } from "@/lib/build/nodes";
import { LIST_STALE_MS } from "@/lib/query/client";
import { keptHereWhy } from "../../../../supabase/functions/_shared/breakdown/kept.ts";
import { openWith } from "../../../../supabase/functions/_shared/breakdown/reading.ts";
import { draftDocument } from "../../../../supabase/functions/_shared/breakdown/stored.ts";

import { BreakdownView } from "./BreakdownView";
import { DraftsLayout, RowSkeletons } from "./DraftsFrame";
import { BREAKDOWN_COPY, type YourPiece } from "./breakdownModel";

/** What was left open and what is kept back, on the draft again. */
async function refreshGaps(id: string): Promise<void> {
  const now = await readBreakdown(id);
  if (!now?.draft || !now.data.build_id || now.posted) return;
  const { gapsFor } = await import("../../../../supabase/functions/_shared/breakdown/gaps.ts");
  const document = draftDocument(now.draft);
  await joinDraft(id, now.data.build_id, gapsFor(now.data.details, openWith(now.data, document), document));
}

/** Keep back or show one piece. What a reader could see goes first, so a failure part way leaves less showing, never more. */
export async function keepPiece(opened: OpenedBreakdown, piece: YourPiece, keep: boolean): Promise<void> {
  if (keep && piece.nodeId) await deleteNode(piece.nodeId);
  await placeDetails(opened.id, piece.details.map((detail) => (keep
    ? { detail, how: "kept_back", why: keptHereWhy(piece.key), ...(piece.stepKey && { in: piece.stepKey }) }
    : { detail, how: "carried", in: piece.key })));
  if (opened.draft) await refreshGaps(opened.id);
}

export function BreakdownPage({ id, userId }: { id: string; userId: string | null }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const key = ["breakdown", id, userId];
  const read = useQuery({ queryKey: key, queryFn: () => readBreakdown(id), enabled: userId !== null, staleTime: LIST_STALE_MS });
  const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: key }), qc.invalidateQueries({ queryKey: ["breakdown", "list"] })]);

  const run = async (what: string, line: string, write: () => Promise<void>) => {
    try {
      await write();
    } catch (error) {
      // eslint-disable-next-line no-console -- a deliberate, structured log, as the page's other writes
      console.error(`[Drafts] ${what} failed`, error);
      toast.error(line);
      throw error;
    } finally {
      await refresh();
    }
  };
  const keep = (piece: YourPiece, on: boolean) =>
    run("keep back", BREAKDOWN_COPY.keepFailed, async () => {
      const opened = read.data as OpenedBreakdown;
      await keepPiece(opened, piece, on);
      if (!on && opened.draft) toast(BREAKDOWN_COPY.shownInDraft);
      if (opened.data.build_id) await qc.invalidateQueries({ queryKey: ["build"] });
    });
  const remove = () =>
    void run("deleteBreakdown", BREAKDOWN_COPY.deleteFailed, async () => {
      await deleteBreakdown(id);
      toast(BREAKDOWN_COPY.deleted);
      navigate("/drafts");
    }).catch(() => undefined);

  if (read.data) return <BreakdownView opened={read.data} now={Date.now()} onAnswer={(question, answer) => run("answerQuestion", BREAKDOWN_COPY.answerFailed, () => answerQuestion(id, question, answer))} onKeep={keep} onDelete={remove} />;
  return (
    <DraftsLayout
      head={null}
      sessionsSection={null}
      connectionsSection={null}
      draftsSection={
        <PageState read={read} thing="this breakdown" region="Breakdown" log="[Drafts] breakdown read failed" style={{ padding: 16 }} skeleton={<RowSkeletons count={6} what="this breakdown" />} empty={{ when: () => read.data === null, line: BREAKDOWN_COPY.gone, action: { label: BREAKDOWN_COPY.back, onClick: () => navigate("/drafts") } }}>
          {() => null}
        </PageState>
      }
      hubSide={<span />}
    />
  );
}

export default BreakdownPage;
