/**
 * TR-07: what a File that holds a workflow says (`payload.workflow`: design/reference/tile-rule/README.md, "Stored shapes"): its nodes as
 * the file lists them, where each one goes, and what a reader connects, replaces, installs or supplies to use it. Its tile, its window
 * and its row under What you need are drawn from this and read nothing else. Everything here is text and is never followed. PURE.
 */

import { completenessOf, type Completeness } from "./completeness";
import { toolName } from "@/lib/tools/registry";

export const TO_USE_ACTIONS = ["connect", "access", "install", "supply", "replace"] as const;
export type ToUseAction = (typeof TO_USE_ACTIONS)[number];

/** One thing a reader does before the workflow is theirs, as it is stored. */
export interface ToUseInput {
  action: ToUseAction;
  what: string;
  /** The key of the node it is about. */
  where?: string;
  note?: string;
  /** The builder added or changed this row; absent, it was read from the file. */
  by?: "builder";
}
export interface ToUseRow extends ToUseInput {
  /** The number of the node it is about, as the node list counts. */
  node: number | null;
  /** The note as it is stored; `note` spells a credential's type in words. */
  storedNote?: string;
}

export interface WorkflowNodeFact {
  key: string;
  at: number;
  name: string;
  /** "Schedule Trigger". */
  type: string;
  credential: string | null;
  /** Where it goes when that is not simply the next node: "if false, stops". */
  goes: string[];
}

export interface WorkflowEdgeFact {
  from: number;
  to: number;
  label: string | null;
}

export interface WorkflowFacts {
  /** As stored: "n8n". */
  platform: string;
  /** "n8n", "Make"; the word itself when the registry does not know it. */
  platformName: string;
  nodes: WorkflowNodeFact[];
  edges: WorkflowEdgeFact[];
  toUse: ToUseRow[];
  filename: string;
  /** Bytes, when known. */
  size: number | null;
  /** The file without its secrets, for Download JSON. Null: it is kept as an upload, or not kept. */
  text: string | null;
  mediaId: string | null;
  /** It came out of a session's log, not as a file of its own. */
  inSession: boolean;
  missing: Completeness;
}

