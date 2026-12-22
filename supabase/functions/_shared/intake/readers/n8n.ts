// =============================================================================
// buildgallery — the n8n workflow reader (MC-12)
// =============================================================================
// Reads an n8n workflow as the editor exports it (workflow menu, Download), as
// the CLI exports several (an array), or as copied from the canvas. Research
// 02, section 5. It is not a session: it returns `source_only` with one File
// per workflow, carrying the tile rule's `workflow` shape:
//
//   nodes    every node, in the order the file lists them, so a branch stays
//            in the list as written: key (the node's id, else its name), name,
//            type, and its credential's NAME
//   edges    read from `connections` exactly as written. An If node's two
//            outputs are "true" and "false", as n8n names them; another node
//            with several outputs labels each "output n"; a connection that
//            is not `main` carries its own type ("ai_languageModel")
//   to_use   a credential to connect, per node; a value that was removed, to
//            supply
//
// SECRETS. Credential values, tokens and authentication headers are removed
// and counted even though n8n says its export leaves credentials out: a token
// typed into a parameter, or an Authorization header on an HTTP node, is in
// the file all the same. A credential's id is dropped; its name is kept.
// Pinned data is execution data and is never carried.
//
// Sent on its own, the File sits on the session with "Producing step not
// recorded" until the builder places it. No authoring prompt is invented, and
// no execution history is read from a workflow file.
// =============================================================================

import type { ParseOptions, ProposedNode } from "../envelope.ts";
import { createLocalIdMinter } from "../local-id.ts";
import { bundleOf, detection, emptyReading, noteLoss, READ_OUTCOME, readerResult } from "../reader.ts";
import type { Detection, IntakeFile, IntakeReader, ReaderResult, SchemaProvenance } from "../reader.ts";
import { notePlacedByBuilder, scrubCredentials, secretsRemoved, sourceEnvelope, uniqueToUse, workflowFile } from "./source-pieces.ts";
import type { ToUse, WorkflowEdge, WorkflowNode } from "./source-pieces.ts";

export const READER_VERSION = "1.0.0";

const SOURCE = "n8n";
type Source = typeof SOURCE;
type DetectedFormat = "n8n_workflow";

export const SCHEMA_PROVENANCE: SchemaProvenance[] = [
  {
    format: "n8n_workflow",
    source: "n8n's workflow export JSON (Download from the workflow menu, or `n8n export:workflow`): name, nodes with id, name, type, parameters and credentials, and connections keyed by node name (research 02, section 5; docs.n8n.io export and import)",
    identifier: null,
    read_on: "2026-12-19",
  },
];

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown): string | null => (typeof v === "string" && v !== "" ? v : null);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

const isN8nType = (t: unknown): boolean => typeof t === "string" && /(^|\.)n8n-nodes-|^@n8n\//.test(t);

const isWorkflow = (v: unknown): v is Rec =>
  isRec(v) && Array.isArray(v.nodes) && isRec(v.connections) && v.nodes.some((n) => isRec(n) && isN8nType(n.type));

function workflowsIn(text: string): Rec[] {
  const t = text.trimStart();
  if (!t.startsWith("{") && !t.startsWith("[")) return [];
  try {
    const root = JSON.parse(text);
    return (Array.isArray(root) ? root : [root]).filter(isWorkflow);
  } catch {
    return [];
  }
}

/** Edges from `connections`, as written: source node name -> connection type -> output index -> targets. */
function edgesOf(connections: Rec, keyOfName: Map<string, string>, typeOfName: Map<string, string>): { edges: WorkflowEdge[]; unknown: number } {
  const edges: WorkflowEdge[] = [];
  let unknown = 0;
  for (const [fromName, byType] of Object.entries(connections)) {
    const from = keyOfName.get(fromName);
    if (!from || !isRec(byType)) {
      unknown += 1;
      continue;
    }
    for (const [connType, outputs] of Object.entries(byType)) {
      const list = arr(outputs);
      list.forEach((targets, outputIndex) => {
        for (const target of arr(targets)) {
          if (!isRec(target)) continue;
          const to = keyOfName.get(str(target.node) ?? "");
          if (!to) {
            unknown += 1;
            continue;
          }
          const edge: WorkflowEdge = { from, to };
          if (connType !== "main") edge.label = connType;
          else if (/\.if$/.test(typeOfName.get(fromName) ?? "") && list.length === 2) edge.label = outputIndex === 0 ? "true" : "false";
          else if (list.length > 1) edge.label = `output ${outputIndex + 1}`;
          edges.push(edge);
        }
      });
    }
  }
  return { edges, unknown };
}

