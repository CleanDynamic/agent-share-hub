/* CL-05: which results are the build's, and one main result (Decision 8).

   PURE. A result node's payload may carry three answers, all optional:
   - `counts`: true (one of the build's results), false (made along the way), absent (not yet answered);
   - `main`: true on at most one result of the build;
   - `built`: the kind the builder confirmed, an id of the register's What was built list.

   Old builds have none of them and read as today. Nothing here sets an answer: the suggestions are for the builder to
   confirm in the window (CL-07). A result never counts just because it exists. */

import type { Making } from "@/lib/build/making";
import { RESULT_TYPE, TRAINED_MODEL, groupKey, makersOf, resultFactsOf, sessionGroups, usesOf, type Step } from "@/lib/build/graph";
import type { NodeTree } from "@/lib/build/types";

import { valueOf } from "./taxonomy";

/** The words the window puts under a result (the Results section of `01-proposed-editor.jpg`). */
export const RESULT_MARK_COPY = {
  main: "Main result",
  showsTheBuild: "Shows the build",
  alongTheWay: "Made along the way",
} as const;

export interface ResultMarks {
  /** null: not yet answered. */
  counts: boolean | null;
  main: boolean;
  /** The confirmed kind, when it is a value of the What was built list that can still be chosen. */
  built: string | null;
}

type Payload = Record<string, unknown>;
/** Anything with a payload: a node, or a tile's payload as derive reads it. Read defensively. */
type WithPayload = { payload?: unknown };
type ResultNode = WithPayload & { id: string };

const isRecord = (value: unknown): value is Payload => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const payloadOf = (node: WithPayload): Payload => (isRecord(node.payload) ? node.payload : {});
const str = (value: unknown): string => (typeof value === "string" ? value : "");

/** A What was built id the builder may still choose: known, not a heading, not kept only for old builds. */
export const isResultKind = (id: string): boolean => {
  const value = valueOf("built", id);
  return Boolean(value && value.selectable && !value.legacy);
};

/** The three answers a result's payload holds. Anything but `true` or `false` is not an answer. */
export function resultMarksOf(node: WithPayload): ResultMarks {
  const payload = payloadOf(node);
  const counts = payload.counts === true ? true : payload.counts === false ? false : null;
  const built = str(payload.built).trim();
  return { counts, main: payload.main === true, built: built && isResultKind(built) ? built : null };
}

/** Every result node of a tree, in order, at any depth. */
export function resultNodesOf(tree: readonly NodeTree[]): NodeTree[] {
  const out: NodeTree[] = [];
  const walk = (nodes: readonly NodeTree[]) => {
    for (const node of nodes) {
      if (node.type === RESULT_TYPE) out.push(node);
      walk(node.children ?? []);
    }
  };
  walk(tree);
  return out;
}

/** Whether the builder has answered for any result: then only counted results give What was built (Part 3). */
export const isAnswered = (results: readonly WithPayload[]): boolean => results.some((node) => resultMarksOf(node).counts !== null);

/** The one main result: the first counted result marked main, or null. A second `main` is never read. */
export function mainResultOf(results: readonly ResultNode[]): string | null {
  for (const node of results) {
    const marks = resultMarksOf(node);
    if (marks.counts === true && marks.main) return node.id;
  }
  return null;
}

/** The payload changes that make `id` the main result: it counts and is main, and every other result that says main stops. */
export function markMain(results: readonly ResultNode[], id: string | null): { id: string; patch: Payload }[] {
  const out: { id: string; patch: Payload }[] = [];
  for (const node of results) {
    const marks = resultMarksOf(node);
    if (node.id === id) {
      if (!marks.main || marks.counts !== true) out.push({ id: node.id, patch: { counts: true, main: true } });
    } else if (payloadOf(node).main !== undefined) out.push({ id: node.id, patch: { main: false } });
  }
  return out;
}

/* ── Part 2: the kind, from what the tile holds ── */

export interface KindSuggestion {
  /** The id suggested first. */
  kind: string;
  /** The other kinds the builder may mean, in the order the window offers them. */
  alternatives: string[];
}

type MediaKind = "image" | "video" | "audio" | "file";