const listOf = (words: readonly string[]): string => (words.length < 2 ? (words[0] ?? "") : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`);
const nodesAt = (at: readonly number[]): string => `${at.length === 1 ? "node" : "nodes"} ${listOf(at.map(String))}`;

export const WORKFLOW_COPY = {
  workflow: "Workflow",
  nodes: (n: number) => `${n.toLocaleString("en-GB")} ${n === 1 ? "node" : "nodes"}`,
  moreNodes: (n: number) => `${n.toLocaleString("en-GB")} more ${n === 1 ? "node" : "nodes"}`,
  ifStops: (label: string) => `if ${label}, stops`,
  ifGoes: (label: string, at: readonly number[]) => `if ${label}, goes to ${nodesAt(at)}`,
  outGoes: (label: string, at: readonly number[]) => `${label} goes to ${nodesAt(at)}`,
  goes: (at: readonly number[]) => `goes to ${nodesAt(at)}`,
  uses: (credential: string) => `uses ${credential}`,
  views: { list: "Node list", graph: "Graph", description: "Description" },
  noNodes: "Its nodes are not listed.",
  noEdges: "The file does not say how its nodes connect.",
  noDescription: "No description was given.",
  graph: (nodes: number, links: number) => `A graph of ${WORKFLOW_COPY.nodes(nodes)} and ${links} ${links === 1 ? "link" : "links"}. The node list says where each one goes.`,
  toUse: "To use it",
  actions: { connect: "Connect", access: "Get access", install: "Install", supply: "Supply", replace: "Replace" } as Record<ToUseAction, string>,
  inNode: (at: number) => `In node ${at}`,
  openNode: (at: number) => `Show node ${at} in the list`,
  allFromFile: "Read from the file.",
  fromFile: "From the file",
  said: (maker: boolean) => (maker ? "You said" : "The builder said"),
  facts: "Facts",
  format: "Format",
  formatOf: (platform: string) => `${platform} workflow JSON`,
  formatFile: (platform: string) => `${platform} workflow`,
  cameBackFrom: "Came back from",
  credentials: "Credentials",
  namesKept: "Names kept, secrets removed",
  namesOnly: "Names kept, no secrets found",
  removed: (count: number, label: string, from: readonly number[]) => `${count} ${label}${count === 1 || /s$/.test(label) ? "" : "s"} removed${from.length > 0 ? ` from ${nodesAt(from)}` : ""}`,
  source: "Source",
  uploaded: "Uploaded file",
  download: "Download JSON",
  downloadFile: "Download",
} as const;

const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const said = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value.trim() : null);
const records = (value: unknown): Record<string, unknown>[] => (Array.isArray(value) ? value.filter(isRecord) : []);

/** Words a type's own spelling runs together, as they are written. */
const WRITTEN: Readonly<Record<string, string>> = { ai: "AI", api: "API", aws: "AWS", csv: "CSV", ftp: "FTP", html: "HTML", http: "HTTP", id: "ID", json: "JSON", pdf: "PDF", rss: "RSS", sql: "SQL", ssh: "SSH", url: "URL", xml: "XML" };

/** "n8n-nodes-base.scheduleTrigger" is "Schedule Trigger"; a type that is already words is left as it is. */
export function nodeTypeLabel(type: string): string {
  const last = /^@?[\w-]+(?:\/[\w-]+)?\.[\w.]+$/.test(type) ? (type.split(".").pop() as string) : type;
  if (last === type && /\s/.test(type)) return type;
  const words = last.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").split(/\s+/).filter(Boolean);
  return words.map((word) => WRITTEN[word.toLowerCase()] ?? word.charAt(0).toUpperCase() + word.slice(1)).join(" ") || type;
}

/** A credential's type as n8n spells it: "notionApi". */
const TYPE_WORD = /^[a-z][a-z0-9]*(?:[A-Z][A-Za-z0-9]*)+$/;

/** Where a node goes, in words: every branch the file names, and a jump. Nothing when it simply goes on to the next node. */
function goesOf(at: number, edges: readonly WorkflowEdgeFact[]): string[] {
  const out = edges.filter((edge) => edge.from === at);
  const byLabel = new Map<string | null, number[]>();
  for (const edge of out) byLabel.set(edge.label, [...(byLabel.get(edge.label) ?? []), edge.to]);
  const onlyNext = (to: readonly number[] | undefined) => to?.length === 1 && to[0] === at + 1;
  const lines: string[] = [];
  if (byLabel.has("true") || byLabel.has("false")) {
    for (const answer of ["true", "false"]) {
      const to = byLabel.get(answer);
      byLabel.delete(answer);
      if (!to) lines.push(WORKFLOW_COPY.ifStops(answer));
      else if (!onlyNext(to)) lines.push(WORKFLOW_COPY.ifGoes(answer, to));
    }
  }
  for (const [label, to] of byLabel) {
    if (label !== null) lines.push(WORKFLOW_COPY.outGoes(label, to));
    else if (!onlyNext(to)) lines.push(WORKFLOW_COPY.goes(to));
  }
  return lines;
}

const slug = (title: string): string => title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "workflow";

/** Null for a File that holds no workflow. `source` is the node's `source_ref`. */
export function workflowFactsOf(payload: unknown, source?: unknown): WorkflowFacts | null {
  const p = isRecord(payload) ? payload : {};
  if (!isRecord(p.workflow)) return null;
  const flow = p.workflow;
  const platform = said(flow.platform) ?? "";
  const listed = records(flow.nodes).map((node, i) => ({ key: said(node.key) ?? String(i + 1), name: said(node.name) ?? `Node ${i + 1}`, type: nodeTypeLabel(said(node.type) ?? ""), credential: said(node.credential) }));
  const numbers = new Map(listed.map((node, i) => [node.key, i + 1]));
  const edges = records(flow.edges).flatMap((edge): WorkflowEdgeFact[] => {
    const [from, to] = [numbers.get(said(edge.from) ?? ""), numbers.get(said(edge.to) ?? "")];
    return from && to ? [{ from, to, label: said(edge.label) }] : [];
  });
  const text = said(p.text);
  const title = said(p.title) ?? WORKFLOW_COPY.workflow;
  return {
    platform,
    platformName: platform ? (toolName(platform) ?? platform) : "",
    nodes: listed.map((node, i) => ({ ...node, at: i + 1, goes: goesOf(i + 1, edges) })),
    edges,
    toUse: toUseOf(flow).map((row) => ({ ...row, ...(row.note && !row.by && TYPE_WORD.test(row.note) ? { note: nodeTypeLabel(row.note) } : null), ...(row.note ? { storedNote: row.note } : null), node: row.where ? (numbers.get(row.where) ?? null) : null })),
    filename: said(p.filename) ?? (/\.\w{2,5}$/.test(title) ? title : `${slug(title)}.json`),
    size: typeof p.size === "number" && p.size >= 0 ? p.size : text ? new TextEncoder().encode(text).length : null,
    text,
    mediaId: said(p.media_id),
    inSession: isRecord(source) && typeof source.record_index === "number" && typeof source.entry !== "string",
    missing: completenessOf(p),
  };
}

/** The To use it rows as they are stored, read defensively. */
export function toUseOf(workflow: unknown): ToUseInput[] {
  return records(isRecord(workflow) ? workflow.to_use : null).flatMap((row): ToUseInput[] => {
    const what = said(row.what);
    if (!what || !(TO_USE_ACTIONS as readonly unknown[]).includes(row.action)) return [];
    const [where, note] = [said(row.where), said(row.note)];
    return [{ action: row.action as ToUseAction, what, ...(where ? { where } : null), ...(note ? { note } : null), ...(row.by === "builder" ? { by: "builder" as const } : null) }];
  });
}

/* ── the tile and the row under What you need ── */

export const WORKFLOW_TILE_NODES = 3;

const namesOf = (rows: readonly Pick<ToUseInput, "action" | "what">[], action: ToUseAction): string[] => [...new Set(rows.filter((row) => row.action === action).map((row) => row.what))];

/** "Connect Notion and Mailchimp"; past three, "Connect A, B and 2 more". The first action that has rows when nothing is connected. */
export function workflowFooterOf(facts: Pick<WorkflowFacts, "toUse">): string[] {
  const action = TO_USE_ACTIONS.find((one) => facts.toUse.some((row) => row.action === one));
  if (!action) return [];
  const names = namesOf(facts.toUse, action);
  return [`${WORKFLOW_COPY.actions[action]} ${listOf(names.length > 3 ? [...names.slice(0, 2), `${names.length - 2} more`] : names)}`];
}

/** "Database ID" and "Audience ID" are "the database and audience IDs". */
function replaceWords(names: readonly string[]): string {
  const lower = names.map((name) => (/^[A-Z][a-z]/.test(name) ? name.charAt(0).toLowerCase() + name.slice(1) : name));
  if (names.length > 1 && names.every((name) => / ID$/.test(name))) return `the ${listOf(lower.map((name) => name.replace(/ ID$/, "")))} IDs`;
  return `the ${listOf(lower)}`;
}

/** "Connect Notion and Mailchimp, then replace the database and audience IDs." Null when there is nothing to do. */
export function toUseLine(facts: Pick<WorkflowFacts, "toUse">): string | null {
  const parts = TO_USE_ACTIONS.flatMap((action): string[] => {
    const names = namesOf(facts.toUse, action);
    if (names.length === 0) return [];
    const verb = WORKFLOW_COPY.actions[action].toLowerCase();
    return [`${verb}${action === "access" ? " to" : ""} ${action === "replace" ? replaceWords(names) : action === "supply" ? replaceWords(names) : listOf(names)}`];
  });
  if (parts.length === 0) return null;
  const line = parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(", ")}, then ${parts[parts.length - 1]}`;
  return `${line.charAt(0).toUpperCase()}${line.slice(1)}.`;
}