export function parseN8n(file: IntakeFile, options: ParseOptions) {
  const bundle = bundleOf(file);
  const entry = bundle.selected[0] ?? "workflow.json";
  const reading = emptyReading();
  const workflows = workflowsIn(file.text);
  const mint = createLocalIdMinter();
  const nodes: ProposedNode<Source>[] = [];
  let pinned = 0;
  let unknownEdges = 0;

  workflows.forEach((raw, i) => {
    const copy: Rec = { ...raw };
    if (copy.pinData !== undefined) {
      if (isRec(copy.pinData) && Object.keys(copy.pinData).length > 0) pinned += Object.keys(copy.pinData).length;
      delete copy.pinData;
    }
    // A credential's id is n8n's own handle; its name is what a reader connects.
    copy.nodes = arr(copy.nodes).map((n) => {
      if (!isRec(n) || !isRec(n.credentials)) return n;
      const credentials: Rec = {};
      for (const [type, c] of Object.entries(n.credentials)) credentials[type] = isRec(c) ? { name: c.name ?? null } : c;
      return { ...n, credentials };
    });
    const scrubbed = scrubCredentials(copy);
    const clean = scrubbed.value;

    const keyOfName = new Map<string, string>();
    const typeOfName = new Map<string, string>();
    const wnodes: WorkflowNode[] = [];
    const toUse: ToUse[] = [];
    arr(clean.nodes).forEach((n, j) => {
      if (!isRec(n)) return;
      const name = str(n.name) ?? `Node ${j + 1}`;
      const key = str(n.id) ?? name;
      const type = str(n.type) ?? "unknown";
      keyOfName.set(name, key);
      typeOfName.set(name, type);
      const node: WorkflowNode = { key, name, type };
      const creds = isRec(n.credentials) ? Object.entries(n.credentials) : [];
      for (const [credType, c] of creds) {
        const credName = isRec(c) ? str(c.name) : null;
        if (!node.credential && credName) node.credential = credName;
        toUse.push({ action: "connect", what: credName ?? credType, where: key, note: credType });
      }
      wnodes.push(node);
    });
    for (const r of scrubbed.removed) {
      // path: ["nodes", "<index>", "parameters", …]
      const at = r.path[0] === "nodes" ? Number(r.path[1]) : NaN;
      const n = Number.isInteger(at) ? arr(clean.nodes)[at] : null;
      const key = isRec(n) ? (str(n.id) ?? str(n.name) ?? undefined) : undefined;
      toUse.push({ action: "supply", what: r.kind === "authentication_header" ? `${r.name} header` : r.name, ...(key ? { where: key } : {}), note: "Removed on import" });
    }
    const { edges, unknown } = edgesOf(isRec(clean.connections) ? clean.connections : {}, keyOfName, typeOfName);
    unknownEdges += unknown;
    const title = str(clean.name) ?? (workflows.length === 1 ? "n8n workflow" : `n8n workflow ${i + 1}`);
    nodes.push(
      workflowFile({
        source: SOURCE,
        sessionId: options.session_id,
        localId: mint(),
        title,
        filename: workflows.length === 1 && entry !== "source.txt" ? entry : null,
        format: "json",
        workflow: { platform: "n8n", nodes: wnodes, edges, to_use: uniqueToUse(toUse), importable: true },
        text: JSON.stringify(clean, null, 2),
        secrets: secretsRemoved(scrubbed.findings, reading),
        ref: { entry, ...(str(clean.id) ? { record_id: str(clean.id) as string } : {}), record_index: i + 1 },
      }),
    );
  });

  noteLoss(reading, "pinned_data_not_carried", pinned);
  noteLoss(reading, "connection_to_unknown_node", unknownEdges);
  if (workflows.length > 0) {
    const nodeCount = nodes.reduce((n, d) => n + ((d.payload.workflow as { nodes: unknown[] }).nodes.length), 0);
    reading.recognition.push(`n8n workflow export: ${workflows.length} ${workflows.length === 1 ? "workflow" : "workflows"}, ${nodeCount} nodes, edges read from connections as written.`);
    reading.recognition.push("Not a session: no prompt was asked of anyone, and none is made up.");
    notePlacedByBuilder(reading, nodes.length);
  }
  return { envelope: sourceEnvelope<DetectedFormat, Source>({ format: "n8n_workflow", options, nodes, text: file.text, reading, harness: "n8n" }), reading, recognised: workflows.length > 0 };
}

export const n8nReader: IntakeReader<DetectedFormat, Source, "prompt"> = {
  id: SOURCE,
  label: "n8n workflow",
  version: READER_VERSION,
  provenance: SCHEMA_PROVENANCE,

  detect(file: IntakeFile): Detection {
    const found = workflowsIn(file.text);
    if (found.length === 0) return detection(0, "No nodes with n8n node types and connections.");
    const count = found.reduce((n, w) => n + arr(w.nodes).length, 0);
    return detection(0.95, `${found.length === 1 ? "a workflow" : `${found.length} workflows`} with ${count} n8n nodes and connections`);
  },

  parse(file: IntakeFile, options: ParseOptions): ReaderResult<DetectedFormat, Source, "prompt"> {
    const read = parseN8n(file, options);
    return readerResult(n8nReader, read.recognised ? READ_OUTCOME.SOURCE_ONLY : READ_OUTCOME.UNRECOGNISED, read.envelope, null, read.reading);
  },
};
