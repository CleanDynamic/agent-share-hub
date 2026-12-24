// LP-00 Part 2: the CLI build with the sample data of design/reference/loops/README.md: a planner and three subagents in Session 1, 20
// agents started from two setups in Session 2, Sessions 4, 5 and 6 beside each other, the join in Session 5 (Step 14), and reviews
// that repeat in Session 6 (Steps 15 to 18). Hypothetical data only. `cli-plain` (./builds.ts) is the same build with none of it.
//
// Every step and piece `cli-plain` has keeps its place and, by its last 12 digits, its id; what is new here takes ids from 601 up.
// `making.links` holds the reference README's stored shape as it is written there. Nothing reads it before LP-02; `rule_from` is LP-09's.
import { cliPlainSessions, cliSpec, makeBuild, type LinkNames, type SessionSpec, type StepSpec } from "./builds";

/** The ids of the four links, so a test and a definition file can name one. */
export const CLI_LINKS = {
  delegated: "50000003-0000-4000-8000-000000000001",
  fanOut: "50000003-0000-4000-8000-000000000002",
  beside: "50000003-0000-4000-8000-000000000003",
  reviews: "50000003-0000-4000-8000-000000000004",
} as const;

/** LP-07: what the imports of Sessions 4, 5 and 6 recorded, by their number. One launch, three worktrees; Session 6's log has no times. */
export const CLI_IMPORTED: Readonly<Record<number, Record<string, string>>> = {
  4: { from: "2026-11-05T10:02:00.000Z", to: "2026-11-05T10:31:00.000Z", repository: "typed-config", worktree: "wire-commands", branch: "feat/wire-commands", launched_from: "team:typed-config" },
  5: { from: "2026-11-05T10:04:00.000Z", to: "2026-11-05T10:28:00.000Z", repository: "typed-config", worktree: "v1-fixtures", branch: "test/v1-fixtures", launched_from: "team:typed-config" },
  6: { repository: "typed-config", worktree: "error-messages", branch: "fix/error-messages", launched_from: "team:typed-config" },
};

/** A build's `making` before anyone said how its work fits together, with what those three imports recorded. */
export function beforeProposal<T extends { session_order?: unknown; sessions_meta?: unknown }>(making: T): T {
  const { links: _links, ...rest } = making as T & { links?: unknown };
  const order = (making.session_order ?? []) as string[];
  const meta = Object.fromEntries(Object.entries(making.sessions_meta as Record<string, Record<string, unknown>>).map(([key, { parallelWith: _beside, ...entry }]) => {
    const imported = CLI_IMPORTED[order.indexOf(key) + 1];
    return [key, imported ? { ...entry, imported } : entry];
  }));
  return { ...rest, sessions_meta: meta } as T;
}

/** LP-09: a version 3 of `.claude/settings.json`, another hook's, after every turn of the loop. A line it does not give is Stop. */
export function withNewerSettings<T extends { id: string; title: string | null; payload: unknown }>(nodes: readonly T[]): T[] {
  const payloadOf = (node: T) => (node.payload ?? {}) as Record<string, unknown>;
  const second = nodes.find((node) => payloadOf(node).source === SETTINGS_2) as T;
  const { made_by: _step, order: _order, ...payload } = payloadOf(second);
  return [...nodes, { ...second, id: "50000009-0000-4000-8000-000000000003", position: 9_000, payload: { ...payload, source: SETTINGS_2.replace('"Stop"', '"SubagentStop"').replace('"agent": "review"', '"agent": "reviewer"'), based_on: second.id, unplaced: true } }];
}

