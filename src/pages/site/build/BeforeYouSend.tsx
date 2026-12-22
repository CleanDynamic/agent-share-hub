/* UI-P90, TR-04 — "Before you send it": what a reader must bring to each step before sending it.

   In the side panel (`BeforeYouSendPanel`) it is one section for the whole build, one row per piece: the verb and the piece's name
   ("Paste config-audit.md"), the step it is for ("Before Step 2") and the piece's own number at the right (1.1), a hairline between
   rows, as `design/reference/tile-rule/pictures/02-step-with-pieces.jpg` draws it. The verb is chosen by what the piece is
   (`verbOfPiece`). Each row is a link to the piece, by its id.

   In a step's window (`BeforeYouSend`) the Inputs above already name the pieces, so only what they do not say is here: a file's
   Download (LC-05). */

import type { CSSProperties } from "react";

import { PANEL_RADIUS, PHONE_MARGIN } from "@/components/shell/chromeSize";
import { Glyph } from "@/components/brand/Glyph";
import { pieceHash } from "@/lib/build/addresses";
import { READER_USES_COPY, type ReaderBring, type ReaderStep } from "@/lib/build/readerSteps";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { r } from "@/lib/theme/radius";
import { space } from "@/lib/theme/space";
import { t } from "@/lib/theme/tokens";
import { DM_MONO, FIGTREE } from "@/lib/theme/type";

export const BEFORE_YOU_SEND = "Before you send it";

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

const inside = (entry: ReaderStep): boolean => entry.step.number.includes(".") || entry.step.kind === "agent" || entry.step.kind === "team";

/** True when a step's window has a file to download before it is sent. */
export const hasBeforeYouSend = (entry: ReaderStep): boolean => !inside(entry) && entry.attach.length > 0;

/** In a step's window: the files to attach, each with its Download. */
export function BeforeYouSend({ entry }: { entry: ReaderStep }) {
  if (!hasBeforeYouSend(entry)) return null;
  return (
    <section data-testid="before-you-send" style={{ display: "flex", flexDirection: "column" }}>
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
            <a href={file.download} download={file.name} aria-label={READER_USES_COPY.downloadOf(file.name)} style={{ ...text(12, 500, t.text), textDecoration: "none", flexShrink: 0 }}>
              {READER_USES_COPY.download}
            </a>
          ) : null}
        </div>
      ))}
    </section>
  );
}

export default BeforeYouSend;

export interface BringRow extends ReaderBring {
  /** The step it is for: its number. */
  stepNumber: string;
  key: string;
}

/** Every piece to bring, in reading order: a piece two steps take in is brought to each. */
export function bringRows(steps: readonly ReaderStep[]): BringRow[] {
  return steps.flatMap((entry) => [...entry.bring.map((piece) => ({ ...piece, stepNumber: entry.step.number, key: `${entry.step.id}:${piece.id}` })), ...bringRows(entry.children)]);
}

function PieceRow({ piece, ruled, onSelect }: { piece: BringRow; /** A hairline over it. */ ruled: boolean; onSelect: (id: string) => void }) {
  const { state, handlers } = useInteractive<HTMLAnchorElement>();
  const hash = pieceHash({ kind: "node", id: piece.id });
  return (
    <li style={{ borderTop: ruled ? `1px solid ${t.hairlineModule}` : undefined }}>
      <a
        href={hash}
        data-testid="before-row"
        /* The address opens the piece; when it already names it, nothing changes in it, so the piece is brought back into view. */
        onClick={() => {
          if (window.location.hash === hash) onSelect(piece.id);
        }}
        {...handlers}
        style={{ ...row, gap: space[3], padding: `${space[2]}px 0`, textDecoration: "none", borderRadius: r.control, ...ring(state.focusVisible) }}
      >
        <span style={lines}>
          <span style={{ ...text(15, 400, t.text), lineHeight: "20px", overflowWrap: "anywhere", textDecoration: state.hovered ? "underline" : "none", textUnderlineOffset: 3 }}>{READER_USES_COPY[piece.verb](piece.name)}</span>
          <span style={{ ...text(13, 400, t.label), lineHeight: "18px" }}>{READER_USES_COPY.before(piece.stepNumber)}</span>
        </span>
        {piece.number ? (
          <span data-testid="before-number" style={{ flexShrink: 0, alignSelf: "flex-start", padding: "2px 6px", borderRadius: r.control, background: t.control, fontFamily: DM_MONO, fontSize: 13, lineHeight: "18px", color: t.text2 }}>{piece.number}</span>
        ) : null}
      </a>
    </li>
  );
}

/** Synth 08, TR-04: the side panel's "Before you send it" for the whole build. Nothing is drawn when no step takes anything in. */
export function BeforeYouSendPanel({ steps, onSelect, phone = false }: { steps: readonly ReaderStep[]; /** Bring a piece into view when the address already names it. */ onSelect: (id: string) => void; /** Prompt 22: the phone's section head, then the rows in a Panel module. */ phone?: boolean }) {
  const rows = bringRows(steps);
  if (rows.length === 0) return null;
  const list = (
    <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", minWidth: 0 }}>
      {rows.map((piece, i) => (
        <PieceRow key={piece.key} piece={piece} ruled={!phone || i > 0} onSelect={onSelect} />
      ))}
    </ul>
  );
  return (
    <section data-testid="build-before-you-send" aria-labelledby="build-before-you-send-heading" style={{ display: "flex", flexDirection: "column", gap: phone ? 0 : 8, minWidth: 0 }}>
      <h2 id="build-before-you-send-heading" style={{ ...text(20, 600, t.text), lineHeight: "24px", margin: 0, ...(phone ? { letterSpacing: "-0.01em", padding: `20px ${PHONE_MARGIN}px 8px` } : null) }}>
        {BEFORE_YOU_SEND}
      </h2>
      {phone ? <div style={{ margin: `0 ${PHONE_MARGIN}px`, padding: "8px 16px", borderRadius: PANEL_RADIUS, background: t.surface, minWidth: 0 }}>{list}</div> : list}
    </section>
  );
}
