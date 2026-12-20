// =============================================================================
// buildgallery — the Jupyter and Colab notebook reader (MC-12)
// =============================================================================
// Reads an `.ipynb` file, from Jupyter or downloaded from Colab (research 02,
// section 5; the nbformat description). It is not a session: it returns
// `source_only` with what it filled, and makes up no conversation.
//
// EACH CODE CELL IS A CODE PROMPT STEP: a `code` node at the top of the
// session, which is where the site draws a code prompt (`codeRole.ts`). Its
// saved outputs and errors sit inside it, in its own `outputs`, in the order
// the cell saved them: a proposal cannot nest one node under another, and an
// output belongs to the cell that made it and to nothing else.
//
// NO CHRONOLOGY BEYOND CELL ORDER. Cells are read in the order the file lists
// them. `execution_count` is kept as written and never used to reorder: it
// does not record every run or edit, and a notebook carries no times.
//
// Markdown and raw cells are the builder's notes: counted, kept in the source,
// not made into anything. An image output is named by its type, not carried.
// Secrets were removed from every decoded value before this reads them; the
// markers they left are counted per cell.
// =============================================================================

import type { ParseOptions, ProposedNode } from "../envelope.ts";
import { createLocalIdMinter } from "../local-id.ts";
import { bundleOf, detection, emptyReading, noteLoss, READ_OUTCOME, readerResult } from "../reader.ts";
import type { Detection, IntakeFile, IntakeReader, ReaderResult, SchemaProvenance } from "../reader.ts";
import { secretsIn } from "./pieces.ts";
import { sourceEnvelope } from "./source-pieces.ts";

export const READER_VERSION = "1.0.0";

const SOURCE = "notebook";
type Source = typeof SOURCE;
type DetectedFormat = "jupyter_notebook" | "colab_notebook";

export const SCHEMA_PROVENANCE: SchemaProvenance[] = [
  {
    format: "jupyter_notebook",
    source: "The nbformat 4 notebook format: cells with cell_type, source, execution_count and outputs (stream, execute_result, display_data, error), and nbformat 3's worksheets (nbformat.readthedocs.io, format description; research 02, section 5)",
    identifier: "nbformat 4.5",
    read_on: "2026-12-19",
  },
  {
    format: "colab_notebook",
    source: "A notebook downloaded from Colab (File, Download .ipynb): nbformat 4 with Colab's own metadata.colab",
    identifier: null,
    read_on: "2026-12-19",
  },
];

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown): string | null => (typeof v === "string" ? v : null);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

/** nbformat's multiline string: a string, or a list of lines to join as written. */
const joined = (v: unknown): string => (typeof v === "string" ? v : arr(v).filter((x): x is string => typeof x === "string").join(""));

