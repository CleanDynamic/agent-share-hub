/* UI-P90 — "Before you send it" in the refined look, as `design/reference/refined/{dusk,noon}/build-map.html` draws
   it in the reading panel.

   UI-P99: THIS WAS THE REFINED FORK. The current view it forked is deleted and this took its name; what follows was written when both existed, so "the current look" below means the look that has been retired. `BeforeYouSend` stays the current look; this takes its props (imported, not copied) and says
   the same rows in the same order with the same accessible names. The heading is 13/500 over a `--hairline-module`
   rule; each row is 48 high on that rule: a 16px glyph in `--label`, the line 12.5/500 over its detail 11.5 `--label`,
   and the link at the right 12.5/500. */

import { useMemo, useState, type CSSProperties } from "react";
import { Link, useLocation } from "react-router-dom";

import { PANEL_RADIUS, PHONE_MARGIN } from "@/components/shell/chromeSize";
import { Glyph } from "@/components/brand/Glyph";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { t } from "@/lib/theme/tokens";
import { r } from "@/lib/theme/radius";
import { space } from "@/lib/theme/space";
import { DM_MONO, FIGTREE, textStep } from "@/lib/theme/type";
import { BRING_COPY, bringRowsOf, type BringRow } from "@/lib/build/bringRows";
import { READER_USES_COPY, type ReaderStep } from "@/lib/build/readerSteps";

export const BEFORE_YOU_SEND = "Before you send it";
/** At most this many rows, then "Show {n} more": What you need's own rule (`NEED_ROWS`). */
const BRING_ROWS = 6;

export interface BeforeYouSendProps {
  entry: ReaderStep;
  /** The tool a step's chat was in, by step id, for "{title} · {tool}". */
  toolOf: (stepId: string) => string | null;
  /** Select the box of another step. */
  onSelect: (stepId: string) => void;
}

/** True when there is something to show: a paste-in, an attachment, or (inside an agent or a team) a use. */
export function hasBeforeYouSend(entry: ReaderStep, inWindow = false): boolean {
  if (inWindow) return !inside(entry) && entry.attach.length > 0;
  return inside(entry) ? entry.uses.length > 0 : entry.pasteIns.length > 0 || entry.attach.length > 0;
}

const text = (px: number, weight: 400 | 500 | 600, color: string): CSSProperties => ({
  fontFamily: FIGTREE,
  fontSize: px,
  fontWeight: weight,
  lineHeight: "normal",
  color,
});

/* Synth 08: rows with no lines between them. */
const row: CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 12,
  minHeight: 48,
};

const lines: CSSProperties = { display: "flex", flexDirection: "column", gap: 2, flexGrow: 1, minWidth: 0 };

const inside = (entry: BeforeYouSendProps["entry"]): boolean =>
  entry.step.number.includes(".") || entry.step.kind === "agent" || entry.step.kind === "team";

function LinkButton({ children, onClick, label }: { children: string; onClick: () => void; label: string }) {
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      {...handlers}
      style={{
        ...text(12, 500, t.text),
        display: "inline-flex",
        alignItems: "center",
        height: 24,
        background: "none",
        border: 0,
        padding: "0 4px",
        cursor: "pointer",
        textDecoration: state.hovered ? "underline" : "none",
        textUnderlineOffset: 3,
        flexShrink: 0,
        ...ring(state.focusVisible),
      }}
    >
      {children}
    </button>
  );
}

export function BeforeYouSend({ entry, toolOf, onSelect, bare = false, inWindow = false }: BeforeYouSendProps & { /** In the side panel, under its own heading: no heading of its own. */ bare?: boolean; /** LC-05 (Decision 8): in a step's window, under the Inputs heading "Paste before you send it", which already names the steps to paste, so only what Inputs does not say stays: a file's Download. */ inWindow?: boolean }) {
  if (!hasBeforeYouSend(entry, inWindow)) return null;
  return (
    <section data-testid="before-you-send" aria-label={bare ? undefined : BEFORE_YOU_SEND} style={{ display: "flex", flexDirection: "column" }}>
      {bare ? null : (
        <h3 style={{ ...text(13, 500, t.text), margin: 0, paddingBottom: 8 }}>
          {BEFORE_YOU_SEND}
        </h3>
      )}
      {inside(entry) ? (
        inWindow ? null : entry.uses.map((use) => (
          <div key={use} data-testid="before-row" style={row}>
            <span style={text(12, 500, t.text)}>{READER_USES_COPY.uses}</span>
            <span style={{ ...text(12, 400, t.text2), minWidth: 0, overflowWrap: "anywhere" }}>{use}</span>
          </div>
        ))
      ) : (
        <>
          {(inWindow ? [] : entry.pasteIns).map((paste) => {
            const tool = toolOf(paste.stepId);
            return (
              <div key={paste.stepId} data-testid="before-row" style={row}>
                <span aria-hidden="true" style={{ display: "inline-flex", color: t.label, flexShrink: 0 }}>
                  <Glyph name="larr" size={16} />
                </span>
                {/* LC-08 (R1, R3): the line names the step ("Paste Step 2 · Homepage copy"), so its detail is the harness alone and its link only "Open". */}
                <div style={lines}>
                  <span style={{ ...text(12, 500, t.text), overflowWrap: "anywhere" }}>{READER_USES_COPY.paste(paste.text)}</span>
                  {tool ? <span style={text(12, 400, t.label)}>{tool}</span> : null}
                </div>
                <LinkButton label={READER_USES_COPY.goTo(paste.number)} onClick={() => onSelect(paste.stepId)}>
                  {READER_USES_COPY.open}
                </LinkButton>
              </div>
            );
          })}
          {entry.attach.map((file) => (
            <div key={file.id} data-testid="before-row" style={row}>
              <span aria-hidden="true" style={{ display: "inline-flex", color: t.label, flexShrink: 0 }}>
                <Glyph name="file" size={16} />
              </span>
              <div style={lines}>
                <span style={{ ...text(12, 500, t.text), overflowWrap: "anywhere" }}>{READER_USES_COPY.attach(file.name)}</span>
                <span style={text(12, 400, t.label)}>{[READER_USES_COPY.file, file.size].filter(Boolean).join(" · ")}</span>
              </div>
              {file.download ? (
                <a
                  href={file.download}
                  download={file.name}
                  aria-label={READER_USES_COPY.downloadOf(file.name)}
                  style={{ ...text(12, 500, t.text), textDecoration: "none", flexShrink: 0 }}
                >
                  {READER_USES_COPY.download}
                </a>
              ) : null}
            </div>
          ))}
        </>
      )}
    </section>
  );
}