const extOf = (name: string): string => (/\.([a-z0-9]+)$/i.exec(name.trim())?.[1] ?? "").toLowerCase();
const IMAGE_EXT = new Set(["png", "jpg", "jpeg", "gif", "webp", "svg", "avif", "heic"]);
const VIDEO_EXT = new Set(["mp4", "mov", "webm", "mkv", "avi", "m4v"]);
const AUDIO_EXT = new Set(["mp3", "wav", "m4a", "ogg", "flac", "aac"]);
const TABLE_EXT = new Set(["csv", "tsv", "xls", "xlsx", "ods"]);
const DATA_EXT = new Set(["parquet", "jsonl", "ndjson", "arrow"]);
const DOC_EXT = new Set(["pdf", "doc", "docx", "txt", "md", "markdown", "rtf", "odt"]);
const SLIDES_EXT = new Set(["ppt", "pptx", "key", "odp"]);
const CODE_EXT = new Set(["ts", "tsx", "js", "jsx", "mjs", "py", "sql", "sh", "bash", "rb", "go", "rs", "java", "php", "swift", "kt"]);
const CONFIG_EXT = new Set(["json", "ts", "js", "mjs", "py", "toml", "yaml", "yml"]);

/** An adapter's methods: LoRA, QLoRA, PEFT and the other adapters. */
const ADAPTER_METHOD = /\b(q?lora|dora|peft|adapters?|prefix[\s-]?tuning|prompt[\s-]?tuning|ia3)\b/i;
/** A remote MCP server's address: an `/mcp` or `/sse` path, or a host that starts `mcp.`. */
const MCP_PATH = /\/(mcp|sse)\/?$/i;
/** A local MCP server's config or code, by its name. */
const MCP_NAME = /(^|[^a-z])mcp([^a-z]|$)/i;
const COMFY_NAME = /comfy/i;
const AUTOMATION_NAME = /(^|[^a-z])(n8n|zapier|make[\s_-]?(scenario|blueprint)|blueprint)([^a-z]|$)/i;

const MODEL_KINDS = ["fine-tuned-model", "model-adapter", "quantised-model", "merged-model"];

const isMcpLink = (url: string): boolean => {
  try {
    const parsed = new URL(url);
    return MCP_PATH.test(parsed.pathname) || /^mcp\./i.test(parsed.hostname);
  } catch {
    return false;
  }
};

/** Links that open a file, not a page; hosts whose links open a repository or a video. As `derive.ts` reads a deployed result. */
const FILE_LINK = /\.(pdf|docx?|xlsx?|pptx?|csv|zip|tar|gz|mp4|mov|webm|mkv|mp3|wav|m4a|png|jpe?g|gif|webp|svg|json|txt|md|ipynb)$/i;
const NOT_A_PAGE_HOST = /^(github\.com|gitlab\.com|bitbucket\.org|youtube\.com|youtu\.be|vimeo\.com|loom\.com|drive\.google\.com|dropbox\.com)$/i;

const suggestion = (kind: string, ...alternatives: string[]): KindSuggestion => ({ kind, alternatives });

/**
 * The kind a result's tile suggests (the table of Part 2), or null when what it holds says nothing about it. A link alone
 * suggests nothing: the builder marks it as an app. A metric is a number about the build, never a spreadsheet. An agent's
 * saved setup and a team are the builder's to mark (AG has no tile for them yet).
 */
