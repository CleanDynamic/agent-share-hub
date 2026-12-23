// CL-10 Part 5: what an imported file says about how something was made, read from its text.
//
// PURE, AND READS ONLY TEXT. Nothing here is run, installed, fetched or unpickled: a file is parsed as JSON or as lines, and one
// that does not parse says nothing. A dependency is a name written in a file, never proof a step used it. A node that is turned
// off was not used. A notebook's kernel and a config's fields say nothing about whether anything ran.

export interface FileFacts {
  /** Packages the file names, as written. */
  dependencies: string[];
  /** A workflow loads an adapter and what it makes reaches an output. */
  loadsAdapter: boolean;
  /** The model a config or a model card names as its base, as written. */
  baseModel: string | null;
}

type Raw = Record<string, unknown>;
const isRecord = (value: unknown): value is Raw => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const text = (value: unknown): string => (typeof value === "string" ? value.trim() : "");

export const ML_FILE_MAX = 5_000_000;
export const DEPENDENCIES_MAX = 60;

const NONE: FileFacts = { dependencies: [], loadsAdapter: false, baseModel: null };

function json(source: string): Raw | null {
  try {
    const value: unknown = JSON.parse(source);
    return isRecord(value) ? value : null;
  } catch {
    return null;
  }
}

const once = (names: string[]): string[] => [...new Set(names.filter(Boolean))].slice(0, DEPENDENCIES_MAX);

/** `requirements.txt`: one package on each line; options, comments, links and paths are not packages. */
function requirements(source: string): string[] {
  return once(source.split(/\r?\n/).map((line) => /^\s*([A-Za-z0-9][A-Za-z0-9._-]*)\s*(?:\[[^\]]*\])?\s*(?:[=<>!~;#]|$)/.exec(line)?.[1] ?? ""));
}

function packages(source: string): string[] {
  const read = json(source);
  return read ? once(["dependencies", "devDependencies"].flatMap((key) => (isRecord(read[key]) ? Object.keys(read[key] as Raw) : []))) : [];
}

/* ── ComfyUI ── */

const LOADS_ADAPTER = /lora.*load|load.*lora/i;
const SAVES = /save|preview|output/i;
/** `mode` 2 is a muted node and 4 a bypassed one: neither runs. */
const TURNED_OFF: readonly unknown[] = [2, 4];

/** A loader that is on, and leads through nodes that are on to one that saves or shows a result. */
function reachesOutput(types: ReadonlyMap<string, string>, edges: readonly [string, string][]): boolean {
  const seen = new Set([...types].filter(([, type]) => LOADS_ADAPTER.test(type)).map(([id]) => id));
  for (const from of seen) for (const [a, b] of edges) if (a === from && types.has(b)) seen.add(b);
  return [...seen].some((id) => SAVES.test(types.get(id) ?? "") && !LOADS_ADAPTER.test(types.get(id) ?? ""));
}

function comfyLoadsAdapter(read: Raw): boolean {
  const types = new Map<string, string>();
  const edges: [string, string][] = [];
  if (Array.isArray(read.nodes) && Array.isArray(read.links)) {
    for (const node of read.nodes) if (isRecord(node) && !TURNED_OFF.includes(node.mode)) types.set(String(node.id), text(node.type));
    for (const link of read.links) {
      if (Array.isArray(link) && link.length >= 4) edges.push([String(link[1]), String(link[3])]);
      else if (isRecord(link)) edges.push([String(link.origin_id), String(link.target_id)]);
    }
  } else {
    for (const [id, node] of Object.entries(read)) {
      if (!isRecord(node) || !text(node.class_type)) continue;
      types.set(id, text(node.class_type));
      for (const value of Object.values(isRecord(node.inputs) ? node.inputs : {})) if (Array.isArray(value) && value.length === 2) edges.push([String(value[0]), id]);
    }
  }
  return reachesOutput(types, edges);
}

/* ── n8n ── */

/** "n8n-nodes-base.googleSheets" is "google sheets"; n8n's own plumbing finds no tool and is dropped by the caller. A node turned off is left out. */
function n8nApps(read: Raw): string[] {
  if (!list(read.nodes).some((node) => isRecord(node) && /n8n/i.test(text(node.type))) || !isRecord(read.connections)) return [];
  return once(list(read.nodes).flatMap((node) => (isRecord(node) && node.disabled !== true ? [text(node.type).split(".").pop() ?? ""] : [])).map((name) => name.replace(/(Trigger|Tool)$/, "").replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase()));
}

/* ── a model's config and card ── */

/** A model card's front matter: `base_model: x`, or the first of a list. */
function cardBase(source: string): string | null {
  const front = /^---\r?\n([\s\S]*?)\r?\n---/.exec(source)?.[1];
  if (!front) return null;
  const said = /^base_model:[ \t]*(?:\r?\n[ \t]*-[ \t]*)?["']?([^\s"'#]+)/m.exec(front)?.[1];
  return said ?? null;
}

/** What a file says, from its name and its text. */
export function factsInFile(name: string, source: string | null | undefined): FileFacts {
  if (!source || source.length > ML_FILE_MAX) return NONE;
  const base = name.trim().toLowerCase().split("/").pop() ?? "";
  if (/^requirements[\w.-]*\.txt$/.test(base)) return { ...NONE, dependencies: requirements(source) };
  if (base === "package.json") return { ...NONE, dependencies: packages(source) };
  if (/\.(md|markdown)$/.test(base)) return { ...NONE, baseModel: cardBase(source) };
  if (!source.trimStart().startsWith("{")) return NONE;
  const read = json(source);
  if (!read || typeof read.nbformat === "number") return NONE;
  if (base === "adapter_config.json") return { ...NONE, baseModel: text(read.base_model_name_or_path) || null };
  return { ...NONE, dependencies: n8nApps(read), loadsAdapter: comfyLoadsAdapter(read) };
}
