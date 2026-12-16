/* WD-07: what the dataset window holds while it is open, and how it becomes what is stored.

   One shape (`DatasetDraft`) serves adding and editing. Adding turns it into a `DatasetInput` once (`inputOf`); editing saves as the
   builder types, one patch of payload keys at a time (`patchOf`, the keys that differ from what was last saved). Nothing here reads
   the page or the network. A fact that has a value has no state (`DatasetFacts`, WD-06): `statesOf` keeps only the states of facts
   that are empty. A value read from the file is named in `readFromFile` until the builder changes it. */

import type { DatasetInput } from "@/lib/build/graph";
import {
  DATASET_COLUMNS_MAX,
  DATASET_COLUMN_MAX,
  DATASET_FACT_KEYS,
  DATASET_SAMPLE_LINE_MAX,
  DATASET_SAMPLE_MAX,
  datasetOf,
  type DatasetAccess,
  type DatasetFactKey,
  type DatasetReadKey,
  type DatasetSourceKind,
  type DatasetState,
  type DatasetUse,
} from "@/lib/build/sourceTiles";
import { linesOf } from "@/lib/build/tileExtras";
import type { DatasetFileRead } from "@/lib/build/workedOut";

type Raw = Record<string, unknown>;

export interface DatasetDraft {
  name: string;
  /** The builder typed the name; until then it follows the source (a suggestion). */
  nameTyped: boolean;
  sourceKind: DatasetSourceKind | null;
  /** The payload already had a source kind. A dataset saved before WD-06 gets one with its first change, which marks it as recorded. */
  kindStored: boolean;
  link: string;
  sourceStep: string;
  fileName: string;
  fileSize: number | null;
  description: string;
  use: DatasetUse | null;
  format: string;
  records: string;
  /** The fields, one name each. */
  columns: string[];
  /** One per column when the types are known, else empty. */
  columnTypes: string[];
  sample: string[];
  samplePublic: boolean;
  readFromFile: DatasetReadKey[];
  version: string;
  preparation: string;
  /** A value (public, on request, restricted) or `not_shared`; null is not answered. */
  access: DatasetAccess | null;
  accessNote: string;
  terms: string;
  gaps: string;
  strategy: string;
  size: string;
  overlap: string;
  embedding: string;
  states: Partial<Record<DatasetFactKey, DatasetState>>;
}

export const emptyDraft = (): DatasetDraft => ({
  name: "",
  nameTyped: false,
  sourceKind: null,
  kindStored: false,
  link: "",
  sourceStep: "",
  fileName: "",
  fileSize: null,
  description: "",
  use: null,
  format: "",
  records: "",
  columns: [],
  columnTypes: [],
  sample: [],
  samplePublic: false,
  readFromFile: [],
  version: "",
  preparation: "",
  access: null,
  accessNote: "",
  terms: "",
  gaps: "",
  strategy: "",
  size: "",
  overlap: "",
  embedding: "",
  states: {},
});

/** What a saved dataset holds, as the window shows it. A dataset saved before WD-06 has no source kind: it is a link when it has a source, else none. */
export function draftOf(payload: Raw, title: string): DatasetDraft {
  const facts = datasetOf(payload);
  const kind = facts.sourceKind ?? (facts.fileName ? "file" : facts.sourceStep ? "step" : facts.source ? "link" : null);
  return {
    ...emptyDraft(),
    name: title,
    nameTyped: true,
    sourceKind: kind,
    kindStored: facts.sourceKind !== null,
    link: kind === "link" ? (facts.source ?? "") : "",
    sourceStep: facts.sourceStep ?? "",
    fileName: facts.fileName ?? "",
    fileSize: facts.fileSize,
    description: facts.description,
    use: facts.use,
    format: facts.format ?? "",
    records: facts.recordCount === null ? "" : String(facts.recordCount),
    columns: facts.columns,
    columnTypes: facts.columnTypes.length === facts.columns.length ? facts.columnTypes : [],
    sample: facts.sample,
    // A dataset saved before WD-06 keeps its sample shown (Decision 10).
    samplePublic: facts.samplePublic !== false,
    readFromFile: facts.readFromFile,
    version: facts.version ?? "",
    preparation: facts.preparation ?? "",
    access: facts.access,
    accessNote: facts.accessNote ?? "",
    terms: facts.terms ?? "",
    gaps: facts.gaps ?? "",
    strategy: facts.chunkStrategy ?? "",
    size: facts.chunkSize === null ? "" : String(facts.chunkSize),
    overlap: facts.chunkOverlap === null ? "" : String(facts.chunkOverlap),
    embedding: facts.embeddingModel ?? "",
    states: facts.states,
  };
}

/* ── the name follows the source until the builder types one ── */

