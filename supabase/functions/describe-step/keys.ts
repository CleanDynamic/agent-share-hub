// =============================================================================
// describe-step: the keys each progression is asked for (SW-09)
// =============================================================================
// The function may only return these keys, and an option only from these
// lists. They are the client's own option keys (APPROVAL_MODES, TOOL_CONNECTIONS,
// ENVIRONMENTS and the rest), copied here because Lovable bundles a function
// only with its own folder and _shared/ (src/test/edgeBundles.test.ts).
// src/test/describeStep.test.ts proves every list and every maximum here equals
// the client's, so the two cannot drift.
//
// Pure TypeScript: no Deno global, so Vitest loads it as it is.
// =============================================================================

export const DESCRIBE_KINDS = ["session", "tool", "agent", "team", "manual", "check"] as const;
export type DescribeKind = (typeof DESCRIBE_KINDS)[number];

/** The longest description the function reads. */
export const DESCRIBE_TEXT_MAX = 2_000;

interface Base {
  /** The progression question the key answers: its id in the dialog. */
  question: string;
  /** What the key means, for the model. */
  means: string;
}
export type FieldSpec =
  | (Base & { type: "enum"; options: readonly string[] })
  | (Base & { type: "enums"; options: readonly string[] })
  | (Base & { type: "text"; max: number })
  | (Base & { type: "lines"; max: number; each: number })
  | (Base & { type: "count"; min: number; max: number });

// The option keys, as the client has them.
export const APPROVAL_MODES = ["full", "risky", "every", "reviewer"] as const;
export const SESSION_EFFORTS = ["default", "low", "high"] as const;
export const ENVIRONMENTS = ["local", "remote_dev", "cloud_sandbox"] as const;
export const ISOLATIONS = ["worktree", "container", "vm", "none"] as const;
export const TOOL_CONNECTIONS = ["mcp", "app", "code", "extension", "api_key", "automation", "plugin", "cli", "manual"] as const;
export const TOOL_RUNS_AT = ["web", "local"] as const;
export const TOOL_ACCESSES = ["read", "write"] as const;
export const TOOL_ACCOUNTS = ["own", "shared", "service", "none"] as const;
export const AGENT_STARTS = ["asked", "schedule", "event", "script", "background"] as const;
export const RUN_ENDS = ["returns", "condition", "stopped", "limit", "paused", "ongoing"] as const;
export const TEAM_LAYOUTS = ["sequential", "parallel", "lead", "delegate", "review", "group"] as const;
export const WORKSPACE_KINDS = ["git_worktrees", "shared_folder", "separate"] as const;
export const OUTPUT_WAYS = ["agent", "code", "person", "voted", "separate", "workflow"] as const;
export const WHO_BY = ["builder", "other"] as const;
export const MANUAL_WHERES = ["app", "terminal", "phone", "offline", "site"] as const;
export const OUTCOMES = ["as_planned", "changed"] as const;
export const CHECK_METHODS = ["manual", "automated", "suite", "review", "comparison"] as const;

// The maxima, as the client has them.
export const NAME_MAX = 80; // TITLE_MAX
export const PURPOSE_MAX = 120;
export const GOAL_CONDITION_MAX = 200;
export const TOOL_SCOPES_MAX = 200;
export const TOOL_PLAN_MAX = 80;
export const OUTPUT_MAX = 280;
export const WHO_NAME_MAX = 60;
export const MANUAL_TOOL_MAX = 40;
export const MANUAL_LINES_MAX = 12;
/** AG-08: a team's lines on how it worked together. */
export const HAPPENS_MAX = 12;
export const LINK_TEXT_MAX = 240;
export const MANUAL_TEXT_MAX = 140;
export const ANSWER_LINE_MAX = 140;
export const CHECK_TEXT_MAX = 280;
export const CHECK_FAIL_MAX = 600;
export const CHECK_RUNS_MAX = 10_000;
/** A harness, app or model as named: the longest a picker keeps. */
export const NAMED_MAX = 80;
/** A website address. */
export const URL_MAX = 300;

