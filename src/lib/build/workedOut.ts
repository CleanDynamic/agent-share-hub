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

/** What a dataset's file says of it: its format, and for a CSV or TSV its row count. */
export async function datasetFileFacts(file: File): Promise<{ format: string | null; records: number | null }> {
  const format = datasetFormatOf(file.name, file.type);
  if (!countsRows(format)) return { format, records: null };
  try {
    return { format, records: tableRowCount(await file.text()) };
  } catch {
    return { format, records: null };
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
