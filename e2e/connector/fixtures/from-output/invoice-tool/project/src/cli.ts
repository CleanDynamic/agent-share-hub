import { readdirSync, readFileSync } from "node:fs";
import { extname, join } from "node:path";
import { readInvoice } from "./agent/reader.ts";
import { asReading } from "./agent/schema.ts";
import { isDuplicate } from "./rules/duplicates.ts";
import { rowOf } from "./rules/row.ts";
import { COLUMNS } from "./sheet/columns.ts";
import type { Row } from "./types.ts";

/** node src/cli.ts <folder> [--saved]: reads every invoice in a folder and prints the rows. Nothing goes to the sheet. */
const [folder = "samples", flag] = process.argv.slice(2);
const TYPES: Record<string, string> = { ".pdf": "application/pdf", ".png": "image/png", ".jpg": "image/jpeg" };
const rows: Row[] = [];
for (const file of readdirSync(folder).filter((name) => extname(name) in TYPES).sort()) {
  const reading = flag === "--saved"
    ? asReading(readFileSync(join(folder, "replies", `${file}.json`), "utf8"))
    : await readInvoice(readFileSync(join(folder, file)), TYPES[extname(file)], rows);
  if (!reading) throw new Error(`no answer saved for ${file}`);
  const { row, tab } = rowOf(reading, file);
  if (isDuplicate(row, rows)) console.log(`${file}: already in the sheet`);
  else {
    rows.push(row);
    console.log(`\n${file} -> ${tab}`);
    row.forEach((text, at) => text && console.log(`  ${COLUMNS[at]}: ${text}`));
  }
}
