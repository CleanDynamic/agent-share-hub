// datasetItem: a dataset whose sample rows are published, as the dataset viewer shows it (VW-07). Pure, and only what is stored:
// nothing is fetched. A sample the builder kept back is not returned at all (`datasetSampleShown`).

import { datasetOf, datasetRowsWord, datasetSampleShown, type DatasetFacts } from "./sourceTiles";
import { groupPlaces, stepGroups, type GroupRole } from "./stepGroups";
import type { NodeTree } from "./types";
import { sampleCells, tableLine } from "./workedOut";

export interface DatasetColumn {
  name: string;
  /** Its values are right-aligned. */
  numeric: boolean;
}

export interface DatasetItem {
  id: string;
  name: string;
  /** "4.2", or "2" for one that is a step of its own; null where nobody numbered it. */
  number: string | null;
  role: GroupRole | null;
  step: { id: string; number: string } | null;
  facts: DatasetFacts;
  columns: DatasetColumn[];
  /** The sample as it is read: numbers with their separators. */
  rows: string[][];
  /** The sample as it is stored, with its column names over it. */
  csv: string;
}

const NUMBER = /^-?\d+(\.\d+)?$/;
/** A number that names something, such as a year or an id: it takes no separators. */
const NAMES_SOMETHING = /(^|[_\s-])(id|ref|year|yr|code|zip|postcode|phone)$/i;

const flat = (tree: readonly NodeTree[]): NodeTree[] => tree.flatMap((node) => [node, ...flat(node.children)]);

/** "2850000" -> "2,850,000". The digits are kept as they were written, however long. */
export function separated(value: string): string {
  if (!NUMBER.test(value)) return value;
  const [whole, part] = value.split(".");
  return whole.replace(/\B(?=(\d{3})+$)/g, ",") + (part === undefined ? "" : `.${part}`);
}

export function datasetTableOf(facts: DatasetFacts): { columns: DatasetColumn[]; rows: string[][] } {
  const lines = facts.sample.map(sampleCells);
  const width = Math.max(facts.columns.length, ...lines.map((line) => line.length));
  const columns = Array.from({ length: width }, (_, at): DatasetColumn & { plain: boolean } => {
    const name = facts.columns[at] ?? "";
    const values = lines.map((line) => (line[at] ?? "").trim()).filter(Boolean);
    const typed = facts.columnTypes.length === facts.columns.length ? facts.columnTypes[at] : undefined;
    // "007" is a code, whatever its column is called.
    const all = values.length > 0 && values.every((value) => NUMBER.test(value) && !/^-?0\d/.test(value));
    const numeric = typed ? /^number\b/.test(typed) : all;
    return { name, numeric, plain: !numeric || !all || NAMES_SOMETHING.test(name) };
  });
  const rows = lines.map((line) => columns.map(({ plain }, at) => (plain ? (line[at] ?? "") : separated((line[at] ?? "").trim()))));
  return { columns: columns.map(({ name, numeric }) => ({ name, numeric })), rows };
}

/** The dataset the id names, when it has sample rows to show; null for any other node. */
export function datasetItemOf(tree: readonly NodeTree[], id: string): DatasetItem | null {
  const node = flat(tree).find((one) => one.id === id);
  if (node?.type !== "dataset") return null;
  const facts = datasetOf((node.payload ?? {}) as Record<string, unknown>);
  if (!datasetSampleShown(facts)) return null;
  const place = groupPlaces(stepGroups(tree)).get(id);
  return {
    id,
    name: node.title?.trim() || facts.fileName || "Dataset",
    number: place?.piece.number ?? null,
    role: place?.piece.role ?? null,
    step: place ? { id: place.group.id, number: place.group.number } : null,
    facts,
    ...datasetTableOf(facts),
    csv: [...(facts.columns.length > 0 ? [tableLine(facts.columns)] : []), ...facts.sample].join("\n"),
  };
}

/** "CSV", "240 rows", "12 columns": each only when it is known. */
export const datasetMeta = ({ facts }: DatasetItem): (string | null)[] => {
  const n = facts.columns.length;
  return [facts.format, facts.recordCount === null ? null : datasetRowsWord(facts.recordCount), n === 0 ? null : `${n} ${n === 1 ? "column" : "columns"}`];
};