export function suggestResultKind(node: WithPayload, mediaKind: (id: string) => MediaKind = () => "image"): KindSuggestion | null {
  const payload = payloadOf(node);
  const facts = resultFactsOf({ payload: payload as never });

  if (payload.kind === TRAINED_MODEL) {
    const method = str(payload.method);
    const first = ADAPTER_METHOD.test(method) ? "model-adapter" : "fine-tuned-model";
    return suggestion(first, ...MODEL_KINDS.filter((kind) => kind !== first));
  }

  const link = facts.detail?.kind === "deployed" ? facts.detail.link : facts.link;
  if (link && isMcpLink(link.url)) return suggestion("mcp-server", "mcp-client-or-connector");

  const name = facts.file?.name ?? str(payload.file_name);
  const ext = extOf(name);
  if (facts.file) {
    if (MCP_NAME.test(name) && CONFIG_EXT.has(ext)) return suggestion("mcp-server", "mcp-client-or-connector");
    if (COMFY_NAME.test(name) && ext === "json") return suggestion("media-workflow", "automation-workflow");
    if (AUTOMATION_NAME.test(name) && ext === "json") return suggestion("automation-workflow", "media-workflow");
    if (ext === "html" || ext === "htm") return suggestion("web-app", "website-or-landing-page");
    if (ext === "ipynb") return suggestion("notebook");
    if (IMAGE_EXT.has(ext)) return suggestion("image-set");
    if (VIDEO_EXT.has(ext)) return suggestion("video");
    if (AUDIO_EXT.has(ext)) return suggestion("audio");
    if (TABLE_EXT.has(ext)) return suggestion("spreadsheet", "dataset");
    if (DATA_EXT.has(ext)) return suggestion("dataset", "spreadsheet");
    if (SLIDES_EXT.has(ext)) return suggestion("presentation", "document-or-report");
    if (DOC_EXT.has(ext)) return suggestion("document-or-report");
    if (CODE_EXT.has(ext)) return suggestion("script-or-tool");
    return null;
  }

  switch (facts.detail?.kind) {
    case "deployed": {
      const opensPage = !NOT_A_PAGE_HOST.test(facts.detail.link.host) && !FILE_LINK.test(new URL(facts.detail.link.url).pathname);
      return opensPage ? suggestion("web-app", "website-or-landing-page") : null;
    }
    case "audio":
      return suggestion("audio");
    case "table":
      return suggestion("spreadsheet", "dataset");
    case "text":
      return suggestion("document-or-report");
    case "metric":
    case "message":
    case "external_change":
    case "offline":
      return null;
    default:
      break;
  }

  if (facts.mediaIds.length > 0) {
    const kinds = facts.mediaIds.map(mediaKind);
    if (kinds.includes("video")) return suggestion("video", "image-set");
    if (kinds.includes("audio")) return suggestion("audio");
    return suggestion("image-set", "video");
  }
  if (!facts.link && !payload.metrics && typeof payload.metric !== "string" && str(payload.summary).trim()) return suggestion("document-or-report");
  return null;
}

/** The kind a result is: the builder's, else what its tile suggests. */
export function resultKindOf(node: WithPayload, mediaKind?: (id: string) => MediaKind): string | null {
  return resultMarksOf(node).built ?? suggestResultKind(node, mediaKind)?.kind ?? null;
}

/* ── Part 1: whether a result counts, suggested ── */

/** Words in a picture's caption or name that say it shows the build. */
const SHOWS_THE_BUILD = /screen[\s_-]?shots?|\bshows\b/i;

/** Whether a result holds a picture whose caption, summary or name says it shows the build. */
export function showsTheBuild(node: WithPayload, mediaKind: (id: string) => MediaKind = () => "image"): boolean {
  const payload = payloadOf(node);
  const facts = resultFactsOf({ payload: payload as never });
  const picture = facts.mediaIds.some((id) => mediaKind(id) === "image") || (facts.file ? IMAGE_EXT.has(extOf(facts.file.name)) : false);
  if (!picture) return false;
  const words = [str(payload.caption), str(payload.summary), str(payload.file_name), facts.file?.name ?? ""].join(" ");
  return SHOWS_THE_BUILD.test(words);
}

/** "3.1" against "12": each part as a number. */
const compareNumbers = (a: string, b: string): number => {
  const pa = a.split(".").map(Number);
  const pb = b.split(".").map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i += 1) {
    const d = (pa[i] ?? -1) - (pb[i] ?? -1);
    if (d !== 0) return d;
  }
  return 0;
};

const flattenSteps = (steps: readonly Step[], out: Step[] = []): Step[] => {
  for (const step of steps) {
    out.push(step);
    flattenSteps(step.children, out);
    flattenSteps(step.sentWith ?? [], out);
  }
  return out;
};

/**
 * What each result suggests about whether it counts, when the build has results and none is answered: `true` for every
 * result that is the last output of its session, `false` for a picture that says it shows the build. A result that is
 * neither gets no suggestion. Empty once any result is answered.
 */
