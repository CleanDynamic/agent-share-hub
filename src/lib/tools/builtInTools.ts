/* AG-06: the tools each harness and provider API has of its own, by their native names, each with a plain category. PURE data.

   A name is kept exactly as its docs write it; the category is ours and is stored apart from it. They are marked "Built in" and never
   become Tool tiles. A tool in `Delegate` starts another agent: a call to it is a delegation, and makes or links a subagent (RT-06)
   in place of counting as a tool. The tools that only message, wait for or stop an agent are Other,
   and so is one whose call starts any number of them (`Workflow`). */

export const BUILT_IN_CATEGORIES = ["Read files", "Write files", "Shell", "Web search", "Web fetch", "Delegate", "Plan", "Ask", "Schedule", "Browser", "Code execution", "Other"] as const;
export type BuiltInCategory = (typeof BUILT_IN_CATEGORIES)[number];

export interface BuiltInTool {
  /** The harness's own name for it. */
  name: string;
  category: BuiltInCategory;
  source: string;
  /** The month it was read. */
  checked: string;
}

type Named = Partial<Record<BuiltInCategory, readonly string[]>>;
const from = (source: string, named: Named): readonly BuiltInTool[] => BUILT_IN_CATEGORIES.flatMap((category) => (named[category] ?? []).map((name) => ({ name, category, source, checked: "2026-12" })));

/** Claude Code matches a tool's name exactly; the others in any case. */
export const EXACT_TOOL_NAMES: ReadonlySet<string> = new Set(["claude-code"]);

const OPENAI = "https://developers.openai.com/api/docs/guides/";
const GEMINI = "https://ai.google.dev/gemini-api/docs/";

/** By registry id. */
export const BUILT_IN_TOOLS: Readonly<Record<string, readonly BuiltInTool[]>> = {
  "claude-code": from("https://code.claude.com/docs/en/tools-reference", {
    "Read files": ["Read", "Grep", "Glob", "LSP"],
    "Write files": ["Write", "Edit", "NotebookEdit"],
    Shell: ["Bash", "PowerShell", "Monitor"],
    "Web search": ["WebSearch"],
    "Web fetch": ["WebFetch"],
    // `Task` is the older name of `Agent`, and still works.
    Delegate: ["Agent", "Task"],
    Plan: ["EnterPlanMode", "ExitPlanMode", "TaskCreate", "TaskGet", "TaskList", "TaskUpdate", "TodoWrite"],
    Ask: ["AskUserQuestion"],
    Schedule: ["CronCreate", "CronDelete", "CronList", "RemoteTrigger", "ScheduleWakeup"],
    "Code execution": ["REPL"],
    Other: [
      "Artifact", "CodeHost", "EndConversation", "EnterWorktree", "ExitWorktree", "ListAgents", "ListConnectors", "ListMcpResourcesTool", "ListPlugins", "ListSkills", "McpEvents", "PushNotification",
      "ReadMcpResourceTool", "ReadNotifications", "ReportFindings", "SearchMcpRegistry", "SearchPlugins", "SearchSkills", "SendFeedback", "SendMessage", "SendUserFile", "ShareOnboardingGuide", "Skill",
      "SubagentHandback", "SuggestConnectors", "SuggestPluginInstall", "SuggestSkills", "TaskOutput", "TaskStop", "ToolSearch", "WaitForMcpServers", "Workflow", "propose_skills",
    ],
  }),
  codex: [
    ...from("https://developers.openai.com/codex/config-reference", {
      "Read files": ["view_image"],
      Shell: ["exec_command", "write_stdin"],
      "Web search": ["web_search"],
      Delegate: ["spawn_agent"],
      Other: ["send_input", "resume_agent", "wait_agent", "close_agent"],
    }),
    ...from("https://developers.openai.com/codex/hooks", { "Write files": ["apply_patch"], Shell: ["Bash"] }),
  ],
  "gemini-cli": from("https://github.com/google-gemini/gemini-cli/blob/main/docs/reference/tools.md", {
    "Read files": ["read_file", "read_many_files", "list_directory", "glob", "grep_search", "search_file_content"],
    "Write files": ["write_file", "replace"],
    Shell: ["run_shell_command"],
    "Web search": ["google_web_search"],
    "Web fetch": ["web_fetch"],
    Plan: ["enter_plan_mode", "exit_plan_mode", "write_todos", "tracker_create_task", "tracker_update_task", "tracker_get_task", "tracker_list_tasks", "tracker_add_dependency", "tracker_visualize"],
    Ask: ["ask_user"],
    Other: ["activate_skill", "get_internal_docs", "list_mcp_resources", "read_mcp_resource", "complete_task", "update_topic"],
  }),
  "openai-api": [
    ...from(`${OPENAI}tools`, { "Read files": ["file_search"], "Web search": ["web_search"], Other: ["tool_search"] }),
    ...from(`${OPENAI}tools-shell`, { Shell: ["shell"] }),
    ...from(`${OPENAI}tools-apply-patch`, { "Write files": ["apply_patch"] }),
    ...from(`${OPENAI}tools-code-interpreter`, { "Code execution": ["code_interpreter"] }),
    ...from(`${OPENAI}tools-computer-use`, { Browser: ["computer"] }),
    ...from(`${OPENAI}tools-image-generation`, { Other: ["image_generation"] }),
  ],
  "gemini-api": [
    ...from(`${GEMINI}file-search`, { "Read files": ["file_search"] }),
    ...from(`${GEMINI}google-search`, { "Web search": ["google_search"] }),
    ...from(`${GEMINI}url-context`, { "Web fetch": ["url_context"] }),
    ...from(`${GEMINI}code-execution`, { "Code execution": ["code_execution"] }),
    ...from(`${GEMINI}computer-use`, { Browser: ["computer_use"] }),
    ...from(`${GEMINI}maps-grounding`, { Other: ["google_maps"] }),
    ...from(`${GEMINI}tool-retrieval`, { Other: ["tool_search"] }),
  ],
  "github-copilot": from("https://docs.github.com/en/copilot/reference/custom-agents-configuration", {
    "Read files": ["read", "NotebookRead", "search", "grep", "glob"],
    "Write files": ["edit", "MultiEdit", "write", "NotebookEdit"],
    Shell: ["execute", "shell", "bash", "powershell"],
    "Web search": ["web", "WebSearch"],
    "Web fetch": ["WebFetch"],
    Delegate: ["agent", "custom-agent", "task"],
    Plan: ["todo", "TodoWrite"],
  }),
  "devin-cli": from("https://docs.devin.ai/cli/subagents", {
    "Read files": ["read", "grep", "glob"],
    "Write files": ["edit", "write"],
    Shell: ["exec"],
    "Web search": ["web_search"],
    Delegate: ["run_subagent"],
    Other: ["read_subagent"],
  }),
};

