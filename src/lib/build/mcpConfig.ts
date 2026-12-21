/* RT-03 Part 3: a pasted MCP config, read for its servers. Pure: text in, servers and what was dropped out.

   It reads the server map each harness documents:
   - `mcpServers`: Claude Desktop, Claude Code, `.mcp.json`, Cursor, Windsurf (`serverUrl`), Gemini CLI (`httpUrl`);
   - `servers`: VS Code (`.vscode/mcp.json`, with `type`), also under `mcp` in its settings;
   - `context_servers`: Zed (`command` as a string or as `{ path, args, env }`);
   - `mcp`: OpenCode (`command` as an array, `environment`).
   JSON with comments and trailing commas is read too, as VS Code and Zed write it. TOML (Codex) is not read.

   For each server it keeps the name, its `url`, or its `command` and `args`. It drops every value under `env`, `environment`,
   `headers` and `http_headers`, any argument that holds a key (the shared secret finder, `findSecretSpans`, or a value after a
   flag whose name says key, token, secret or password) and a link's query and credentials when they hold one. Each dropped
   value is reported by its name only. Text is data: nothing here is fetched or run. */

import { findSecretSpans } from "../../../supabase/functions/_shared/secrets/kinds.ts";
import { toolFor, type Tool } from "@/lib/tools/registry";

import { CUSTOM_LINK_MAX, CUSTOM_NAME_MAX, type CustomEntry, type CustomRunsAt } from "./customEntry";

/** What a secret in the box is cut to: its provider's prefix, then this. An argument that holds it is dropped. */
export const MASK = "\u2026";

/**
 * The pasted text as the box shows it: every secret the shared finder sees cut to its provider's prefix ("r8_…"), so a key is
 * never shown back. Reading the masked text drops the same values: an argument holding a mask is dropped like the key it was.
 */
export function maskSecrets(text: string): string {
  const spans = findSecretSpans(text);
  if (spans.length === 0) return text;
  let out = "";
  let cursor = 0;
  for (const span of spans) {
    if (span.start < cursor) continue;
    const value = text.slice(span.start, span.end);
    out += text.slice(cursor, span.start) + (/^[A-Za-z0-9]{1,8}[-_]/.exec(value)?.[0] ?? "") + MASK;
    cursor = span.end;
  }
  return out + text.slice(cursor);
}

/** The most servers one paste adds. */
export const MCP_CONFIG_MAX_SERVERS = 20;

export interface FoundServer {
  /** The server's name as the config gives it, cut to a custom entry's length. */
  key: string;
  /** The registry's tool it is, by its name, its link's host or its package; null when the registry doesn't list it. */
  tool: Tool | null;
  runsAt: CustomRunsAt | null;
  url?: string;
  command?: string;
  args?: string[];
  /** Where others can get it: the URL, or the package a runner (`npx`, `uvx`, ...) fetched. */
  link?: string;
}

export interface DroppedValue {
  /** The setting's name (`REPLICATE_API_TOKEN`, `Authorization`, `--api-key`), never its value. */
  name: string;
  /** The server it belonged to. */
  server: string;
}

export interface ReadConfig {
  servers: FoundServer[];
  dropped: DroppedValue[];
  /** `unreadable`: not JSON; `none`: JSON with no servers in it; null when servers were found. */
  problem: "unreadable" | "none" | null;
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

/** The keys whose values are never kept. */
const SECRET_HOLDERS = ["env", "environment", "headers", "http_headers", "env_vars"] as const;

/** A flag that says the argument after it is a secret. */
const SECRET_FLAG = /^--?[a-z0-9_-]*(key|token|secret|password|passwd|pwd|auth)[a-z0-9_-]*$/i;

/** Commands that fetch the package they are given and run it. */
const RUNNERS = new Set(["npx", "uvx", "bunx", "pipx", "pnpx", "dlx"]);

/** Comments and trailing commas out, outside strings: JSONC as VS Code and Zed write it. */
function stripJsonc(text: string): string {
  let out = "";
  let inString = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inString) {
      out += c;
      if (c === "\\") {
        out += text[i + 1] ?? "";
        i++;
      } else if (c === '"') inString = false;
      continue;
    }
    if (c === '"') {
      inString = true;
      out += c;
    } else if (c === "/" && text[i + 1] === "/") {
      while (i < text.length && text[i] !== "\n") i++;
      out += "\n";
    } else if (c === "/" && text[i + 1] === "*") {
      i += 2;
      while (i < text.length && !(text[i] === "*" && text[i + 1] === "/")) i++;
      i++;
    } else out += c;
  }
  return out.replace(/,(\s*[}\]])/g, "$1");
}