export function suggestedCounts(
  tree: readonly NodeTree[],
  steps: readonly Step[],
  making: Partial<Making> | null = null,
  mediaKind?: (id: string) => MediaKind,
): Map<string, boolean> {
  const out = new Map<string, boolean>();
  const results = resultNodesOf(tree);
  if (results.length === 0 || isAnswered(results)) return out;

  const numberOf = new Map(flattenSteps(steps).map((step) => [step.id, step.number]));
  const groups = sessionGroups(steps, making?.sessions ?? [], making?.session_tools ?? {}, making?.sessions_meta ?? {});
  const sessionOf = (number: string): string | null => {
    const top = number.split(".")[0];
    const group = groups.find((g) => g.stepNumbers.includes(top));
    return group ? groupKey(group) : null;
  };

  // TR-02: a result that came from a made file came from the step that made it.
  const makers = makersOf(tree);
  const last = new Map<string, { number: string; ids: string[] }>();
  for (const node of results) {
    if (showsTheBuild(node, mediaKind)) {
      out.set(node.id, false);
      continue;
    }
    const from = usesOf(node).find((use) => use.kind === "output");
    const number = from ? numberOf.get(makers.get(from.node_id) ?? from.node_id) : undefined;
    const session = number ? sessionOf(number) : null;
    if (!number || !session) continue;
    const seen = last.get(session);
    if (!seen || compareNumbers(number, seen.number) > 0) last.set(session, { number, ids: [node.id] });
    else if (compareNumbers(number, seen.number) === 0) seen.ids.push(node.id);
  }
  for (const { ids } of last.values()) for (const id of ids) out.set(id, true);
  return out;
}

/* ── CL-07: the window's Results rows ── */

export interface ResultRow {
  id: string;
  /** The file's name, its link's host, its first words, or "From Step 7". */
  name: string;
  kind: string | null;
  counts: boolean | null;
  /** What CL-05 suggests while no result is answered; null: nothing. Never an answer. */
  suggested: boolean | null;
  main: boolean;
  /** Why it is not a result ("Shows the build"), for one that does not count. */
  why: string | null;
}

/** How much of a result's own words names it. */
const NAME_MAX = 80;

/** Every result of a build, in order, as the window lists it. */
export function resultRowsOf(tree: readonly NodeTree[], steps: readonly Step[], making: Partial<Making> | null = null, mediaKind?: (id: string) => MediaKind): ResultRow[] {
  const nodes = resultNodesOf(tree);
  const suggested = suggestedCounts(tree, steps, making, mediaKind);
  const main = mainResultOf(nodes);
  const numberOf = new Map(flattenSteps(steps).map((step) => [step.id, step.number]));
  return nodes.map((node) => {
    const facts = resultFactsOf({ payload: payloadOf(node) as never });
    const words = str(payloadOf(node).summary).trim().split("\n")[0].slice(0, NAME_MAX);
    const from = numberOf.get(usesOf(node).find((use) => use.kind === "output")?.node_id ?? "");
    const link = facts.detail?.kind === "deployed" ? facts.detail.link : facts.link;
    const { counts } = resultMarksOf(node);
    const shows = showsTheBuild(node, mediaKind);
    const says = counts ?? suggested.get(node.id) ?? null;
    return {
      id: node.id,
      name: facts.file?.name ?? link?.host ?? (words || (from ? `From Step ${from}` : "Result")),
      kind: resultKindOf(node, mediaKind),
      counts,
      suggested: counts === null ? (suggested.get(node.id) ?? null) : null,
      main: node.id === main,
      why: says === false ? (shows ? RESULT_MARK_COPY.showsTheBuild : RESULT_MARK_COPY.alongTheWay) : null,
    };
  });
}

/** What ticking or unticking a result changes: the first one ticked is the main result, and an unticked one stops being it. */
export function markCounts(tree: readonly NodeTree[], id: string, counts: boolean): { id: string; patch: { counts?: boolean; main?: boolean } }[] {
  const nodes = resultNodesOf(tree);
  if (!counts) return [{ id, patch: { counts: false, ...(mainResultOf(nodes) === id ? { main: false } : null) } }];
  return mainResultOf(nodes) === null ? markMain(nodes, id) : [{ id, patch: { counts: true } }];
}

/** The main result's kind, for the card's first line; null: no main result. */
export function mainKindOf(rows: readonly ResultRow[]): string | null {
  return rows.find((row) => row.main)?.kind ?? null;
}
