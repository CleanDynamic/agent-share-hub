/* LP-06: pieces ticked in a question of a making flow: a name with a quiet line under it, and, while a row is ticked, what the flow asks of
   that one. It is `InputChecklist`'s row without its sessions and its search. */

import { useState, type ReactNode } from "react";

import { Checkbox } from "@/components/brand/Checkbox";
import { size, space } from "@/lib/theme/space";
import { t } from "@/lib/theme/tokens";
import { textStep } from "@/lib/theme/type";

import { TextLink } from "./modalRecipes";
import { text } from "./refinedStyles";

export interface CheckRow {
  id: string;
  name: string;
  line?: string;
  /** Beside a ticked row: how many started from this setup. */
  asks?: ReactNode;
}

export interface CheckRowsProps {
  label: string;
  rows: readonly CheckRow[];
  chosen: readonly string[];
  onChange: (ids: string[]) => void;
  phone: boolean;
  /** How many rows stand before "Show all"; a ticked one always does. Absent: every one. */
  first?: number;
  showAll?: (n: number) => string;
}

export function CheckRows({ label, rows, chosen, onChange, phone, first, showAll }: CheckRowsProps) {
  const [all, setAll] = useState(false);
  const shown = all || first === undefined || rows.length <= first + 1 ? rows : rows.filter((row, at) => at < first || chosen.includes(row.id));
  return (
    <div role="group" aria-label={label} data-testid="check-rows" style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
      {shown.map((row) => {
        const on = chosen.includes(row.id);
        return (
          <div key={row.id} data-testid="check-row" data-checked={on || undefined} style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-start", columnGap: space[3], minWidth: 0 }}>
            <label style={{ position: "relative", display: "flex", alignItems: "flex-start", gap: space[3], flex: "1 1 200px", minWidth: 0, minHeight: phone ? size.touch : undefined, padding: `${space[2]}px 0`, boxSizing: "border-box", cursor: "pointer" }}>
              <Checkbox checked={on} onChange={() => onChange(on ? chosen.filter((id) => id !== row.id) : [...chosen, row.id])} style={{ marginTop: 3 }} />
              <span style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
                <span style={{ ...text(textStep.body, 400, t.text), lineHeight: "22px", overflowWrap: "anywhere" }}>{row.name}</span>
                {row.line ? <span style={{ ...text(textStep.meta, 400, t.label), lineHeight: "20px", overflowWrap: "anywhere" }}>{row.line}</span> : null}
              </span>
            </label>
            {on && row.asks ? <div style={{ padding: `${space[2]}px 0` }}>{row.asks}</div> : null}
          </div>
        );
      })}
      {shown.length < rows.length && showAll ? <TextLink phone={phone} onClick={() => setAll(true)}>{showAll(rows.length)}</TextLink> : null}
    </div>
  );
}

export default CheckRows;
