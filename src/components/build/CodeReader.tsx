/* WD-14 Part 1: the code window's body for a reader, in the order of `design/reference/code/pictures/code-made-by-reader.png`.
   Used by `PartWindow`, which is the window at every width (Details at 1024 and up, the window at 768 to 1023, the phone sheet under 768).
   One line at body size; the gaps line; the code with Copy, or Changes and Resulting code with their two copy buttons; Made by; Versions;
   the rest as key and value rows; Outputs. Not shared shows the purpose and the reason, and has no Copy. Inputs and Outputs for a
   step are drawn around it by the window (WD-04). Every colour, size and radius is a token or a recipe. */

import { useState, type CSSProperties, type ReactNode } from "react";

import { CodeLines } from "@/components/code/CodeLines";
import { useIsPhone } from "@/components/shell/useMinWidth";
import { CODE_READER_COPY } from "@/lib/build/codeReader";
import { mergeSaid, repeats, useSaidAbove } from "@/lib/build/saidAbove";
import { CODE_INSIDE_COPY, patchOfChanges, resultingCodeOf, shownDiffLines } from "@/lib/build/codeInside";
import type { SessionGroup, Step } from "@/lib/build/graph";
import { copyText } from "@/lib/connect/copyText";
import { COPY_CODE_FAILED } from "@/lib/copy/copy";
import { space } from "@/lib/theme/space";
import { t } from "@/lib/theme/tokens";
import { textStep } from "@/lib/theme/type";
import { ChangesWell } from "@/pages/site/compose/CodeInsideDialog";
import { FactRow, SECTION_TITLE, SegmentedField, TextLink } from "@/pages/site/compose/modalRecipes";
import { text } from "@/pages/site/compose/refinedStyles";

import { PieceRecord } from "./windowParts";

const WELL: CSSProperties = { background: t.well, border: `1px solid ${t.wellBorder}`, boxShadow: t.wellShadow, borderRadius: 6, boxSizing: "border-box", padding: `${space[3]}px ${space[4]}px` };

function Group({ title, count, testId, children }: { title: string; count?: string | null; testId: string; children: ReactNode }) {
  return (
    <section data-testid={testId} style={{ display: "flex", flexDirection: "column", gap: space[3], minWidth: 0 }}>
      <h3 data-section-head="" style={SECTION_TITLE}>
        {title}
        {count ? <span style={{ ...text(textStep.body, 400, t.label), marginLeft: space[2] }}>{`· ${count}`}</span> : null}
      </h3>
      {children}
    </section>
  );
}

/** One row that opens another piece: its name under a tab-like mark, and where it comes from. */
function OpenRow({ name, detail, onOpen, testId }: { name: string; detail: string; onOpen?: () => void; testId: string }) {
  const body = (
    <>
      <span style={{ ...text(textStep.body, 400, t.text), overflowWrap: "anywhere" }}>{name}</span>
      <span style={{ ...text(textStep.meta, 400, t.text2), overflowWrap: "anywhere" }}>{detail}</span>
    </>
  );
  const row: CSSProperties = { display: "flex", flexDirection: "column", gap: 2, padding: `${space[2]}px 0`, borderTop: `1px solid ${t.hairline}`, textAlign: "left", background: "none", borderLeft: 0, borderRight: 0, borderBottom: 0, minWidth: 0, width: "100%" };
  return onOpen ? (
    <button type="button" data-testid={testId} onClick={onOpen} style={{ ...row, cursor: "pointer" }}>
      {body}
    </button>
  ) : (
    <div data-testid={testId} style={row}>
      {body}
    </div>
  );
}

type View = "changes" | "resulting";

