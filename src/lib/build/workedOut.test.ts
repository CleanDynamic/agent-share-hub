import { describe, expect, it } from "vitest";

import { countsRows, datasetFileFacts, datasetFormatOf, resultKindOfFile, tableRowCount } from "./workedOut";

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
    expect(await datasetFileFacts(new File(["a\n1\n2\n"], "x.csv"))).toEqual({ format: "CSV", records: 2 });
    expect(await datasetFileFacts(new File(["{}"], "x.json"))).toEqual({ format: "JSON", records: null });
  });

  it("gives a result's kind from its file", () => {
    expect(resultKindOfFile({ name: "a.png", type: "image/png" })).toBe("pictures");
    expect(resultKindOfFile({ name: "a.mp4", type: "video/mp4" })).toBe("pictures");
    expect(resultKindOfFile({ name: "a.mp3", type: "audio/mpeg" })).toBe("audio");
    expect(resultKindOfFile({ name: "a.csv", type: "text/csv" })).toBe("table");
    expect(resultKindOfFile({ name: "a.pdf", type: "application/pdf" })).toBe("file");
  });
});
