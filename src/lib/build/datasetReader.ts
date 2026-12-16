// WD-08: what a reader's dataset window says, worked out from the facts alone (PURE).
//
// Order, as `design/reference/step-windows/proposed/dataset-reader.png` draws it: one line (role, size, access), the gaps line, what
// it is and how it was used, its structure, then Rebuild and reuse as rows. A fact shows its value or its state; a dataset saved
// before WD-06 has no state to show, so it gets only the rows it has and no gaps line (Decision 9). A private sample is never
// returned from here (`datasetSampleShown`, Decision 10).

import {
  DATASET_STATE_LABEL,
  DATASET_USE_LABEL,
  datasetSampleShown,
  datasetStateOf,
  type DatasetFactKey,
  type DatasetFacts,
  type DatasetState,
} from "./sourceTiles";

export const DATASET_READER_COPY = {
  what: "What it is and how it was used",
  structure: "Structure",
  rebuild: "Rebuild and reuse",
  sampleHidden: "Sample rows not published",
  sampleLabel: "Sample rows",
  rows: (n: number) => `${n.toLocaleString("en-GB")} ${n === 1 ? "row" : "rows"}`,
  fields: (n: number) => `${n} ${n === 1 ? "field" : "fields"}`,
  notRecorded: (names: string) => `Not recorded: ${names}`,
  notShared: (name: string) => `${name} not shared`,
  accessPublic: "Public",
  accessOnRequest: "On request",
  accessRestricted: "Restricted",
  accessNotShared: "Not shared",
} as const;

export interface DatasetReaderRow {
  key: string;
  label: string;
  value: string;
  /** The row shows a state, so it reads in the label colour. */
  stated: boolean;
}

export interface DatasetReaderModel {
  /** "Examples · 240 rows · Not shared: customer data", or "" when none of the three is known. */
  line: string;
  /** "Not recorded: known gaps · Terms not shared", or "" when no fact a rebuilder needs is Not recorded or Not shared. */
  gaps: string;
  description: string;
  /** "CSV · 240 rows · 4 fields", or "". */
  summary: string;
  fields: { names: string[]; types: string[] };
  /** The rows of the sample, only when the builder published them. */
  sample: string[] | null;
  /** True when sample rows exist but are not published, or the builder chose not to publish. */
  sampleHidden: boolean;
  rows: DatasetReaderRow[];
}

const lowerFirst = (words: string) => (words ? words.charAt(0).toLowerCase() + words.slice(1) : words);

/** The access as one line: its value, or "Not shared: <reason>". Null while the builder said nothing. */
function accessText(facts: DatasetFacts): string | null {
  const note = facts.accessNote ? lowerFirst(facts.accessNote) : "";
  switch (facts.access) {
    case "public":
      return DATASET_READER_COPY.accessPublic;
    case "on_request":
      return note ? `${DATASET_READER_COPY.accessOnRequest}: ${note}` : DATASET_READER_COPY.accessOnRequest;
    case "restricted":
      return note ? `${DATASET_READER_COPY.accessRestricted}: ${note}` : DATASET_READER_COPY.accessRestricted;
    case "not_shared":
      return note ? `${DATASET_READER_COPY.accessNotShared}: ${note}` : DATASET_READER_COPY.accessNotShared;
    default:
      return null;
  }
}

/** The facts a rebuilder needs, as rows in the window's order, each with its label. */
const REBUILD: readonly { key: DatasetFactKey; label: string }[] = [
  { key: "version", label: "Version" },
  { key: "preparation", label: "Preparation" },
  { key: "access", label: "Access" },
  { key: "terms", label: "Terms" },
  { key: "gaps", label: "Known gaps" },
  { key: "chunking", label: "Chunking" },
];

export function datasetReaderOf(facts: DatasetFacts): DatasetReaderModel {
  const valueOf = (key: DatasetFactKey): string | null => {
    switch (key) {
      case "version":
        return facts.version;
      case "preparation":
        return facts.preparation;
      case "access":
        return facts.access && facts.access !== "not_shared" ? accessText(facts) : null;
      case "terms":
        return facts.terms;
      case "gaps":
        return facts.gaps;
      case "chunking": {
        const parts = [facts.chunkStrategy, facts.chunkSize === null ? null : `size ${facts.chunkSize}`, facts.chunkOverlap === null ? null : `overlap ${facts.chunkOverlap}`, facts.embeddingModel].filter(Boolean);
        return parts.length ? parts.join(" · ") : null;
      }
      default:
        return null;
    }
  };

  const rows: DatasetReaderRow[] = [];
  const stateOf = new Map<DatasetFactKey, DatasetState>();
  for (const { key, label } of REBUILD) {
    const value = valueOf(key);
    if (value !== null) {
      rows.push({ key, label, value, stated: false });
      continue;
    }
    const state = datasetStateOf(facts, key);
    // Chunking that does not apply is not a row the picture draws; the other states are answers a reader should see.
    if (!state || (key === "chunking" && state === "not_applicable")) continue;
    stateOf.set(key, state);
    // Access "not shared" carries its reason, so it reads as "Not shared: customer data".
    const text = key === "access" && state === "not_shared" ? (accessText(facts) ?? DATASET_STATE_LABEL[state]) : DATASET_STATE_LABEL[state];
    rows.push({ key, label, value: text, stated: true });
  }
  // A link source is a row of its own; a step source is an Inputs row (WD-04), and a file's name is the title.
  if (facts.sourceKind === "link" || (facts.sourceKind === null && facts.source)) {
    if (facts.source) rows.unshift({ key: "source", label: "Source", value: facts.source, stated: false });
  }

  // The gaps line: what a rebuilder needs and was not recorded or not shared. Access says its own Not shared in the line above.
  const missing: string[] = [];
  const unshared: string[] = [];
  for (const { key, label } of REBUILD) {
    const state = stateOf.get(key);
    if (state === "not_recorded") missing.push(lowerFirst(label));
    else if (state === "not_shared" && key !== "access") unshared.push(DATASET_READER_COPY.notShared(label));
  }
  const gaps = [missing.length ? DATASET_READER_COPY.notRecorded(missing.join(", ")) : "", ...unshared].filter(Boolean).join(" · ");

  const records = facts.recordCount === null ? "" : DATASET_READER_COPY.rows(facts.recordCount);
  const access = accessText(facts);
  const line = [facts.use ? DATASET_USE_LABEL[facts.use] : "", records, access ?? ""].filter(Boolean).join(" · ");

  const shown = datasetSampleShown(facts);
  return {
    line,
    gaps,
    description: facts.description,
    summary: [facts.format ?? "", records, facts.columns.length ? DATASET_READER_COPY.fields(facts.columns.length) : ""].filter(Boolean).join(" · "),
    fields: { names: facts.columns, types: facts.columnTypes.map((type) => type.replace(/ · inferred$/, "")) },
    sample: shown ? facts.sample : null,
    sampleHidden: !shown && (facts.sample.length > 0 || facts.samplePublic === false),
    rows,
  };
}