/** A name the source suggests: a file's name, a link's last part (a Hugging Face id's name), an earlier step's file. */
export function suggestedName(draft: Pick<DatasetDraft, "sourceKind" | "link" | "fileName">): string {
  if (draft.sourceKind === "file" || draft.sourceKind === "step") return draft.fileName;
  if (draft.sourceKind !== "link") return "";
  const bare = draft.link.trim().replace(/[?#].*$/, "").replace(/\/+$/, "");
  const last = bare.split("/").pop() ?? "";
  return last.replace(/^https?:$/, "").slice(0, 120);
}

/** The draft with its name following the source, unless the builder has typed one. */
export const withSuggestedName = (draft: DatasetDraft): DatasetDraft => (draft.nameTyped ? draft : { ...draft, name: suggestedName(draft) });

/** Whether the name is the file's own name, as read: "From the file". */
export const nameFromFile = (draft: Pick<DatasetDraft, "name" | "fileName" | "sourceKind">): boolean => draft.sourceKind === "file" && draft.fileName !== "" && draft.name === draft.fileName;

/* ── what a fact holds ── */

/** The facts that have a value, for the draft as it stands. */
export function hasValue(draft: DatasetDraft, key: DatasetFactKey): boolean {
  switch (key) {
    case "description":
      return draft.description.trim() !== "";
    case "use":
      return draft.use !== null;
    case "format":
      return draft.format.trim() !== "";
    case "record_count":
      return draft.records !== "";
    case "columns":
      return draft.columns.length > 0;
    case "source":
      return draft.sourceKind === "link" ? draft.link.trim() !== "" : draft.sourceKind === "step" || draft.sourceKind === "file" ? draft.fileName !== "" || draft.sourceStep !== "" : false;
    case "sample":
      return draft.sample.length > 0;
    case "version":
      return draft.version.trim() !== "";
    case "preparation":
      return draft.preparation.trim() !== "";
    case "access":
      return draft.access !== null && draft.access !== "not_shared";
    case "terms":
      return draft.terms.trim() !== "";
    case "gaps":
      return draft.gaps.trim() !== "";
    case "chunking":
      return [draft.strategy, draft.size, draft.overlap, draft.embedding].some((value) => value.trim() !== "");
  }
}

/** The state a fact shows: its own, else "not_shared" for access that is not shared, else Not recorded. */
export function stateOfFact(draft: DatasetDraft, key: DatasetFactKey): DatasetState | null {
  if (hasValue(draft, key)) return null;
  if (key === "access" && draft.access === "not_shared") return "not_shared";
  return draft.states[key] ?? "not_recorded";
}

/** The states worth keeping: those of facts with no value. Not recorded is no state. */
function statesOf(draft: DatasetDraft): Partial<Record<DatasetFactKey, DatasetState>> {
  const out: Partial<Record<DatasetFactKey, DatasetState>> = {};
  for (const key of DATASET_FACT_KEYS) {
    const state = draft.states[key];
    if (state && state !== "not_recorded" && !hasValue(draft, key) && !(key === "access" && draft.access === "not_shared")) out[key] = state;
  }
  return out;
}

/** A new state for a fact: its value goes (a fact shows a value or a state), and Not recorded takes the state off. */
export function withState(draft: DatasetDraft, key: DatasetFactKey, state: DatasetState): DatasetDraft {
  const next: DatasetDraft = { ...draft, states: { ...draft.states } };
  if (state === "not_recorded") delete next.states[key];
  else next.states[key] = state;
  switch (key) {
    case "version":
      next.version = "";
      break;
    case "preparation":
      next.preparation = "";
      break;
    case "terms":
      next.terms = "";
      break;
    case "gaps":
      next.gaps = "";
      break;
    case "access":
      next.access = state === "not_shared" ? "not_shared" : null;
      if (state !== "not_shared") next.accessNote = "";
      break;
    case "chunking":
      next.strategy = next.size = next.overlap = next.embedding = "";
      break;
    default:
      break;
  }
  if (key === "access" && state === "not_shared") delete next.states.access;
  return next;
}

/** A value for a fact: any state it had goes. */
export function withoutState(draft: DatasetDraft, key: DatasetFactKey): DatasetDraft {
  if (!draft.states[key]) return draft;
  const states = { ...draft.states };
  delete states[key];
  return { ...draft, states };
}

/** A new role. Chunking is only for retrieval: leaving it takes what was said of chunking off. */
export function withUse(draft: DatasetDraft, use: DatasetUse | null): DatasetDraft {
  if (use === "retrieval") return { ...draft, use };
  const states = { ...draft.states };
  delete states.chunking;
  return { ...draft, use, strategy: "", size: "", overlap: "", embedding: "", states };
}

/* ── the source ── */

/** Changes where the data came from. Leaving a file takes the "read from the file" tags off: the values stay, as typed. */
export function withKind(draft: DatasetDraft, kind: DatasetSourceKind): DatasetDraft {
  if (draft.sourceKind === kind) return draft;
  const next: DatasetDraft = { ...draft, sourceKind: kind, readFromFile: kind === "file" ? draft.readFromFile : [] };
  if (kind === "not_shared" && next.access === null) next.access = "not_shared";
  if (kind === "file") {
    next.sourceStep = "";
  } else if (kind === "step") {
    next.fileSize = null;
  } else {
    next.sourceStep = "";
    next.fileName = "";
    next.fileSize = null;
  }
  return withSuggestedName(next);
}

/** What was read from a chosen file goes into the draft, each value marked as read, unless the builder had typed their own. */
export function withFile(draft: DatasetDraft, file: { name: string; size: number }, read: DatasetFileRead): DatasetDraft {
  const next: DatasetDraft = { ...draft, sourceKind: "file", fileName: file.name, fileSize: file.size, sourceStep: "", link: draft.link };
  const kept = new Set<DatasetReadKey>(draft.readFromFile);
  const mayChange = (key: DatasetReadKey, typed: boolean) => !typed || kept.has(key);
  if (read.format && mayChange("format", draft.format.trim() !== "")) {
    next.format = read.format;
    kept.add("format");
  }
  if (read.records !== null && mayChange("record_count", draft.records !== "")) {
    next.records = String(read.records);
    kept.add("record_count");
  }
  if (read.columns.length > 0 && mayChange("columns", draft.columns.length > 0)) {
    next.columns = read.columns.slice(0, DATASET_COLUMNS_MAX);
    next.columnTypes = read.columnTypes.slice(0, DATASET_COLUMNS_MAX);
    // The sample is the file's own first rows; it replaces one only while that was read too.
    if (draft.sample.length === 0 || draft.readFromFile.includes("columns")) next.sample = read.sample.slice(0, DATASET_SAMPLE_MAX);
    kept.add("columns");
  }
  next.readFromFile = [...kept];
  return withSuggestedName(next);
}

/** The fields as the builder typed them, one per line: the types of the names that stay are kept, a new name is text. */
export function withColumns(draft: DatasetDraft, text: string): DatasetDraft {
  const columns = linesOf(text).slice(0, DATASET_COLUMNS_MAX).map((line) => line.slice(0, DATASET_COLUMN_MAX));
  const known = new Map(draft.columns.map((name, at) => [name, draft.columnTypes[at]] as const));
  const typed = draft.columnTypes.length > 0 ? columns.map((name) => known.get(name) ?? "text") : [];
  return { ...draft, columns, columnTypes: typed, readFromFile: draft.readFromFile.filter((key) => key !== "columns") };
}

/** A number typed: digits only. */
export const digitsOf = (raw: string): string => raw.replace(/[^0-9]/g, "");

/** A source needs a link, an earlier step, a file, or the word that it is not shared. */
export function sourceGiven(draft: DatasetDraft): boolean {
  if (draft.sourceKind === "not_shared") return true;
  return hasValue(draft, "source");
}

/* ── what is stored ── */

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

const sampleLines = (draft: DatasetDraft): string[] => draft.sample.slice(0, DATASET_SAMPLE_MAX).map((line) => line.slice(0, DATASET_SAMPLE_LINE_MAX));

/** The draft as `addDatasetTile` takes it. Only what was given is sent. */
export function inputOf(draft: DatasetDraft): Omit<DatasetInput, "session"> {
  const retrieval = draft.use === "retrieval";
  const states = statesOf(draft);
  const kind = draft.sourceKind;
  return {
    name: draft.name.trim(),
    sourceKind: kind,
    use: draft.use,
    ...(draft.description.trim() ? { description: draft.description.trim() } : null),
    ...(kind === "link" && draft.link.trim() ? { source: draft.link.trim() } : null),
    ...(kind === "step" && draft.sourceStep ? { sourceStep: draft.sourceStep } : null),
    ...((kind === "step" || kind === "file") && draft.fileName ? { fileName: draft.fileName } : null),
    ...(kind === "file" && draft.fileSize !== null ? { fileSize: draft.fileSize } : null),
    ...(kind === "file" && draft.readFromFile.length > 0 ? { readFromFile: draft.readFromFile } : null),
    ...(draft.format.trim() ? { format: draft.format.trim() } : null),
    ...(draft.records ? { recordCount: draft.records } : null),
    ...(draft.columns.length > 0 ? { columns: draft.columns } : null),
    ...(draft.columns.length > 0 && draft.columnTypes.length === draft.columns.length ? { columnTypes: draft.columnTypes } : null),
    ...(draft.sample.length > 0 ? { sample: sampleLines(draft) } : null),
    samplePublic: draft.samplePublic && draft.sample.length > 0,
    ...(draft.version.trim() ? { version: draft.version.trim() } : null),
    ...(draft.preparation.trim() ? { preparation: draft.preparation.trim() } : null),
    ...(draft.access ? { access: draft.access } : null),
    ...(draft.access && draft.accessNote.trim() ? { accessNote: draft.accessNote.trim() } : null),
    ...(draft.terms.trim() ? { terms: draft.terms.trim() } : null),
    ...(draft.gaps.trim() ? { gaps: draft.gaps.trim() } : null),
    ...(Object.keys(states).length > 0 ? { states } : null),
    ...(retrieval && draft.strategy.trim() ? { chunkStrategy: draft.strategy.trim() } : null),
    ...(retrieval && draft.size ? { chunkSize: draft.size } : null),
    ...(retrieval && draft.overlap ? { chunkOverlap: draft.overlap } : null),
    ...(retrieval && draft.embedding.trim() ? { embeddingModel: draft.embedding.trim() } : null),
  };
}

export interface DatasetPatch {
  /** The new name, when it changed and is not empty. */
  rename: string | null;
  /** Payload keys to write; null (or an empty list) takes a key off. */
  extras: Record<string, unknown>;
}

/** The writes that take a saved dataset from `was` to `now`: only keys that differ. Empty when nothing changed. */
export function patchOf(was: DatasetDraft, now: DatasetDraft): DatasetPatch {
  const extras: Record<string, unknown> = {};
  const put = (key: string, from: unknown, to: unknown) => {
    if (!same(from, to)) extras[key] = to;
  };
  const rename = now.name.trim() !== "" && now.name.trim() !== was.name.trim() ? now.name.trim() : null;

  put("description", was.description.trim(), now.description.trim());
  put("use", was.use, now.use);

  put("format", was.format.trim(), now.format.trim());
  put("record_count", was.records, now.records);
  if (extras.record_count !== undefined) extras.record_count = now.records === "" ? null : Number(now.records);
  if (!same(was.columns, now.columns) || !same(was.columnTypes, now.columnTypes)) {
    extras.columns = now.columns;
    extras.column_types = now.columns.length > 0 && now.columnTypes.length === now.columns.length ? now.columnTypes : [];
  }
  put("sample", was.sample, now.sample);
  put("sample_public", was.samplePublic, now.samplePublic);
  put("read_from_file", was.readFromFile, now.readFromFile);

  put("version", was.version.trim(), now.version.trim());
  put("preparation", was.preparation.trim(), now.preparation.trim());
  put("terms", was.terms.trim(), now.terms.trim());
  put("gaps", was.gaps.trim(), now.gaps.trim());
  put("access", was.access, now.access);
  put("access_note", was.accessNote.trim(), now.accessNote.trim());
  put("chunk_strategy", was.strategy.trim(), now.strategy.trim());
  put("chunk_size", was.size, now.size);
  if (extras.chunk_size !== undefined && extras.chunk_size !== null) extras.chunk_size = now.size === "" ? null : Number(now.size);
  put("chunk_overlap", was.overlap, now.overlap);
  if (extras.chunk_overlap !== undefined && extras.chunk_overlap !== null) extras.chunk_overlap = now.overlap === "" ? null : Number(now.overlap);
  put("embedding_model", was.embedding.trim(), now.embedding.trim());

  const states = statesOf(now);
  if (!same(statesOf(was), states)) extras.states = Object.keys(states).length > 0 ? states : null;

  const sourceKeys = ["sourceKind", "link", "sourceStep", "fileName", "fileSize"] as const;
  if (sourceKeys.some((key) => !same(was[key], now[key])) || (!was.kindStored && now.sourceKind !== null && Object.keys(extras).length > 0)) {
    const kind = now.sourceKind;
    extras.source_kind = kind;
    extras.source = kind === "link" ? now.link.trim() : null;
    extras.source_step = kind === "step" && now.sourceStep ? now.sourceStep : null;
    extras.file_name = (kind === "step" || kind === "file") && now.fileName ? now.fileName : null;
    extras.file_size = kind === "file" ? now.fileSize : null;
  }

  return { rename, extras };
}

export const isEmptyPatch = (patch: DatasetPatch): boolean => patch.rename === null && Object.keys(patch.extras).length === 0;

/** Whether the adding window holds anything a builder would lose by closing it. */
export function typedAnything(draft: DatasetDraft): boolean {
  const blank = emptyDraft();
  return !same({ ...draft, nameTyped: false, samplePublic: false }, { ...blank });
}
