/* AG-03: an agent's own file, read for its answers. PURE: text in, answers out. The file is data: its commands are never run, its
   links never fetched, its servers never started and its shell substitutions never expanded. Skills, hooks and MCP servers come out
   as names only, and a field the reader doesn't know is named in `kept`: its text stays in the file kept with the agent.

   Five formats: Claude Code, Cursor, GitHub Copilot and Devin (Markdown with YAML front matter), and Codex (TOML). Neither YAML nor
   TOML is read whole: what these files hold is (text, lists, and the names inside maps and tables). Text comes in redacted
   (`redactAgentFile`). */

import type { ApprovalMode } from "@/lib/build/agentFields";
import { HARNESS_MAP } from "@/lib/build/harnessMap";
import { modelOfAlias, normaliseModel } from "@/lib/models/registry";
import { toolFor } from "@/lib/tools/registry";

import { frontMatterEnd } from "./agentFileRedact";
import { ownToolOf } from "./builtInTools";

export const AGENT_FILE_FORMATS = ["claude-code", "codex", "cursor", "copilot", "devin"] as const;
export type AgentFileFormat = (typeof AGENT_FILE_FORMATS)[number];

/** The longest file kept: an agent file is a page or two. */
export const AGENT_FILE_MAX = 100_000;
/** The longest name a tool the registry doesn't list is kept under. */
const TOOL_NAME_MAX = 60;

export const AGENT_FILE_COPY = {
  /** What the source reads when only the format is known. */
  format: {
    "claude-code": "Claude Code agent file (.claude/agents)",
    codex: "Codex agent file (.codex/agents)",
    cursor: "Cursor agent file (.cursor/agents)",
    copilot: "GitHub Copilot agent profile (.agent.md)",
    devin: "Devin agent file (.devin/agents)",
  } satisfies Record<AgentFileFormat, string>,
  allTools: "All tools",
} as const;

/** The harness each format belongs to, as the registry names it. */
const HARNESS: Record<AgentFileFormat, string> = { "claude-code": "claude-code", codex: "codex", cursor: "cursor", copilot: "github-copilot", devin: "devin-cli" };

export interface AgentFileRead {
  format: AgentFileFormat;
  /** False when nothing in the text says which harness it is for: Claude Code is taken, and the builder is asked. */
  sure: boolean;
  harness: string;
  name: string | null;
  description: string | null;
  instructions: string;
  /** The model as the registry names it, and as the file does. Null when the file names none, or says it uses its parent's. */
  model: { name: string; said: string } | null;
  effort: string | null;
  /** The harness's own tools, by its names for them. */
  builtInTools: string[];
  /** The others: a registry id, or the name as the file gives it. */
  tools: string[];
  skills: string[];
  hooks: string[];
  mcpServers: string[];
  approval: ApprovalMode | null;
  /** The fields nothing above holds, by name. */
  kept: string[];
}

export type AgentFileProblem =
  /** An AGENTS.md or a CLAUDE.md: instructions for a project, not an agent. */
  | "context"
  | "unreadable"
  | "tooLong";

export interface AgentFileResult {
  read: AgentFileRead | null;
  problem: AgentFileProblem | null;
}

/* ── the two notations, as fields ── */

interface Field {
  key: string;
  /** One value, as text. */
  value: string | null;
  /** A list's entries. */
  items: string[];
  /** The names inside a map, a table, or a list of maps. */
  names: string[];
}

const unquote = (raw: string): string => {
  const said = raw.trim();
  if (said.length >= 2 && said.startsWith('"') && said.endsWith('"')) {
    return said.slice(1, -1).replace(/\\(u[0-9a-fA-F]{4}|.)/g, (_all, c: string) => (c[0] === "u" && c.length === 5 ? String.fromCharCode(Number.parseInt(c.slice(1), 16)) : c === "n" ? "\n" : c === "t" ? "\t" : c));
  }
  return said.length >= 2 && said.startsWith("'") && said.endsWith("'") ? said.slice(1, -1).replace(/''/g, "'") : said;
};

