/* LP-03 (picture 21): several inputs picked at once, in a question of a making flow. The rows are the input picker's (`inputRowGroups`):
   under each session its branch, then its pieces, found by the same search. A row takes the piece at its newest version; an earlier one is
   picked in the step's own Inputs. A row a search hides stays ticked. */

import { useId, useState } from "react";

import { Checkbox } from "@/components/brand/Checkbox";
import { size, space } from "@/lib/theme/space";
import { t } from "@/lib/theme/tokens";
import { DM_MONO, textStep } from "@/lib/theme/type";

import type { InputOption } from "./detailsModel";
import { INPUT_PICKER_COPY, inputRowGroups } from "./inputPickerModel";
import { FieldInput } from "./modalRecipes";
import { text } from "./refinedStyles";

export interface InputChecklistProps {
  options: readonly InputOption[];
  /** The ticked rows, by key. */
  chosen: readonly string[];
  onChange: (keys: string[]) => void;
  phone: boolean;
}

export function InputChecklist({ options, chosen, onChange, phone }: InputChecklistProps) {
  const uid = useId();
  const [query, setQuery] = useState("");
  const groups = inputRowGroups(options, query);
  return (
    <div data-testid="input-checklist" style={{ display: "flex", flexDirection: "column", gap: space[4], minWidth: 0 }}>
      <FieldInput phone={phone} type="search" aria-label={INPUT_PICKER_COPY.find} placeholder={INPUT_PICKER_COPY.find} value={query} onChange={(event) => setQuery(event.target.value)} />
      {groups.map((group, at) => (
        <div key={group.head ?? at} role="group" aria-labelledby={`${uid}-${at}`} style={{ display: "flex", flexDirection: "column", gap: space[1], minWidth: 0 }}>
          <span id={`${uid}-${at}`} style={{ ...text(textStep.meta, 500, t.label), overflowWrap: "anywhere" }}>{group.head}</span>
          {group.rows.map((row) => {
            const on = chosen.includes(row.key);
            return (
              <label key={row.key} data-testid="input-check-row" style={{ position: "relative", display: "flex", alignItems: "flex-start", gap: space[3], minHeight: phone ? size.touch : undefined, padding: `${space[1]}px 0`, boxSizing: "border-box", cursor: "pointer" }}>
                <Checkbox checked={on} onChange={() => onChange(on ? chosen.filter((key) => key !== row.key) : [...chosen, row.key])} style={{ marginTop: 3 }} />
                <span style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
                  <span style={{ ...text(textStep.body, 400, t.text), lineHeight: "22px", overflowWrap: "anywhere" }}>{row.name}</span>
                  <span style={{ ...text(textStep.meta, 400, t.label), lineHeight: "20px" }}>
                    {row.line}
                    {row.number ? <> · <span style={{ fontFamily: DM_MONO }}>{row.number}</span></> : null}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
      ))}
      {groups.length === 0 ? <p role="status" style={{ ...text(textStep.meta, 400, t.label), margin: 0 }}>{INPUT_PICKER_COPY.none}</p> : null}
    </div>
  );
}

export default InputChecklist;
