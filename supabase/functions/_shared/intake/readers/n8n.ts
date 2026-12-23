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
//            One workflow is read by ./n8n-workflow.ts, which the app uses too
//   to_use   a credential to connect; an id of the author's own account,
//            database, list or sheet to replace; a value that was removed, to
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
import { readN8nWorkflow, workflowsIn } from "./n8n-workflow.ts";
import { notePlacedByBuilder, secretsRemoved, sourceEnvelope, workflowFile } from "./source-pieces.ts";

export const READER_VERSION = "1.1.0";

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
    const read = readN8nWorkflow(raw);
    pinned += read.pinned;
    unknownEdges += read.unknownEdges;
    nodes.push(
      workflowFile({
        source: SOURCE,
        sessionId: options.session_id,
        localId: mint(),
        title: read.title ?? (workflows.length === 1 ? "n8n workflow" : `n8n workflow ${i + 1}`),
        filename: workflows.length === 1 && entry !== "source.txt" ? entry : null,
        format: "json",
        workflow: read.workflow,
        text: read.text,
        secrets: secretsRemoved(read.findings, reading),
        ref: { entry, ...(read.recordId ? { record_id: read.recordId } : {}), record_index: i + 1 },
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
    const count = found.reduce((n, w) => n + (w.nodes as unknown[]).length, 0);
    return detection(0.95, `${found.length === 1 ? "a workflow" : `${found.length} workflows`} with ${count} n8n nodes and connections`);
  },

  parse(file: IntakeFile, options: ParseOptions): ReaderResult<DetectedFormat, Source, "prompt"> {
    const read = parseN8n(file, options);
    return readerResult(n8nReader, read.recognised ? READ_OUTCOME.SOURCE_ONLY : READ_OUTCOME.UNRECOGNISED, read.envelope, null, read.reading);
  },
};
