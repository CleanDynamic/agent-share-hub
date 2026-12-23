// =============================================================================
// One n8n workflow, read from its JSON (MC-12, TR-07)
// =============================================================================
// The pure half of the n8n reader (./n8n.ts), on its own so the app reads a
// workflow file the builder adds by hand the same way (src/lib/build/
// workflowFile.ts). See ./n8n.ts for the format and what is never carried.
//
// TO USE IT. A credential is one row to connect, at the first node that uses
// it. An id that names the author's own account, database, list or sheet is a
// row to replace (ownIds). A value that was removed is a row to supply.
//
// PURE. No I/O.
// =============================================================================

import { scrubCredentials } from "./scrub.ts";
import type { ToUse, Workflow, WorkflowEdge, WorkflowNode } from "./source-pieces.ts";

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown): string | null => (typeof v === "string" && v !== "" ? v : null);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

const isN8nType = (t: unknown): boolean => typeof t === "string" && /(^|\.)n8n-nodes-|^@n8n\//.test(t);

const isWorkflow = (v: unknown): v is Rec =>
  isRec(v) && Array.isArray(v.nodes) && isRec(v.connections) && v.nodes.some((n) => isRec(n) && isN8nType(n.type));

export function workflowsIn(text: string): Rec[] {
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
          // A Filter has one output, for what it lets through: what it does not, stops there.
          else if (/\.filter$/.test(typeOfName.get(fromName) ?? "")) edge.label = "true";
          else if (list.length > 1) edge.label = `output ${outputIndex + 1}`;
          edges.push(edge);
        }
      });
    }
  }
  return { edges, unknown };
}

/** What an id can name that belongs to whoever made the workflow. */
const OWNED = "account|audience|base|board|bucket|calendar|channel|chat|collection|customer|database|document|drive|file|folder|form|group|guild|index|list|organization|page|project|property|repository|sheet|site|space|spreadsheet|store|table|team|view|workspace";
const OWNED_ID = new RegExp(`(?:${OWNED})ids?$`);
const OWNED_NAME = new RegExp(`(?:${OWNED})(?:ids?|name|url)?$`);
/** The words that hold an id on their own, as Mailchimp's `list` does. */
const OWNED_ALONE = new RegExp(`^(?:${OWNED})$`);
const ID_LIKE = /^(?=.*\d)[A-Za-z0-9_-]{6,}$/;
const isExpression = (value: string): boolean => value.trimStart().startsWith("=");

/** "databaseId" is "Database ID", "audience_id" is "Audience ID", "sheetName" is "Sheet name". */
function labelOfKey(key: string): string {
  const words = key.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").trim().toLowerCase().split(/\s+/);
  const text = words.map((w) => (w === "id" ? "ID" : w === "ids" ? "IDs" : w === "url" ? "URL" : w)).join(" ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** The parameters of a node that hold an id of the author's own account, database, list or sheet, by the key that holds it. */
function ownIds(parameters: unknown): string[] {
  const found: string[] = [];
  const add = (key: string) => {
    const label = labelOfKey(key);
    if (!found.includes(label)) found.push(label);
  };
  const walk = (v: unknown, key: string | null): void => {
    if (Array.isArray(v)) return v.forEach((item) => walk(item, null));
    if (isRec(v)) {
      // n8n's own picker: { __rl: true, value: "1f0c…", mode: "list" }.
      if (v.__rl === true) {
        const value = typeof v.value === "number" ? String(v.value) : str(v.value);
        if (key && value && !isExpression(value) && OWNED_NAME.test(key.toLowerCase().replace(/[^a-z]/g, ""))) add(key);
        return;
      }
      for (const [k, item] of Object.entries(v)) walk(item, k);
      return;
    }
    if (key === null) return;
    const value = typeof v === "number" ? String(v) : typeof v === "string" ? v.trim() : "";
    if (!value || isExpression(value) || value.startsWith("[REDACTED:")) return;
    const k = key.toLowerCase().replace(/[^a-z]/g, "");
    if (OWNED_ID.test(k) || (OWNED_ALONE.test(k) && ID_LIKE.test(value))) add(key);
  };
  walk(parameters, null);
  return found;
}

/** Drops repeated To use it rows, keeping the first. A credential is connected once, however many nodes use it. */
function uniqueRows(rows: ToUse[]): ToUse[] {
  const seen = new Set<string>();
  return rows.filter((r) => {
    const k = `${r.action}\u0000${r.what}\u0000${r.action === "connect" ? (r.note ?? "") : (r.where ?? "")}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

export interface N8nWorkflow {
  title: string | null;
  recordId: string | null;
  workflow: Workflow;
  /** The file with its credentials, their ids and its pinned data out, for Download JSON. */
  text: string;
  /** Removed, by kind. */
  findings: Map<string, number>;
  pinned: number;
  unknownEdges: number;
}

/** One workflow of an export: its nodes and edges as written, what it takes to use it, and the file without its secrets. */
export function readN8nWorkflow(raw: Record<string, unknown>): N8nWorkflow {
  const copy: Rec = { ...raw };
  const pinned = isRec(copy.pinData) ? Object.keys(copy.pinData).length : 0;
  delete copy.pinData;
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
  const nodes: WorkflowNode[] = [];
  const connect: ToUse[] = [];
  const replace: ToUse[] = [];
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
      connect.push({ action: "connect", what: credName ?? credType, where: key, note: credType });
    }
    for (const what of ownIds(n.parameters)) replace.push({ action: "replace", what, where: key });
    nodes.push(node);
  });
  const supply = scrubbed.removed.map((r): ToUse => {
    // path: ["nodes", "<index>", "parameters", …]
    const at = r.path[0] === "nodes" ? Number(r.path[1]) : NaN;
    const n = Number.isInteger(at) ? arr(clean.nodes)[at] : null;
    const key = isRec(n) ? (str(n.id) ?? str(n.name) ?? undefined) : undefined;
    return { action: "supply", what: r.kind === "authentication_header" ? `${r.name} header` : r.name, ...(key ? { where: key } : {}), note: "Removed on import" };
  });
  const { edges, unknown } = edgesOf(isRec(clean.connections) ? clean.connections : {}, keyOfName, typeOfName);
  return {
    title: str(clean.name),
    recordId: str(clean.id),
    workflow: { platform: "n8n", nodes, edges, to_use: uniqueRows([...connect, ...replace, ...supply]), importable: true },
    text: JSON.stringify(clean, null, 2),
    findings: scrubbed.findings,
    pinned,
    unknownEdges: unknown,
  };
}
