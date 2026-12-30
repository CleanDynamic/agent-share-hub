// VW-07: a dataset's sample as a table: which columns are numbers, how a number is shown, and what is never shown.
import { describe, expect, it } from "vitest";

import { N } from "../../../e2e/build-page/build";
import { viewerNodes } from "../../../e2e/viewers/fixture-viewers";
import { datasetItemOf, datasetMeta, datasetTableOf, separated } from "./datasetItem";
import { nestNodes } from "./nodes";
import { datasetOf } from "./sourceTiles";

const treeWith = (change: Record<string, unknown> = {}) => nestNodes(viewerNodes.map((node) => (node.id === N[4] ? { ...node, payload: { ...node.payload, ...change } } : node)) as never);
const table = (payload: Record<string, unknown>) => datasetTableOf(datasetOf(payload));

describe("the numbers", () => {
  it("take separators, and keep every digit", () => {
    expect(["2850000", "0", "-1234.5678", "12345678901234567890", "yes", "1,200", ""].map(separated)).toEqual(["2,850,000", "0", "-1,234.5678", "12,345,678,901,234,567,890", "yes", "1,200", ""]);
  });
  it("align a column when all of it is numbers, or its type says so", () => {
    const { columns } = table({ columns: ["name", "amount", "mixed", "count"], sample: ["a,1200,5,n/a", "b,,x,3"], column_types: ["text", "number", "text", "number"] });
    expect(columns.map((column) => column.numeric)).toEqual([false, true, false, true]);
    expect(table({ columns: ["amount", "mixed"], sample: ["1200,5", ",x"] }).columns.map((column) => column.numeric)).toEqual([true, false]);
  });
  it("leave a year, an id and a code as they are", () => {
    expect(table({ columns: ["year", "client_id", "code"], sample: ["2026,10445,00712"] }).rows).toEqual([["2026", "10445", "00712"]]);
    expect(table({ columns: ["code"], sample: ["00712"] }).columns[0].numeric).toBe(false);
  });
});

describe("the table", () => {
  it("reads a quoted cell as one, and gives a short row its empty cells", () => {
    expect(table({ columns: ["a", "b", "c"], sample: ['"One, two",3', "x"] }).rows).toEqual([["One, two", "3", ""], ["x", "", ""]]);
  });
  it("keeps values its columns have no name for", () => {
    const { columns, rows } = table({ columns: ["a"], sample: ["1,2"] });
    expect(columns.map((column) => column.name)).toEqual(["a", ""]);
    expect(rows).toEqual([["1", "2"]]);
  });
});

describe("the dataset", () => {
  it("knows its number, the step it was sent with, and its facts", () => {
    const item = datasetItemOf(treeWith(), N[4])!;
    expect([item.role, item.number?.split(".")[0]]).toEqual(["sent", item.step?.number]);
    expect(datasetMeta(item)).toEqual(["CSV", "240 rows", "12 columns"]);
    expect(item.csv.split("\n")[0]).toBe(item.columns.map((column) => column.name).join(","));
    expect(item.csv).toContain("2850000");
  });
  it("is not there when the builder kept the rows back, when it has none, or for another node", () => {
    expect(datasetItemOf(treeWith({ sample_public: false }), N[4])).toBeNull();
    expect(datasetItemOf(treeWith({ sample: [] }), N[4])).toBeNull();
    expect(datasetItemOf(treeWith(), N[9])).toBeNull();
  });
});
