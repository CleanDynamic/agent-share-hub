// MC-03: the one line the review shows for what a connector send says about itself.

import { describe, expect, it } from "vitest";
import { asImportProvenance, importSendLine, type ImportProvenance } from "./importProvenance";

const facts = (over: Partial<ImportProvenance> = {}): ImportProvenance => ({
  source_kind: null,
  declared_coverage: null,
  source_coverage: "unknown",
  transport_complete: true,
  known_losses: [],
  ...over,
});

describe("importSendLine", () => {
  it("says text a tool supplied came from what it was given, and that coverage is not known", () => {
    expect(importSendLine(facts({ source_kind: "model_supplied" }), "Claude")).toBe(
      "Sent by Claude from what it was given · coverage not known",
    );
  });

  it("says a whole session file plainly", () => {
    expect(importSendLine(facts({ source_kind: "session_log", declared_coverage: "whole", source_coverage: "whole" }), "Claude Code")).toBe(
      "From a session file",
    );
  });

  it("names part of the source, a paste, an export and a sender that did not say how it had it", () => {
    expect(importSendLine(facts({ source_kind: "export_file", source_coverage: "part" }), "ChatGPT")).toBe("From an export file · part of the source");
    expect(importSendLine(facts({ source_kind: "paste", source_coverage: "whole" }), "Claude")).toBe("Pasted into Claude · the whole source, as declared");
    expect(importSendLine(facts(), null)).toBe("Sent by an AI tool · coverage not known");
  });

  it("says when not every chunk arrived, and nothing at all when there are no facts", () => {
    expect(importSendLine(facts({ source_kind: "session_log", source_coverage: "whole", transport_complete: false }), "Codex")).toBe(
      "From a session file · not every chunk arrived",
    );
    expect(importSendLine(null, "Claude")).toBeNull();
    expect(importSendLine(undefined, "Claude")).toBeNull();
  });

  it("is never a score", () => {
    for (const kind of ["export_file", "session_log", "paste", "model_supplied", null] as const) {
      for (const coverage of ["whole", "part", "unknown"] as const) {
        const line = importSendLine(facts({ source_kind: kind, source_coverage: coverage }), "Claude") ?? "";
        expect(line).not.toMatch(/\d|%|verified|complete|score/i);
      }
    }
  });
});

describe("asImportProvenance", () => {
  it("reads the five facts the connector writes and nothing else", () => {
    expect(asImportProvenance({ ...facts({ source_kind: "paste" }), score: 9 })).toEqual(facts({ source_kind: "paste" }));
    expect(asImportProvenance({ source_kind: "verified", source_coverage: "whole", transport_complete: true, known_losses: [1, "secrets_removed"] })).toEqual(
      facts({ source_coverage: "whole", known_losses: ["secrets_removed"] }),
    );
  });

  it("is null for an import from before the facts were recorded, or a value that is not them", () => {
    expect(asImportProvenance(null)).toBeNull();
    expect(asImportProvenance({ source_coverage: "all", transport_complete: true })).toBeNull();
    expect(asImportProvenance("whole")).toBeNull();
  });
});
