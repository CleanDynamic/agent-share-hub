// =============================================================================
// buildgallery — the ComfyUI reader (MC-12)
// =============================================================================
// Reads a ComfyUI graph from any of the three places it is found (research 02,
// section 5):
//
//   the UI workflow JSON   `nodes` with numeric ids, `links`, widgets_values
//   the API prompt JSON    node id -> { class_type, inputs }
//   an output PNG          its `workflow` and `prompt` text chunks hold the two
//                          above, written by ComfyUI when it saved the image
//
// It is not a session: it returns `source_only` with a File carrying the tile
// rule's `workflow` shape, in the same way as an n8n workflow. The UI form is
// read for nodes and links when it is present; the API form otherwise. The two
// are different formats and one is never converted into the other.
//
// ITS PROMPTS ARE KEPT AS TEXT. A text-encode node's prompt is listed under
// `prompts`, with its node, exactly as written.
//
// TO USE IT. A model file a loader names is a file to supply, by the name the
// workflow wrote (the name alone says nothing about which file it was). A node
// whose recorded package (`properties.cnr_id`) is not ComfyUI's own is a
// package to install.
//
// SECRETS. API nodes can carry keys; every value is checked and removed the
// way n8n's are. A PNG is read from its bytes when the bundle holds them, and
// otherwise from its text, where the chunks' JSON survives even when their
// lengths do not. A compressed chunk is counted, not read.
// =============================================================================

import type { ParseOptions } from "../envelope.ts";
import { mainEntry } from "../bundle.ts";
import { createLocalIdMinter } from "../local-id.ts";
import { bundleOf, detection, emptyReading, noteLoss, READ_OUTCOME, readerResult } from "../reader.ts";
import type { Detection, IntakeFile, IntakeReader, ReaderResult, SchemaProvenance } from "../reader.ts";
import { notePlacedByBuilder, scrubCredentials, secretsRemoved, sourceEnvelope, uniqueToUse, workflowFile } from "./source-pieces.ts";
import type { ToUse, WorkflowEdge, WorkflowNode } from "./source-pieces.ts";

export const READER_VERSION = "1.0.0";

const SOURCE = "comfyui";
type Source = typeof SOURCE;
type DetectedFormat = "comfyui_workflow" | "comfyui_api_prompt" | "comfyui_png";

export const SCHEMA_PROVENANCE: SchemaProvenance[] = [
  {
    format: "comfyui_workflow",
    source: "ComfyUI's workflow JSON: nodes with id, type, widgets_values and properties, and links as arrays or objects (docs.comfy.org/specs/workflow_json; research 02, section 5)",
    identifier: null,
    read_on: "2026-12-19",
  },
  {
    format: "comfyui_api_prompt",
    source: "ComfyUI's API-format prompt: node id to class_type and inputs, an input [node id, slot] being a link (docs.comfy.org workflow API format)",
    identifier: null,
    read_on: "2026-12-19",
  },
  {
    format: "comfyui_png",
    source: "The tEXt and iTXt chunks keyed `workflow` and `prompt` that ComfyUI's SaveImage writes into an output PNG (PNG specification, ISO/IEC 15948, sections 11.3.4)",
    identifier: null,
    read_on: "2026-12-19",
  },
];

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown): string | null => (typeof v === "string" && v !== "" ? v : null);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

const isUiWorkflow = (v: unknown): v is Rec =>
  isRec(v) && Array.isArray(v.nodes) && Array.isArray(v.links) && v.nodes.some((n) => isRec(n) && typeof n.type === "string" && (typeof n.id === "number" || typeof n.id === "string") && ("widgets_values" in n || "inputs" in n || "outputs" in n));

const isApiPrompt = (v: unknown): v is Rec => {
  if (!isRec(v)) return false;
  const values = Object.values(v);
  return values.length > 0 && values.every((n) => isRec(n) && typeof n.class_type === "string" && isRec(n.inputs));
};

const parse = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};

// -----------------------------------------------------------------------------
// The PNG
// -----------------------------------------------------------------------------

const SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const latin1 = new TextDecoder("latin1");
const utf8 = new TextDecoder("utf-8", { fatal: false });

