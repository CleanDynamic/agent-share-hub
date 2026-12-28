/** What the Notes column can say, in the order it says it. */
export const NOTES = {
  total: "Check total",
  vat: "Check VAT",
  category: "Check category",
  reverse: "Reverse charge",
} as const;

export const joinNotes = (on: Record<keyof typeof NOTES, boolean>): string =>
  (Object.keys(NOTES) as (keyof typeof NOTES)[]).filter((key) => on[key]).map((key) => NOTES[key]).join("; ");
