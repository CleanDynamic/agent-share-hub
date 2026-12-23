// =============================================================================
// buildgallery — sources that are not conversations (MC-12)
// =============================================================================
// A notebook, an n8n workflow and a ComfyUI graph are good build material and
// none of them is a session. Their readers return `source_only` with the
// pieces they filled (research 02, section 5: "enter as source material and
// propose relevant pieces"), and never a made-up conversation: no prompt is
// invented, no chronology beyond the file's own order.
//
// This module holds what those readers share:
//
//   scrubCredentials   removes credential values, tokens and authentication
//                      headers from decoded JSON, counted by kind, even where
//                      the tool says its export leaves them out. A value is
//                      removed by its key's name, by a header pair's name, and
//                      by the secret patterns every send is checked against
//   workflowFile       a File (`document`) carrying the tile rule's `workflow`
//                      shape. Sent on its own it sits on the session with
//                      "Producing step not recorded", until the builder places it
//   sourceEnvelope     the envelope for a source with no turns
//
// Every string kept is the file's own. Nothing is summarised or obeyed.
// =============================================================================

import type { ParseResult, ProposedNode, SourceRef } from "../envelope.ts";
import { noteLoss } from "../reader.ts";
import { lossWarnings } from "../losses.ts";
import type { ReaderReading } from "../reader.ts";
import type { Completeness } from "./pieces.ts";

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === "object" && v !== null && !Array.isArray(v);

export { removedMarker, scrubCredentials } from "./scrub.ts";
export type { Scrubbed } from "./scrub.ts";

/** Findings as the tile rule stores them, and as known losses. */
export function secretsRemoved(findings: Map<string, number>, reading: ReaderReading): { kind: string; count: number }[] {
  const out = [...findings].map(([kind, count]) => ({ kind, count }));
  const total = out.reduce((n, f) => n + f.count, 0);
  noteLoss(reading, "secrets_removed", total);
  return out;
}

// -----------------------------------------------------------------------------
// The workflow File
// -----------------------------------------------------------------------------

export interface WorkflowNode {
  key: string;
  name: string;
  type: string;
  /** The credential's NAME, never its value. */
  credential?: string;
}

export interface WorkflowEdge {
  from: string;
  to: string;
  label?: string;
}

export interface ToUse {
  action: "connect" | "replace" | "install" | "supply" | "access";
  what: string;
  where?: string;
  note?: string;
}

export interface Workflow {
  platform: string;
  nodes: WorkflowNode[];
  edges?: WorkflowEdge[];
  to_use: ToUse[];
  importable: boolean;
}

/** Drops repeated To use rows, keeping the first. */
export function uniqueToUse(rows: ToUse[]): ToUse[] {
  const seen = new Set<string>();
  return rows.filter((r) => {
    const k = `${r.action}\u0000${r.what}\u0000${r.where ?? ""}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/**
 * A File holding a workflow, on the session (index 0: Producing step not
 * recorded). `text` is the file with its credentials removed, for Download JSON;
 * the bytes are not kept as a media file by a reader.
 */
export function workflowFile<Source extends string>(args: {
  source: Source;
  sessionId: string;
  localId: string;
  title: string;
  filename: string | null;
  format: "json" | "png";
  workflow: Workflow;
  text: string;
  prompts?: { node: string; text: string }[];
  secrets: { kind: string; count: number }[];
  ref: Partial<SourceRef>;
}): ProposedNode<Source> {
  const payload: Record<string, unknown> = {
    title: args.title,
    format: args.format,
    workflow: args.workflow,
    text: args.text,
    order: null,
  };
  if (args.filename) payload.filename = args.filename;
  if (args.prompts && args.prompts.length > 0) payload.prompts = args.prompts;
  const completeness: Completeness = {};
  if (args.secrets.length > 0) completeness.secrets_removed = args.secrets;
  if (Object.keys(completeness).length > 0) payload.completeness = completeness;
  const ref: SourceRef<Source> = { source: args.source, session_id: args.sessionId, index: 0 };
  if (args.ref.entry) ref.entry = args.ref.entry;
  if (args.ref.record_id) ref.record_id = args.ref.record_id;
  if (typeof args.ref.record_index === "number") ref.record_index = args.ref.record_index;
  return { local_id: args.localId, type: "document", title: args.title, note: null, payload, source_ref: ref, inferred: false, inferred_reason: null };
}

/** Pieces on the session, said once: the builder places them. */
export function notePlacedByBuilder(reading: ReaderReading, count: number): void {
  if (count <= 0) return;
  reading.grouping_doubts.push(
    `${count} ${count === 1 ? "piece was" : "pieces were"} sent without the session that made ${count === 1 ? "it" : "them"}: Producing step not recorded, until you place ${count === 1 ? "it" : "them"}.`,
  );
  noteLoss(reading, "producing_step_not_recorded", count);
}

/** The envelope of a source with no turns: its pieces, and nothing made up. */
export function sourceEnvelope<Format extends string, Source extends string>(args: {
  format: Format;
  options: { session_id: string; source_hint?: string | null };
  nodes: ProposedNode<Source>[];
  text: string;
  reading: ReaderReading;
  /** RT-10: the tool the file is from, by the site's id. */
  harness?: string;
}): ParseResult<Format, Source, "prompt"> {
  const warnings = lossWarnings(args.reading);
  return {
    events: [],
    nodes: args.nodes,
    summary: {
      session_id: args.options.session_id,
      source_hint: args.options.source_hint ?? null,
      detected_format: args.format,
      detected_labels: { user: [], assistant: [] },
      turn_count: 0,
      user_turn_count: 0,
      assistant_turn_count: 0,
      event_count: 0,
      node_count: args.nodes.length,
      character_count: args.text.length,
      line_count: args.text === "" ? 0 : args.text.split("\n").length,
      proposed_title: null,
      proposed_outcome: null,
    },
    warnings,
    ...(args.harness ? { capture: { harness: args.harness, kind: "export_file" as const, format: args.format, version: null } } : {}),
  };
}