const isPngBytes = (b: Uint8Array): boolean => b.length >= 8 && SIGNATURE.every((x, i) => b[i] === x);
/** A PNG that went through UTF-8 as text: the first byte becomes U+FFFD (or stays \x89 when read as latin1). */
const isPngText = (t: string): boolean => /^(\uFFFD|\u0089)PNG\r?\n/.test(t);

export interface PngText {
  chunks: Map<string, string>;
  compressed: number;
}

/** The text chunks of a PNG's bytes. iTXt is UTF-8; tEXt is Latin-1; zTXt and compressed iTXt are counted. */
export function pngTextChunks(bytes: Uint8Array): PngText {
  const chunks = new Map<string, string>();
  let compressed = 0;
  let at = 8;
  while (at + 12 <= bytes.length) {
    const length = ((bytes[at] << 24) | (bytes[at + 1] << 16) | (bytes[at + 2] << 8) | bytes[at + 3]) >>> 0;
    const type = latin1.decode(bytes.subarray(at + 4, at + 8));
    const start = at + 8;
    const end = start + length;
    if (end + 4 > bytes.length) break;
    const data = bytes.subarray(start, end);
    if (type === "tEXt") {
      const z = data.indexOf(0);
      if (z > 0) chunks.set(latin1.decode(data.subarray(0, z)), latin1.decode(data.subarray(z + 1)));
    } else if (type === "iTXt") {
      const z = data.indexOf(0);
      if (z > 0) {
        const keyword = latin1.decode(data.subarray(0, z));
        const flag = data[z + 1];
        // keyword \0 flag method language \0 translated keyword \0 text
        const lang = data.indexOf(0, z + 3);
        const translated = lang >= 0 ? data.indexOf(0, lang + 1) : -1;
        if (flag !== 0) compressed += 1;
        else if (translated >= 0) chunks.set(keyword, utf8.decode(data.subarray(translated + 1)));
      }
    } else if (type === "zTXt") compressed += 1;
    if (type === "IEND") break;
    at = end + 4;
  }
  return { chunks, compressed };
}

/** The JSON object that opens at `start`, by balancing braces outside strings; null when it never closes. */
function balancedJson(text: string, start: number): string | null {
  let depth = 0;
  let inString = false;
  for (let i = start; i < text.length; i += 1) {
    const c = text[i];
    if (inString) {
      if (c === "\\") i += 1;
      else if (c === '"') inString = false;
    } else if (c === '"') inString = true;
    else if (c === "{") depth += 1;
    else if (c === "}") {
      depth -= 1;
      if (depth === 0) return text.slice(start, i + 1);
    }
  }
  return null;
}

/** The chunks from a PNG's text when its bytes are not available: keyword, NUL, then the JSON. */
export function pngTextChunksFromText(text: string): PngText {
  const chunks = new Map<string, string>();
  // deno-lint-ignore no-control-regex
  // eslint-disable-next-line no-control-regex
  for (const m of text.matchAll(/(?:tEXt|iTXt)(workflow|prompt)\u0000/g)) {
    const open = text.indexOf("{", (m.index ?? 0) + m[0].length);
    if (open < 0 || open - ((m.index ?? 0) + m[0].length) > 8) continue;
    const json = balancedJson(text, open);
    if (json && !chunks.has(m[1])) chunks.set(m[1], json);
  }
  // deno-lint-ignore no-control-regex
  // eslint-disable-next-line no-control-regex
  return { chunks, compressed: (text.match(/zTXt(workflow|prompt)\u0000/g) ?? []).length };
}

// -----------------------------------------------------------------------------
// Reading a graph
// -----------------------------------------------------------------------------

const MODEL_FILE = /\.(safetensors|ckpt|pt|pth|bin|gguf|sft|onnx)$/i;
const isPromptNode = (type: string): boolean => /TextEncode|Prompt/i.test(type);

interface Found {
  format: DetectedFormat;
  ui: Rec | null;
  api: Rec | null;
  compressed: number;
}

function find(file: IntakeFile): Found | null {
  const entry = file.bundle ? mainEntry(file.bundle) : null;
  if (entry && isPngBytes(entry.bytes)) {
    const { chunks, compressed } = pngTextChunks(entry.bytes);
    return fromChunks(chunks, compressed);
  }
  if (isPngText(file.text)) {
    const { chunks, compressed } = pngTextChunksFromText(file.text);
    return fromChunks(chunks, compressed);
  }
  const t = file.text.trimStart();
  if (!t.startsWith("{")) return null;
  const root = parse(file.text);
  if (isUiWorkflow(root)) return { format: "comfyui_workflow", ui: root, api: null, compressed: 0 };
  if (isApiPrompt(root)) return { format: "comfyui_api_prompt", ui: null, api: root, compressed: 0 };
  return null;
}

