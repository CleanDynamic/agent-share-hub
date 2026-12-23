/* WD-04 Part 2: Inputs and Outputs, the tabs on a tile's top and bottom edges as sections of its window (WD README Decisions 6
   and 7). Both read `stepEdgesOf`, the one function the tile's tabs read, so a row and its tab never disagree. A row is the tab at
   its larger size (20px high, 12px mono, in its colour), then the place ("1.2 · Dataset") at meta size under it. A reader's row
   opens that piece and ends in a chevron; a builder's has Remove. */

import { useId, type ReactNode } from "react";

import { useResolvedTheme } from "@/contexts/ThemeContext";
import { EDGES_COPY, outputLine, stepsWords, type EdgeRow } from "@/lib/build/stepEdges";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { r } from "@/lib/theme/radius";
import { t } from "@/lib/theme/tokens";
import { DM_MONO, textStep } from "@/lib/theme/type";
import { fileInk } from "@/pages/site/compose/canvasRecipes";
import { SECTION_TITLE, TextLink } from "@/pages/site/compose/modalRecipes";
import { text } from "@/pages/site/compose/refinedStyles";

import { OutputChip } from "@/pages/site/build/EdgeTabs";
import { referenceMark } from "@/pages/site/compose/StepInputs";

import { linkTab } from "./edgeLink";

const TAB_HIGH = 20;

/** The tab at its larger size: the name in its colour, outlined in it. */
export function RowTab({ name, ink }: { name: string; ink: string }) {
  return (
    <span
      data-tag=""
      style={{ display: "inline-flex", alignItems: "center", height: TAB_HIGH, padding: "0 8px", borderRadius: r.control, boxShadow: `inset 0 0 0 1px ${ink}`, fontFamily: DM_MONO, fontSize: 12, lineHeight: `${TAB_HIGH}px`, color: ink, whiteSpace: "nowrap", maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", alignSelf: "flex-start" }}
    >
      {name}
    </span>
  );
}

function Chevron() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" style={{ flexShrink: 0, color: t.label }}>
      <path d="M6 3.5 10.5 8 6 12.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

interface RowProps {
  stepId: string;
  row: EdgeRow;
  line: string;
  phone: boolean;
  /** A reader's row opens the piece. */
  onOpen?: (id: string) => void;
  /** A builder's row has Remove. */
  onRemove?: (row: EdgeRow) => void;
}

function Row({ stepId, row, line, phone, onOpen, onRemove }: RowProps) {
  const theme = useResolvedTheme();
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  const ink = fileInk(row.order, theme);
  const body = (
    <span style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 0, flexGrow: 1, alignItems: "flex-start" }}>
      <RowTab name={row.name} ink={ink} />
      <span style={text(textStep.meta, 400, t.label)}>{line}</span>
    </span>
  );
  const link = { onMouseEnter: () => linkTab(stepId, row.key, true), onMouseLeave: () => linkTab(stepId, row.key, false), onFocus: () => linkTab(stepId, row.key, true), onBlur: () => linkTab(stepId, row.key, false) };
  const frame = { minHeight: phone ? 48 : 44, padding: "8px 0", display: "flex", alignItems: "center", gap: 12, borderBottom: `1px solid ${t.hairlineModule}` } as const;
  if (onOpen) {
    return (
      <button
        type="button"
        data-edge-row={row.key}
        data-edge-of={stepId}
        data-testid="edge-row"
        onClick={() => onOpen(row.open)}
        {...handlers}
        {...link}
        style={{ ...frame, width: "100%", border: "none", borderBottom: frame.borderBottom, background: state.pressed ? t.well : state.hovered ? t.tile : "transparent", textAlign: "left", cursor: "pointer", borderRadius: 0, ...ring(state.focusVisible) }}
      >
        {body}
        <Chevron />
      </button>
    );
  }
  return (
    <div data-edge-row={row.key} data-edge-of={stepId} data-testid="edge-row" tabIndex={-1} onMouseEnter={link.onMouseEnter} onMouseLeave={link.onMouseLeave} onFocus={link.onFocus} onBlur={link.onBlur} style={frame}>
      {body}
      {onRemove && row.use ? (
        <TextLink phone={phone} aria-label={`${EDGES_COPY.remove} ${row.name}`} onClick={() => onRemove(row)}>
          {EDGES_COPY.remove}
        </TextLink>
      ) : null}
    </div>
  );
}

function Head({ label, count, id, action }: { label: string; count: number; id: string; action?: ReactNode }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12, minHeight: 28 }}>
      <h3 id={id} data-section-head="" style={{ ...SECTION_TITLE, flexGrow: 1, minWidth: 0 }}>
        {label}
        <span>{` · ${count}`}</span>
      </h3>
      {action}
    </div>
  );
}

export interface InputsProps {
  stepId: string;
  rows: readonly EdgeRow[];
  phone: boolean;
  onOpen?: (id: string) => void;
  onRemove?: (row: EdgeRow) => void;
  /** A builder's "Add an input": the control that picks one, drawn on the head's right. */
  add?: ReactNode;
  /** LC-03 (Decision 8): a reader's section is headed "Paste before you send it". */
  label?: string;
  /** LC-05 (Decision 8): a reader's rows for what earlier steps made are chips in each output's colour on one wrapping line (8px gaps), not rows. */
  chips?: boolean;
}