/** "1 authentication header removed from node 4", a line for each kind. */
export function removedLines(facts: Pick<WorkflowFacts, "missing" | "toUse">, labelOf: (kind: string) => string): string[] {
  return facts.missing.secrets.map(({ kind, count }) => {
    const header = kind === "authentication_header";
    const rows = header || kind === "credential_value" ? facts.toUse.filter((row) => row.action === "supply" && row.by !== "builder" && / header$/.test(row.what) === header) : [];
    const from = rows.length === count && rows.every((row) => row.node !== null) ? [...new Set(rows.map((row) => row.node as number))] : [];
    return WORKFLOW_COPY.removed(count, labelOf(kind), from);
  });
}

/* ── the graph ── */

export interface GraphPlace {
  at: number;
  row: number;
  column: number;
}

/** Each node one row under the last that leads to it. A link back up (a loop) moves nothing. */
export function graphPlacesOf(nodes: number, edges: readonly WorkflowEdgeFact[]): GraphPlace[] {
  const row = new Array<number>(nodes + 1).fill(0);
  const seen = new Set<number>();
  const open = new Set<number>();
  const order: number[] = [];
  const back = new Set<WorkflowEdgeFact>();
  const out = (at: number) => edges.filter((edge) => edge.from === at);
  const walk = (start: number) => {
    const stack: { at: number; next: number }[] = [{ at: start, next: 0 }];
    seen.add(start);
    open.add(start);
    while (stack.length > 0) {
      const top = stack[stack.length - 1];
      const edge = out(top.at)[top.next++];
      if (!edge) {
        open.delete(top.at);
        order.unshift(top.at);
        stack.pop();
      } else if (open.has(edge.to)) back.add(edge);
      else if (!seen.has(edge.to)) {
        seen.add(edge.to);
        open.add(edge.to);
        stack.push({ at: edge.to, next: 0 });
      }
    }
  };
  const led = new Set(edges.map((edge) => edge.to));
  const all = Array.from({ length: nodes }, (_, i) => i + 1);
  for (const at of [...all.filter((one) => !led.has(one)).reverse(), ...all]) if (!seen.has(at)) walk(at);
  for (const at of order) for (const edge of out(at)) if (!back.has(edge)) row[edge.to] = Math.max(row[edge.to], row[at] + 1);
  const used = new Map<number, number>();
  return all.map((at) => {
    const column = used.get(row[at]) ?? 0;
    used.set(row[at], column + 1);
    return { at, row: row[at], column };
  });
}

