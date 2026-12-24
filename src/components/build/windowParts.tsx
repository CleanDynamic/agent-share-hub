/* TR-05, TR-06: what the windows of the pieces inside a step share, so a command's, a plan's, a workflow's and a Check's read the same:
   a section and its head, a value that opens another part, a row that opens a piece by its number, what is missing, where it came from
   and what More details keeps. Every string from the record is text; none is read as HTML. */

import { useState, type CSSProperties, type ReactNode } from "react";

import { Glyph } from "@/components/brand/Glyph";
import { CodeLines } from "@/components/code/CodeLines";
import { useIsPhone } from "@/components/shell/useMinWidth";
import { COMMAND_COPY } from "@/lib/build/commandFacts";
import { COMPLETENESS_COPY, secretLines, type Completeness } from "@/lib/build/completeness";
import { groupOfStep, type SessionGroup, type Step } from "@/lib/build/graph";
import { shortDay } from "@/lib/build/postRefs";
import { VALUE_SOURCE_COPY } from "@/lib/build/valueSource";
import { groupOfPiece } from "@/lib/build/windowPlace";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { WELL } from "@/lib/theme/refinedControl";
import { r } from "@/lib/theme/radius";
import { space } from "@/lib/theme/space";
import { t } from "@/lib/theme/tokens";
import { DM_MONO, textStep } from "@/lib/theme/type";
import { FactRow, SECTION_TITLE, TextLink } from "@/pages/site/compose/modalRecipes";
import { text, tnum } from "@/pages/site/compose/refinedStyles";

export const SECTION: CSSProperties = { display: "flex", flexDirection: "column", gap: space[3], minWidth: 0 };
export const QUIET: CSSProperties = { ...text(textStep.meta, 400, t.label), lineHeight: "20px", margin: 0, overflowWrap: "anywhere" };
export const WORDS: CSSProperties = { ...text(textStep.body, 400, t.text), lineHeight: "23px", margin: 0, whiteSpace: "pre-wrap", overflowWrap: "anywhere" };
/** The well every code block has: its edge is drawn, so it stands out from a white window. */
export const BOX: CSSProperties = { ...WELL, borderRadius: r.card, boxSizing: "border-box", minWidth: 0 };
export const PRE: CSSProperties = { margin: 0, fontFamily: DM_MONO, fontSize: textStep.meta, lineHeight: "20px", color: t.text, tabSize: 2 };
/** A list of facts or rows starts under a hairline. */
export const RULED: CSSProperties = { margin: 0, borderTop: `1px solid ${t.hairline}` };

/** The chip a number stands in. */
export const NUMBER_CHIP: CSSProperties = { ...tnum, fontFamily: DM_MONO, fontSize: textStep.meta, lineHeight: "20px", color: t.text2, background: t.control, borderRadius: r.control, padding: `0 ${space[2]}px`, textAlign: "center" };
export const PIECE_GRID: CSSProperties = { display: "grid", gridTemplateColumns: "auto minmax(0, 1fr)", columnGap: space[3], alignItems: "start", width: "100%", boxSizing: "border-box", padding: `${space[2]}px 0`, borderTop: `1px solid ${t.hairline}` };

/** WD-01: the body: 24 in from the window's edges (a phone's sheet pads itself), its sections 32 apart; it scrolls on a computer. */
export const partBody = (phone: boolean): CSSProperties => ({
  display: "flex",
  flexDirection: "column",
  gap: space[8],
  minWidth: 0,
  ...(phone ? { padding: `${space[4]}px 0` } : { flex: "1 1 auto", minHeight: 0, overflowY: "auto", padding: space[6] }),
});

export function WindowSection({ title, count, action, testId, children }: { title: string; count?: string | null; action?: ReactNode; testId?: string; children: ReactNode }) {
  return (
    <section data-testid={testId} style={SECTION}>
      <Head title={title} count={count} action={action} />
      {children}
    </section>
  );
}

export function Head({ title, count, action }: { title: string; count?: string | null; action?: ReactNode }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: space[3], minWidth: 0 }}>
      <h3 data-section-head="" style={{ ...SECTION_TITLE, flexGrow: 1, minWidth: 0 }}>
        {title}
        {count ? <span style={{ ...text(textStep.body, 400, t.label), ...tnum, marginLeft: space[2] }}>{`· ${count}`}</span> : null}
      </h3>
      {action}
    </div>
  );
}

