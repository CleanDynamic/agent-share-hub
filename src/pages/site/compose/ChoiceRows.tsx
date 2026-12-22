/* CA-03 P2 — choosing one of four or more options, or options with a second line: a list of choice rows.

   The Components table's one drawing: each row 32 high (44 on a phone), radius 6, its label 13 `--text`, an optional
   second line 12 `--text2`. The chosen row is one step up in fill (`--selected-fill`) with the control's border, as
   the table words it: not `SELECTED`'s brighter edge and ring, which drew a light outline round the row in Dusk. A
   14px ring drawn from tokens sits at the left: a `--line` ring, and a `--text` dot in it when chosen. The real
   `<input type="radio">` stays in the row for the keyboard and screen readers, visually hidden; the focus ring is the
   row's, from `ring()`, on keyboard focus only. */

import type { ReactNode } from "react";

import { VISUALLY_HIDDEN } from "@/components/brand/VisuallyHidden";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { t } from "@/lib/theme/tokens";

import { text } from "./refinedStyles";

import { DM_MONO, textStep } from "@/lib/theme/type";
export interface ChoiceRow<V extends string> {
  value: V;
  label: string;
  /** A second line under the label. */
  line?: ReactNode;
  /** AG-05: the label is a name from a file or a tool, set in the data font. */
  mono?: boolean;
  /** AG-02: said at the row's right ("4 questions"). */
  end?: string;
  /** AG-02: shown, and not to be chosen; `line` says why. */
  disabled?: boolean;
}

export interface ChoiceRowsProps<V extends string> {
  /** The group's accessible name. */
  label: string;
  /** The radios' shared name. */
  name: string;
  rows: readonly ChoiceRow<V>[];
  value: V;
  onChange: (value: V) => void;
  phone: boolean;
  /** AG-02: rows across the window with a rule over each, the chosen one said by its ring alone. */
  ruled?: boolean;
}

/** The 14px ring at a row's left: `--line`, with a `--text` dot when chosen. */
export function ChoiceRing({ on, stroke = t.line }: { on: boolean; /** AG-02: a ruled row has no fill to say it is chosen, so its ring is always seen. */ stroke?: string }) {
  return (
    <span
      aria-hidden="true"
      style={{ width: 14, height: 14, boxSizing: "border-box", borderRadius: "50%", border: `1px solid ${stroke}`, display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}
    >
      {on ? <span style={{ width: 6, height: 6, borderRadius: "50%", background: t.text }} /> : null}
    </span>
  );
}

/** The chosen row: one step up in fill, the control's border. */
export const CHOSEN = { background: t.selectedFill, borderColor: t.controlBorder } as const;

/** A ruled row: the window's rule over it, no fill and no side padding, so its ring lines up with the title. */
const RULED = { padding: "8px 0", borderRadius: 0, borderWidth: 0, borderTop: `1px solid ${t.controlBorder}` } as const;

function Row<V extends string>({ row, name, chosen, phone, ruled, onChange }: { row: ChoiceRow<V>; name: string; chosen: boolean; phone: boolean; ruled: boolean; onChange: (value: V) => void }) {
  const { state, handlers } = useInteractive<HTMLInputElement>();
  return (
    <label
      data-testid="choice-row"
      data-chosen={chosen ? "true" : undefined}
      style={{
        display: "flex",
        alignItems: row.line ? "flex-start" : "center",
        gap: 8,
        minHeight: phone ? 44 : 32,
        padding: row.line ? "6px 8px" : "0 8px",
        boxSizing: "border-box",
        borderRadius: 6,
        border: "1px solid transparent",
        ...(ruled ? RULED : chosen ? CHOSEN : null),
        cursor: row.disabled ? "default" : "pointer",
        position: "relative",
        ...ring(state.focusVisible),
      }}
    >
      <input
        type="radio"
        name={name}
        value={row.value}
        checked={chosen}
        disabled={row.disabled}
        onChange={() => onChange(row.value)}
        onFocus={handlers.onFocus}
        onBlur={handlers.onBlur}
        style={VISUALLY_HIDDEN}
      />
      <span style={{ display: "inline-flex", paddingTop: row.line ? 2 : 0 }}>
        <ChoiceRing on={chosen} stroke={ruled ? t.label : undefined} />
      </span>
      <span style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0, flex: row.end ? 1 : undefined }}>
        <span style={{ ...text(textStep.body, 400, row.disabled ? t.label : t.text), lineHeight: "19px", ...(row.mono ? { fontFamily: DM_MONO } : null) }}>{row.label}</span>
        {row.line ? <span style={{ ...text(textStep.meta, 400, t.text2), lineHeight: "16px" }}>{row.line}</span> : null}
      </span>
      {row.end ? <span style={{ ...text(textStep.meta, 400, t.label), lineHeight: "19px", flexShrink: 0 }}>{row.end}</span> : null}
    </label>
  );
}

export function ChoiceRows<V extends string>({ label, name, rows, value, onChange, phone, ruled = false }: ChoiceRowsProps<V>) {
  return (
    <div role="radiogroup" aria-label={label} style={{ display: "flex", flexDirection: "column", gap: ruled ? 0 : 2 }}>
      {rows.map((row) => (
        <Row key={row.value} row={row} name={name} chosen={row.value === value} phone={phone} ruled={ruled} onChange={onChange} />
      ))}
    </div>
  );
}

export default ChoiceRows;
