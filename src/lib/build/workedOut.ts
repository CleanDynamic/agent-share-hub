// SW-10 Part 2: what a list window can work out from a file the builder chose, before anything is saved. Nothing here uploads or keeps
// the file: it reads its name, its type and, for a table the browser can read, its text.

import { mediaKindFor } from "./media";

/** The formats a dataset's file is named by, from its ending. Anything else is its ending in capitals ("PARQUET" reads "Parquet"). */
const FORMAT_OF_ENDING: Record<string, string> = {
  csv: "CSV",
  tsv: "TSV",
  json: "JSON",
  jsonl: "JSONL",
  ndjson: "JSONL",
  parquet: "Parquet",
  xlsx: "Excel",
  xls: "Excel",
  txt: "Text",
  md: "Markdown",
  xml: "XML",
  yaml: "YAML",
  yml: "YAML",
  sql: "SQL",
  pdf: "PDF",
  zip: "ZIP",
};

const endingOf = (name: string): string => {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
};

/** A dataset file's format, from its name and then its type; null when neither says. */
export function datasetFormatOf(name: string, type = ""): string | null {
  const ending = endingOf(name);
  if (FORMAT_OF_ENDING[ending]) return FORMAT_OF_ENDING[ending];
  if (type === "text/csv") return "CSV";
  if (type === "application/json") return "JSON";
  return ending ? ending.toUpperCase() : null;
}

/** Whether the browser can count a file's rows: a CSV or TSV. */
export const countsRows = (format: string | null): boolean => format === "CSV" || format === "TSV";

/** A table's records: its lines outside quotes, less the header and any empty last line. */
export function tableRowCount(text: string): number {
  let lines = 0;
  let quoted = false;
  let filled = false;
  for (let at = 0; at < text.length; at++) {
    const char = text[at];
    if (char === '"') quoted = !quoted;
    if (char === "\n" && !quoted) {
      if (filled) lines += 1;
      filled = false;
    } else if (char !== "\r") filled = true;
  }
  if (filled) lines += 1;
  return Math.max(0, lines - 1);
}

/** The table's rows as cells, quote-aware, for the first `limit` records (a header is one). A blank line is no record. */
export function tableCells(text: string, delimiter: string, limit: number): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const endRow = () => {
    row.push(cell);
    cell = "";
    if (row.some((value) => value.trim() !== "")) rows.push(row);
    row = [];
  };
  for (let at = 0; at < text.length && rows.length < limit; at++) {
    const char = text[at];
    if (quoted) {
      if (char === '"' && text[at + 1] === '"') {
        cell += '"';
        at += 1;
      } else if (char === '"') quoted = false;
      else cell += char;
    } else if (char === '"' && cell === "") quoted = true;
    else if (char === delimiter) {
      row.push(cell);
      cell = "";
    } else if (char === "\n") endRow();
    else if (char !== "\r") cell += char;
  }
  if (rows.length < limit && (cell !== "" || row.length > 0)) endRow();
  return rows;
}

/** One row as a line of comma-separated values, a cell with a comma, quote or line break in quotes. */
export const tableLine = (cells: readonly string[]): string => cells.map((cell) => (/[",\n]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell)).join(",");

/** The cells of a stored sample line (a line made by `tableLine`). */
export const sampleCells = (line: string): string[] => tableCells(line, ",", 1)[0] ?? [];

const NUMBER = /^-?\d+(?:[.,]\d+)*$/;
const DATE = /^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2})?)?/;

/** A column's type, guessed from the values the file shows: a number, a date, a category (few kinds of value, repeated) or text. A guess says so. */
export function guessColumnType(values: readonly string[]): string {
  const filled = values.map((value) => value.trim()).filter(Boolean);
  if (filled.length === 0) return "text";
  if (filled.every((value) => NUMBER.test(value))) return "number · inferred";
  if (filled.every((value) => DATE.test(value))) return "date · inferred";
  const kinds = new Set(filled).size;
  if (filled.length >= 6 && kinds <= 12 && kinds * 3 <= filled.length && filled.every((value) => value.length <= 40)) return "category · inferred";
  return "text";
}

/** How much of a file's start is read for its columns, types and sample; its rows are counted over all of it. */
const HEAD_RECORDS = 200;
const SAMPLE_ROWS = 3;
const SAMPLE_CELL_MAX = 100;

export interface DatasetFileRead {
  format: string | null;
  records: number | null;
  /** A table's header row. */
  columns: string[];
  /** One per column, `category · inferred` when guessed. */
  columnTypes: string[];
  /** The first three rows, one line each. */
  sample: string[];
}

/** What a dataset's file says of it: its format, and for a CSV or TSV its row count, columns, their types and its first three rows. Nothing is uploaded. */
export async function datasetFileFacts(file: File): Promise<DatasetFileRead> {
  const format = datasetFormatOf(file.name, file.type);
  const none: DatasetFileRead = { format, records: null, columns: [], columnTypes: [], sample: [] };
  if (!countsRows(format)) return none;
  try {
    const text = await file.text();
    const [header, ...rows] = tableCells(text, format === "TSV" ? "\t" : ",", HEAD_RECORDS + 1);
    const columns = (header ?? []).map((name) => name.trim()).filter(Boolean);
    return {
      format,
      records: tableRowCount(text),
      columns,
      columnTypes: columns.map((_, at) => guessColumnType(rows.map((row) => row[at] ?? ""))),
      sample: rows.slice(0, SAMPLE_ROWS).map((row) => tableLine(columns.map((_, at) => (row[at] ?? "").slice(0, SAMPLE_CELL_MAX)))),
    };
  } catch {
    return none;
  }
}

/** The result kinds a file can be. */
export type FileResultKind = "pictures" | "audio" | "table" | "file";

/** A result's kind from its file's type: a picture or a video, audio, a table, or a file. */
export function resultKindOfFile(file: Pick<File, "name" | "type">): FileResultKind {
  const media = mediaKindFor(file.type) ?? file.type.split("/")[0];
  if (media === "image" || media === "video") return "pictures";
  if (media === "audio") return "audio";
  if (countsRows(datasetFormatOf(file.name, file.type))) return "table";
  return "file";
}