/* ── what the builder writes ── */

export const TO_USE_MAX = 60;
export const TO_USE_WHAT_MAX = 200;
export const TO_USE_NOTE_MAX = 300;
export const PLATFORM_MAX = 60;

/** A made file as the builder's screen hands it over: its name, what it is, and, when it is a workflow, its platform and To use it rows. */
export interface FileInput {
  title: string;
  description: string | null;
  workflow: { platform: string; toUse: ToUseInput[] } | null;
}

/** Why it cannot be kept, or null. */
export function fileRefusal(input: FileInput): string | null {
  if (!input.title.trim() || input.title.length > 120) return "A file name is 1 to 120 characters.";
  if (!input.workflow) return null;
  if (!input.workflow.platform.trim() || input.workflow.platform.length > PLATFORM_MAX) return `A platform is 1 to ${PLATFORM_MAX} characters.`;
  if (input.workflow.toUse.length > TO_USE_MAX) return `A workflow holds ${TO_USE_MAX} rows at most.`;
  return input.workflow.toUse.some((row) => !row.what.trim() || row.what.length > TO_USE_WHAT_MAX || (row.note ?? "").length > TO_USE_NOTE_MAX) ? "A row needs what it is about." : null;
}

const same = (a: ToUseInput, b: ToUseInput): boolean => a.action === b.action && a.what === b.what.trim() && (a.where ?? "") === (b.where ?? "") && (a.note ?? "") === (b.note?.trim() ?? "");

/** The payload of a file the builder changed. A row they left as the file had it stays the file's; one they added or changed is theirs. */
export function filePayloadOf(input: FileInput, was: Record<string, unknown>): Record<string, unknown> {
  const { summary: _summary, workflow: before, ...rest } = was;
  const read = toUseOf(before);
  const description = input.description?.trim();
  return {
    ...rest,
    title: input.title.trim(),
    ...(description ? { summary: description } : null),
    ...(input.workflow
      ? {
          workflow: {
            nodes: [],
            importable: false,
            ...(isRecord(before) ? before : null),
            platform: input.workflow.platform.trim(),
            to_use: input.workflow.toUse.map((row): ToUseInput => {
              const kept = read.find((one) => same(one, row));
              const note = row.note?.trim();
              return kept ?? { action: row.action, what: row.what.trim(), ...(row.where ? { where: row.where } : null), ...(note ? { note } : null), by: "builder" };
            }),
          },
        }
      : null),
  };
}
