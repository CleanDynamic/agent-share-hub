/* The Optional section of a window: its optional fields as closed rows, each a section a builder can hide while it is empty.

   WD-10 replaces CA-28's fold ("6 optional details", one toggle that opens every field). The same rows `DetailRows` draws are the
   section: each says what it holds and opens in place, has Hide at its right while it holds nothing, and under the last filled row
   one button, "Hide n optional", hides every empty one. What is hidden is listed by name at the foot ("Hidden · 2"); a name brings one
   back, Show all brings back the rest. Motion, order, keyboard and screen-reader words are `HideOptional.tsx`'s.

   `OptionalField` is how a window names one field: its label, its hint, its summary and its input. It is read, not drawn, by the
   rows. `summaryOf` and the copy objects are read by the windows that use them. */

import { type ReactNode } from "react";

import { DetailRows } from "./OptionalRows";
import { Block, COUNT, HINT, OPTIONAL, STRONG_LABEL } from "./modalRecipes";

export const OPTIONAL_COPY = {
  heading: "Optional",
  /** Synth 06: the toggle's words, "3 optional details". */
  details: (n: number) => `${n} optional ${n === 1 ? "detail" : "details"}`,
  fields: (n: number) => `${n} ${n === 1 ? "field" : "fields"}`,
  /** "6 fields · 2 filled". */
  filled: (n: number, filled: number) => `${n} ${n === 1 ? "field" : "fields"} · ${filled} filled`,
  /** SW-10: a list window's rows heading, "6 optional details · 2 filled"; with none filled, the count alone. */
  detailsFilled: (n: number, filled: number) => `${n} optional ${n === 1 ? "detail" : "details"}${filled > 0 ? ` · ${filled} filled` : ""}`,
} as const;

/** SW-10: the mark after a value the window worked out, until the builder saves or changes it. */
export const WORKED_OUT_COPY = {
  file: "Worked out from the file",
  text: "Worked out from the text",
  link: "Worked out from the link",
} as const;

/** What a field holds, as one line: the value cut to one line by CSS; a list reads as its items joined. Null when it holds nothing. */
export function summaryOf(...values: readonly (string | number | readonly string[] | null | undefined)[]): string | null {
  const parts = values.flatMap((value) => {
    if (value === null || value === undefined) return [];
    if (typeof value === "number") return [String(value)];
    if (typeof value === "string") return value.trim() ? [value.trim().replace(/\s*\n\s*/g, ", ")] : [];
    const items = value.map((item) => item.trim()).filter(Boolean);
    return items.length > 0 ? [items.join(", ")] : [];
  });
  return parts.length > 0 ? parts.join(" · ") : null;
}

export interface OptionalFieldProps {
  /** The field's label: "Failure notes". */
  name: string;
  /** Its hint, one grey line under the label: a format, a unit, a limit or the allowed values. Absent or empty: no line. */
  description?: string;
  /** What the field holds, as one line; null or empty when it holds nothing. The section counts the fields that hold something. */
  summary?: string | null;
  /** An error points into this field: its row opens and takes focus, and comes back if it was hidden. Each time it turns true. */
  forceOpen?: boolean;
  /** Read for the sake of the places that pass it; a field is the same block on a phone. */
  phone?: boolean;
  /** A count 6 after the label ("Multi-agent only"). */
  titleCount?: string;
  /** SW-10: in a list window's closed row, words after its value in `t.label` ("Worked out from the file"). */
  worked?: string | null;
  children: ReactNode;
}

/** One field of the section, drawn as a block of the window's recipe: label, hint, then the input. */
export function OptionalField({ name, description, titleCount, children }: OptionalFieldProps) {
  return (
    <div data-testid="optional-field">
      <Block>
        <div style={OPTIONAL.fieldHead}>
          <span style={OPTIONAL.fieldLabelLine}>
            <span data-testid="optional-title" style={STRONG_LABEL}>
              {name}
            </span>
            {titleCount ? (
              <span data-testid="optional-title-count" style={COUNT}>
                {titleCount}
              </span>
            ) : null}
          </span>
          {description ? (
            <span data-testid="optional-line" style={HINT}>
              {description}
            </span>
          ) : null}
        </div>
        <div style={OPTIONAL.fieldBody}>{children}</div>
      </Block>
    </div>
  );
}

export interface OptionalSectionProps {
  /** `OptionalField`s; a `null` or `false` child is not a field and is not counted. */
  children: ReactNode;
  /** The body's side padding to run the rules across: the section reaches the window's edges and pads its own rows back in. */
  bleed?: number;
  /** A heading over the rows ("More detail"); absent: "6 optional details · 2 filled". */
  heading?: string;
  /** Kept for the windows that pass it: nothing folds any more, every row shows. */
  folded?: boolean;
  /** WD-10: what the hidden rows are kept under for the visit: the tile's id. */
  scopeKey?: string | null;
}

/** The section: its optional fields as rows, a Hide on each empty one, and under the last filled one the button. Draws nothing when it has no field. */
export function OptionalSection({ children, bleed, heading, scopeKey }: OptionalSectionProps) {
  return (
    <DetailRows bleed={bleed} heading={heading} scopeKey={scopeKey}>
      {children}
    </DetailRows>
  );
}

export default OptionalSection;