/** `codeShown`: the step viewer's card has drawn the lines, and its own lines say what made the code and where it is used, so neither is said again. */
export function CodeReader({ step, groups, onGo, say, codeShown = false, defined }: { step: Step; /** LP-02: what code that defines a loop or a group says straight after its lines, which then open the window. */ defined?: ReactNode; groups: readonly SessionGroup[]; onGo: (id: string) => void; say: (words: string) => void; codeShown?: boolean }) {
  const phone = useIsPhone();
  const view = step.codeView;
  const [which, setWhich] = useState<View>(defined ? "resulting" : "changes");
  const [wide, setWide] = useState(false);
  const said = useSaidAbove();
  if (!view) return null;
  const done = (ok: boolean) => say(ok ? CODE_INSIDE_COPY.copied : COPY_CODE_FAILED);
  const copy = (words: string) => void copyText(words).then(done);
  const shared = !view.notShared;
  /* LC-04: the Code group below shows every line, so the line above does not count them (R1). With Changes or Not shared it does (R2). */
  const codeSaid = mergeSaid(said, !view.notShared && !view.changes && step.text.trim() ? { codeShownInFull: true } : {});

  /* What is not recorded, and what was asked for: over the code, or after a definition. */
  const asked = (
    <>
      {view.gaps ? (
        <p data-testid="code-gaps" style={{ ...WELL, ...text(textStep.body, 400, t.text2), margin: 0, overflowWrap: "anywhere" }}>
          {view.gaps}
        </p>
      ) : null}
      {view.ask ? (
        <Group title={CODE_READER_COPY.ask} testId="code-ask">
          <p style={{ ...text(textStep.body, 400, t.text), margin: 0, lineHeight: "23px", whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{view.ask}</p>
        </Group>
      ) : null}
    </>
  );
  /* A definition has said what it needs beside itself. */
  const rows = defined ? view.rows.filter((row) => row.key !== "needs") : view.rows;

  return (
    <>
      <p data-testid="code-line" style={{ ...text(textStep.body, 400, t.text2), margin: 0, overflowWrap: "anywhere" }}>
        {repeats(codeSaid, { kind: "codeLines" }) ? view.lineInFull : view.line}
      </p>
      {defined ? null : asked}
      {view.notShared ? (
        <Group title={CODE_READER_COPY.notShared} testId="code-not-shared">
          <dl style={{ margin: 0 }}>
            {view.notShared.reason ? (
              <FactRow label={CODE_READER_COPY.notSharedWhy} first testId="code-not-shared-reason">
                {view.notShared.reason}
              </FactRow>
            ) : null}
            {view.notShared.purpose ? (
              <FactRow label={CODE_READER_COPY.purpose} first={!view.notShared.reason} testId="code-purpose">
                {view.notShared.purpose}
              </FactRow>
            ) : null}
          </dl>
        </Group>
      ) : view.changes ? (
        <Group title={CODE_READER_COPY.changesHead} count={view.changes.counts} testId="code-changes-group">
          <SegmentedField<View> label={CODE_READER_COPY.changesHead} items={[{ value: "changes", label: CODE_INSIDE_COPY.changesTab }, { value: "resulting", label: CODE_INSIDE_COPY.resultingTab }]} value={which} onChange={setWhich} phone={phone} testId="code-view" />
          {which === "changes" ? <ChangesWell lines={shownDiffLines({ lines: view.changes.lines, added: 0, removed: 0 }, wide ? null : 1)} /> : <CodeLines text={step.text} testId="part-text" label={CODE_INSIDE_COPY.resultingTab} />}
          <div style={{ display: "flex", flexWrap: "wrap", gap: space[4] }}>
            {which === "changes" ? <TextLink phone={phone} onClick={() => setWide((was) => !was)}>{wide ? CODE_INSIDE_COPY.showLess : CODE_INSIDE_COPY.showMore}</TextLink> : null}
            <TextLink phone={phone} onClick={() => copy(resultingCodeOf(step.text))}>{CODE_INSIDE_COPY.copyResulting}</TextLink>
            <TextLink phone={phone} onClick={() => copy(patchOfChanges({ lines: view.changes?.lines ?? [], added: 0, removed: 0 }))}>{CODE_INSIDE_COPY.copyChanges}</TextLink>
          </div>
        </Group>
      ) : codeShown ? (
        view.changesOnly ? <p style={{ ...text(textStep.body, 400, t.label), margin: 0 }}>{CODE_INSIDE_COPY.changesOnly}</p> : null
      ) : (
        <Group title={CODE_READER_COPY.codeHead} testId="code-group">
          <CodeLines text={step.text} testId="part-text" label={CODE_READER_COPY.codeHead} empty="" />
          {view.changesOnly ? <p style={{ ...text(textStep.body, 400, t.label), margin: 0 }}>{CODE_INSIDE_COPY.changesOnly}</p> : null}
          {shared && step.text.trim() ? (
            <div>
              <TextLink phone={phone} onClick={() => copy(resultingCodeOf(step.text))}>{view.changesOnly ? CODE_INSIDE_COPY.copyChanges : "Copy code"}</TextLink>
            </div>
          ) : null}
        </Group>
      )}
      {defined}
      {defined ? asked : null}
      {(view.madeBy && !codeShown) || view.changedAfter ? (
        <Group title={CODE_READER_COPY.madeBy} testId="code-made-by">
          {view.madeBy && !codeShown ? <OpenRow name={`Step ${view.madeBy.number}${view.madeBy.title ? ` · ${view.madeBy.title}` : ""}`} detail={CODE_READER_COPY.promptKind} onOpen={() => onGo(view.madeBy?.id ?? "")} testId="code-made-by-row" /> : null}
          {view.changedAfter ? (
            <dl style={{ margin: 0 }}>
              <FactRow label={CODE_READER_COPY.changedAfter} first testId="code-changed-after">
                {[view.changedAfter.label, view.changedAfter.note].filter(Boolean).join(": ")}
              </FactRow>
            </dl>
          ) : null}
        </Group>
      ) : null}
      {view.versions.length > 1 ? (
        <Group title={CODE_READER_COPY.versions} count={String(view.versions.length)} testId="code-versions">
          <div>
            {view.versions.map((version) => (
              <OpenRow key={version.id} name={version.name} detail={`${CODE_READER_COPY.versionRow(version.version, version.stepNumber, version.current)} · Code`} onOpen={version.current ? undefined : () => onGo(version.id)} testId="code-version-row" />
            ))}
          </div>
        </Group>
      ) : null}
      {rows.length > 0 ? (
        <dl data-testid="code-rows" style={{ margin: 0, borderTop: `1px solid ${t.hairline}` }}>
          {rows.map((row, at) => (
            <FactRow key={row.key} label={row.label} first={at === 0} testId={`code-row-${row.key}`}>
              {row.value}
            </FactRow>
          ))}
        </dl>
      ) : null}
      {view.role === "made" && !codeShown ? (
        <Group title={CODE_READER_COPY.outputs} count={"1"} testId="code-outputs">
          <OpenRow name={step.filename ?? step.title ?? "Code"} detail={view.usedIn.length > 0 ? `${CODE_READER_COPY.usedIn(view.usedIn.map((use) => use.number).join(", "))} · Code` : CODE_READER_COPY.madeHere} onOpen={view.usedIn[0] ? () => onGo(view.usedIn[0].id) : undefined} testId="code-output-row" />
        </Group>
      ) : null}
      <PieceRecord step={step} groups={groups} />
    </>
  );
}