// deno-lint-ignore no-control-regex
// eslint-disable-next-line no-control-regex
const ANSI = /\u001b\[[0-9;]*[A-Za-z]/g;

const LANGUAGE: Record<string, string> = { python: "python", python3: "python", sql: "sql", javascript: "js", typescript: "ts", bash: "bash", sh: "bash" };

function notebookOf(text: string): Rec | null {
  const t = text.trimStart();
  if (!t.startsWith("{")) return null;
  try {
    const root = JSON.parse(text);
    if (!isRec(root) || typeof root.nbformat !== "number") return null;
    if (Array.isArray(root.cells) || Array.isArray(root.worksheets)) return root;
  } catch {
    // not JSON
  }
  return null;
}

/** Cells in file order; nbformat 3 keeps them in worksheets. */
const cellsOf = (nb: Rec): Rec[] =>
  (Array.isArray(nb.cells) ? nb.cells : arr(nb.worksheets).flatMap((w) => (isRec(w) ? arr(w.cells) : []))).filter(isRec);

export interface CellOutput {
  kind: "stream" | "result" | "display" | "error";
  name?: string;
  text?: string;
  /** The output's media types, as saved; only text is carried. */
  mime?: string[];
  ename?: string;
  evalue?: string;
  traceback?: string;
}

function outputsOf(cell: Rec, counts: { images: number; unknown: number }): CellOutput[] {
  const out: CellOutput[] = [];
  for (const o of arr(cell.outputs)) {
    if (!isRec(o)) continue;
    const type = str(o.output_type);
    if (type === "stream") {
      out.push({ kind: "stream", name: str(o.name) ?? "stdout", text: joined(o.text) });
    } else if (type === "execute_result" || type === "display_data" || type === "pyout" || type === "display") {
      const data = isRec(o.data) ? o.data : o; // nbformat 3 kept the types on the output itself
      const mime = Object.keys(data).filter((k) => k.includes("/"));
      counts.images += mime.filter((m) => m.startsWith("image/")).length;
      const plain = joined(data["text/plain"] ?? (data === o ? o.text : undefined));
      out.push({ kind: type === "execute_result" || type === "pyout" ? "result" : "display", ...(plain ? { text: plain } : {}), mime });
    } else if (type === "error" || type === "pyerr") {
      out.push({
        kind: "error",
        ename: str(o.ename) ?? "",
        evalue: str(o.evalue) ?? "",
        traceback: arr(o.traceback).filter((x): x is string => typeof x === "string").join("\n").replace(ANSI, ""),
      });
    } else counts.unknown += 1;
  }
  return out;
}

export function parseNotebook(file: IntakeFile, options: ParseOptions) {
  const bundle = bundleOf(file);
  const entry = bundle.selected[0] ?? "notebook.ipynb";
  const reading = emptyReading();
  const nb = notebookOf(file.text);
  const nodes: ProposedNode<Source>[] = [];
  if (!nb) {
    return { envelope: sourceEnvelope<DetectedFormat, Source>({ format: "jupyter_notebook", options, nodes, text: file.text, reading }), reading, recognised: false, format: "jupyter_notebook" as DetectedFormat };
  }
  const meta = isRec(nb.metadata) ? nb.metadata : {};
  const colab = isRec(meta.colab);
  const format: DetectedFormat = colab ? "colab_notebook" : "jupyter_notebook";
  const info = isRec(meta.language_info) ? meta.language_info : {};
  const kernel = isRec(meta.kernelspec) ? meta.kernelspec : {};
  const languageName = (str(info.name) ?? str(kernel.language) ?? "").toLowerCase();
  const language = LANGUAGE[languageName] ?? "other";
  const mint = createLocalIdMinter();
  const counts = { images: 0, unknown: 0 };
  let notes = 0;
  let empty = 0;
  let errors = 0;

  cellsOf(nb).forEach((cell, i) => {
    const type = str(cell.cell_type);
    if (type !== "code") {
      notes += 1;
      return;
    }
    const source = joined(cell.source ?? cell.input);
    const outputs = outputsOf(cell, counts);
    if (source.trim() === "" && outputs.length === 0) {
      empty += 1;
      return;
    }
    errors += outputs.filter((o) => o.kind === "error").length;
    const payload: Record<string, unknown> = { language, source, outputs };
    const count = cell.execution_count ?? cell.prompt_number;
    if (typeof count === "number") payload.execution_count = count;
    const secrets = secretsIn(source, ...outputs.flatMap((o) => [o.text, o.evalue, o.traceback]));
    if (secrets.length > 0) payload.completeness = { secrets_removed: secrets };
    nodes.push({
      local_id: mint(),
      type: "code",
      title: null,
      note: null,
      payload,
      // Cell position only: the n-th cell of the file. No time, no reordering.
      source_ref: { source: SOURCE, session_id: options.session_id, index: i + 1, entry, record_index: i + 1, ...(str(cell.id) ? { record_id: str(cell.id) as string } : {}) },
      inferred: false,
      inferred_reason: null,
    });
  });

  noteLoss(reading, "image_output_not_carried", counts.images);
  noteLoss(reading, "unknown_output_type", counts.unknown);
  noteLoss(reading, "note_cell_not_carried", notes);
  reading.recognition.push(
    `${colab ? "Colab" : "Jupyter"} notebook, nbformat ${nb.nbformat}${typeof nb.nbformat_minor === "number" ? `.${nb.nbformat_minor}` : ""}${languageName ? `, ${languageName}` : ""}: ${nodes.length} code ${nodes.length === 1 ? "cell" : "cells"}, each a code prompt with its saved outputs${errors > 0 ? ` (${errors} ${errors === 1 ? "error" : "errors"} among them)` : ""}.`,
  );
  if (notes > 0) reading.recognition.push(`${notes} markdown or raw ${notes === 1 ? "cell stays" : "cells stay"} in the source.`);
  if (empty > 0) reading.recognition.push(`${empty} empty code ${empty === 1 ? "cell was" : "cells were"} left out.`);
  reading.grouping_doubts.push("Cells are in the file's order. A notebook records no times, and execution counts do not record every run, so no other order is given.");
  return { envelope: sourceEnvelope<DetectedFormat, Source>({ format, options, nodes, text: file.text, reading }), reading, recognised: true, format };
}

export const notebookReader: IntakeReader<DetectedFormat, Source, "prompt"> = {
  id: SOURCE,
  label: "Jupyter or Colab notebook",
  version: READER_VERSION,
  provenance: SCHEMA_PROVENANCE,

  detect(file: IntakeFile): Detection {
    const nb = notebookOf(file.text);
    if (!nb) return detection(0, "No nbformat and cells.");
    return detection(0.95, `nbformat ${nb.nbformat} with ${cellsOf(nb).length} cells${isRec(nb.metadata) && isRec(nb.metadata.colab) ? " and Colab metadata" : ""}`);
  },

  parse(file: IntakeFile, options: ParseOptions): ReaderResult<DetectedFormat, Source, "prompt"> {
    const read = parseNotebook(file, options);
    return readerResult(notebookReader, read.recognised ? READ_OUTCOME.SOURCE_ONLY : READ_OUTCOME.UNRECOGNISED, read.envelope, null, read.reading);
  },
};