function parse(text: string): unknown {
  const trimmed = text.trim();
  for (const candidate of [trimmed, stripJsonc(trimmed), `{${stripJsonc(trimmed)}}`]) {
    try {
      return JSON.parse(candidate);
    } catch {
      // the next reading
    }
  }
  return undefined;
}

const looksLikeServer = (value: unknown): boolean => isRecord(value) && ("command" in value || "url" in value || "serverUrl" in value || "httpUrl" in value);

/** The map of servers, by name, wherever the config keeps it. */
function serverMap(root: unknown): Record<string, unknown> | null {
  if (!isRecord(root)) return null;
  for (const key of ["mcpServers", "servers", "context_servers"]) if (isRecord(root[key])) return root[key] as Record<string, unknown>;
  if (isRecord(root.mcp)) {
    const mcp = root.mcp as Record<string, unknown>;
    if (isRecord(mcp.servers)) return mcp.servers as Record<string, unknown>;
    if (Object.values(mcp).some(looksLikeServer)) return mcp;
  }
  const values = Object.values(root);
  return values.length > 0 && values.every(looksLikeServer) ? root : null;
}

/** A link with any secret in its query or its credentials taken out; null when nothing of it is left. */
function cleanUrl(raw: string, server: string, dropped: DroppedValue[]): string | null {
  const value = raw.trim();
  if (!value) return null;
  if (findSecretSpans(value).length === 0 && !value.includes(MASK) && !/[?&][a-z0-9_-]*(key|token|secret|password|auth)[a-z0-9_-]*=/i.test(value)) return value;
  try {
    const url = new URL(value);
    if (url.username || url.password) dropped.push({ name: `the credentials in ${server}'s link`, server });
    for (const name of [...url.searchParams.keys()]) dropped.push({ name, server });
    return `${url.origin}${url.pathname === "/" ? "" : url.pathname}`;
  } catch {
    dropped.push({ name: `${server}'s link`, server });
    return null;
  }
}

/** The arguments, with any that hold a key dropped and named by their flag. */
function cleanArgs(args: readonly unknown[], server: string, dropped: DroppedValue[]): string[] {
  const kept: string[] = [];
  args.forEach((arg, at) => {
    if (typeof arg !== "string") return;
    const flag = at > 0 && typeof args[at - 1] === "string" && SECRET_FLAG.test(args[at - 1] as string) ? (args[at - 1] as string) : null;
    const inline = /^(--?[^=\s]+)=(.*)$/.exec(arg);
    if (inline && SECRET_FLAG.test(inline[1]) && inline[2]) {
      dropped.push({ name: inline[1], server });
      kept.push(inline[1]);
      return;
    }
    if (flag || arg.includes(MASK) || findSecretSpans(arg).length > 0) {
      dropped.push({ name: flag ?? `argument ${at + 1} of ${server}`, server });
      return;
    }
    kept.push(arg);
  });
  return kept;
}

/** The package a runner fetched (`npx -y replicate-mcp` is `replicate-mcp`); null for any other command. */
function packageOf(command: string, args: readonly string[]): string | null {
  const base = command.split(/[\\/]/).pop() ?? command;
  if (!RUNNERS.has(base)) return null;
  return args.find((arg) => !arg.startsWith("-") && arg !== "run") ?? null;
}

