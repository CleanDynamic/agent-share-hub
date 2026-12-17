/* CM-08 Part 1: Compare, a suggested edit beside the step it came from, in the WD recipe (`ModalShell`: a full sheet on a phone).

   Header: the eyebrow "Step n · <kind>", the step's title, the place line "Suggested edit in reply to <name>". The choices Changes,
   Original and Suggested (Changes first; "Original now" too when the step changed since). Changes is a well: for each field that
   changed, the removed lines in `--label`, struck through, and the added lines in `--text` on the faint evidence fill, line by line.
   Then "Compared against": Original, Suggested and Changed. The footer says "Original unchanged until <name> uses it" and, for the
   builder only, "Use this in a draft", which is CS-08's Use this on their own build.

   The window reads nothing: the page hands it `compareOf`'s view, made from the thread it already holds. */

import { useState, type CSSProperties } from "react";
import { useNavigate } from "react-router-dom";

import { useIsPhone } from "@/components/shell/useMinWidth";
import { replyUseId } from "@/lib/openbuilds/pieceState";
import { r } from "@/lib/theme/radius";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";

import { Block, BlockHead, FactList, FactRow, HINT, MODAL_PAD, MODAL_WIDTH, ModalInset, RecipeButton, SegmentedField, WindowFooter, type SegmentedFieldItem, bodyStyle } from "../compose/modalRecipes";
import { ModalShell } from "../compose/ModalFrame";
import { COMPARE_COPY, changedSentence, compareTime, type CompareLine, type CompareVersion, type CompareView, type FieldChange } from "./compareModel";

type Choice = "changes" | "original" | "suggested" | "now";

const LINE: CSSProperties = { display: "grid", gridTemplateColumns: "16px minmax(0, 1fr)", columnGap: 8, padding: "2px 16px", fontFamily: FIGTREE, fontSize: 15, lineHeight: "22px", whiteSpace: "pre-wrap", overflowWrap: "anywhere", minWidth: 0 };
const MARK: Record<CompareLine["mark"], { sign: string; style: CSSProperties; label: string }> = {
  removed: { sign: "−", style: { color: t.label, textDecoration: "line-through" }, label: COMPARE_COPY.removed },
  added: { sign: "+", style: { color: t.text, background: t.evidenceFill }, label: COMPARE_COPY.added },
  same: { sign: "", style: { color: t.text2 }, label: "" },
};

/** One field's lines: removed struck through, added on the faint fill. A line kept between them is drawn plain. */
function FieldLines({ change, labelled }: { change: FieldChange; labelled: boolean }) {
  return (
    <div data-testid={`compare-field-${change.field}`} style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
      {labelled ? <span style={{ ...HINT, padding: "6px 16px 2px" }}>{change.label}</span> : null}
      {change.lines.map((line, at) => {
        const mark = MARK[line.mark];
        const Tag = line.mark === "removed" ? "del" : line.mark === "added" ? "ins" : "div";
        return (
          <Tag key={at} data-testid={`compare-${line.mark}`} aria-label={mark.label ? `${mark.label}: ${line.text}` : undefined} style={{ ...LINE, textDecoration: "none", ...(line.mark === "added" ? { background: t.evidenceFill } : null) }}>
            <span aria-hidden="true" style={{ color: line.mark === "added" ? t.evidence : t.label }}>
              {mark.sign}
            </span>
            <span style={{ ...mark.style, background: "none" }}>{line.text || " "}</span>
          </Tag>
        );
      })}
    </div>
  );
}

/** The well: every changed field, one under the other. The field's name shows when more than one changed. */
function ChangesWell({ changes }: { changes: readonly FieldChange[] }) {
  return (
    <div data-testid="compare-changes" style={{ display: "flex", flexDirection: "column", padding: "8px 0", background: t.control, borderRadius: r.control, overflow: "hidden", minWidth: 0 }}>
      {changes.length === 0 ? <p style={{ ...LINE, display: "block", margin: 0, color: t.label }}>{COMPARE_COPY.nothing}</p> : null}
      {changes.map((change, at) => (
        <div key={change.field} style={at ? { borderTop: `1px solid ${t.hairline}`, marginTop: 8, paddingTop: 8 } : undefined}>
          <FieldLines change={change} labelled={changes.length > 1} />
        </div>
      ))}
    </div>
  );
}

