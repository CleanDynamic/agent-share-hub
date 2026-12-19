// =============================================================================
// buildgallery — a bundle with its secrets removed (MC-11)
// =============================================================================
// Every entry of a bundle is redacted on its decoded values
// (`_shared/redact/structured.ts`) before any reader, hash or store reads it.
// An entry's shape is taken from its media type or its name's ending where it
// gives one, and from its content otherwise. This decides only how the entry is
// decoded for redaction; it never routes a reader.
//
// Pure. Findings are counts by kind, summed across entries, never values.
// =============================================================================

import { redactStructured, shapeOf } from "../redact/structured.ts";
import type { TextShape } from "../redact/structured.ts";
import type { RedactFinding } from "../redact/index.ts";
import { bundleDocument, entryOf, entryText, readBundleDocument, textBundle } from "./bundle.ts";
import type { BundleEntry, BundleRefusal, SourceBundle } from "./bundle.ts";
import { fileOfBundle, intakeFile } from "./reader.ts";
import type { IntakeFile } from "./reader.ts";

function shapeFor(entry: BundleEntry, text: string): TextShape {
  const type = (entry.media_type ?? "").toLowerCase();
  if (type.includes("jsonl") || type.includes("ndjson") || entry.name.endsWith(".jsonl")) return "jsonl";
  if (type === "application/json" || entry.name.endsWith(".json")) return "json";
  return shapeOf(text);
}

function sum(into: Map<string, number>, findings: readonly RedactFinding[]): void {
  for (const f of findings) into.set(f.kind, (into.get(f.kind) ?? 0) + f.count);
}

/** The bundle with every entry redacted, and what was removed, by kind. Hashes are of the redacted bytes. */
export function redactBundle(bundle: SourceBundle): { bundle: SourceBundle; findings: RedactFinding[] } {
  const tally = new Map<string, number>();
  const order: string[] = [];
  const entries = bundle.entries.map((entry) => {
    const text = entryText(entry);
    const r = redactStructured(text, shapeFor(entry, text));
    for (const f of r.findings) if (!order.includes(f.kind)) order.push(f.kind);
    sum(tally, r.findings);
    return r.findings.length === 0 ? entry : entryOf(entry.name, r.text, entry.media_type);
  });
  return {
    bundle: { ...bundle, entries },
    findings: order.map((kind) => ({ kind, count: tally.get(kind) ?? 0 })),
  };
}

/**
 * What finish_import reads, from the assembled send: a bundle document is
 * unpacked (bounded) and each entry redacted on its decoded values; any other
 * text is redacted the same way, as one entry. `stored` is what the redacted
 * copy keeps and the content hash is taken of; `file` is what the readers get.
 */
export type PreparedSend =
  | { kind: "refused"; refusal: BundleRefusal }
  | {
    kind: "ready";
    stored: string;
    findings: RedactFinding[];
    file: IntakeFile;
    bundled: boolean;
    entries: { name: string; media_type: string; size: number; sha256: string }[];
  };

export function prepareSend(assembled: string): PreparedSend {
  const doc = readBundleDocument(assembled);
  if (doc.kind === "refused") return { kind: "refused", refusal: doc.refusal };
  if (doc.kind === "not_bundle") {
    const r = redactStructured(assembled);
    const one = textBundle(r.text);
    return {
      kind: "ready",
      stored: r.text,
      findings: r.findings,
      file: intakeFile(r.text),
      bundled: false,
      entries: one.entries.map(manifestEntry),
    };
  }
  const { bundle, findings } = redactBundle(doc.bundle);
  return {
    kind: "ready",
    stored: bundleDocument(bundle),
    findings,
    file: fileOfBundle(bundle),
    bundled: true,
    entries: bundle.entries.map(manifestEntry),
  };
}

function manifestEntry(e: BundleEntry): { name: string; media_type: string; size: number; sha256: string } {
  return { name: e.name, media_type: e.media_type ?? "text/plain", size: e.bytes.length, sha256: e.hash };
}
