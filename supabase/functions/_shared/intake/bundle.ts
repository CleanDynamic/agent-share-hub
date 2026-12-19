// =============================================================================
// buildgallery — source bundles (MC-11)
// =============================================================================
// A session is not always one block of text. A Claude Code session is a log
// plus its companions (subagent logs, spilled tool results), and a raw send
// from the plugin (MC-10) can carry all of them. A bundle is what a reader is
// given: named entries, which of them were selected, and how they were got
// (research 02, section 1.1).
//
// READERS STAY PURE. A bundle holds only what the acquisition layer already
// supplied. A reader looks an entry up by name inside the bundle and nowhere
// else: a path written inside a record is never followed, never opened, never
// fetched. `entryNamed` is the one lookup, and it refuses anything that is not
// a plain relative name.
//
// TODAY'S READERS KEEP THEIR STRING. `IntakeFile.text` is the selected entry's
// text; `bundleOf(file)` gives a one-entry bundle for a file that came as a
// string, so nothing changes for a reader that never asks.
//
// BOUNDED BEFORE ANY READER RUNS. `readBundleDocument` checks the entry count,
// the total size, each name's nesting and shape, and duplicates, and refuses
// the whole bundle on the first breach. A refusal carries a code and the limit,
// never a name or any text from the bundle.
// =============================================================================

import { sha256Bytes } from "./content-hash.ts";

/** How the bundle was got. `method` is research 02's list. */
export interface BundleAcquisition {
  method: "upload" | "local-exporter" | "api" | "hook" | "paste";
  exported_at: string | null;
  /** The program that made the bundle, with its version ("openbuilds-local.mjs 1.0.0"). */
  producer_version: string | null;
}

export interface BundleEntry {
  /** A plain relative name: segments joined by "/", no "..", no leading "/". */
  name: string;
  bytes: Uint8Array;
  media_type: string | null;
  /** SHA-256 of `bytes`, lowercase hex: our own, never the producer's. */
  hash: string;
}

export interface SourceBundle {
  entries: readonly BundleEntry[];
  /** The entries the builder picked to be read, in order. The first is the main one. */
  selected: readonly string[];
  acquisition: BundleAcquisition;
}

// -----------------------------------------------------------------------------
// Limits
// -----------------------------------------------------------------------------

/** At most this many entries in one bundle. */
export const MAX_BUNDLE_ENTRIES = 64;
/** At most this many bytes across every entry (a raw send is capped well below it, at MAX_TOTAL_CHARS). */
export const MAX_BUNDLE_BYTES = 8 * 1024 * 1024;
/** At most this many folders deep: `subagents/agent-a.jsonl` is 2. */
export const MAX_ENTRY_DEPTH = 6;
/** At most this many characters in one entry's name. */
export const MAX_ENTRY_NAME = 240;

/** Why a bundle was refused. Each is answered with its limit, never with a name or any text. */
export type BundleRefusal =
  | { code: "too_many_entries"; count: number; limit: number }
  | { code: "too_large"; bytes: number; limit: number }
  | { code: "bad_name"; entry: number }
  | { code: "too_deep"; entry: number; limit: number }
  | { code: "duplicate_name"; entry: number }
  | { code: "nothing_selected" }
  | { code: "malformed" };

// -----------------------------------------------------------------------------
// Names
// -----------------------------------------------------------------------------

/**
 * A plain relative name, or null. Refused: empty, absolute ("/x", "C:x"),
 * backslashes, control characters, "." or ".." or empty segments, too long.
 */
export function plainName(name: unknown): string | null {
  if (typeof name !== "string" || name.length === 0 || name.length > MAX_ENTRY_NAME) return null;
  // deno-lint-ignore no-control-regex
  if (/[\u0000-\u001f\u007f\\]/.test(name)) return null;
  if (name.startsWith("/") || /^[A-Za-z]:/.test(name)) return null;
  const segments = name.split("/");
  if (segments.some((s) => s === "" || s === "." || s === "..")) return null;
  return name;
}

const depthOf = (name: string): number => name.split("/").length;

// -----------------------------------------------------------------------------
// Building bundles
// -----------------------------------------------------------------------------

const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8", { fatal: false });

export function entryOf(name: string, text: string, mediaType: string | null = null): BundleEntry {
  const bytes = encoder.encode(text);
  return { name, bytes, media_type: mediaType, hash: sha256Bytes(bytes) };
}

/** The bundle a single string makes: one entry, selected. */
export function textBundle(text: string, name: string | null = null): SourceBundle {
  const entryName = plainName(name) ?? "source.txt";
  return {
    entries: [entryOf(entryName, text)],
    selected: [entryName],
    acquisition: { method: "paste", exported_at: null, producer_version: null },
  };
}

/** An entry's bytes as text (UTF-8; a broken sequence reads as U+FFFD, never throws). */
export function entryText(entry: BundleEntry): string {
  return decoder.decode(entry.bytes);
}

/** The selected main entry: the first selected one that is present, else the first entry. */
export function mainEntry(bundle: SourceBundle): BundleEntry | null {
  for (const name of bundle.selected) {
    const found = bundle.entries.find((e) => e.name === name);
    if (found) return found;
  }
  return bundle.entries[0] ?? null;
}

/**
 * The entry with this name, looked up in the bundle and nowhere else. A name
 * that is not plain is refused, so a path read out of a record ("../../.ssh",
 * "/home/x/.claude/...") can never reach anything.
 */