/** Split at commas outside quotes and brackets: `Read, Bash(git diff, git log)` is two. */
function splitList(text: string): string[] {
  const out: string[] = [];
  let from = 0;
  let depth = 0;
  let quote = "";
  for (let i = 0; i <= text.length; i++) {
    const c = text[i];
    if (quote) {
      if (c === quote) quote = "";
    } else if (c === '"' || c === "'") quote = c;
    else if (c && "([{".includes(c)) depth++;
    else if (c && ")]}".includes(c)) depth--;
    if (i === text.length || (c === "," && depth === 0 && !quote)) {
      const said = text.slice(from, i).trim();
      if (said) out.push(said);
      from = i + 1;
    }
  }
  return out;
}

/** A value after `#` on the line, outside quotes, is a comment. */
function withoutComment(text: string): string {
  let quote = "";
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quote) {
      if (c === quote) quote = "";
    } else if ((c === '"' || c === "'") && (i === 0 || /[\s,[{=:]/.test(text[i - 1]))) quote = c;
    else if (c === "#" && (i === 0 || /\s/.test(text[i - 1]))) return text.slice(0, i).trimEnd();
  }
  return text;
}

const KEY = /^["']?([A-Za-z0-9_.-]+)["']?\s*:(?:\s+|$)(.*)$/;
const flowNames = (text: string): string[] => splitList(text.trim().replace(/^\{|\}$/g, "")).flatMap((entry) => /^["']?([\w.-]+)["']?\s*[:=]/.exec(entry)?.[1] ?? []);
const flowItems = (text: string): string[] => splitList(withoutBrackets(text)).map(unquote);
const withoutBrackets = (text: string): string => text.trim().replace(/^\[/, "").replace(/\]$/, "");
const indentOf = (line: string): number => /^\s*/.exec(line)?.[0].length ?? 0;

/** Front matter as fields; `lost` are the lines that are no field, kept by what they say. */
function yamlFields(text: string): { fields: Field[]; lost: string[] } {
  const fields: Field[] = [];
  const lost: string[] = [];
  const lines = text.replace(/\r/g, "").split("\n");
  for (let i = 0; i < lines.length; ) {
    const line = lines[i++];
    if (!line.trim() || /^\s*#/.test(line)) continue;
    const pair = indentOf(line) === 0 ? KEY.exec(line) : null;
    if (!pair) {
      lost.push(line.trim());
      continue;
    }
    const under: string[] = [];
    while (i < lines.length && (!lines[i].trim() || indentOf(lines[i]) > 0 || /^-\s/.test(lines[i]))) under.push(lines[i++]);
    const head = withoutComment(pair[2]).trim();
    const field: Field = { key: pair[1], value: null, items: [], names: [] };
    fields.push(field);
    if (/^[|>][+-]?\d?$/.test(head)) {
      const inner = Math.min(...under.filter((entry) => entry.trim()).map(indentOf), Number.MAX_SAFE_INTEGER);
      const block = under.map((entry) => entry.slice(Math.min(inner, entry.length))).join("\n").trimEnd();
      field.value = head[0] === "|" ? block : block.replace(/([^\n])\n(?!\n)/g, "$1 ").replace(/\n{2,}/g, "\n");
      continue;
    }
    const full = under.filter((entry) => entry.trim() && !/^\s*#/.test(entry)).map((entry) => withoutComment(entry));
    if (head.startsWith("[")) field.items = flowItems([head, ...full].join(" "));
    else if (head.startsWith("{")) field.names = flowNames([head, ...full].join(" "));
    else if (head) field.value = unquote([head, ...full.map((entry) => entry.trim())].join(" "));
    else if (full.length > 0) {
      const inner = indentOf(full[0]);
      const own = full.filter((entry) => indentOf(entry) === inner);
      if (/^\s*-(\s|$)/.test(full[0])) {
        for (const entry of own) {
          const said = entry.trim().replace(/^-\s*/, "");
          const named = /^["']/.test(said) ? null : KEY.exec(said);
          if (said.startsWith("{")) field.names.push(...flowNames(said));
          else if (named) field.names.push(named[1] === "name" && named[2] ? unquote(named[2]) : named[1]);
          else if (said) field.items.push(unquote(said));
        }
      } else if (own.some((entry) => KEY.test(entry.trim()))) field.names = own.flatMap((entry) => KEY.exec(entry.trim())?.[1] ?? []);
      else field.value = unquote(full.map((entry) => entry.trim()).join(" "));
    }
  }
  return { fields, lost };
}

/** The end of a TOML value that starts at `from`: a text of several lines, a list or a table on several lines, or the line's end. */
function tomlEnd(text: string, from: number): number {
  for (const fence of ['"""', "'''"]) {
    if (text.startsWith(fence, from)) {
      const close = text.indexOf(fence, from + 3);
      return close < 0 ? text.length : close + 3;
    }
  }
  let depth = 0;
  let quote = "";
  for (let i = from; i < text.length; i++) {
    const c = text[i];
    if (quote) {
      if (c === "\\" && quote === '"') i++;
      else if (c === quote || c === "\n") quote = "";
    } else if (c === '"' || c === "'") quote = c;
    else if (c === "[" || c === "{") depth++;
    else if (c === "]" || c === "}") depth--;
    else if (c === "\n" && depth <= 0) return i;
  }
  return text.length;
}

/** A TOML file as fields: a table's keys are the names of the field it is under. */
function tomlFields(raw: string): { fields: Field[]; lost: string[] } {
  const text = raw.replace(/\r/g, "");
  const fields = new Map<string, Field>();
  const lost: string[] = [];
  const fieldOf = (key: string): Field => {
    const held = fields.get(key) ?? { key, value: null, items: [], names: [] };
    fields.set(key, held);
    return held;
  };
  let table: string[] = [];
  const pathOf = (said: string): string[] => [...said.matchAll(/"([^"]*)"|'([^']*)'|([\w-]+)/g)].map((match) => match[1] ?? match[2] ?? match[3]);
  for (let at = 0; at < text.length; ) {
    const lineEnd = text.indexOf("\n", at) < 0 ? text.length : text.indexOf("\n", at);
    const line = text.slice(at, lineEnd);
    const head = /^\s*\[\[?([^\]]+)\]\]?\s*(?:#.*)?$/.exec(line);
    const pair = /^(\s*((?:[\w-]+|"[^"]*"|'[^']*')(?:\s*\.\s*(?:[\w-]+|"[^"]*"|'[^']*'))*)\s*=\s*)/.exec(line);
    if (!line.trim() || /^\s*#/.test(line)) at = lineEnd + 1;
    else if (head) {
      table = pathOf(head[1]);
      const field = fieldOf(table[0]);
      if (table[1] && !field.names.includes(table[1])) field.names.push(table[1]);
      at = lineEnd + 1;
    } else if (pair) {
      const start = at + pair[1].length;
      const end = tomlEnd(text, start);
      const value = text.slice(start, end).trim();
      const path = [...table, ...pathOf(pair[2])];
      const field = fieldOf(path[0]);
      if (path.length > 1) {
        // A skill's `path` names it; any other table is known by its own name.
        if (path[0] === "skills" && path[path.length - 1] === "path") field.items.push(unquote(value));
        else if (!field.names.includes(path[1])) field.names.push(path[1]);
      } else if (/^("""|''')/.test(value)) field.value = value.slice(3, value.length > 5 ? -3 : undefined).replace(/^\n/, "").trimEnd();
      else if (value.startsWith("[")) field.items = flowItems(value.split("\n").map(withoutComment).join(" "));
      else if (value.startsWith("{")) field.names = flowNames(value);
      else field.value = unquote(withoutComment(value));
      const next = text.indexOf("\n", end);
      at = next < 0 ? text.length : next + 1;
    } else {
      lost.push(line.trim());
      at = lineEnd + 1;
    }
  }
  return { fields: [...fields.values()], lost };
}

/* ── the readers ── */

type Role = "name" | "description" | "instructions" | "model" | "effort" | "tools" | "skills" | "hooks" | "mcpServers" | "approval";

/** Which field of each format holds which answer. */
const FIELDS: Record<AgentFileFormat, Record<string, Role>> = {
  "claude-code": { name: "name", description: "description", model: "model", effort: "effort", tools: "tools", skills: "skills", hooks: "hooks", mcpServers: "mcpServers", permissionMode: "approval" },
  codex: { name: "name", description: "description", developer_instructions: "instructions", instructions: "instructions", model: "model", model_reasoning_effort: "effort", tools: "tools", skills: "skills", hooks: "hooks", mcp_servers: "mcpServers" },
  cursor: { name: "name", description: "description", model: "model", tools: "tools", skills: "skills", hooks: "hooks", mcpServers: "mcpServers" },
  copilot: { name: "name", description: "description", model: "model", tools: "tools", skills: "skills", hooks: "hooks", "mcp-servers": "mcpServers" },
  devin: { name: "name", description: "description", model: "model", "allowed-tools": "tools", tools: "tools", skills: "skills", hooks: "hooks", mcpServers: "mcpServers", "mcp-servers": "mcpServers" },
};

/** Fields only one harness's files have. */
const ONLY: Partial<Record<AgentFileFormat, readonly string[]>> = {
  "claude-code": ["permissionMode", "disallowedTools", "maxTurns", "autoCompactWindow", "omitClaudeMd", "isolation", "color", "initialPrompt", "experimental", "memory", "effort"],
  cursor: ["readonly", "is_background"],
  copilot: ["target", "mcp-servers", "user-invocable", "disable-model-invocation", "infer", "metadata", "handoffs", "argument-hint"],
  devin: ["allowed-tools", "max-nesting"],
};

const listOf = (field: Field | undefined): string[] => (!field ? [] : field.items.length > 0 ? field.items : field.value ? splitList(field.value).map(unquote) : []);
const baseName = (path: string): string => path.split(/[\\/]/).pop() ?? path;
/** `Bash(git push *)` is Bash. */
const toolBase = (name: string): string => name.replace(/\(.*$/s, "").trim();

/** The format, from the file's name when there is one, else from the fields only one harness has. */
function formatOf(fields: readonly Field[], toml: boolean, path: string | null): { format: AgentFileFormat; sure: boolean } {
  if (toml) return { format: "codex", sure: true };
  const place = (path ?? "").replace(/\\/g, "/");
  if (/\.agent\.md$/i.test(place) || /(^|\/)\.github\/agents\//.test(place)) return { format: "copilot", sure: true };
  if (/(^|\/)\.claude\//.test(place)) return { format: "claude-code", sure: true };
  if (/(^|\/)\.cursor\//.test(place)) return { format: "cursor", sure: true };
  if (/(^|\/)\.devin\//.test(place) || baseName(place) === "AGENT.md") return { format: "devin", sure: true };
  const keys = new Set(fields.map((field) => field.key));
  const tools = listOf(fields.find((field) => field.key === "tools")).map(toolBase);
  const model = fields.find((field) => field.key === "model")?.value ?? "";
  const score = (format: AgentFileFormat): number => {
    const own = (ONLY[format] ?? []).filter((key) => keys.has(key)).length * 2;
    if (format === "claude-code") return own + (tools.some((tool) => ownToolOf(format, tool)) || modelOfAlias(model) ? 1 : 0);
    // Copilot's names in lower case, which Claude Code would not match.
    if (format === "copilot") return own + (tools.some((tool) => /^(execute|edit|search|web|todo|agent|read)$/.test(tool) || /^[\w-]+\/[\w*-]+$/.test(tool)) ? 1 : 0);
    if (format === "devin") return own + (tools.includes("exec") ? 2 : 0);
    return own;
  };
  const ranked = (["claude-code", "copilot", "cursor", "devin"] as const).map((format) => ({ format, points: score(format) })).sort((a, b) => b.points - a.points);
  return ranked[0].points > 0 && ranked[0].points > ranked[1].points ? { format: ranked[0].format, sure: true } : { format: "claude-code", sure: false };
}

/** "estate-letter-drafter" reads "Estate letter drafter"; a name with a space or a capital is as written. */
const readableName = (raw: string): string => {
  const said = raw.trim();
  if (!/^[a-z0-9]+(?:[-_][a-z0-9]+)*$/.test(said)) return said;
  const words = said.replace(/[-_]+/g, " ");
  return words[0].toUpperCase() + words.slice(1);
};

/** `mcp__github__create_issue` and `github/*` are the server's; any other name is as written. */
const serverOf = (name: string): string | null => /^mcp__(.+?)(?:__.*)?$/.exec(name)?.[1] ?? /^([\w.-]+)\/[\w*.-]+$/.exec(name)?.[1] ?? null;

function modelOf(field: Field | undefined): AgentFileRead["model"] {
  const said = (field?.value ?? field?.items[0] ?? "").trim();
  // "inherit" is whatever its parent ran on: the file does not say which.
  if (!said || said.toLowerCase() === "inherit") return null;
  return { name: (modelOfAlias(said) ?? normaliseModel(said))?.name ?? said, said };
}

const approvalOf = (harness: string, said: string | null | undefined): ApprovalMode | null => {
  // Claude Code's own second name for `default`.
  const mode = said === "manual" ? "default" : said;
  const modes = HARNESS_MAP.find((entry) => entry.harness === harness)?.approvalModes ?? {};
  return mode ? ((Object.entries(modes).find(([, own]) => own === mode)?.[0] as ApprovalMode | undefined) ?? null) : null;
};

/** What the file says for one format. */
function readAs(format: AgentFileFormat, sure: boolean, { fields, lost }: { fields: Field[]; lost: string[] }, body: string): AgentFileRead {
  const roles = FIELDS[format];
  const by = new Map<Role, Field>();
  const kept: string[] = [];
  for (const field of fields) {
    const role = roles[field.key];
    if (role && !by.has(role)) by.set(role, field);
    else kept.push(field.key);
  }
  const harness = HARNESS[format];
  const model = modelOf(by.get("model"));
  if (by.has("model") && !model) kept.push("model");
  const approval = approvalOf(harness, by.get("approval")?.value);
  if (by.has("approval") && !approval) kept.push(fields.find((field) => roles[field.key] === "approval")?.key ?? "permissionMode");
  const builtInTools = new Set<string>();
  const tools = new Set<string>();
  for (const raw of listOf(by.get("tools"))) {
    const name = toolBase(raw);
    if (!name) continue;
    if (name === "*") builtInTools.add(AGENT_FILE_COPY.allTools);
    else if (ownToolOf(format, name)) builtInTools.add(name);
    else {
      const wanted = serverOf(name) ?? name;
      tools.add(toolFor(wanted)?.id ?? wanted.slice(0, TOOL_NAME_MAX));
    }
  }
  const skills = by.get("skills");
  const instructions = (by.get("instructions")?.value ?? body).trim();
  const name = by.get("name")?.value?.trim();
  return {
    format,
    sure,
    harness,
    name: name ? readableName(name) : null,
    description: by.get("description")?.value?.trim() || null,
    instructions,
    model,
    effort: by.get("effort")?.value?.trim() || null,
    builtInTools: [...builtInTools],
    tools: [...tools],
    // A Codex skill is a path to its SKILL.md: its folder is its name.
    skills: format === "codex" ? (skills?.items ?? []).map((path) => baseName(path.replace(/[\\/]SKILL\.md$/i, ""))) : [...listOf(skills), ...(skills?.names ?? [])],
    hooks: [...listOf(by.get("hooks")), ...(by.get("hooks")?.names ?? [])],
    mcpServers: [...listOf(by.get("mcpServers")), ...(by.get("mcpServers")?.names ?? [])],
    approval,
    kept: [...new Set([...kept, ...lost.map((line) => (line.length > 40 ? `${line.slice(0, 40)}…` : line))])],
  };
}

/** The context files these harnesses read for a whole project. */
export const contextFileName = (text: string, path: string | null): string | null => {
  const named = /^(AGENTS|CLAUDE|GEMINI)(\.local|\.override)?\.md$/i.exec(baseName(path ?? ""));
  if (named) return baseName(path ?? "");
  if (path) return null;
  if (/^\s*#\s*CLAUDE\.md\b/i.test(text) || /provides guidance to Claude Code/i.test(text.slice(0, 600))) return "CLAUDE.md";
  return /^\s*#\s*AGENTS\.md\b/i.test(text) ? "AGENTS.md" : null;
};

/**
 * What an agent file says. `path` is a dropped file's name or path; null for pasted text. `as` is the format the builder picked when
 * the text did not settle it.
 */
export function readAgentFile(text: string, { path = null, as = null }: { path?: string | null; as?: AgentFileFormat | null } = {}): AgentFileResult {
  if (!text.trim()) return { read: null, problem: null };
  if (text.length > AGENT_FILE_MAX) return { read: null, problem: "tooLong" };
  const front = frontMatterEnd(text);
  if (contextFileName(front ? text.slice(front.body) : text, path)) return { read: null, problem: "context" };
  const toml = !front && (/\.toml$/i.test(path ?? "") || /^\s*(name|description|developer_instructions|model)\s*=\s*["']/m.test(text));
  if (!front && !toml) return { read: null, problem: "unreadable" };
  const said = front ? yamlFields(text.slice(front.start, front.end)) : tomlFields(text);
  if (said.fields.length === 0) return { read: null, problem: "unreadable" };
  const { format, sure } = formatOf(said.fields, toml, path);
  return { read: readAs(!sure && as ? as : format, sure, said, front ? text.slice(front.body) : ""), problem: null };
}

/* ── kept with the agent ── */

/** `payload.agent_file`: the file an agent's answers were read from. */
export interface AgentFile {
  format: AgentFileFormat;
  /** A dropped file's name; absent for a paste, whose place nobody said. */
  path?: string;
  /** Absent once something the file says is Not shared. */
  text?: string;
}

export function agentFileOf(payload: unknown): AgentFile | null {
  const raw = payload && typeof payload === "object" ? (payload as Record<string, unknown>).agent_file : null;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const { format, path, text } = raw as Record<string, unknown>;
  if (!(AGENT_FILE_FORMATS as readonly unknown[]).includes(format)) return null;
  return { format: format as AgentFileFormat, ...(typeof path === "string" && path.trim() ? { path: path.trim().slice(0, 200) } : null), ...(typeof text === "string" && text.trim() ? { text: text.slice(0, AGENT_FILE_MAX) } : null) };
}

/** "estate-letter-drafter.md", or "Claude Code agent file (.claude/agents)". */
export const agentFileLabel = (file: AgentFile): string => file.path ?? AGENT_FILE_COPY.format[file.format];

export const builtInToolsOf = (payload: unknown): string[] => {
  const raw = payload && typeof payload === "object" ? (payload as Record<string, unknown>).built_in_tools : null;
  return Array.isArray(raw) ? [...new Set(raw.filter((name): name is string => typeof name === "string" && Boolean(name.trim())).map((name) => name.trim().slice(0, TOOL_NAME_MAX)))].slice(0, 100) : [];
};