const approvals = "When it asked before acting: full = full access, never asks; risky = asks before risky actions; every = asks before every action; reviewer = an AI reviewer, then asks the builder when unsure";

export const KIND_FIELDS: Record<DescribeKind, Record<string, FieldSpec>> = {
  session: {
    harness: { type: "text", max: NAMED_MAX, question: "harness", means: "The harness the session ran in, by its product name, such as Claude Code, Cursor or ChatGPT" },
    model: { type: "text", max: NAMED_MAX, question: "model", means: "The model's name as said, such as Claude Sonnet 4.5" },
    effort: { type: "enum", options: SESSION_EFFORTS, question: "model", means: "The reasoning effort" },
    environment: { type: "enum", options: ENVIRONMENTS, question: "where", means: "Where it ran: local = the builder's machine; remote_dev = a remote development environment; cloud_sandbox = a cloud sandbox" },
    isolation: { type: "enum", options: ISOLATIONS, question: "where", means: "How its changes were kept apart: worktree = a git worktree; container; vm = a virtual machine; none" },
    approval_mode: { type: "enum", options: APPROVAL_MODES, question: "approvals", means: approvals },
    goal: { type: "text", max: GOAL_CONDITION_MAX, question: "goal", means: "What the session was for, or the condition it worked until" },
  },
  tool: {
    service: { type: "text", max: NAMED_MAX, question: "app", means: "The app or service, by its product name, such as GitHub or Slack" },
    connection: { type: "enum", options: TOOL_CONNECTIONS, question: "connection", means: "How it was connected: mcp = an MCP server; app = a native integration; code = custom code; extension = a browser extension; api_key = an API key; automation = Zapier, Make or n8n; plugin = a plugin or skill; cli = a command-line interface; manual = manual copy and paste" },
    runs_at: { type: "enum", options: TOOL_RUNS_AT, question: "connection", means: "For an MCP server only: local = stdio; web = remote HTTP" },
    scopes: { type: "text", max: TOOL_SCOPES_MAX, question: "did", means: "The actions it performed, in one line" },
    permissions: { type: "enum", options: TOOL_ACCESSES, question: "did", means: "What it could do: read = read only; write = read and write" },
    account: { type: "enum", options: TOOL_ACCOUNTS, question: "account", means: "Whose account it used: own = the builder's own account; shared = a shared or team account; service = a separate service account; none = no account" },
    plan: { type: "text", max: TOOL_PLAN_MAX, question: "needs", means: "The plan it needed, such as Free or a plan name" },
  },
  agent: {
    name: { type: "text", max: NAME_MAX, question: "name", means: "The agent's name" },
    purpose: { type: "text", max: PURPOSE_MAX, question: "name", means: "What it is for, in one line" },
    starts: { type: "enums", options: AGENT_STARTS, question: "starts", means: "When it starts, one or more: asked = when the builder asked; schedule = on a schedule; event = on an event; script = from a script; background = in the background" },
    finishes: { type: "enum", options: RUN_ENDS, question: "finishes", means: "What ends each run: returns = it returns its output; condition = a condition is met or a goal is reached; stopped = a person or whatever called it stops it; limit = a limit is reached; paused = it pauses for input; ongoing = it keeps running" },
    harness: { type: "text", max: NAMED_MAX, question: "uses", means: "The harness it ran in, by its product name" },
    model: { type: "text", max: NAMED_MAX, question: "uses", means: "The model's name as said" },
    approval: { type: "enum", options: APPROVAL_MODES, question: "approvals", means: approvals },
    output: { type: "text", max: OUTPUT_MAX, question: "produced", means: "What it produces and where that goes" },
  },
  team: {
    name: { type: "text", max: NAME_MAX, question: "agents", means: "The team's name" },
    pattern: { type: "enum", options: TEAM_LAYOUTS, question: "together", means: "How the agents work together: sequential = one after another; parallel = in parallel, then combined; lead = a coordinator assigns the work; delegate = one delegates a task and gets it back; review = one reviews and sends rejected work back; group = they talk in one shared conversation" },
    happens: { type: "lines", max: HAPPENS_MAX, each: LINK_TEXT_MAX, question: "together", means: "What happens between the agents, one short sentence per thing, only what the text says, using the agents' own names, in these forms where they fit: A sends the draft to B; B sends rejected work back to A; B takes over from A; A and B work at the same time; A waits for B; A reads the shared notes; A writes to the shared notes; Code combines their work; It repeats until the work is accepted, at most 3 review cycles" },
    workspace: { type: "enum", options: WORKSPACE_KINDS, question: "where", means: "Where they work: git_worktrees = each agent in its own git worktree; shared_folder = one shared folder; separate = separate places, nothing shared" },
    starts: { type: "enums", options: AGENT_STARTS, question: "when", means: "When the team starts, one or more: asked; schedule; event; script; background" },
    finishes: { type: "enum", options: RUN_ENDS, question: "when", means: "What ends each run of the team: returns = it returns its output; condition = a condition is met or a goal is reached; stopped = a person or whatever called it stops it; limit = a limit is reached; paused = it pauses for input; ongoing = it keeps running" },
    output: { type: "enum", options: OUTPUT_WAYS, question: "finish", means: "How the output is put together: agent = one agent's output; code = combined by code; person = a person chose; voted = voted or scored; separate = kept separate; workflow = passed to another workflow" },
  },
  manual: {
    who: { type: "enum", options: WHO_BY, question: "who", means: "Who did it by hand: builder = the builder; other = someone else" },
    who_name: { type: "text", max: WHO_NAME_MAX, question: "who", means: "The other person's name or role, only when who is other" },
    where: { type: "enum", options: MANUAL_WHERES, question: "where", means: "Where it was done: app = in an app or website from a list; terminal; phone; offline = in person; site = another website" },
    app: { type: "text", max: MANUAL_TOOL_MAX, question: "where", means: "The app's name, only when where is app" },
    url: { type: "text", max: URL_MAX, question: "where", means: "The website address, only when where is site" },
    lines: { type: "lines", max: MANUAL_LINES_MAX, each: MANUAL_TEXT_MAX, question: "what", means: "What was done, one short line per action" },
    outcome: { type: "enum", options: OUTCOMES, question: "came", means: "What came of it: as_planned = as planned; changed = it needed changes" },
    outcome_detail: { type: "text", max: ANSWER_LINE_MAX, question: "came", means: "What needed changing, only when outcome is changed" },
  },
  check: {
    tested: { type: "text", max: CHECK_TEXT_MAX, question: "tests", means: "What was tested" },
    passing: { type: "text", max: CHECK_TEXT_MAX, question: "tests", means: "What counted as passing" },
    method: { type: "enum", options: CHECK_METHODS, question: "how", means: "How it was tested: manual; automated; suite = a test suite; review = a peer review; comparison = a comparison with an earlier version" },
    passed: { type: "count", min: 0, max: CHECK_RUNS_MAX, question: "happened", means: "How many passed" },
    total: { type: "count", min: 1, max: CHECK_RUNS_MAX, question: "happened", means: "How many were run in total" },
    on_fail: { type: "text", max: CHECK_FAIL_MAX, question: "happened", means: "Notes on what failed" },
    model_tested: { type: "text", max: NAMED_MAX, question: "model", means: "The model that was tested, by name" },
  },
};

/**
 * The required questions of each progression, and the keys that answer each. An empty list is a question a description never
 * answers (a team's agents are each added through the Agent progression), so it is always still to answer.
 */
export const REQUIRED: Record<DescribeKind, Record<string, readonly string[]>> = {
  session: { harness: ["harness"] },
  tool: { app: ["service"] },
  agent: { name: ["name"], uses: ["model"] },
  team: { agents: [] },
  manual: { where: ["where"], what: ["lines"] },
  check: { tests: ["tested", "passing"], happened: ["passed", "total"] },
};
