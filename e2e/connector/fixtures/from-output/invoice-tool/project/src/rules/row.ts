import type { Reading, Row } from "../types.ts";
import { categoryOf } from "../agent/category.ts";
import { signed } from "./credit.ts";
import { readDate, tabFor, writeDate } from "./dates.ts";
import { readMoney, writeMoney } from "./money.ts";
import { joinNotes } from "./notes.ts";
import { totalIsOut } from "./total.ts";
import { vatIsOdd } from "./vat.ts";

/** What was read, as a row of the sheet and the tab it goes on. A field that was not on the page is an empty cell. */
export function rowOf(reading: Reading, file: string): { row: Row; tab: string } {
  const day = readDate(reading.issued);
  const [net, vat, total] = [reading.net, reading.vat, reading.total].map((text) => signed(readMoney(text), reading.creditNote));
  const category = categoryOf(reading.category);
  const notes = joinNotes({
    total: totalIsOut(net, vat, total),
    // A reverse charge has no VAT to check.
    vat: !reading.reverseCharge && vatIsOdd(net, vat),
    category: category.unsure,
    reverse: reading.reverseCharge,
  });
  const row = [
    writeDate(day), reading.supplier, reading.number, reading.description,
    writeMoney(net), writeMoney(vat), writeMoney(total),
    reading.currency || "GBP", category.name, notes, file,
  ];
  return { row, tab: tabFor(day) };
}
