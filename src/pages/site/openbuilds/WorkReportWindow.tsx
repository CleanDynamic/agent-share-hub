/* CM-10 Part 5: Report this work, and a moderator's Hide this work, in the WD recipe (`ModalShell`: a full sheet on a phone).

   Report: the piece by name, the reason (private data, a key, ownership, abuse or dangerous material) and an optional note. The report
   names the piece and the snapshot it saw (`reportWork` reads the attachment's work_key). Hide: before a moderator hides it, where else
   the same snapshot appears, then the reason. Hiding hides it everywhere the site shows that snapshot; it never deletes a build. */

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { useIsPhone } from "@/components/shell/useMinWidth";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { WORK_REPORT_REASONS, workAppearances, type WorkReportReason } from "@/lib/openbuilds";
import { PageLink as Link } from "@/lib/routing/PageLink";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";

import { Block, BlockHead, FieldArea, HINT, Hint, MODAL_WIDTH } from "../compose/modalRecipes";
import { ModalForm, ModalShell } from "../compose/ModalFrame";

export const WORK_WINDOW_COPY = {
  report: {
    title: "Report this work",
    reason: "What's wrong with it?",
    note: "Anything else",
    optional: "Optional",
    status: "The space's moderators read it",
    submit: "Report",
  },
  hide: {
    title: "Hide this work",
    elsewhere: "Where it appears",
    elsewhereHint: "Hiding it hides it in every place below. The build it came from is not touched.",
    here: "This post",
    post: (n: number) => `Post ${n}`,
    hidden: "already hidden",
    reason: "Reason",
    reasonHint: "Shown to its author",
    status: "Its author can ask for a review",
    submit: "Hide everywhere",
  },
} as const;

const line = (size: 13 | 15, color: string) => ({ margin: 0, fontFamily: FIGTREE, fontSize: size, lineHeight: size === 15 ? "22px" : "20px", color });

export interface WorkWindowTarget {
  mode: "report" | "hide";
  postId: string;
  position: number;
  name: string;
}

export function WorkReportWindow({ target, onClose, onReport, onHide }: { target: WorkWindowTarget; onClose: () => void; onReport: (reason: WorkReportReason, note: string) => void; onHide: (reason: string) => void }) {
  const phone = useIsPhone();
  const [reason, setReason] = useState<WorkReportReason | null>(null);
  const [note, setNote] = useState("");
  const [why, setWhy] = useState("");
  const hiding = target.mode === "hide";
  const elsewhere = useQuery({ queryKey: ["posts", "workAppearances", target.postId, target.position], queryFn: () => workAppearances(target.postId, target.position), enabled: hiding });

  const body = hiding ? (
    <ModalForm phone={phone} onSubmit={() => onHide(why.trim())} missing={why.trim() ? null : WORK_WINDOW_COPY.hide.reason} addLabel={WORK_WINDOW_COPY.hide.submit} status={why.trim() ? WORK_WINDOW_COPY.hide.status : undefined}>
      <Block noRule>
        <BlockHead heading label={WORK_WINDOW_COPY.hide.elsewhere} />
        <Hint>{WORK_WINDOW_COPY.hide.elsewhereHint}</Hint>
        <ul data-testid="work-appearances" style={{ listStyle: "none", margin: "8px 0 0", padding: 0, display: "flex", flexDirection: "column", gap: 4 }}>
          {(elsewhere.data ?? []).map((place, index) => (
            <li key={`${place.postId}:${place.position}`} style={line(13, t.text2)}>
              <Link to={place.postId === place.rootId ? `/openbuilds/topics/${place.rootId}` : `/openbuilds/topics/${place.rootId}#reply-${place.postId}`} style={{ color: t.text2, textDecoration: "underline", textUnderlineOffset: 3 }}>
                {place.postId === target.postId ? WORK_WINDOW_COPY.hide.here : WORK_WINDOW_COPY.hide.post(index + 1)}
              </Link>
              {place.hidden ? <span style={{ color: t.label }}>{` · ${WORK_WINDOW_COPY.hide.hidden}`}</span> : null}
            </li>
          ))}
        </ul>
      </Block>
      <Block>
        <BlockHead label={WORK_WINDOW_COPY.hide.reason} htmlFor="hw-reason">
          <span style={HINT}>{WORK_WINDOW_COPY.hide.reasonHint}</span>
        </BlockHead>
        <FieldArea id="hw-reason" phone={phone} rows={2} titled={false} maxLength={500} value={why} onChange={(event) => setWhy(event.target.value)} />
      </Block>
    </ModalForm>
  ) : (
    <ModalForm phone={phone} onSubmit={() => reason && onReport(reason, note)} missing={reason ? null : WORK_WINDOW_COPY.report.reason} addLabel={WORK_WINDOW_COPY.report.submit} status={reason ? WORK_WINDOW_COPY.report.status : undefined}>
      <Block noRule>
        <BlockHead heading label={WORK_WINDOW_COPY.report.reason} id="rw-reason" />
        <RadioGroup aria-labelledby="rw-reason" value={reason ?? ""} onValueChange={(next) => setReason(next as WorkReportReason)} style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 8 }}>
          {WORK_REPORT_REASONS.map((option) => (
            <label key={option.value} style={{ display: "flex", alignItems: "center", gap: 12, minHeight: phone ? 44 : 24, cursor: "pointer", ...line(15, t.text) }}>
              <RadioGroupItem value={option.value} aria-label={option.label} />
              {option.label}
            </label>
          ))}
        </RadioGroup>
      </Block>
      <Block>
        <BlockHead label={WORK_WINDOW_COPY.report.note} htmlFor="rw-note">
          <span style={HINT}>{WORK_WINDOW_COPY.report.optional}</span>
        </BlockHead>
        <FieldArea id="rw-note" phone={phone} rows={2} titled={false} maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} />
      </Block>
    </ModalForm>
  );

  return (
    <ModalShell open onOpenChange={(next) => !next && onClose()} title={hiding ? WORK_WINDOW_COPY.hide.title : WORK_WINDOW_COPY.report.title} place={target.name} width={MODAL_WIDTH.standard} testId={hiding ? "hide-work-window" : "report-work-window"}>
      {body}
    </ModalShell>
  );
}

export default WorkReportWindow;
