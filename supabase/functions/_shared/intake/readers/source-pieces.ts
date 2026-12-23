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
import { redactSecrets } from "../../redact/index.ts";
import { noteLoss } from "../reader.ts";
import { lossWarnings } from "../losses.ts";
import type { ReaderReading } from "../reader.ts";
import type { Completeness } from "./pieces.ts";

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === "object" && v !== null && !Array.isArray(v);

/** What a removed value is replaced with: the same marker every redaction leaves. */
export const removedMarker = (kind: string): string => `[REDACTED:${kind}]`;

/** A key whose value is a credential, read without case, hyphens or underscores. */
const SECRET_KEY = /(apikey|accesskey|secretkey|token|secret|password|passwd|bearer|authorization|privatekey|cookie|signature)$/;
/** A header or query pair whose name says its value is a credential. */
const AUTH_HEADER = /^(authorization|proxyauthorization|cookie|setcookie|xapikey|apikey|xauthtoken|xaccesstoken)$/;

const norm = (key: string): string => key.toLowerCase().replace(/[^a-z0-9]/g, "");

/** An expression that only names where a value comes from (`={{ $env.API_KEY }}`) holds no value. */
const isReference = (value: string): boolean => /^=\s*\{\{[\s\S]*\}\}\s*$/.test(value) && redactSecrets(value).findings.length === 0;

export interface Scrubbed<T> {
  value: T;
  /** Removed, by kind: `credential_value`, `authentication_header`, or a secret pattern's kind. */
  findings: Map<string, number>;
  /** Where values were removed by name: the key or header that held them, per top-level item. */
  removed: { path: string[]; name: string; kind: string }[];
}

/**
 * Removes credential values from decoded JSON. Keys, numbers, booleans and the
 * shape are kept, so the file still imports; every removed value becomes the
 * redaction marker and is counted, as is every marker the send's own
 * redaction left before the reader ran.
 */
export function scrubCredentials<T>(value: T): Scrubbed<T> {
  const findings = new Map<string, number>();
  const removed: Scrubbed<T>["removed"] = [];
  const count = (kind: string, n = 1) => findings.set(kind, (findings.get(kind) ?? 0) + n);

  const walk = (v: unknown, key: string | null, path: string[]): unknown => {
    if (typeof v === "string") {
      // Removed already, by the send's own redaction before any reader ran: still removed from this piece.
      for (const m of v.matchAll(/\[REDACTED:([a-z_]+)\]/g)) count(m[1]);
      if (key !== null && v.trim() !== "" && SECRET_KEY.test(norm(key)) && !isReference(v)) {
        count("credential_value");
        removed.push({ path, name: key, kind: "credential_value" });
        return removedMarker("credential_value");
      }
      const r = redactSecrets(v);
      for (const f of r.findings) count(f.kind, f.count);
      return r.text;
    }
    if (Array.isArray(v)) return v.map((item, i) => walk(item, null, [...path, String(i)]));
    if (isRec(v)) {
      // A header or query pair: { name: "Authorization", value: "Bearer …" }.
      const pairName = typeof v.name === "string" ? v.name : typeof v.key === "string" ? v.key : null;
      const pairIsAuth = pairName !== null && (AUTH_HEADER.test(norm(pairName)) || SECRET_KEY.test(norm(pairName)));
      const out: Rec = {};
      for (const [k, item] of Object.entries(v)) {
        if (pairIsAuth && k === "value" && typeof item === "string" && item.trim() !== "" && !isReference(item)) {
          const kind = AUTH_HEADER.test(norm(pairName as string)) ? "authentication_header" : "credential_value";
          count(kind);
          removed.push({ path, name: pairName as string, kind });
          out[k] = removedMarker(kind);
        } else out[k] = walk(item, k, [...path, k]);
      }
      return out;
    }
    return v;
  };
  return { value: walk(value, null, []) as T, findings, removed };
}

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
