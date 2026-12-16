// WD-08 Part 3: the gaps line, the private sample, and the dataset saved before WD-06.
import { describe, expect, it } from "vitest";

import { datasetReaderOf } from "./datasetReader";
import { datasetOf } from "./sourceTiles";

const tickets = {
  description: "A sample of tickets.",
  source_kind: "file",
  file_name: "tickets.csv",
  use: "examples",
  format: "CSV",
  record_count: 240,
  columns: ["id", "subject", "body", "team"],
  column_types: ["text", "text", "text", "category · inferred"],
  sample: ["1,Secret subject,Secret body,billing"],
  sample_public: false,
  version: "Export of 1 Nov 2026",
  preparation: "Removed names and emails",
  access: "not_shared",
  access_note: "Customer data",
  states: { terms: "not_shared", gaps: "not_recorded", chunking: "not_applicable" },
};

describe("the dataset reader", () => {
  it("reads as the picture: one line, the gaps line, structure and rows", () => {
    const model = datasetReaderOf(datasetOf(tickets));
    expect(model.line).toBe("Examples · 240 rows · Not shared: customer data");
    expect(model.gaps).toBe("Not recorded: known gaps · Terms not shared");
    expect(model.summary).toBe("CSV · 240 rows · 4 fields");
    expect(model.fields.types).toEqual(["text", "text", "text", "category"]);
    expect(model.rows.map((row) => [row.label, row.value, row.stated])).toEqual([
      ["Version", "Export of 1 Nov 2026", false],
      ["Preparation", "Removed names and emails", false],
      ["Access", "Not shared: customer data", true],
      ["Terms", "Not shared", true],
      ["Known gaps", "Not recorded", true],
    ]);
  });

  it("lists exactly the facts in Not recorded or Not shared", () => {
    const none = datasetReaderOf(datasetOf({ ...tickets, terms: "CC BY 4.0", gaps: "None known", states: {} }));
    expect(none.gaps).toBe("");
    const two = datasetReaderOf(datasetOf({ ...tickets, version: undefined, states: { version: "not_recorded", terms: "unknown", gaps: "not_shared" } }));
    expect(two.gaps).toBe("Not recorded: version · Known gaps not shared");
  });

  it("never returns a private sample", () => {
    const model = datasetReaderOf(datasetOf(tickets));
    expect(model.sample).toBeNull();
    expect(model.sampleHidden).toBe(true);
    expect(JSON.stringify(model)).not.toContain("Secret");
    const shown = datasetReaderOf(datasetOf({ ...tickets, sample_public: true }));
    expect(shown.sample).toEqual(tickets.sample);
    expect(shown.sampleHidden).toBe(false);
  });

  it("gives a dataset saved before WD-06 the facts it has, no state rows and no gaps line", () => {
    const old = datasetReaderOf(datasetOf({ description: "Old.", use: "training", format: "CSV", record_count: 10, columns: ["a"], sample: ["1"], licence: "MIT" }));
    expect(old.gaps).toBe("");
    expect(old.rows.map((row) => [row.label, row.stated])).toEqual([["Terms", false]]);
    expect(old.sample).toEqual(["1"]);
    expect(old.sampleHidden).toBe(false);
  });

  it("puts a link source in a row, and chunking only for retrieval", () => {
    const model = datasetReaderOf(datasetOf({ use: "retrieval", source_kind: "link", source: "https://example.com/x.json", access: "public", chunk_strategy: "By heading", chunk_size: 400 }));
    expect(model.rows[0]).toMatchObject({ label: "Source", value: "https://example.com/x.json" });
    expect(model.rows.find((row) => row.label === "Chunking")?.value).toBe("By heading · size 400");
    expect(model.rows.find((row) => row.label === "Access")?.value).toBe("Public");
  });
});
