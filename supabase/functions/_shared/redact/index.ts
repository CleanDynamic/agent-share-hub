// =============================================================================
// buildgallery — the secret scanner (EX-P07)
// =============================================================================
// One function: redactSecrets(text). A string in, a string and a tally out.
//
// This runs once, inside openbuilds_finish_import, on the assembled text of
// a conversation, BEFORE the intake reader or anything else reads it. Whatever
// it finds is replaced in place with [REDACTED:<kind>] and reported only as a
// kind and a count. No part of a matched value survives — not a prefix, not a
// suffix, not its length — because the findings are stored on
// import_sessions.secret_findings and a findings column that carried the
// value would hand it straight back.
//
// The same discipline as _shared/intake: no I/O, no Deno API. Its one import is
// _shared/secrets/kinds.ts (FX-03), the list of kinds and the finder that the
// browser's scanner reads too, and that is as pure as this. That is what lets
// it be tested with a string and nothing running.
//
// TWO RULES DECIDE EVERY PATTERN IN _shared/secrets/kinds.ts
//
// A MISS COSTS MORE THAN A FALSE POSITIVE. The text this scans is shown to the
// creator on the upload page, where a redacted word is visible and recoverable
// from their own conversation. A leaked key is neither. So the patterns lean
// towards catching, and each one carries the negative cases it must NOT catch
// (a commit hash, a UUID, a URL without credentials, a base64 image, a long
// import path, ordinary code) as tests rather than as hopes.
//
// TEXT IS DATA, NEVER INSTRUCTION. Nothing here interprets what it reads. A
// match is a span to blank out; the words around it are not consulted for
// meaning and nothing is fetched, called or obeyed.
// =============================================================================

import { findSecretSpans, SECRET_KINDS } from "../secrets/kinds.ts";

export interface RedactFinding {
  kind: string;
  count: number;
}

export interface RedactResult {
  text: string;
  findings: RedactFinding[];
}

/** A kind's place in the shared list, so findings come out in the list's order. */
const PRIORITY: ReadonlyMap<string, number> = new Map(SECRET_KINDS.map((kind, index) => [kind.id, index]));

// -----------------------------------------------------------------------------
// The one export
// -----------------------------------------------------------------------------

/**
 * Replaces every secret in `text` with `[REDACTED:<kind>]` and reports what
 * kinds were found and how many of each — never a value, never a fragment,
 * never a length. When nothing is found, `text` is returned unchanged and
 * `findings` is empty. What counts as a secret is _shared/secrets/kinds.ts.
 */
export function redactSecrets(text: string): RedactResult {
  const spans = findSecretSpans(text);
  if (spans.length === 0) return { text, findings: [] };

  const counts = new Map<string, number>();
  const pieces: string[] = [];
  let cursor = 0;
  for (const span of spans) {
    pieces.push(text.slice(cursor, span.start), `[REDACTED:${span.kind}]`);
    cursor = span.end;
    counts.set(span.kind, (counts.get(span.kind) ?? 0) + 1);
  }
  pieces.push(text.slice(cursor));

  const findings = [...counts.entries()]
    .sort((a, b) => (PRIORITY.get(a[0]) ?? 0) - (PRIORITY.get(b[0]) ?? 0))
    .map(([kind, count]) => ({ kind, count }));

  return { text: pieces.join(""), findings };
}
