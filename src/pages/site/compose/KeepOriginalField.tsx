/* TR-09 Part 2: on an imported piece the builder has changed: whether readers can still read what it said before. Kept unless the
   builder says not to; once it has not been kept it cannot come back, so there is only the line that says so. */

import { Checkbox } from "@/components/brand/Checkbox";
import { VALUE_SOURCE_COPY, type ValueSourceFacts } from "@/lib/build/valueSource";

import { Hint } from "./modalRecipes";
import { TICK_LABEL } from "./PastedPartField";

/** Whether the tick starts on: not when an earlier change was made without keeping the words. */
export const keepsOriginal = (source: ValueSourceFacts | null | undefined): boolean => !source?.edited || source.original.length > 0;

export function KeepOriginalField({ source, changed, value, onChange, phone }: { source: ValueSourceFacts | null | undefined; changed: boolean; value: boolean; onChange: (keep: boolean) => void; phone: boolean }) {
  if (!source || !(changed || source.edited)) return null;
  return (
    <div data-testid="keep-original" style={{ display: "contents" }}>
      {keepsOriginal(source) ? (
        <label style={{ ...TICK_LABEL, ...(phone ? { minHeight: 44 } : null) }}>
          <Checkbox checked={value} onChange={(event) => onChange(event.target.checked)} />
          {VALUE_SOURCE_COPY.keep}
        </label>
      ) : null}
      <Hint>{value ? VALUE_SOURCE_COPY.kept : VALUE_SOURCE_COPY.notKept}</Hint>
    </div>
  );
}