/** LP-12: the same fan-out with `n` agents, every conversation supplied but the last `missing`: two setups to one, from the two it has. */
export const TASK_TITLE = (at: number) => `Issue ${300 + at}: a config question from the tracker`;
export function withTasks<B extends { making: unknown; nodes: readonly { id: string; title: string | null; payload: unknown }[] }>(build: B, n: number, missing = 0): B {
  const like = (title: string) => build.nodes.find((node) => node.title === title) as B["nodes"][number];
  const reader = like("Issue 212: outDir is ignored in YAML");
  const repro = like("A file with a mistyped key");
  const have = 6;
  const more = Array.from({ length: Math.max(0, n - missing - have) }, (_, at) => {
    const from = at % 3 === 2 ? repro : reader;
    return { ...from, id: `5000000c-0000-4000-8000-${String(at + 1).padStart(12, "0")}`, title: TASK_TITLE(at + 1), position: 9_100 + at, payload: { ...(from.payload as object), order: have + at + 1, returned: `answer ${at + 1}` } };
  });
  const last = build.nodes.indexOf(repro);
  const making = build.making as { links: { id: string; parts: Record<string, unknown>[] }[] };
  const links = making.links.map((link) => (link.id !== CLI_LINKS.fanOut ? link : { ...link, counts: { reported: n, included: n - missing, at_once: "not_recorded" }, parts: link.parts.map((part, at) => (at === 0 ? part : { ...part, count: at === 1 ? n - Math.floor(n / 3) : Math.floor(n / 3) })) }));
  return { ...build, making: { ...making, links }, nodes: [...build.nodes.slice(0, last + 1), ...more, ...build.nodes.slice(last + 1)] } as B;
}

/* `order`: a step's place for each piece it came back with, subagents and outputs in one count, as its session recorded them. */
const plan = (items: string[]) => ({ later: true, variant: "plan", text: items.map((item) => `- ${item}`).join("\n"), plan: { kind: "proposed_approach", items: items.map((text) => ({ text, recorded_state: "completed" })) } });

/** `.claude/settings.json`, first as Session 3 wrote it, then as Step 17 changed it. Text, never run. */
const SETTINGS_1 = ["{", '  "hooks": {', '    "Stop": [', '      { "hooks": [{ "type": "agent", "agent": "review" }] }', "    ]", "  }", "}", ""].join("\n");
const SETTINGS_2 = SETTINGS_1.replace('"agent": "review" }', '"agent": "review", "timeout": 120 }');
const REVIEW_AGENT = [
  "---",
  "name: review",
  "description: Reads the diff after each change and asks for changes",
  "tools: Read, Grep, Bash",
  "---",
  "",
  "Read the diff since the last commit in {base_branch}.",
  "Check that every message names the file and the line, and says what to write instead.",
  "If one does not, ask for changes and say which. If all of them do, say that no changes are needed.",
  "Stop after {max_reviews} reviews.",
  "",
].join("\n");

const LOAD = ['import { readFileSync } from "node:fs";', "", 'import { migrate } from "./migrate";', 'import { config } from "./schema";', "", "export function load(file: string) {", '  return config.parse(migrate(readFileSync(file, "utf8")));', "}", ""].join("\n");
/** 12 lines: the conflict as the builder resolved it. */
const LOAD_MERGED = ['import { readFileSync } from "node:fs";', "", 'import { explain } from "./errors";', 'import { migrate } from "./migrate";', 'import { config } from "./schema";', "", "export function load(file: string) {", '  const read = config.safeParse(migrate(readFileSync(file, "utf8")));', "  if (!read.success) throw new Error(explain(file, read.error));", "  return read.data;", "}", "// Both branches changed this function."].join("\n");

/** What an issue reader or a repro writer was given and what it sent back. Six of the 20 conversations were supplied. */
const issue = (order: number, title: string, returned: string, messages: number, from: "Issue reader" | "Repro writer") => ({ kind: "agent_config" as const, title, payload: { order, model: "GPT-5.5", system_prompt: "", returned, messages }, from: [from, 1] as [string, number] });
/** A review the hook started: a Check inside the turn it read. */
const review = (title: string, passing: string) => ({ kind: "eval_run" as const, title, payload: { tested: "The diff since the last turn", passing, method: "review", reviewer: "model", reviewer_model: "Opus 5.5" } });

const [read, issues, schema, commands, tests, errors, ...rest] = cliPlainSessions;
const onto = (session: SessionSpec, by: number): SessionSpec => ({ ...session, steps: session.steps.map((step) => ({ ...step, moment: step.moment + by })) });
const with_ = (step: StepSpec, more: Partial<StepSpec>): StepSpec => ({ ...step, ...more });

