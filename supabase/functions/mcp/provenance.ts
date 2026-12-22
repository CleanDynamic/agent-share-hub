// =============================================================================
// buildgallery — mcp provenance (MC-03)
// =============================================================================
// What a send says about itself. A model supplying chunks cannot establish
// that what it sent is the whole source, or that it is byte for byte what the
// source holds (research 01, 7.5). So the connector stops promising either and
// records the facts instead, separately:
//
//   source_kind         how the sender had it: an export file, a session log, a
//                       paste, or text the model supplied itself. The sender's
//                       word, recorded as said.
//   declared_coverage   whether the sender says it is the whole source, part
//                       of it, or does not know. Also the sender's word.
//   transport_complete  every chunk the sender declared at finish arrived and
//                       matched. The server's own fact.
//   source_coverage     what the review may say about coverage: the declared
//                       coverage, or "unknown" when nothing was declared.
//   known_losses        what the server knows was changed or is missing, as
//                       codes: secrets removed, fewer characters or turns than
//                       were declared.
//
//   client              RT-10: the tool the sender named, when the column's CHECK
//                       does not take it yet and the row says "unknown". Stored
//                       in the proposal and never returned by a tool.
//
// None of these is a score. Each is a fact with a known author.
//
// WHERE THEY LIVE, WITHOUT A MIGRATION. MC-03 has none, and import_sessions has
// no column for a kind or a coverage. Between begin and finish the two the
// sender declares ride in source_hint, packed in a fixed form this file alone
// writes and reads, ahead of the sender's own hint; readers are given the
// sender's hint unpacked, as before. At finish all five are stored beside the
// reader's envelope in the proposal, under `provenance`, where the browser
// reads them by JSON path. MC-05's Sources are the place for real columns.
//
// NOTHING HERE READS CONTENT. Kinds, codes, counts and booleans only.
// =============================================================================

import { KNOWN_CLIENTS } from "../_shared/clients.ts";
import { SHORTFALL_WARNING_RATIO, SOURCE_HINT_MAX_CHARS } from "./constants.ts";

/** How the sender had what it sent. */
export const SOURCE_KINDS = ["export_file", "session_log", "paste", "model_supplied"] as const;
export type SourceKind = (typeof SOURCE_KINDS)[number];

/** Whether it is the whole source, as the sender says. */
export const COVERAGES = ["whole", "part", "unknown"] as const;
export type Coverage = (typeof COVERAGES)[number];

/** What the server knows was changed or is missing. Codes, never text from the source. */
export const KNOWN_LOSSES = ["secrets_removed", "chars_short_of_declared", "turns_short_of_declared"] as const;
export type KnownLoss = (typeof KNOWN_LOSSES)[number];

/** What finish stores beside the envelope, and returns. */
export interface Provenance {
  /** Null when the sender did not say. */
  source_kind: SourceKind | null;
  /** Null when the sender did not say. */
  declared_coverage: Coverage | null;
  source_coverage: Coverage;
  transport_complete: boolean;
  known_losses: KnownLoss[];
}

/** The packed head. Lowercase words only, so no hint a sender writes is mistaken for one by accident. */
const PACKED = /^\[openbuilds kind=([a-z_]+) coverage=([a-z_]+)(?: client=([a-z0-9-]+))?\](?: ([\s\S]*))?$/;

function isKind(value: unknown): value is SourceKind {
  return (SOURCE_KINDS as readonly unknown[]).includes(value);
}

function isCoverage(value: unknown): value is Coverage {
  return (COVERAGES as readonly unknown[]).includes(value);
}

/**
 * The value stored in source_hint: the sender's hint as it was when neither
 * was declared, or the packed head and then the hint, cut to the column's
 * 200 characters (the hint gives way; the head never does).
 */
export function packHint(hint: string | null, kind: SourceKind | null, coverage: Coverage | null, client: string | null = null): string | null {
  if (kind === null && coverage === null && client === null) return hint;
  const head = `[openbuilds kind=${kind ?? "none"} coverage=${coverage ?? "none"}${client === null ? "" : ` client=${client}`}]`;
  return hint ? `${head} ${hint}`.slice(0, SOURCE_HINT_MAX_CHARS) : head;
}

/** What packHint stored, taken apart. A value it did not pack is the sender's hint, whole. */
export function unpackHint(stored: string | null): {
  hint: string | null;
  source_kind: SourceKind | null;
  declared_coverage: Coverage | null;
  client: string | null;
} {
  const match = stored === null ? null : PACKED.exec(stored);
  if (!match) return { hint: stored, source_kind: null, declared_coverage: null, client: null };
  return {
    hint: match[4] ? match[4] : null,
    source_kind: isKind(match[1]) ? match[1] : null,
    declared_coverage: isCoverage(match[2]) ? match[2] : null,
    client: match[3] && KNOWN_CLIENTS.includes(match[3]) ? match[3] : null,
  };
}

/** True when what arrived is more than the shortfall ratio short of what was declared. */
export function isShort(got: number, declared: number | null): boolean {
  if (declared === null || declared <= 0) return false;
  return got < declared * (1 - SHORTFALL_WARNING_RATIO);
}

/** The facts of one finished send. */
export function provenanceOf(input: {
  source_hint: string | null;
  chunks_declared: number;
  chunks_arrived: number;
  secrets_removed: number;
  total_chars: number;
  declared_chars: number | null;
  turn_count: number;
  declared_turns: number | null;
}): Provenance {
  const { source_kind, declared_coverage } = unpackHint(input.source_hint);
  const known_losses: KnownLoss[] = [];
  if (input.secrets_removed > 0) known_losses.push("secrets_removed");
  if (isShort(input.total_chars, input.declared_chars)) known_losses.push("chars_short_of_declared");
  if (isShort(input.turn_count, input.declared_turns)) known_losses.push("turns_short_of_declared");
  return {
    source_kind,
    declared_coverage,
    source_coverage: declared_coverage ?? "unknown",
    transport_complete: input.chunks_arrived === input.chunks_declared,
    known_losses,
  };
}

/** A stored provenance read back, or null when the import predates MC-03 or the value is not one. */
export function readProvenance(value: unknown): Provenance | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  if (typeof v.transport_complete !== "boolean" || !isCoverage(v.source_coverage)) return null;
  return {
    source_kind: isKind(v.source_kind) ? v.source_kind : null,
    declared_coverage: isCoverage(v.declared_coverage) ? v.declared_coverage : null,
    source_coverage: v.source_coverage,
    transport_complete: v.transport_complete,
    known_losses: Array.isArray(v.known_losses)
      ? v.known_losses.filter((code): code is KnownLoss => (KNOWN_LOSSES as readonly unknown[]).includes(code))
      : [],
  };
}