function fromChunks(chunks: Map<string, string>, compressed: number): Found | null {
  const ui = chunks.has("workflow") ? parse(chunks.get("workflow") as string) : null;
  const api = chunks.has("prompt") ? parse(chunks.get("prompt") as string) : null;
  const okUi = isUiWorkflow(ui) ? ui : null;
  const okApi = isApiPrompt(api) ? api : null;
  if (!okUi && !okApi && compressed === 0) return null;
  return { format: "comfyui_png", ui: okUi, api: okApi, compressed };
}

/** A UI link, from its array or object form. */
function linkOf(l: unknown): WorkflowEdge | null {
  if (Array.isArray(l) && l.length >= 6) return { from: String(l[1]), to: String(l[3]), ...(typeof l[5] === "string" ? { label: l[5] } : {}) };
  if (isRec(l) && l.origin_id !== undefined && l.target_id !== undefined) return { from: String(l.origin_id), to: String(l.target_id), ...(typeof l.type === "string" ? { label: l.type } : {}) };
  return null;
}

function readUi(ui: Rec) {
  const nodes: WorkflowNode[] = [];
  const prompts: { node: string; text: string }[] = [];
  const toUse: ToUse[] = [];
  for (const n of arr(ui.nodes)) {
    if (!isRec(n)) continue;
    const key = String(n.id);
    const type = str(n.type) ?? "unknown";
    nodes.push({ key, name: str(n.title) ?? type, type });
    const values = arr(n.widgets_values);
    if (isPromptNode(type)) {
      const text = values.find((v): v is string => typeof v === "string" && v.trim() !== "");
      if (text !== undefined) prompts.push({ node: key, text });
    }
    for (const v of values) if (typeof v === "string" && MODEL_FILE.test(v)) toUse.push({ action: "supply", what: v, where: key, note: "Model file named in the workflow" });
    const props = isRec(n.properties) ? n.properties : {};
    const pkg = str(props.cnr_id) ?? str(props.aux_id);
    if (pkg && pkg !== "comfy-core") toUse.push({ action: "install", what: pkg, where: key, ...(str(props.ver) ? { note: `version ${props.ver}` } : {}) });
  }
  const edges = arr(ui.links).map(linkOf).filter((e): e is WorkflowEdge => e !== null);
  return { nodes, edges, prompts, toUse };
}

function readApi(api: Rec) {
  const nodes: WorkflowNode[] = [];
  const edges: WorkflowEdge[] = [];
  const prompts: { node: string; text: string }[] = [];
  const toUse: ToUse[] = [];
  for (const [key, n] of Object.entries(api)) {
    if (!isRec(n)) continue;
    const type = str(n.class_type) ?? "unknown";
    const meta = isRec(n._meta) ? n._meta : {};
    nodes.push({ key, name: str(meta.title) ?? type, type });
    const inputs = isRec(n.inputs) ? n.inputs : {};
    for (const [name, v] of Object.entries(inputs)) {
      if (Array.isArray(v) && v.length === 2 && (typeof v[0] === "string" || typeof v[0] === "number") && typeof v[1] === "number") {
        edges.push({ from: String(v[0]), to: key, label: name });
      } else if (typeof v === "string") {
        if (isPromptNode(type) && /^(text|text_g|text_l|prompt)$/.test(name) && v.trim() !== "") prompts.push({ node: key, text: v });
        if (MODEL_FILE.test(v)) toUse.push({ action: "supply", what: v, where: key, note: "Model file named in the workflow" });
      }
    }
  }
  return { nodes, edges, prompts, toUse };
}

