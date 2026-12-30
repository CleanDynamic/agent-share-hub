/** What the reader says is on the page, as it is written there. */
export interface Reading {
  supplier: string;
  number: string;
  issued: string;
  description: string;
  net: string;
  vat: string;
  total: string;
  currency: string;
  category: { name: string; sure: number };
  creditNote: boolean;
  reverseCharge: boolean;
}

/** One row of the sheet, in the order of COLUMNS. */
export type Row = string[];

export type State = "reading" | "added" | "duplicate" | "failed";

export interface Entry {
  id: string;
  file: string;
  type: string;
  state: State;
  tab: string;
  row: Row | null;
  added: number;
}
