/* AG-00 Part 2: facts about agents and teams that changed, so an import or a label never says the old one.

   They come from the audit (design/reference/agents/research/agents-audit.md, 16 December 2026). Each source was opened again on
   the day in `checked`, and says what the fact says. The one exception is the day AutoGen was archived: its page says it is
   archived but not when, so the day is the audit's. PURE data. */

export interface ChangedFact {
  id: string;
  /** What is true now. For code and prompts: a screen writes its own words. */
  says: string;
  /** When it changed, as the source dates it: a day, or a version. Null when the source doesn't say. */
  since: string | null;
  /** The page that says so. */
  source: string;
  /** The day the source was last read, "2026-12-22". */
  checked: string;
}

const CHECKED = "2026-12-22";

export const CHANGED_FACTS = [
  {
    id: "claude-code-agent-tool",
    says: "Claude Code's subagent tool is Agent. Task is its older name, and still works as an alias.",
    since: "Claude Code 2.1.63",
    source: "https://code.claude.com/docs/en/sub-agents",
    checked: CHECKED,
  },
  {
    id: "claude-code-nested-subagents",
    says: "A Claude Code subagent can start subagents of its own, up to three layers below the main conversation unless the limit is changed.",
    since: null,
    source: "https://code.claude.com/docs/en/sub-agents",
    checked: CHECKED,
  },
  {
    id: "claude-code-agent-teams",
    says: "Claude Code agent teams are experimental and off by default. Each teammate is its own session, not a subagent.",
    since: null,
    source: "https://code.claude.com/docs/en/agent-teams",
    checked: CHECKED,
  },
  {
    id: "autogen-archived",
    says: "Microsoft archived AutoGen and no longer maintains it. New users are sent to Microsoft Agent Framework.",
    since: "2026-11-20",
    source: "https://microsoft.github.io/autogen/stable/",
    checked: CHECKED,
  },
  {
    id: "ag2-separate",
    says: "AG2 is a separate project from Microsoft's AutoGen. It is imported as ag2; the autogen import name belongs to AG2 Classic.",
    since: "AG2 v1.0",
    source: "https://github.com/ag2ai/ag2",
    checked: CHECKED,
  },
  {
    id: "openai-agent-builder-ended",
    says: "OpenAI Agent Builder has ended. OpenAI points to the Agents SDK or ChatGPT Workspace Agents.",
    since: "2026-11-30",
    source: "https://developers.openai.com/api/docs/deprecations",
    checked: CHECKED,
  },
  {
    id: "openai-saved-prompts-ended",
    says: "The Agents SDK's saved prompt objects have ended. Instructions and input are built in the application's code.",
    since: "2026-11-30",
    source: "https://openai.github.io/openai-agents-python/agents/",
    checked: CHECKED,
  },
  {
    id: "mcp-sampling-deprecated",
    says: "MCP sampling is deprecated. Older servers can still use it, so an import keeps it.",
    since: "protocol version 2026-07-28",
    source: "https://modelcontextprotocol.io/specification/latest/client/sampling",
    checked: CHECKED,
  },
  {
    id: "deep-agents-planning-opt-in",
    says: "Deep Agents' task planning is opt-in. Before v0.7 it was included by default.",
    since: "Deep Agents v0.7",
    source: "https://docs.langchain.com/oss/python/deepagents/overview",
    checked: CHECKED,
  },
  {
    id: "zapier-agents-moving",
    says: "Zapier Agents are moving into AI by Zapier steps, inside a Zap.",
    since: null,
    source: "https://help.zapier.com/hc/en-us/articles/47402591569805-Migrating-from-Agents-to-AI-by-Zapier",
    checked: CHECKED,
  },
] as const satisfies readonly ChangedFact[];

export type ChangedFactId = (typeof CHANGED_FACTS)[number]["id"];