export default BeforeYouSend;

/** TR-04: one row: "Paste config-audit.md" over "Before Step 2", the piece's number at the right. The whole row is the link to the piece. */
function BringLine({ row, phone, last }: { row: BringRow; phone: boolean; last: boolean }) {
  const { state, handlers } = useInteractive<HTMLAnchorElement>();
  const { search } = useLocation();
  const title = BRING_COPY.title(row.verb, row.name);
  const before = BRING_COPY.before(row.before);
  return (
    <Link
      to={{ search, hash: `node-${row.open}` }}
      data-testid="bring-row"
      data-verb={row.verb}
      aria-label={BRING_COPY.aloud(title, row.number, before)}
      {...handlers}
      style={{ display: "flex", alignItems: "flex-start", gap: space[3], minHeight: phone ? 48 : 44, boxSizing: "border-box", padding: `${space[2]}px 0`, borderBottom: last ? "none" : `1px solid ${t.hairlineModule}`, textDecoration: "none", ...ring(state.focusVisible) }}
    >
      <span style={{ display: "flex", flexDirection: "column", gap: 2, flexGrow: 1, minWidth: 0 }}>
        <span style={{ ...text(14, 500, t.text), lineHeight: "20px", overflowWrap: "anywhere", textDecoration: state.hovered ? "underline" : "none", textUnderlineOffset: 3 }}>{title}</span>
        <span style={{ ...text(13, 400, t.label), lineHeight: "18px" }}>{before}</span>
      </span>
      {row.number ? (
        <span data-testid="bring-number" style={{ fontFamily: DM_MONO, fontSize: textStep.meta, lineHeight: "20px", padding: "0 6px", borderRadius: r.control, background: t.control, color: t.text2, flexShrink: 0 }}>{row.number}</span>
      ) : null}
    </Link>
  );
}

/**
 * TR-04 Part 3: the side panel's "Before you send it", one section for the whole build: one row per piece a reader must bring, the
 * first six and then "Show 4 more", as What you need does. Nothing is drawn when no step takes anything in.
 */
export function BeforeYouSendPanel({ steps, phone = false }: { steps: readonly ReaderStep[]; /** Prompt 22: the phone's section head over a Panel module. */ phone?: boolean }) {
  const [all, setAll] = useState(false);
  const rows = useMemo(() => bringRowsOf(steps), [steps]);
  if (rows.length === 0) return null;
  const shown = all ? rows : rows.slice(0, BRING_ROWS);
  const more = rows.length - shown.length;
  const list = (
    <div style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
      {shown.map((row, index) => (
        <BringLine key={row.key} row={row} phone={phone} last={index === shown.length - 1} />
      ))}
      {more > 0 ? (
        <button type="button" onClick={() => setAll(true)} style={{ ...text(13, 500, t.text), background: "none", border: 0, cursor: "pointer", alignSelf: "flex-start", minHeight: phone ? 44 : 32, padding: 0, textDecoration: "underline", textUnderlineOffset: 3, textDecorationColor: t.line }}>
          {BRING_COPY.more(more)}
        </button>
      ) : null}
    </div>
  );
  const head = (style: CSSProperties) => (
    <h2 id="build-before-you-send-heading" style={{ ...text(20, 600, t.text), lineHeight: "24px", margin: 0, ...style }}>
      {BEFORE_YOU_SEND}
    </h2>
  );
  return (
    <section data-testid="build-before-you-send" aria-labelledby="build-before-you-send-heading" style={{ display: "flex", flexDirection: "column", gap: phone ? 0 : 8, minWidth: 0 }}>
      {head(phone ? { letterSpacing: "-0.01em", padding: `20px ${PHONE_MARGIN}px 8px` } : { paddingBottom: space[2], borderBottom: `1px solid ${t.hairlineModule}` })}
      {phone ? <div style={{ margin: `0 ${PHONE_MARGIN}px`, padding: "8px 16px", borderRadius: PANEL_RADIUS, background: t.surface, minWidth: 0 }}>{list}</div> : list}
    </section>
  );
}