/** One version of the step, as its facts: the words in the well, then the model, the harness and the tiles. */
function VersionView({ version, testId }: { version: CompareVersion; testId: string }) {
  return (
    <div data-testid={testId} style={{ display: "flex", flexDirection: "column", gap: 12, minWidth: 0 }}>
      <p style={{ ...LINE, display: "block", margin: 0, background: t.control, borderRadius: r.control, color: t.text, padding: "12px 16px" }}>{version.text || " "}</p>
      <FactList>
        {version.title ? (
          <FactRow first label="Title">
            {version.title}
          </FactRow>
        ) : null}
        {version.model ? (
          <FactRow first={!version.title} label="Model">
            {version.model}
          </FactRow>
        ) : null}
        {version.harness ? (
          <FactRow first={!version.title && !version.model} label="Harness">
            {version.harness}
          </FactRow>
        ) : null}
        {version.tiles.length > 0 ? (
          <FactRow first={!version.title && !version.model && !version.harness} label="Tiles">
            {version.tiles.join(", ")}
          </FactRow>
        ) : null}
      </FactList>
    </div>
  );
}

const when = (iso: string | null) => {
  const time = compareTime(iso);
  return time ? <span style={{ display: "block", ...HINT, marginTop: 2 }}>{time}</span> : null;
};

export interface CompareWindowProps {
  view: CompareView;
  /** The reader is the builder of the target: Use this in a draft is theirs. */
  isBuilder: boolean;
  /** The builder already used this edit. */
  used: boolean;
  onClose: () => void;
}

export function CompareWindow({ view, isBuilder, used, onClose }: CompareWindowProps) {
  const phone = useIsPhone();
  const navigate = useNavigate();
  const [choice, setChoice] = useState<Choice>("changes");
  const three = view.state === "changed" && view.now !== null;
  const items: SegmentedFieldItem<Choice>[] = [
    { value: "changes" as const, label: COMPARE_COPY.changes },
    { value: "original" as const, label: three ? COMPARE_COPY.originalWas : COMPARE_COPY.original },
    { value: "suggested" as const, label: COMPARE_COPY.suggested },
    ...(three ? [{ value: "now" as const, label: COMPARE_COPY.originalNow }] : []),
  ];
  const offerUse = isBuilder && !used && view.buildId !== null && view.state !== "gone";

  return (
    <ModalShell open onOpenChange={(next) => !next && onClose()} title={view.title} eyebrow={view.eyebrow} place={COMPARE_COPY.place(view.inReplyTo)} width={MODAL_WIDTH.standard} testId="compare-window">
      <div style={{ display: "flex", flexDirection: "column", minHeight: 0, flex: "1 1 auto" }}>
        <ModalInset.Provider value={phone ? 0 : MODAL_PAD}>
        <div data-testid="modal-body" style={phone ? { ...bodyStyle(phone), flex: "1 0 auto" } : bodyStyle(phone)}>
          <Block noRule>
            <SegmentedField<Choice> label={COMPARE_COPY.choices} items={items} value={choice} onChange={setChoice} phone={phone} testId="compare-choices" />
            {view.state === "gone" ? (
              <p data-testid="compare-gone" style={{ ...HINT, margin: 0 }}>
                {COMPARE_COPY.gone}
              </p>
            ) : three ? (
              <p data-testid="compare-changed-since" style={{ ...HINT, margin: 0 }}>
                {COMPARE_COPY.changedSince}
              </p>
            ) : null}
            {choice === "changes" ? <ChangesWell changes={view.changes} /> : null}
            {choice === "original" ? <VersionView version={view.original} testId="compare-original" /> : null}
            {choice === "suggested" ? <VersionView version={view.suggested} testId="compare-suggested" /> : null}
            {choice === "now" && view.now ? <VersionView version={view.now} testId="compare-now" /> : null}
          </Block>
          <Block>
            <BlockHead heading label={COMPARE_COPY.against} />
            <FactList>
              <FactRow first label={COMPARE_COPY.original} testId="compare-against-original">
                {COMPARE_COPY.originalRow(view.step, view.builder)}
                {when(view.originalAt)}
              </FactRow>
              <FactRow label={COMPARE_COPY.suggested} testId="compare-against-suggested">
                {COMPARE_COPY.suggestedRow(view.author)}
                {when(view.suggestedAt)}
              </FactRow>
              <FactRow label={COMPARE_COPY.changed} testId="compare-against-changed">
                {changedSentence(view.fields)}
              </FactRow>
            </FactList>
          </Block>
        </div>
        </ModalInset.Provider>
        <WindowFooter phone={phone} status={used ? COMPARE_COPY.used(view.builder) : COMPARE_COPY.unchanged(view.builder)}>
          {offerUse ? (
            <RecipeButton variant="primary" small phone={phone} data-testid="compare-use" onClick={() => navigate(`/compose/${view.buildId}?use=${encodeURIComponent(replyUseId(view.postId, view.position))}`)}>
              {COMPARE_COPY.use}
            </RecipeButton>
          ) : null}
        </WindowFooter>
      </div>
    </ModalShell>
  );
}

export default CompareWindow;
