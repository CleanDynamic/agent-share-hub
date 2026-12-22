/* RT-04, Decision 7: which MCP server a tool went through, and the models it ran.

   Two keys of the integration payload, beside `connection` and `runs_at` and never inside them (AG-06 puts its four fields
   there too):
   - `server`: `{ official: true }` for the tool's own server (its job 4), or a custom server (RT-03's entry).
   - `models`: the models it ran, each a model's id, a tier's or typed name, or a custom model.
   Both are absent when not said. Pure: no I/O. */

import type { Json } from "@/integrations/supabase/types";
import { modelById } from "@/lib/models/registry";
import { toolFor, type Tool } from "@/lib/tools/registry";

import { CUSTOM_NAME_MAX, customEntryOf, labelOf, type CustomEntry } from "./customEntry";
import { redactEntry } from "./mcpConfig";
import { registerCleaners } from "./tileExtras";

export type ToolServer = { official: true } | CustomEntry;

/** The most models one tool names. */
export const TOOL_MODELS_MAX = 40;

export const isOfficial = (server: ToolServer | null | undefined): server is { official: true } => Boolean(server && "official" in server);

/** A stored server; null when none was said. */
export function serverOf(raw: unknown): ToolServer | null {
  if (raw && typeof raw === "object" && (raw as { official?: unknown }).official === true) return { official: true };
  const entry = customEntryOf(raw);
  return entry?.kind === "server" ? entry : null;
}

/** Stored models, each once, by name. */
export function toolModelsOf(raw: unknown): (string | CustomEntry)[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: (string | CustomEntry)[] = [];
  for (const value of raw) {
    const model = typeof value === "string" ? value.trim().slice(0, CUSTOM_NAME_MAX) : customEntryOf(value);
    const name = labelOf(model)?.toLowerCase();
    if (!model || !name || seen.has(name)) continue;
    seen.add(name);
    out.push(model);
  }
  return out.slice(0, TOOL_MODELS_MAX);
}

/** A stored model's name as a page shows it. */
export function toolModelName(model: string | CustomEntry): string {
  return typeof model === "string" ? (modelById(model)?.name ?? model) : model.name;
}

/** The tool's own MCP server: its job 4 entry. A docs-only server never counts as operating the product (Decision 8). */
export function ownServerOf(tool: string | null | undefined): { tool: Tool; host: string | null } | null {
  const found = toolFor(tool);
  const server = found?.jobs.find((job) => job.job === 4)?.server;
  return found && server && server.kind !== "docs-only" ? { tool: found, host: server.host ?? null } : null;
}

/** The models a tool that offers models (job 2) or routes to them (job 6) can have run, as stored values. Null when it does neither, or shows no model. */
export function toolModelChoices(raw: string | null | undefined): string[] | null {
  const tool = toolFor(raw);
  if (!tool || !tool.jobs.some((job) => job.job === 2 || job.job === 6)) return null;
  switch (tool.models.mode) {
    case "fixed":
      return [...tool.models.ids];
    case "any":
      return [...tool.models.suggested];
    case "tiers":
      return [...tool.models.tiers];
    default:
      return null;
  }
}

/** What a pasted link calls its server: a package's name, a repo's name, or a URL's host. */
export function serverNameOf(link: string): string {
  const said = link.trim();
  if (/^@[^/\s]+\/[^/\s]+$/.test(said)) return said.slice(0, CUSTOM_NAME_MAX);
  const bare = said.replace(/^[a-z][a-z0-9+.-]*:\/\//i, "").replace(/[?#].*$/, "").replace(/\/+$/, "");
  const parts = bare.split("/").filter(Boolean);
  const repo = /(^|\.)(github|gitlab)\.com$|^bitbucket\.org$|^(www\.)?npmjs\.com$/i.test(parts[0] ?? "");
  const scoped = parts.length > 2 && parts[parts.length - 2].startsWith("@") ? `${parts[parts.length - 2]}/` : "";
  const name = repo && parts.length > 1 ? scoped + parts[parts.length - 1] : parts.length === 2 && !parts[0].includes(".") ? parts[1] : (parts[0] ?? "");
  return name.replace(/^[^@/]*@(?=.*\.)/, "").replace(/\.git$/, "").slice(0, CUSTOM_NAME_MAX);
}

/** A pasted link as a custom server, any secret in it taken out; `dropped` names what went. Null for an empty link. */
export function serverFromLink(link: string): { server: CustomEntry; dropped: string[] } | null {
  const said = link.trim();
  if (!said) return null;
  const { entry, dropped } = redactEntry({ custom: true, kind: "server", name: serverNameOf(said) || said.slice(0, CUSTOM_NAME_MAX), link: said });
  const server = customEntryOf(entry);
  return server ? { server, dropped } : null;
}

registerCleaners("integration", {
  server: (value) => {
    const server = serverOf(value);
    if (!server) return null;
    return (isOfficial(server) ? server : redactEntry(server).entry) as unknown as Json;
  },
  models: (value) => {
    const models = toolModelsOf(value).map((model) => (typeof model === "string" ? model : redactEntry(model).entry));
    return models.length > 0 ? (models as unknown as Json) : null;
  },
});