/** The registry's tool: by the server's name, its link's host, or its package with `mcp` taken off. */
function listedTool(key: string, url: string | undefined, pkg: string | null): Tool | null {
  const strip = (raw: string) => raw.replace(/^@[^/]+\//, "").replace(/[-_.]?(mcp|server|mcp-server)$/i, "").replace(/^(mcp|server)[-_.]?/i, "");
  const candidates = [key, strip(key)];
  if (url) {
    try {
      const host = new URL(url).hostname.split(".");
      candidates.push(host.length >= 2 ? host[host.length - 2] : host[0]);
    } catch {
      // not a URL: no host to read
    }
  }
  if (pkg) candidates.push(pkg, strip(pkg));
  for (const candidate of candidates) {
    const tool = candidate ? toolFor(candidate) : null;
    if (tool) return tool;
  }
  return null;
}

function readServer(rawKey: string, value: unknown, dropped: DroppedValue[]): FoundServer | null {
  if (!isRecord(value)) return null;
  const key = rawKey.trim().slice(0, CUSTOM_NAME_MAX);
  if (!key) return null;
  // Zed's older shape keeps the command, its arguments and its environment in one object.
  const commandObject = isRecord(value.command) ? (value.command as Record<string, unknown>) : null;
  for (const holder of [value, commandObject]) {
    if (!holder) continue;
    for (const name of SECRET_HOLDERS) if (isRecord(holder[name])) for (const setting of Object.keys(holder[name] as Record<string, unknown>)) dropped.push({ name: setting, server: key });
  }

  const rawUrl = [value.url, value.serverUrl, value.httpUrl].find((candidate): candidate is string => typeof candidate === "string" && candidate.trim() !== "");
  const commandParts = Array.isArray(value.command) ? value.command : null;
  const command = typeof value.command === "string" ? value.command : commandObject && typeof commandObject.path === "string" ? commandObject.path : commandParts && typeof commandParts[0] === "string" ? commandParts[0] : undefined;
  const rawArgs = Array.isArray(value.args) ? value.args : commandObject && Array.isArray(commandObject.args) ? commandObject.args : commandParts ? commandParts.slice(1) : [];

  const url = rawUrl ? (cleanUrl(rawUrl, key, dropped) ?? undefined) : undefined;
  const args = command ? cleanArgs(rawArgs, key, dropped) : [];
  const type = typeof value.type === "string" ? value.type.toLowerCase() : "";
  const runsAt: CustomRunsAt | null = type === "stdio" || type === "local" ? "local" : type === "http" || type === "sse" || type === "remote" || type === "streamable-http" ? "web" : url ? "web" : command ? "local" : null;
  const pkg = command ? packageOf(command, args) : null;
  const link = (url ?? pkg ?? "").slice(0, CUSTOM_LINK_MAX) || undefined;
  return {
    key,
    tool: listedTool(key, url, pkg),
    runsAt,
    ...(url ? { url } : null),
    ...(command ? { command: command.trim(), args } : null),
    ...(link ? { link } : null),
  };
}

/** The servers a pasted config names, in its order, and every value it dropped, by name. */
export function readMcpConfig(text: string): ReadConfig {
  if (!text.trim()) return { servers: [], dropped: [], problem: null };
  const root = parse(text);
  if (root === undefined) return { servers: [], dropped: [], problem: "unreadable" };
  const map = serverMap(root);
  const dropped: DroppedValue[] = [];
  const servers = map
    ? Object.entries(map)
        .slice(0, MCP_CONFIG_MAX_SERVERS)
        .flatMap(([key, value]) => readServer(key, value, dropped) ?? [])
    : [];
  return { servers, dropped, problem: servers.length > 0 ? null : "none" };
}

/** How a server ran, as its line says it: "uvx blender-mcp", flags left out. */
export function commandLine(server: Pick<FoundServer, "command" | "args">): string | null {
  if (!server.command) return null;
  const base = server.command.split(/[\\/]/).pop() ?? server.command;
  return [base, ...(server.args ?? []).filter((arg) => !arg.startsWith("-"))].join(" ").slice(0, 60);
}

/**
 * A custom entry with any secret taken out, for an entry that arrives from outside (a build file). A link loses the
 * credentials and the query that hold a key, a name that holds one is masked, and a nested entry is cleaned the same way.
 * `dropped` names what went, never its value.
 */
export function redactEntry(entry: CustomEntry): { entry: CustomEntry; dropped: string[] } {
  const found: DroppedValue[] = [];
  const clean = (current: CustomEntry): CustomEntry => {
    const next: CustomEntry = { ...current };
    if (findSecretSpans(next.name).length > 0) {
      next.name = maskSecrets(next.name);
      found.push({ name: `part of ${next.name}'s name`, server: next.name });
    }
    if (next.link) {
      const link = cleanUrl(next.link, next.name, found);
      if (link) next.link = link;
      else delete next.link;
    }
    for (const key of ["built_on", "ran_in"] as const) {
      const ref = next[key];
      if (typeof ref === "string" && findSecretSpans(ref).length > 0) {
        delete next[key];
        found.push({ name: `${next.name}'s ${key === "built_on" ? "base model" : "app"}`, server: next.name });
      } else if (ref && typeof ref === "object") next[key] = clean(ref);
    }
    return next;
  };
  const cleaned = clean(entry);
  return { entry: cleaned, dropped: found.map((item) => item.name) };
}