/** A value and, when it goes somewhere, the arrow that says so: "Claude Code · Step 5 ›". */
export function Goes({ children, label, onOpen, testId }: { children: ReactNode; label: string; onOpen: () => void; testId: string }) {
  const phone = useIsPhone();
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  return (
    <button
      type="button"
      data-testid={testId}
      aria-label={label}
      onClick={onOpen}
      {...handlers}
      style={{ display: "flex", alignItems: "center", gap: space[2], width: "100%", minHeight: phone ? 44 : 24, padding: 0, border: 0, background: "none", textAlign: "left", cursor: "pointer", borderRadius: r.control, ...text(textStep.body, 400, t.text), textDecoration: state.hovered ? "underline" : "none", textUnderlineOffset: 3, ...ring(state.focusVisible) }}
    >
      <span style={{ flexGrow: 1, minWidth: 0, overflowWrap: "anywhere" }}>{children}</span>
      {/* A long name wraps beside it, never over it. */}
      <span style={{ display: "inline-flex", flexShrink: 0 }}><Glyph name="chev" size={16} color={t.label} /></span>
    </button>
  );
}

/** A piece a window points at: its number, its name, and a quiet line about it. One with no number has no chip. */
export interface PieceRef {
  id: string;
  number: string | null;
  name: string;
  detail: string;
  /** The name is a command: in the data face. */
  mono?: boolean;
}

export function PieceRow({ piece, onOpen, testId }: { piece: PieceRef; onOpen: (id: string) => void; testId: string }) {
  const phone = useIsPhone();
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  return (
    <button
      type="button"
      data-testid={testId}
      onClick={() => onOpen(piece.id)}
      {...handlers}
      style={{ ...PIECE_GRID, ...(piece.number ? null : { gridTemplateColumns: "minmax(0, 1fr)" }), minHeight: phone ? 48 : 44, borderRight: 0, borderBottom: 0, borderLeft: 0, background: "none", textAlign: "left", cursor: "pointer", ...ring(state.focusVisible) }}
    >
      {piece.number ? <span style={NUMBER_CHIP}>{piece.number}</span> : null}
      <span style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
        <span style={{ ...text(textStep.body, 400, t.text), lineHeight: "20px", overflowWrap: "anywhere", ...(piece.mono ? { fontFamily: DM_MONO, fontSize: textStep.meta } : null), textDecoration: state.hovered ? "underline" : "none", textUnderlineOffset: 3 }}>{piece.name}</span>
        {piece.detail ? <span style={QUIET}>{piece.detail}</span> : null}
      </span>
    </button>
  );
}

/** Inputs, as every piece's window heads them. Nothing when there are none. */
export function InputRows({ inputs, onOpen, testId }: { inputs: readonly PieceRef[]; onOpen: (id: string) => void; testId: string }) {
  if (inputs.length === 0) return null;
  return (
    <WindowSection testId={`${testId}s`} title={COMMAND_COPY.inputs} count={String(inputs.length)}>
      <div>
        {inputs.map((input) => (
          <PieceRow key={input.id} testId={testId} piece={input} onOpen={onOpen} />
        ))}
      </div>
    </WindowSection>
  );
}

/**
 * What is missing, in three rows that are never mixed: folded on this page, cut by the source, secrets removed. `kept` is how many lines
 * are here and how many the record says there were.
 */
export function MissingRows({ missing, folded, kept, testId = "command-missing" }: { missing: Completeness; folded: number; kept: { here: number; recorded: number } | null; testId?: string }) {
  const secrets = secretLines(missing);
  return (
    <dl data-testid={testId} style={RULED}>
      <FactRow first label={COMPLETENESS_COPY.folded} testId="missing-folded">
        {folded > 0 ? COMPLETENESS_COPY.lines(folded) : COMPLETENESS_COPY.none}
        {/* A record may say more lines than its text holds: then only what is here is said to be kept. */}
        {kept && kept.here > 0 ? <span style={{ ...QUIET, display: "block" }}>{kept.recorded > kept.here ? COMPLETENESS_COPY.someKept(kept.here, kept.recorded) : COMPLETENESS_COPY.allKept(kept.here)}</span> : null}
      </FactRow>
      <FactRow label={COMPLETENESS_COPY.cut} testId="missing-cut">
        {missing.cut ? (missing.cut.lines === null ? COMPLETENESS_COPY.howMuchNotKnown : COMPLETENESS_COPY.lines(missing.cut.lines)) : missing.unknown ? COMPLETENESS_COPY.notRecorded : COMPLETENESS_COPY.none}
      </FactRow>
      <FactRow label={secrets.length > 0 ? COMPLETENESS_COPY.secretsCount(missing.secrets.reduce((sum, one) => sum + one.count, 0)) : COMPLETENESS_COPY.secrets} testId="missing-secrets">
        {secrets.length > 0 ? secrets.map((line) => <span key={line} style={{ display: "block" }}>{line}</span>) : COMPLETENESS_COPY.noneFound}
      </FactRow>
    </dl>
  );
}

