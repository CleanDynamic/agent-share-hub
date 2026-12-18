import { describe, expect, it } from "vitest";

import { sourceArrived, sourceLabel, sourceMeta, sourcesMeta } from "./draftsModel";

describe("the Drafts page's words for sources (MC-05)", () => {
  it("counts sources as a fact", () => {
    expect(sourcesMeta(0)).toBe("No sources");
    expect(sourcesMeta(1)).toBe("1 source");
    expect(sourcesMeta(14)).toBe("14 sources");
  });

  it("says how a source arrived, and Connector when the sender did not say", () => {
    expect(sourceArrived({ sourceKind: "session_log" })).toBe("Session file");
    expect(sourceArrived({ sourceKind: "export_file" })).toBe("Export");
    expect(sourceArrived({ sourceKind: "paste" })).toBe("Pasted");
    expect(sourceArrived({ sourceKind: "model_supplied" })).toBe("From the conversation");
    expect(sourceArrived({ sourceKind: null })).toBe("Connector");
    expect(sourceArrived({ sourceKind: "anything else" })).toBe("Connector");
  });

  it("names a deleted source as deleted, whatever its title was", () => {
    expect(sourceLabel({ title: "Gift timeline chart", deletedAt: "2026-12-18T12:00:00Z" })).toBe("Source deleted");
    expect(sourceLabel({ title: "  Gift  timeline chart ", deletedAt: null })).toBe("Gift timeline chart");
    expect(sourceLabel({ title: null, deletedAt: null })).toBe("Untitled source");
  });

  it("leaves out what is not known", () => {
    const now = Date.parse("2026-12-18T15:00:00Z");
    expect(sourceMeta({ tool: null, sourceKind: null, updatedAt: "2026-12-17T09:00:00Z", revision: 1 }, now)).toBe("Connector · Yesterday");
  });
});