export function entryNamed(bundle: SourceBundle, name: string): BundleEntry | null {
  const plain = plainName(name);
  if (plain === null) return null;
  return bundle.entries.find((e) => e.name === plain) ?? null;
}

/** Entries under a folder (`subagents/`), in bundle order. */
export function entriesUnder(bundle: SourceBundle, folder: string): BundleEntry[] {
  const prefix = folder.endsWith("/") ? folder : `${folder}/`;
  return bundle.entries.filter((e) => e.name.startsWith(prefix));
}

// -----------------------------------------------------------------------------
// The bundle document a raw send may carry
// -----------------------------------------------------------------------------

/** The `format` a bundle document names. Written by the plugin (MC-10, `openbuilds-local.mjs`). */
export const BUNDLE_FORMAT = "openbuilds-bundle";
export const BUNDLE_VERSION = 1;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const stringOrNull = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value : null);
const METHODS = ["upload", "local-exporter", "api", "hook", "paste"] as const;

/**
 * The document shape, as JSON:
 *
 *   { "format": "openbuilds-bundle", "version": 1,
 *     "acquisition": { "method": "local-exporter", "exported_at": "…", "producer_version": "…" },
 *     "selected": ["session.jsonl"],
 *     "entries": [ { "name": "session.jsonl", "media_type": "application/jsonl", "text": "…" } ] }
 *
 * Entries carry text: the plugin sends only text it could check for secrets.
 */
export type BundleDocument =
  | { kind: "not_bundle" }
  | { kind: "refused"; refusal: BundleRefusal }
  | { kind: "bundle"; bundle: SourceBundle };

/** True when the text opens like a bundle document. Cheap: no decode. */
export function looksLikeBundleDocument(text: string): boolean {
  const head = text.slice(0, 200);
  return head.trimStart().startsWith("{") && head.includes(`"${BUNDLE_FORMAT}"`);
}

/**
 * Reads a bundle document, bounded. Text that is not one is `not_bundle` and is
 * read as a one-entry bundle by the caller, as before.
 */
export function readBundleDocument(text: string): BundleDocument {
  if (!looksLikeBundleDocument(text)) return { kind: "not_bundle" };
  let decoded: unknown;
  try {
    decoded = JSON.parse(text);
  } catch {
    // It names the format and does not decode: a damaged bundle, said so, never read as a transcript.
    return { kind: "refused", refusal: { code: "malformed" } };
  }
  if (!isRecord(decoded) || decoded.format !== BUNDLE_FORMAT) return { kind: "not_bundle" };
  if (decoded.version !== BUNDLE_VERSION || !Array.isArray(decoded.entries)) return { kind: "refused", refusal: { code: "malformed" } };
  return checkedBundle(decoded);
}

function checkedBundle(doc: Record<string, unknown>): BundleDocument {
  const raw = doc.entries as unknown[];
  if (raw.length > MAX_BUNDLE_ENTRIES) {
    return { kind: "refused", refusal: { code: "too_many_entries", count: raw.length, limit: MAX_BUNDLE_ENTRIES } };
  }
  const entries: BundleEntry[] = [];
  const names = new Set<string>();
  let total = 0;
  for (let i = 0; i < raw.length; i += 1) {
    const item = raw[i];
    if (!isRecord(item) || typeof item.text !== "string") return { kind: "refused", refusal: { code: "malformed" } };
    const name = plainName(item.name);
    if (name === null) return { kind: "refused", refusal: { code: "bad_name", entry: i + 1 } };
    if (depthOf(name) > MAX_ENTRY_DEPTH) return { kind: "refused", refusal: { code: "too_deep", entry: i + 1, limit: MAX_ENTRY_DEPTH } };
    if (names.has(name)) return { kind: "refused", refusal: { code: "duplicate_name", entry: i + 1 } };
    names.add(name);
    const entry = entryOf(name, item.text, stringOrNull(item.media_type));
    total += entry.bytes.length;
    if (total > MAX_BUNDLE_BYTES) return { kind: "refused", refusal: { code: "too_large", bytes: total, limit: MAX_BUNDLE_BYTES } };
    entries.push(entry);
  }
  const selected = (Array.isArray(doc.selected) ? doc.selected : [])
    .map(plainName)
    .filter((n): n is string => n !== null && names.has(n));
  if (entries.length === 0 || selected.length === 0) return { kind: "refused", refusal: { code: "nothing_selected" } };
  const acq = isRecord(doc.acquisition) ? doc.acquisition : {};
  const method = (METHODS as readonly unknown[]).includes(acq.method) ? (acq.method as BundleAcquisition["method"]) : "upload";
  return {
    kind: "bundle",
    bundle: {
      entries,
      selected,
      acquisition: {
        method,
        exported_at: stringOrNull(acq.exported_at),
        producer_version: stringOrNull(acq.producer_version),
      },
    },
  };
}

/** Writes a bundle back as its document, entries in order. The inverse of `readBundleDocument`. */
export function bundleDocument(bundle: SourceBundle): string {
  return JSON.stringify({
    format: BUNDLE_FORMAT,
    version: BUNDLE_VERSION,
    acquisition: bundle.acquisition,
    selected: bundle.selected,
    entries: bundle.entries.map((e) => ({ name: e.name, media_type: e.media_type, sha256: e.hash, text: entryText(e) })),
  });
}