const cliSessions: SessionSpec[] = [
  // Session 1: Step 1 plans, three subagents read, and config-audit.md combines what they returned.
  {
    ...read,
    steps: [
      with_(read.steps[0], {
        title: "List every config read in the codebase",
        makes: [
          ["text", "Split the reading three ways, then merge", plan(["Read src/commands, src/config and test/ at the same time", "Have each return a list of keys and defaults", "Merge the three lists into config-audit.md"])],
          ["document", "config-audit.md", { order: 5, size: 9_200, summary: "Every config read, with its default and the file that reads it" }],
        ],
        inside: [
          { kind: "agent_config", title: "Read src/commands and list each config key", payload: { order: 2, model: "Haiku 5.5", system_prompt: "", returned: "31 keys", messages: 14, tokens: 36_000 } },
          { kind: "agent_config", title: "Read src/config and list defaults", payload: { order: 3, model: "Haiku 5.5", system_prompt: "", returned: "18 defaults", messages: 9, tokens: 27_000 } },
          { kind: "agent_config", title: "Read test/ and list keys the tests set", payload: { order: 4, model: "Haiku 5.5", system_prompt: "", returned: "12 keys", messages: 8, tokens: 21_000 } },
        ],
      }),
      read.steps[1],
    ],
  },
  // Session 2: Step 3 starts 20 agents from two setups; six conversations came with the session, and how many ran at once did not.
  {
    ...issues,
    steps: [
      with_(issues.steps[0], {
        title: "Find every open issue about config and say what each needs",
        makes: [["document", "config-issues.md", { order: 7, size: 12_300, summary: "What each of the 40 issues needs, duplicates merged" }]],
        setups: [
          { kind: "agent_config", title: "Issue reader", payload: { model: "GPT-5.5", system_prompt: "Read one issue and return a short summary: what the person expected, what happened and what would fix it." } },
          { kind: "agent_config", title: "Repro writer", payload: { model: "GPT-5.5", system_prompt: "Write the smallest config file that fails the way the issue says." } },
        ],
        inside: [
          issue(1, "Issue 212: outDir is ignored in YAML", "a summary: the loader reads only JSON", 6, "Issue reader"),
          issue(2, "Issue 230: a typo in a key is silent", "a summary: the CLI starts with the default and says nothing", 5, "Issue reader"),
          issue(3, "Issue 241: port is read twice", "a summary: serve reads it from the file, then from the environment", 7, "Issue reader"),
          issue(4, "Issue 255: no file says which key won", "a summary: nothing says where a value came from", 4, "Issue reader"),
          issue(5, "A YAML file whose outDir is ignored", "a 3 line file that builds into dist", 9, "Repro writer"),
          issue(6, "A file with a mistyped key", "a 2 line file that starts on the default port", 8, "Repro writer"),
        ],
      }),
    ],
  },
  // Session 3 ends by setting up the review that Session 6 repeats.
  {
    ...schema,
    steps: [
      ...schema.steps,
      { kind: "prompt", later: true, title: "Have an agent review every change before you stop", moment: 6, makes: [
        ["code", ".claude/settings.json", { as: "settings-1", language: "json", source: SETTINGS_1, defines: [CLI_LINKS.reviews] }],
        ["code", ".claude/agents/review.md", { language: "other", source: REVIEW_AGENT, defines: [CLI_LINKS.reviews] }],
      ] },
    ],
  },
  // Sessions 4, 5 and 6 ran beside each other, each on its own branch.
  {
    ...onto(commands, 1),
    beside: [5, 6],
    facts: { ownCopy: "feat/wire-commands", isolation: "worktree" },
    steps: [
      ...onto(commands, 1).steps,
      { kind: "prompt", later: true, title: "Load the config once and pass it to each command", moment: 9, uses: ["src/commands/build.ts", "src/commands/deploy.ts"], makes: [["code", "src/config/load.ts", { as: "load-1", source: LOAD }]] },
    ],
  },
  {
    ...onto(tests, 1),
    beside: [4, 6],
    facts: { ownCopy: "test/v1-fixtures", isolation: "worktree" },
    steps: [
      ...onto(tests, 1).steps,
      // The join: an ordinary manual step whose three inputs are the three sessions' branches.
      { kind: "manual_step", later: true, title: "Merge the three branches", text: "Read each branch, then approved it\nMerged them into main", moment: 10, branches: [4, 5, 6], extra: { where: { kind: "terminal" } }, makes: [
        ["command", "git merge feat/wire-commands test/v1-fixtures", { requested_by: "builder", harness: null, end: { kind: "exit", code: 0 } }],
        ["command", "git merge fix/error-messages", { requested_by: "builder", harness: null, note: "fixed by hand in 14.3", end: { kind: "exit", code: 1 }, output: { text: "CONFLICT (content): Merge conflict in src/config/load.ts", lines: 1 } }],
        ["code", "src/config/load.ts", { version_of: "load-1", source: LOAD_MERGED, summary: "The conflict as the builder resolved it" }],
      ] },
    ],
  },
  {
    ...errors,
    beside: [4, 5],
    facts: { ownCopy: "fix/error-messages" },
    steps: [
      with_(errors.steps[0], { title: "Make every schema error name the file and the line", moment: 11, makes: [["code", "src/config/errors.ts", { as: "errors-1" }]], inside: [review("Asks for changes: the line is off by one in YAML", "Every message names the right line")] }),
      { kind: "prompt", later: true, title: "Count the lines in YAML from one", moment: 12, uses: ["errors-1"], makes: [["code", "src/config/errors.ts", { as: "errors-2", version_of: "errors-1" }]], inside: [review("Asks for changes: a missing key names no file", "Every message names a file")] },
      { kind: "prompt", later: true, title: "Name the file when a key is missing, and give the review two minutes", moment: 13, uses: ["errors-2"], makes: [
        ["code", "src/config/errors.ts", { as: "errors-3", version_of: "errors-2" }],
        ["code", ".claude/settings.json", { as: "settings-2", version_of: "settings-1", language: "json", source: SETTINGS_2, defines: [CLI_LINKS.reviews] }],
      ], inside: [review("Asks for changes: two messages say the same thing", "Each message says one thing")] },
      { kind: "prompt", later: true, title: "Stop here: the messages read well", moment: 14, uses: ["errors-3"], inside: [review("No changes asked for", "Every message names the file, the line and what to write")] },
      with_(errors.steps[1], { moment: 15, uses: ["errors-3"] }),
    ],
  },
  ...rest.map((session) => onto(session, 5)),
];