/** One of a tool's own tools by the name a file or a session gives it; null when it isn't one of them, or its list isn't known. */
export function builtInToolOf(toolId: string | null | undefined, name: string): BuiltInTool | null {
  const own = toolId ? BUILT_IN_TOOLS[toolId] : undefined;
  const exact = EXACT_TOOL_NAMES.has(toolId ?? "");
  return own?.find((tool) => (exact ? tool.name === name : tool.name.toLowerCase() === name.toLowerCase())) ?? null;
}

/** What a harness with no list here calls the tool that starts an agent, in the names our session readers already make subagents of. */
const STARTS_AN_AGENT: ReadonlySet<string> = new Set(["task", "agent", "subagent", "delegate", "summon__delegate", "subagent__execute_task", "usesubagent", "invokesubagent"]);

/** Whether a call to it starts another agent. */
export const isDelegation = (toolId: string | null | undefined, name: string): boolean =>
  toolId && BUILT_IN_TOOLS[toolId] ? builtInToolOf(toolId, name)?.category === "Delegate" : STARTS_AN_AGENT.has(name.toLowerCase());

/**
 * The plain categories of these native names, each once, in the list's order. Delegations are left out: they are agents. A name the
 * harness's list doesn't have is Other. A harness with no list here says the names themselves: nothing is guessed about them.
 */
export function categoriesOf(toolId: string | null | undefined, names: readonly string[]): string[] {
  if (!toolId || !BUILT_IN_TOOLS[toolId]) return [...new Set(names)];
  const found = new Set(names.map((name) => builtInToolOf(toolId, name)?.category ?? "Other"));
  return BUILT_IN_CATEGORIES.filter((category) => category !== "Delegate" && found.has(category));
}
