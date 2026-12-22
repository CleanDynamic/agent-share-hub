/* AG-03: the tools each harness has of its own, by the names its agent files use. They are marked "Built in" and never become Tool
   tiles. AG-06 moves them to the registry with their categories. PURE. */

import type { AgentFileFormat } from "./agentSource";

export interface OwnTools {
  names: readonly string[];
  /** Claude Code matches names exactly; the others in any case. */
  exact?: true;
  source: string;
  checked: string;
}

export const OWN_TOOLS: Partial<Record<AgentFileFormat, OwnTools>> = {
  "claude-code": {
    // `Task` is the older name of `Agent`, and still works.
    names: [
      "Agent", "Task", "Artifact", "AskUserQuestion", "Bash", "CronCreate", "CronDelete", "CronList", "Edit", "EnterPlanMode", "EnterWorktree", "ExitPlanMode", "ExitWorktree", "Glob", "Grep",
      "ListMcpResourcesTool", "LSP", "Monitor", "NotebookEdit", "PowerShell", "PushNotification", "Read", "ReadMcpResourceTool", "RemoteTrigger", "REPL", "ScheduleWakeup", "SendMessage", "Skill",
      "TaskCreate", "TaskGet", "TaskList", "TaskOutput", "TaskStop", "TaskUpdate", "TodoWrite", "ToolSearch", "WebFetch", "WebSearch", "Workflow", "Write",
    ],
    exact: true,
    source: "https://code.claude.com/docs/en/tools-reference",
    checked: "2026-12",
  },
  copilot: {
    names: ["execute", "shell", "bash", "powershell", "read", "NotebookRead", "edit", "MultiEdit", "write", "NotebookEdit", "search", "grep", "glob", "agent", "custom-agent", "task", "web", "WebSearch", "WebFetch", "todo", "TodoWrite"],
    source: "https://docs.github.com/en/copilot/reference/custom-agents-configuration",
    checked: "2026-12",
  },
  devin: { names: ["read", "grep", "glob", "exec", "edit", "write", "web_search", "run_subagent", "read_subagent"], source: "https://docs.devin.ai/cli/subagents", checked: "2026-12" },
};

/** The harness's own name for a tool the file names, or null when it isn't one of its own. */
export function ownToolOf(format: AgentFileFormat, name: string): string | null {
  const own = OWN_TOOLS[format];
  if (!own) return null;
  return own.names.find((known) => (own.exact ? known === name : known.toLowerCase() === name.toLowerCase())) ? name : null;
}
