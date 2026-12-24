/* TR-04: a step's inputs, as one row under its title: "2 inputs", then one reference per piece: an arrow, the piece's name and its own
   number ("config-by-command.md 2.1"). An input is never numbered again (tile rule Decision 2). A reference selects the piece it
   points at. The rows are `stepEdgesOf`'s, the ones the step's window reads. The Map draws its own tabs. */

import { createContext, useContext, useRef, useState } from "react";
import { flushSync } from "react-dom";

import { Glyph } from "@/components/brand/Glyph";
import { linkRow } from "@/components/build/edgeLink";
import { EDGES_COPY, type EdgeRow } from "@/lib/build/stepEdges";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { r } from "@/lib/theme/radius";
import { size, space } from "@/lib/theme/space";
import { t } from "@/lib/theme/tokens";
import { DM_MONO, textStep } from "@/lib/theme/type";

import { text } from "./refinedStyles";

/** The inputs of the step a tile draws, read once by the List and drawn by the tile's head. */
export const StepInputsContext = createContext<{ stepId: string; rows: readonly EdgeRow[]; onSelect: (id: string) => void; phone: boolean } | null>(null);

/**
 * What stands after the name: the piece's number, or its kind in a word for one with no number. A whole step's result says its number in
 * its name. LP-03: where sessions come together, the session it came from too: "2.1 S1", and "S4" alone after a branch.
 */
export const referenceMark = (row: Pick<EdgeRow, "number" | "kind" | "note" | "session">): string | null =>
  [row.note ? null : (row.number ?? (row.session === undefined ? EDGES_COPY.unnumbered(row.kind) : null)), row.session === undefined ? null : EDGES_COPY.sessionMark(row.session)].filter(Boolean).join(" ") || null;

function InputReference({ stepId, row, onSelect, phone }: { stepId: string; row: EdgeRow; onSelect: (id: string) => void; phone: boolean }) {
  const link = (on: boolean) => linkRow(stepId, row.key, on);
  const { state, handlers } = useInteractive<HTMLButtonElement>({ onMouseEnter: () => link(true), onMouseLeave: () => link(false), onFocus: () => link(true), onBlur: () => link(false) });
  const mark = referenceMark(row);
  return (
    <button
      type="button"
      data-edge-tab={row.key}
      data-testid="step-input"
      data-hit=""
      aria-label={row.session === undefined ? undefined : `${row.name}, ${row.place}`}
      onClick={(event) => {
        event.stopPropagation();
        onSelect(row.open);
      }}
      {...handlers}
      style={{ display: "inline-flex", alignItems: "center", gap: space[1], minWidth: 0, maxWidth: "100%", minHeight: phone ? size.touch : undefined, padding: 0, border: 0, borderRadius: r.control, background: "none", textAlign: "left", cursor: "pointer", ...ring(state.focusVisible) }}
    >
      <span aria-hidden="true" style={{ display: "inline-flex", color: t.label, flexShrink: 0 }}>
        <Glyph name="larr" size={size.icon} />
      </span>
      <span style={{ ...text(textStep.meta, 400, t.text), overflowWrap: "anywhere", minWidth: 0, textDecoration: state.hovered ? "underline" : "none", textUnderlineOffset: 3 }}>{row.name}</span>
      {mark ? <span style={{ fontFamily: DM_MONO, fontSize: textStep.meta, color: t.label, flexShrink: 0, marginLeft: 2 }}>{mark}</span> : null}
    </button>
  );
}

/** TR-11: how many inputs a phone's step shows before "3 more inputs". */
export const PHONE_INPUTS = 3;

/** TR-11: the inputs past the third, on a phone. Pressed, it goes and the rest are drawn in its place, the first of them focused. */
function MoreInputs({ count, onShow }: { count: number; onShow: () => void }) {
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  return (
    <button
      type="button"
      data-testid="more-inputs"
      onClick={(event) => {
        event.stopPropagation();
        onShow();
      }}
      onKeyDown={(event) => event.stopPropagation()}
      {...handlers}
      style={{ minHeight: size.touch, padding: 0, border: 0, borderRadius: r.control, background: "none", cursor: "pointer", ...text(textStep.meta, 400, t.text2), textDecoration: "underline", textUnderlineOffset: 3, ...ring(state.focusVisible) }}
    >
      {EDGES_COPY.moreInputs(count)}
    </button>
  );
}

/** The row itself; nothing for a step that takes nothing in, and nothing for a tile inside another step's. */
export function StepInputs({ stepId, indent = 0 }: { stepId: string; indent?: number }) {
  const given = useContext(StepInputsContext);
  const [all, setAll] = useState(false);
  const row = useRef<HTMLDivElement>(null);
  const showAll = () => {
    flushSync(() => setAll(true));
    row.current?.querySelectorAll<HTMLElement>('[data-testid="step-input"]')[PHONE_INPUTS]?.focus({ preventScroll: true });
  };
  if (!given || given.stepId !== stepId || given.rows.length === 0) return null;
  const shown = given.phone && !all ? given.rows.slice(0, PHONE_INPUTS) : given.rows;
  const more = given.rows.length - shown.length;
  return (
    <div ref={row} role="group" aria-label={EDGES_COPY.inputCount(given.rows.length)} data-testid="step-inputs" data-edge-step={stepId} style={{ display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: space[4], rowGap: given.phone ? 0 : space[1], minWidth: 0, paddingLeft: indent }}>
      <span style={{ ...text(textStep.meta, 400, t.text2), whiteSpace: "nowrap" }}>{EDGES_COPY.inputCount(given.rows.length)}</span>
      {shown.map((entry) => (
        <InputReference key={entry.key} stepId={stepId} row={entry} onSelect={given.onSelect} phone={given.phone} />
      ))}
      {more > 0 ? <MoreInputs count={more} onShow={showAll} /> : null}
    </div>
  );
}
