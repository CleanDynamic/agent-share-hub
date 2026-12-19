// =============================================================================
// buildgallery — secrets removed on decoded values (MC-11)
// =============================================================================
// `redactSecrets` reads text. A session log is JSON Lines and an export is
// JSON, and a pattern run over serialized JSON can cut through an escape, a
// quote or an id (research 02, section 12.2). So a structured entry is decoded
// first, every string value is redacted with its key beside it (a value whose
// name says what it is, `"password": "…"`, is caught as an assignment would
// be), and the structure is written back. Keys, numbers, booleans and the
// shape are never touched, so ids and the links between records survive.
//
// The same walk the plugin runs on the builder's machine (MC-10,
// `openbuilds-local.mjs`), so a bundle is redacted the same way on both sides.
//
// A line or file that does not decode is redacted as text, exactly as before.
// A line with nothing found is returned byte for byte as it came. A key that
// itself looks like a secret cannot be replaced without changing the shape, so
// that line falls back to text redaction: more is removed, never less.
//
// Pure: no I/O, no Deno API. Findings are counts by kind, never values.
// =============================================================================

import { findSecretSpans, SECRET_KINDS } from "../secrets/kinds.ts";
import { redactSecrets } from "./index.ts";
import type { RedactFinding, RedactResult } from "./index.ts";

/** How deep JSON held inside a string (Codex's function-call arguments) is decoded. */
const MAX_NESTED_JSON = 3;
/** Keys longer than this are not read as an assignment's name. */
const MAX_KEY_LEAD = 64;

type Tally = Map<string, number>;

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function add(tally: Tally, kind: string, count = 1): void {
  tally.set(kind, (tally.get(kind) ?? 0) + count);
}

const PRIORITY: ReadonlyMap<string, number> = new Map(SECRET_KINDS.map((kind, index) => [kind.id, index]));

function findingsOf(tally: Tally): RedactFinding[] {
  return [...tally.entries()]
    .sort((a, b) => (PRIORITY.get(a[0]) ?? 0) - (PRIORITY.get(b[0]) ?? 0))
    .map(([kind, count]) => ({ kind, count }));
}

/** One string value, read as `key=value` when it has a key; only the part inside the value is replaced. */
function redactValue(value: string, key: string | null, tally: Tally): string {
  const lead = key !== null && key.length > 0 && key.length <= MAX_KEY_LEAD ? `${key}=` : "";
  const spans = findSecretSpans(lead + value)
    .map((s) => ({ kind: s.kind, start: Math.max(s.start - lead.length, 0), end: s.end - lead.length }))
    .filter((s) => s.end > s.start && s.end > 0);
  if (spans.length === 0) return value;
  const pieces: string[] = [];
  let cursor = 0;
  for (const span of spans) {
    if (span.start < cursor) continue;
    pieces.push(value.slice(cursor, span.start), `[REDACTED:${span.kind}]`);
    cursor = span.end;
    add(tally, span.kind);
  }
  pieces.push(value.slice(cursor));
  return pieces.join("");
}

/** A string that is itself a JSON object or array, decoded; null for anything else. */
function nestedJson(value: string, depth: number): unknown {
  if (depth >= MAX_NESTED_JSON) return null;
  const t = value.trimStart();
  if (!t.startsWith("{") && !t.startsWith("[")) return null;
  try {
    const decoded = JSON.parse(value);
    return isObject(decoded) || Array.isArray(decoded) ? decoded : null;
  } catch {
    return null;
  }
}

/** Thrown inside the walk when a key holds a secret: the caller falls back to text. */
class SecretInKey extends Error {}

function walk(value: unknown, key: string | null, tally: Tally, depth: number): unknown {
  if (typeof value === "string") {
    const inner = nestedJson(value, depth);
    if (inner === null) return redactValue(value, key, tally);
    const found: Tally = new Map();
    const redacted = walk(inner, key, found, depth + 1);
    if (found.size === 0) return value;
    for (const [kind, count] of found) add(tally, kind, count);
    return JSON.stringify(redacted);
  }
  if (Array.isArray(value)) return value.map((v) => walk(v, key, tally, depth));
  if (isObject(value)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      if (findSecretSpans(k).length > 0) throw new SecretInKey();
      out[k] = walk(v, k, tally, depth);
    }
    return out;
  }
  return value;
}

/** One decoded JSON value redacted; null when a key held a secret. */
function redactDecodedValue(decoded: unknown, tally: Tally): unknown | null {
  const local: Tally = new Map();
  try {
    const out = walk(decoded, null, local, 0);
    for (const [kind, count] of local) add(tally, kind, count);
    return out;
  } catch (error) {
    if (error instanceof SecretInKey) return null;
    throw error;
  }
}

function asText(text: string, tally: Tally): string {
  const r = redactSecrets(text);
  for (const f of r.findings) add(tally, f.kind, f.count);
  return r.text;
}

function decode(text: string): { ok: true; value: unknown } | { ok: false } {
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch {
    return { ok: false };
  }
}

/** One JSON Lines line: unchanged when nothing is found, re-encoded when something was removed. */
function redactLine(line: string, tally: Tally): string {
  if (!line.trim()) return line;
  const decoded = decode(line);
  if (!decoded.ok) return asText(line, tally);
  const local: Tally = new Map();
  const out = redactDecodedValue(decoded.value, local);
  if (out === null) return asText(line, tally);
  for (const [kind, count] of local) add(tally, kind, count);
  return local.size === 0 ? line : JSON.stringify(out);
}

/** How a text holds its records, read from its content (never a name). */
export type TextShape = "jsonl" | "json" | "text";

/** JSON Lines when every non-blank line decodes to an object and there are two or more; JSON when the whole decodes; text otherwise. */
export function shapeOf(text: string): TextShape {
  const t = text.trim();
  if (!t) return "text";
  if (t.startsWith("{") || t.startsWith("[")) {
    if (decode(t).ok) return "json";
    const lines = t.split("\n").filter((line) => line.trim());
    if (lines.length >= 2 && lines.every((line) => { const d = decode(line); return d.ok && isObject(d.value); })) return "jsonl";
  }
  return "text";
}

/**
 * Removes secrets from one text, on decoded values where it holds JSON or JSON
 * Lines, as text otherwise. `shape` may be given by a caller that knows it (a
 * bundle entry's media type); otherwise it is read from the content.
 */
export function redactStructured(text: string, shape: TextShape = shapeOf(text)): RedactResult & { shape: TextShape } {
  const tally: Tally = new Map();
  let out: string;
  if (shape === "jsonl") {
    out = text.split("\n").map((line) => {
      // Keep a carriage return where it was.
      const cr = line.endsWith("\r");
      const body = cr ? line.slice(0, -1) : line;
      return redactLine(body, tally) + (cr ? "\r" : "");
    }).join("\n");
  } else if (shape === "json") {
    const decoded = decode(text);
    if (!decoded.ok) out = asText(text, tally);
    else {
      const redacted = redactDecodedValue(decoded.value, tally);
      if (redacted === null) out = asText(text, tally);
      else out = tally.size === 0 ? text : JSON.stringify(redacted);
    }
  } else {
    out = asText(text, tally);
  }
  return { text: out, findings: findingsOf(tally), shape };
}
