/* AG-03: the file an agent's answers were read from, kept with its setup, and the harness's own tools it could use. PURE, but for
   registering the cleaners the extras writer uses.

   `payload.agent_file`: `{ format, path?, text? }`. `payload.built_in_tools`: names, as the harness gives them; they are never Tool
   tiles. Both are setup, so a version keeps its own (`SETUP_KEYS`), and both are public with a posted build. */

import type { Json } from "@/integrations/supabase/types";

import { registerCleaners } from "@/lib/build/tileExtras";

import { redactAgentFile } from "./agentFileRedact";

export const AGENT_FILE_FORMATS = ["claude-code", "codex", "cursor", "copilot", "devin"] as const;
export type AgentFileFormat = (typeof AGENT_FILE_FORMATS)[number];

/** The longest file kept: an agent file is a page or two. */
export const AGENT_FILE_MAX = 50_000;
/** The longest name a tool is kept under, and the most of them. */
export const TOOL_NAME_MAX = 60;
const TOOLS_MAX = 100;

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
  builtIn: "built in",
  source: "Source",
  /** AG-07: the file itself, behind the panel's last link. */
  file: "Agent file",
  more: "More detail",
  less: "Less detail",
  copyInstructions: "Copy instructions",
  copySetup: "Copy setup",
  copied: "Copied",
  notCopied: "Couldn't copy. Select the text instead.",
} as const;

export interface AgentFile {
  format: AgentFileFormat;
  /** A dropped file's name; absent for a paste, whose place nobody said. */
  path?: string;
  /** Absent once something the file says is Not shared. */
  text?: string;
}

const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);

const fileFrom = (raw: unknown): AgentFile | null => {
  if (!isRecord(raw) || !(AGENT_FILE_FORMATS as readonly unknown[]).includes(raw.format)) return null;
  const { format, path, text } = raw;
  return { format: format as AgentFileFormat, ...(typeof path === "string" && path.trim() ? { path: path.trim().slice(0, 200) } : null), ...(typeof text === "string" && text.trim() ? { text } : null) };
};
const toolNamesFrom = (raw: unknown): string[] =>
  Array.isArray(raw) ? [...new Set(raw.flatMap((name) => (typeof name === "string" && name.trim() ? [name.trim().slice(0, TOOL_NAME_MAX)] : [])))].slice(0, TOOLS_MAX) : [];

export const agentFileOf = (payload: unknown): AgentFile | null => fileFrom(isRecord(payload) ? payload.agent_file : null);
export const builtInToolsOf = (payload: unknown): string[] => toolNamesFrom(isRecord(payload) ? payload.built_in_tools : null);

/** "estate-letter-drafter.md", or "Claude Code agent file (.claude/agents)". */
export const agentFileLabel = (file: AgentFile): string => file.path ?? AGENT_FILE_COPY.format[file.format];

registerCleaners("agent_config", {
  agent_file: (value) => {
    const file = fileFrom(value);
    if (!file) return null;
    if ((file.text?.length ?? 0) > AGENT_FILE_MAX) throw new Error(`An agent's file: ${AGENT_FILE_MAX.toLocaleString("en-GB")} characters max`);
    // The screen took the keys out already; nothing with one in it is stored, whoever writes it.
    return { ...file, ...(file.text ? { text: redactAgentFile(file.text) } : null) } as unknown as Json;
  },
  built_in_tools: (value) => {
    const names = toolNamesFrom(value);
    return names.length > 0 ? names : null;
  },
});
