/* TR-06 Part 5, TR-09 Part 4: wherever a builder pastes a text, code or what a command printed: "I pasted only part of it", and how many
   lines are not there when they know. Nothing here guesses the count. */

import { useId } from "react";

import { Checkbox } from "@/components/brand/Checkbox";
import type { PastedPart } from "@/lib/build/completeness";
import { space } from "@/lib/theme/space";
import { t } from "@/lib/theme/tokens";
import { FIGTREE, textStep } from "@/lib/theme/type";

import { FieldInput, Hint, LABEL, NARROW } from "./modalRecipes";

export const PASTED_PART_COPY = {
  tick: "I pasted only part of it",
  lines: "Lines not here",
  optional: "Leave it empty if you don't know.",
} as const;

export const TICK_LABEL = { display: "inline-flex", alignItems: "center", gap: space[2], minHeight: 32, fontFamily: FIGTREE, fontSize: textStep.body, color: t.text, cursor: "pointer", alignSelf: "flex-start" } as const;

export function PastedPartField({ value, onChange, phone }: { value: PastedPart; onChange: (next: PastedPart) => void; phone: boolean }) {
  const uid = useId();
  return (
    <div data-testid="pasted-part" style={{ display: "flex", flexDirection: "column", gap: space[2], minWidth: 0 }}>
      <label style={{ ...TICK_LABEL, ...(phone ? { minHeight: 44 } : null) }}>
        <Checkbox checked={value !== null} onChange={(event) => onChange(event.target.checked ? { lines: null } : null)} />
        {PASTED_PART_COPY.tick}
      </label>
      {value ? (
        <>
          <label htmlFor={`${uid}-lines`} style={LABEL}>{PASTED_PART_COPY.lines}</label>
          <FieldInput
            phone={phone}
            id={`${uid}-lines`}
            type="number"
            inputMode="numeric"
            min={1}
            width={NARROW.value}
            value={value.lines ?? ""}
            onChange={(event) => {
              const n = Number(event.target.value);
              onChange({ lines: Number.isInteger(n) && n > 0 ? n : null });
            }}
          />
          <Hint>{PASTED_PART_COPY.optional}</Hint>
        </>
      ) : null}
    </div>
  );
}