/** An imported file of code can be thousands of lines: this many show until asked. */
const ORIGINAL_LINES = 20;

/** The day of the session a piece belongs to, as its source line says it. */
export function sessionDayOf(step: Step, groups: readonly SessionGroup[]): string {
  const group = step.makerUnknown ? groupOfPiece(groups, step) : groupOfStep(groups, step.madeIn ? { number: step.madeIn.number, sessionId: step.sessionId } : step);
  return group ? shortDay(group.startedAt) : "";
}

/** TR-09 Part 2: "Imported session", "From the session log, 4 Nov", and "Edited by the builder" when it was. Nothing for a piece made here. */
export function SourceRow({ step, groups, testId, first }: { step: Step; groups: readonly SessionGroup[]; testId: string; first?: boolean }) {
  const { source } = step;
  if (!source) return null;
  return (
    <FactRow first={first} label={VALUE_SOURCE_COPY.source} testId={testId}>
      {VALUE_SOURCE_COPY.title[source.from]}
      <span style={{ ...QUIET, display: "block" }}>{source.from === "session" ? COMMAND_COPY.sessionLog(sessionDayOf(step, groups)) : VALUE_SOURCE_COPY.line[source.from]}</span>
      {source.edited ? <span data-testid="source-edited" style={{ ...QUIET, display: "block" }}>{VALUE_SOURCE_COPY.edited}</span> : null}
    </FactRow>
  );
}

/** What an imported piece said before the builder changed it, for its More details. */
export const originalRows = (step: Step): { label: string; value: ReactNode }[] =>
  (step.source?.original ?? []).map((one) => ({
    label: one.label,
    value: one.key === "source" ? <CodeLines text={one.value} maxLines={ORIGINAL_LINES} label={one.label} testId="original-code" /> : <span style={{ whiteSpace: "pre-wrap" }}>{one.value}</span>,
  }));

/** TR-09 Parts 1 and 2, for code and a file: what is missing from it, where it came from, and what it said before. Nothing for one made here, whole. */
export function PieceRecord({ step, groups }: { step: Step; groups: readonly SessionGroup[] }) {
  return (
    <>
      {step.missing ? <MissingRows testId="piece-missing" missing={step.missing} folded={0} kept={null} /> : null}
      {step.source ? (
        <dl style={RULED}>
          <SourceRow first step={step} groups={groups} testId="piece-source" />
        </dl>
      ) : null}
      <MoreDetails testId="piece-details" rows={originalRows(step)} />
    </>
  );
}

/** What is kept behind More details: nothing at all when there is nothing to keep. */
export function MoreDetails({ rows, testId }: { rows: readonly { label: string; value: ReactNode }[]; testId: string }) {
  const phone = useIsPhone();
  const [more, setMore] = useState(false);
  if (rows.length === 0) return null;
  return (
    <>
      <div>
        <TextLink phone={phone} aria-expanded={more} onClick={() => setMore((was) => !was)}>{more ? COMMAND_COPY.hideDetails : COMMAND_COPY.moreDetails}</TextLink>
      </div>
      {more ? (
        <dl data-testid={testId} style={{ margin: 0 }}>
          {rows.map((row) => (
            <FactRow key={row.label} label={row.label}>{row.value}</FactRow>
          ))}
        </dl>
      ) : null}
    </>
  );
}

/** "Session log line · 218", when the record says it. */
export const logLineRows = (logLine: number | null): { label: string; value: string }[] => (logLine === null ? [] : [{ label: COMMAND_COPY.logLine, value: logLine.toLocaleString("en-GB") }]);
