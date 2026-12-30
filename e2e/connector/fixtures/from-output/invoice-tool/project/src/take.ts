import { randomUUID } from "node:crypto";
import { readInvoice } from "./agent/reader.ts";
import { log } from "./lib/log.ts";
import { entries, fileOf, keepFile, save } from "./lib/store.ts";
import { isDuplicate } from "./rules/duplicates.ts";
import { rowOf } from "./rules/row.ts";
import { addToSheet } from "./sheet/send.ts";
import type { Entry } from "./types.ts";

const rows = () => entries.flatMap((entry) => (entry.state === "added" && entry.row ? [entry.row] : []));

/** One file at a time, so two copies dropped together are still one row. */
let line: Promise<void> = Promise.resolve();

async function read(entry: Entry): Promise<void> {
  try {
    const bytes = fileOf(entry.id);
    if (!bytes) throw new Error("the file has gone");
    const { row, tab } = rowOf(await readInvoice(bytes, entry.type, rows()), entry.file);
    entry.row = row;
    entry.tab = tab;
    entry.state = isDuplicate(row, rows()) ? "duplicate" : "added";
    if (entry.state === "added") await addToSheet(tab, row);
  } catch {
    entry.state = "failed";
  }
  log(entry.file, entry.state);
  save();
}

export function take(file: string, type: string, bytes: Buffer): Entry {
  const entry: Entry = { id: randomUUID(), file, type, state: "reading", tab: "", row: null, added: Date.now() };
  keepFile(entry.id, bytes);
  entries.unshift(entry);
  line = line.then(() => read(entry));
  return entry;
}

/** Try again: the same file, without sending it again. */
export function again(id: string): boolean {
  const entry = entries.find((one) => one.id === id && one.state === "failed");
  if (!entry) return false;
  entry.state = "reading";
  line = line.then(() => read(entry));
  return true;
}
