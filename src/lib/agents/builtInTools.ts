/* AG-03, AG-06: whether a tool an agent file names is the harness's own. The lists, with their categories, are the registry's
   (`src/lib/tools/builtInTools.ts`). PURE. */

import { builtInToolOf } from "@/lib/tools/builtInTools";

import type { AgentFileFormat } from "./agentSource";

/** The registry's entry for a file's harness, where its own tools are listed. */
export const TOOL_OF_FORMAT: Partial<Record<AgentFileFormat, string>> = { "claude-code": "claude-code", copilot: "github-copilot", devin: "devin-cli" };

/** The harness's own name for a tool the file names, or null when it isn't one of its own. */
export function ownToolOf(format: AgentFileFormat, name: string): string | null {
  return builtInToolOf(TOOL_OF_FORMAT[format], name) ? name : null;
}