/** The reference README's sample data as links. A subagent and a step are steps by their node ids; a session is its key. */
const links = ({ node, session }: LinkNames): Record<string, unknown>[] => {
  const step = (name: string) => ({ type: "step", node: node(name) });
  const beside = [4, 5, 6].map((n) => ({ type: "session", key: session(n) }));
  return [
    {
      id: CLI_LINKS.delegated, kind: "combines", source: "session", source_session: session(1), intent: "recorded",
      parts: [step("Read src/commands and list each config key"), step("Read src/config and list defaults"), step("Read test/ and list keys the tests set")],
      joined_in: node("config-audit.md"),
    },
    {
      id: CLI_LINKS.fanOut, kind: "each", source: "session", source_session: session(2), intent: "recorded",
      parts: [step("Find every open issue about config and say what each needs"), { type: "agent", node: node("Issue reader"), version: 1, count: 14 }, { type: "agent", node: node("Repro writer"), version: 1, count: 6 }],
      counts: { reported: 20, included: 6, at_once: "not_recorded" }, tasks: "chosen_during", joined_in: node("config-issues.md"),
    },
    { id: CLI_LINKS.beside, kind: "parallel", source: "you_said", intent: "recorded", parts: beside, joined_in: node("Merge the three branches") },
    {
      id: CLI_LINKS.reviews, kind: "repeats", source: "file", source_session: session(6), intent: "set_up", what: "reviews",
      parts: ["Make every schema error name the file and the line", "Count the lines in YAML from one", "Name the file when a key is missing, and give the review two minutes", "Stop here: the messages read well"].map(step),
      definition: { node: node("settings-2"), version: "2" },
      rule_from: { node: node("settings-2"), version: "2" },
      rule: { when: "Claude Code stops after a change", then: "a review agent reads the diff", continue: "the review asks for changes", stop: "after 3 reviews, or when the builder stops it" },
      limit: { n: 3, of: "cycles" }, counts: { reported: 4, included: 4 },
    },
  ];
};

export const cli = makeBuild({ ...cliSpec, sessions: cliSessions, links });
