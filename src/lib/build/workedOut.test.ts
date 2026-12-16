import { describe, expect, it } from "vitest";

import { countsRows, datasetFileFacts, datasetFormatOf, guessColumnType, resultKindOfFile, sampleCells, tableCells, tableLine, tableRowCount } from "./workedOut";

describe("workedOut (SW-10 P2)", () => {
  it("names a dataset's format from its ending, then its type, then the ending in capitals", () => {
    expect(datasetFormatOf("a.csv")).toBe("CSV");
    expect(datasetFormatOf("a.NDJSON")).toBe("JSONL");
    expect(datasetFormatOf("a.xlsx")).toBe("Excel");
    expect(datasetFormatOf("a.feather")).toBe("FEATHER");
    expect(datasetFormatOf("data", "text/csv")).toBe("CSV");
    expect(datasetFormatOf("data")).toBeNull();
    expect(countsRows("TSV")).toBe(true);
    expect(countsRows("JSON")).toBe(false);
  });

  it("counts a table's records outside quotes, less the header and blank lines", () => {
    expect(tableRowCount("a,b\n1,2\n3,4\n")).toBe(2);
    expect(tableRowCount('a,b\r\n1,"x\ny"\r\n\r\n3,4')).toBe(2);
    expect(tableRowCount("a,b")).toBe(0);
    expect(tableRowCount("")).toBe(0);
  });

  it("reads a CSV's rows, and only a format for anything else", async () => {
    expect(await datasetFileFacts(new File(["a\n1\n2\n"], "x.csv"))).toEqual({ format: "CSV", records: 2, columns: ["a"], columnTypes: ["number · inferred"], sample: ["1", "2"] });
    expect(await datasetFileFacts(new File(["{}"], "x.json"))).toEqual({ format: "JSON", records: null, columns: [], columnTypes: [], sample: [] });
  });

  it("reads a table's header, a guess at each column's type and its first three rows", async () => {
    const rows = ["id,subject,team,opened", ...Array.from({ length: 8 }, (_, i) => `T-${i},"Refund, not received ${i}",${i % 2 ? "billing" : "delivery"},2026-11-0${i + 1}`)].join("\n");
    const facts = await datasetFileFacts(new File([rows], "tickets.csv"));
    expect(facts.records).toBe(8);
    expect(facts.columns).toEqual(["id", "subject", "team", "opened"]);
    expect(facts.columnTypes).toEqual(["text", "text", "category · inferred", "date · inferred"]);
    expect(facts.sample).toHaveLength(3);
    expect(sampleCells(facts.sample[0])).toEqual(["T-0", "Refund, not received 0", "delivery", "2026-11-01"]);
  });

  it("reads a TSV by its tabs and cuts a long cell", async () => {
    const facts = await datasetFileFacts(new File([`a\tb\n1\t${"x".repeat(150)}\n`], "x.tsv"));
    expect(facts.columns).toEqual(["a", "b"]);
    expect(sampleCells(facts.sample[0])[1]).toHaveLength(100);
  });

  it("splits cells outside quotes, and writes them back", () => {
    expect(tableCells('a,"b,""c""",d\n\n1,2,3', ",", 5)).toEqual([["a", 'b,"c"', "d"], ["1", "2", "3"]]);
    expect(tableLine(["a", 'b,"c"'])).toBe('a,"b,""c"""');
    expect(guessColumnType(["1", "2.5"])).toBe("number · inferred");
    expect(guessColumnType([])).toBe("text");
  });

  it("gives a result's kind from its file", () => {
    expect(resultKindOfFile({ name: "a.png", type: "image/png" })).toBe("pictures");
    expect(resultKindOfFile({ name: "a.mp4", type: "video/mp4" })).toBe("pictures");
    expect(resultKindOfFile({ name: "a.mp3", type: "audio/mpeg" })).toBe("audio");
    expect(resultKindOfFile({ name: "a.csv", type: "text/csv" })).toBe("table");
    expect(resultKindOfFile({ name: "a.pdf", type: "application/pdf" })).toBe("file");
  });
});
