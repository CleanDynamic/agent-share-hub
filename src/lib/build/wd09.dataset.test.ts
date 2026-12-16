// WD-09: the dataset's words on the tile, in Copy and Download, on import and in Compare.
import { describe, expect, it } from "vitest";
import { nestNodes } from "@/lib/build/nodes";
import { toMarkdown, toPortable } from "@/lib/build/portable";
import { buildWords } from "./buildWords";
import { requirementCopy } from "./signals";
import { datasetAccessLine, datasetOf, datasetStructureLine, importedDatasetPayload } from "./sourceTiles";
import { build, nodes, nodeTypes } from "../../../e2e/build-page/build";

const SAMPLE = "C-0147, 78, widowed, 2850000, yes, 4100000";

function withDataset(extra: Record<string, unknown>) {
  const changed = (nodes as unknown as Array<{ title?: string; payload: Record<string, unknown> }>).map((node) =>
    node.title === "Client estates (hypothetical)" ? { ...node, payload: { ...node.payload, ...extra } } : node,
  );
  const record = { build, tree: nestNodes(changed as never), tray: [], events: [], nodeTypes } as never;
  return toPortable(record, { exportedAt: new Date("2026-12-07T15:39:57.225Z") });
}

describe("the dataset tile's two lines", () => {
  it("line 2 is the structure, and the access reads with its terms when public", () => {
    const facts = datasetOf({ format: "CSV", record_count: 240, columns: ["a", "b", "c", "d"], access: "public", terms: "CC BY 4.0" });
    expect(datasetStructureLine(facts)).toBe("CSV · 240 rows · 4 fields");
    expect(datasetAccessLine(facts)).toBe("Public · CC BY 4.0");
    expect(datasetAccessLine(datasetOf({ access: "on_request" }))).toBe("On request");
    expect(datasetAccessLine(datasetOf({ access: "not_shared" }))).toBe("Not shared");
  });

  it("an old dataset has no access, so the tile shows only its structure", () => {
    const facts = datasetOf({ description: "d", format: "CSV", columns: ["a"] });
    expect(datasetAccessLine(facts)).toBeNull();
    expect(datasetStructureLine(facts)).toBe("CSV · 1 field");
  });
});

describe("Copy and Download never carry a private sample", () => {
  it("a published sample is carried as before", () => {
    expect(toMarkdown(withDataset({ sample: [SAMPLE], sample_public: true }))).toContain(SAMPLE);
    expect(buildWords(withDataset({ sample: [SAMPLE] }), [])).toContain(SAMPLE);
  });

  it("a private sample is in neither", () => {
    const portable = withDataset({ sample: [SAMPLE], sample_public: false, source_kind: "not_shared", states: { version: "unknown" } });
    expect(toMarkdown(portable)).not.toContain(SAMPLE);
    expect(buildWords(portable, [])).not.toContain(SAMPLE);
  });

  it("Download writes the states out", () => {
    const markdown = toMarkdown(withDataset({ source_kind: "link", states: { version: "unknown" } }));
    expect(markdown).toContain("- Version: Unknown");
    expect(markdown).toContain("- Gaps: Not recorded");
  });
});

describe("an imported dataset", () => {
  it("gets its source kind from what the import knows, and a private sample", () => {
    expect(importedDatasetPayload({ source: "https://example.com/tickets.csv", sample: ["a"] })).toMatchObject({ source_kind: "link", sample_public: false });
    expect(importedDatasetPayload({ file_name: "t.csv" })).toMatchObject({ source_kind: "file", sample_public: false });
    expect(importedDatasetPayload({ source: "Written by hand" })).not.toHaveProperty("source_kind");
    expect(importedDatasetPayload({ source_kind: "step", source_step: "x" })).toMatchObject({ source_kind: "step" });
  });
});

describe("the dataset hint", () => {
  it("is about where the data came from", () => {
    expect(requirementCopy("dataset")).toBe("say where the data came from");
  });
});