export function parseComfyUi(file: IntakeFile, options: ParseOptions) {
  const bundle = bundleOf(file);
  const entry = bundle.selected[0] ?? "workflow.json";
  const reading = emptyReading();
  const found = find(file);
  if (!found || (!found.ui && !found.api)) {
    if (found) noteLoss(reading, "compressed_chunk_not_read", found.compressed);
    return { envelope: sourceEnvelope<DetectedFormat, Source>({ format: found?.format ?? "comfyui_workflow", options, nodes: [], text: file.text, reading }), reading, recognised: false };
  }
  const ui = found.ui ? scrubCredentials(found.ui) : null;
  const api = found.api ? scrubCredentials(found.api) : null;
  const read = ui ? readUi(ui.value) : readApi((api as { value: Rec }).value);
  // The prompts of the API form, when the UI form held none (a PNG carries both).
  const prompts = read.prompts.length > 0 || !api ? read.prompts : readApi(api.value).prompts;
  const findings = new Map<string, number>();
  for (const s of [ui, api]) if (s) for (const [k, n] of s.findings) findings.set(k, (findings.get(k) ?? 0) + n);
  for (const s of [ui, api]) {
    if (!s) continue;
    for (const r of s.removed) {
      const where = ui === s ? (r.path[0] === "nodes" ? String((arr(s.value.nodes)[Number(r.path[1])] as Rec | undefined)?.id ?? "") : "") : r.path[0];
      read.toUse.push({ action: "supply", what: r.name, ...(where ? { where } : {}), note: "Removed on import" });
    }
  }
  const named = entry !== "source.txt" ? entry : null;
  const title = named ? named.split("/").pop()!.replace(/\.(json|png)$/i, "") : "ComfyUI workflow";
  const node = workflowFile({
    source: SOURCE,
    sessionId: options.session_id,
    localId: createLocalIdMinter()(),
    title,
    filename: named,
    format: found.format === "comfyui_png" ? "png" : "json",
    workflow: { platform: "comfyui", nodes: read.nodes, edges: read.edges, to_use: uniqueToUse(read.toUse), importable: ui !== null },
    text: JSON.stringify(ui ? ui.value : (api as { value: Rec }).value, null, 2),
    prompts,
    secrets: secretsRemoved(findings, reading),
    ref: { entry },
  });

  noteLoss(reading, "compressed_chunk_not_read", found.compressed);
  const form = ui && api ? "the workflow and prompt chunks" : ui ? "the workflow (UI) form" : "the API prompt form";
  reading.recognition.push(`ComfyUI ${found.format === "comfyui_png" ? "PNG" : "JSON"}: ${read.nodes.length} nodes and ${read.edges.length} links, read from ${form}${prompts.length > 0 ? `; ${prompts.length} ${prompts.length === 1 ? "prompt" : "prompts"} kept as text` : ""}.`);
  if (!ui) reading.recognition.push("Only the API form was present; it is not converted into the editor's form, so the file is not marked importable.");
  reading.recognition.push("Not a session: no prompt was asked of anyone, and none is made up.");
  notePlacedByBuilder(reading, 1);
  return { envelope: sourceEnvelope<DetectedFormat, Source>({ format: found.format, options, nodes: [node], text: found.format === "comfyui_png" ? "" : file.text, reading }), reading, recognised: true };
}

export const comfyUiReader: IntakeReader<DetectedFormat, Source, "prompt"> = {
  id: SOURCE,
  label: "ComfyUI workflow",
  version: READER_VERSION,
  provenance: SCHEMA_PROVENANCE,

  detect(file: IntakeFile): Detection {
    const found = find(file);
    if (!found) return detection(0, "No ComfyUI nodes, prompt or PNG chunks.");
    if (found.format === "comfyui_png") {
      const parts = [found.ui ? "workflow" : null, found.api ? "prompt" : null].filter(Boolean).join(" and ");
      return detection(parts ? 0.95 : 0.6, parts ? `a PNG carrying ${parts} text chunks` : "a PNG with compressed text chunks");
    }
    return found.format === "comfyui_workflow"
      ? detection(0.9, `${arr(found.ui?.nodes).length} nodes with widgets_values and a links list`)
      : detection(0.9, `${Object.keys(found.api ?? {}).length} nodes carrying class_type and inputs`);
  },

  parse(file: IntakeFile, options: ParseOptions): ReaderResult<DetectedFormat, Source, "prompt"> {
    const read = parseComfyUi(file, options);
    return readerResult(comfyUiReader, read.recognised ? READ_OUTCOME.SOURCE_ONLY : READ_OUTCOME.UNRECOGNISED, read.envelope, null, read.reading);
  },
};
