/**
 * TR-07 Part 1: a workflow file the builder adds by hand, read before it is stored. n8n's export is read by the same function an import
 * uses (`_shared/intake/readers/n8n-workflow.ts`); Make, Zapier and ComfyUI follow the same shape later. What is stored is the file
 * without its credentials' values, tokens, authentication headers and pinned data. Nothing in it is followed. PURE.
 */

import { readN8nWorkflow, workflowsIn } from "../../../supabase/functions/_shared/intake/readers/n8n-workflow.ts";
import type { Workflow } from "../../../supabase/functions/_shared/intake/readers/source-pieces.ts";

export interface ReadWorkflow {
  /** The workflow's own name, when it has one. */
  title: string | null;
  workflow: Workflow;
  /** The file without its secrets. */
  text: string;
  secretsRemoved: { kind: string; count: number }[];
}

/** Null when the text is no workflow this reads, or holds several: one File is one workflow. */
export function readWorkflow(text: string): ReadWorkflow | null {
  const found = workflowsIn(text);
  if (found.length !== 1) return null;
  const read = readN8nWorkflow(found[0]);
  return { title: read.title, workflow: read.workflow, text: read.text, secretsRemoved: [...read.findings].map(([kind, count]) => ({ kind, count })) };
}

/** A JSON file larger than this is stored as any file is, unread. */
const READ_MAX = 5 * 1024 * 1024;

/** The same for an uploaded file: the read workflow, and the file to store in its place. */
export async function workflowUpload(file: File): Promise<(ReadWorkflow & { file: File }) | null> {
  if (!/\.json$/i.test(file.name) || file.size > READ_MAX) return null;
  const read = readWorkflow(await file.text());
  return read && { ...read, file: new File([read.text], file.name, { type: file.type || "application/json" }) };
}
