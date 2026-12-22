// =============================================================================
// buildgallery — a pasted or dropped file, read on the site (RT-10)
// =============================================================================
// What parse-transcript does with the text it is sent, apart from the request:
// secrets out first, on the decoded values, then the reader whose format it is,
// then the plain transcript parser for anything else. The connector reads a send
// the same way (mcp/index.ts), so a file means the same whichever way it came.
//
// Pure. The secrets found are counted by kind and never named by value.
// =============================================================================

import { prepareSend } from "./bundle-redact.ts";
import type { BundleRefusal } from "./bundle.ts";
import type { ParseOptions, ParseResult } from "./envelope.ts";
import { nothingReadBecause } from "./losses.ts";
import { parseTranscript } from "./parsers/transcript.ts";
import { emptyReading, filledSource, READ_OUTCOME } from "./reader.ts";
import { intakeRegistry } from "./readers/index.ts";
import { heldPiecesWarning, holdUnregistered } from "./readers/pieces.ts";

export type FileReading = { kind: "refused"; refusal: BundleRefusal } | { kind: "empty"; why: string } | { kind: "read"; reader: string; result: ParseResult };

/** The line the review shows for secrets taken out, or none. */
function removedWarning(count: number) {
  return count > 0 ? [{ code: "secrets_removed", message: `${count.toLocaleString("en-GB")} ${count === 1 ? "secret was" : "secrets were"} removed before this was read.` }] : [];
}

/**
 * `empty`: a file its reader knows, that holds nothing to read, and why.
 * `liveTypes`: the node types the database holds, so a piece of a kind it doesn't yet is held back and said.
 */
export function readIntakeFile(rawText: string, options: ParseOptions, liveTypes: ReadonlySet<string>): FileReading {
  const prepared = prepareSend(rawText);
  if (prepared.kind === "refused") return prepared;
  const removed = removedWarning(prepared.findings.reduce((total, found) => total + found.count, 0));

  const routed = intakeRegistry().route(prepared.file);
  if (routed && routed.reader.id !== "transcript") {
    const read = routed.reader.parse(prepared.file, options);
    if (read.outcome === READ_OUTCOME.SESSION || (read.outcome === READ_OUTCOME.SOURCE_ONLY && filledSource(read))) {
      const whole = read.envelope as ParseResult;
      const result = holdUnregistered(whole, liveTypes, read.reading ?? emptyReading());
      const held = heldPiecesWarning(whole, result, false);
      // A workflow's own reader counts the secrets it took out of the file; said once.
      const warnings = removed.length > 0 ? result.warnings.filter((warning) => warning.code !== "secrets_removed") : result.warnings;
      return { kind: "read", reader: routed.reader.id, result: { ...result, warnings: [...removed, ...warnings, ...(held ? [held] : [])] } };
    }
    const why = nothingReadBecause(read.reading);
    if (why) return { kind: "empty", why };
  }
  const result = parseTranscript(prepared.file.text, options);
  return { kind: "read", reader: "transcript", result: { ...result, warnings: [...removed, ...result.warnings] } };
}