/** LC-05: a reader's Inputs as chips: each the tag of its tile's edge at the tag's size, in its output's colour, opening the piece. */
function InputChips({ stepId, rows, onOpen }: { stepId: string; rows: readonly EdgeRow[]; onOpen?: (id: string) => void }) {
  const theme = useResolvedTheme();
  return (
    <div data-testid="edge-input-chips" style={{ display: "flex", flexWrap: "wrap", gap: 8, minWidth: 0 }}>
      {rows.map((row) => (
        <InputChip key={row.key} stepId={stepId} row={row} ink={fileInk(row.order, theme)} onOpen={onOpen} />
      ))}
    </div>
  );
}

function InputChip({ stepId, row, ink, onOpen }: { stepId: string; row: EdgeRow; ink: string; onOpen?: (id: string) => void }) {
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  const full = [row.name, row.version, row.place, row.sent ? (row.how ?? EDGES_COPY.sentWith) : null].filter(Boolean).join(", ");
  /* TR-04: the number of the piece it points at, and the newest version when the piece changed after this one. */
  const mark = referenceMark(row);
  const link = { onMouseEnter: () => linkTab(stepId, row.key, true), onMouseLeave: () => linkTab(stepId, row.key, false), onFocus: () => linkTab(stepId, row.key, true), onBlur: () => linkTab(stepId, row.key, false) };
  return (
    <span style={{ display: "inline-flex", flexWrap: "wrap", alignItems: "center", gap: 6, minWidth: 0, maxWidth: "100%" }}>
    <button
      type="button"
      data-edge-row={row.key}
      data-edge-of={stepId}
      data-testid="edge-row"
      data-hit=""
      title={full}
      aria-label={full}
      disabled={!onOpen}
      onClick={() => onOpen?.(row.open)}
      {...handlers}
      {...link}
      style={{ background: "none", border: 0, padding: 0, borderRadius: r.control, cursor: onOpen ? "pointer" : "default", maxWidth: "100%", ...ring(state.focusVisible) }}
    >
      <OutputChip name={row.version ? `${row.name} · ${row.version}` : row.name} ink={ink} id={row.key} />
    </button>
    {mark ? <span aria-hidden="true" data-testid="input-number" style={{ fontFamily: DM_MONO, fontSize: textStep.meta, color: t.label }}>{mark}</span> : null}
    {row.later ? <span data-testid="later-version" style={text(textStep.meta, 400, t.label)}>{EDGES_COPY.laterVersion(row.later.number)}</span> : null}
    </span>
  );
}

/** LC-05 (Decision 7): "Used in" and a chip for each later step that takes the output in, in the output's colour. */
export function UsedInChips({ names, ink }: { names: readonly string[]; ink: string }) {
  if (names.length === 0) return null;
  return (
    <span data-testid="used-in" style={{ display: "inline-flex", flexWrap: "wrap", alignItems: "center", gap: 8, minWidth: 0 }}>
      <span style={text(textStep.meta, 400, t.label)}>{EDGES_COPY.usedInLabel}</span>
      {names.map((name) => (
        <OutputChip key={name} name={name} ink={ink} />
      ))}
    </span>
  );
}

/** "Inputs · 3", one row per top tab, in the tab's order. Left out when there are none and nothing can be added. */
export function InputsSection({ stepId, rows, phone, onOpen, onRemove, add, label, chips }: InputsProps) {
  const id = useId();
  if (rows.length === 0 && !add) return null;
  return (
    <section data-testid="edge-inputs" aria-labelledby={id} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      <Head id={id} label={label ?? EDGES_COPY.inputs} count={rows.length} action={add} />
      {/* LC-05: what an earlier step made is a chip. A tile sent with the prompt is attached, not passed on (LC-02), so its row stays
          and says what it is ("1.2 · Dataset · sent with the prompt"). */}
      {chips && rows.some((row) => !row.sent) ? <InputChips stepId={stepId} rows={rows.filter((row) => !row.sent)} onOpen={onOpen} /> : null}
      {(chips ? rows.filter((row) => row.sent) : rows).map((row) => (
        <Row key={row.key} stepId={stepId} row={row} phone={phone} onOpen={onOpen} onRemove={onRemove} line={[row.place, row.sent ? (row.how ?? EDGES_COPY.sentWith) : row.version, row.later ? EDGES_COPY.laterVersion(row.later.number) : null].filter(Boolean).join(" · ")} />
      ))}
    </section>
  );
}

export interface OutputsProps {
  stepId: string;
  rows: readonly EdgeRow[];
  phone: boolean;
  onOpen?: (id: string) => void;
}

/** "Outputs · 2", one row per bottom tab: where it is used, or "Made here" when nothing takes it in. */
export function OutputsSection({ stepId, rows, phone, onOpen }: OutputsProps) {
  const id = useId();
  if (rows.length === 0) return null;
  return (
    <section data-testid="edge-outputs" aria-labelledby={id} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      <Head id={id} label={EDGES_COPY.outputs} count={rows.length} />
      {rows.map((row) => (
        <Row key={row.key} stepId={stepId} row={row} phone={phone} onOpen={row.usedIn.length > 0 ? onOpen : undefined} line={outputLine(stepId, row)} />
      ))}
    </section>
  );
}
