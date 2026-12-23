// MV-00: three more builds for the Map, each its own shape and colours, from design/prompts/mv-series/source/builds.ts.txt.
// Hypothetical data only. `map_lines` is dropped (the MV README has no thicker lines). No Playwright import: the dev page reads
// this file too.
// TR-00 Part 1: the builds are under the tile rule (design/reference/tile-rule/README.md). Everything a step made says so
// (`made_by`) with its place in that step (`order`), and a made file is no tile of its own (no `step: true`). The CLI build's
// Session 3 and the newsletter's Session 7 carry the README's sample data: a plan and its revision, three commands, a Check's
// `tried_with` and a workflow file. `legacyBuilds` keeps the shape these builds had before, so TR-02 can show old builds still read.
import { ME } from "./build";

type Kind = "prompt" | "document" | "code" | "dataset" | "eval_run" | "manual_step" | "integration" | "agent_config" | "system_prompt" | "command" | "text";
/**
 * One piece a step made: its kind, its name, and payload keys of its own. In `extra`, `as` names the piece for `uses`, `revision_of`
 * and `tried_with` when its name is not unique (two runs of one command), and `revision_of` names an earlier plan. Neither is stored.
 * TR-05: `ran_against` names the pieces a command ran against (stored as `uses`) and `log_line` its line in the session's log (`source_ref`).
 */
type Made = [Kind, string, Record<string, unknown>?];
/** LP-00: a tile inside a step: a subagent it started or a Check in it, or (`setups`) an agent it set up, with its payload. `as` names it for a link. */
interface Inner { kind: "agent_config" | "eval_run"; title: string; as?: string; payload: Record<string, unknown>; /** The setup it was started from, by name, with the version it used. */ from?: [string, number] }
/**
 * One step: its kind, title, words, moment, what it made (outputs, no moment of their own) and which earlier outputs it uses. `tried_with` names commands, for a Check.
 * LP-00: `later` is a step the LP series added, `inside` the tiles inside it, `setups` the agents it set up, `branches` the sessions
 * (1-based) whose branch it takes in.
 */
export interface StepSpec { kind: Kind; title: string; text?: string; moment: number; makes?: Made[]; uses?: string[]; tried_with?: string[]; extra?: Record<string, unknown>; later?: true; inside?: Inner[]; setups?: Inner[]; branches?: number[] }
/** LP-00: `beside` is the sessions (1-based) it ran at the same time as, `facts` what else `sessions_meta` holds of it. */
export interface SessionSpec { tool: string; model: string; date: string; title: string; part: string; withAbove?: boolean; description?: string; picture?: string; layout?: "stack" | "centre" | "picture" | "picture-left"; align?: "left" | "centre" | "right" | "full"; fill?: string; beside?: number[]; facts?: Record<string, unknown>; steps: StepSpec[] }
/** LP-00: what a link names: a step or a piece by its name, a session by its number. */
export interface LinkNames { node: (name: string) => string; session: (n: number) => string }
export interface BuildSpec { n: number; slug: string; title: string; outcome: string; parts: [string, string][]; canvas: string; sessions: SessionSpec[]; /** LP-00: `making.links`, in the shape of design/reference/loops/README.md. */ links?: (names: LinkNames) => Record<string, unknown>[] }

/**
 * `rule`: the shape the tile rule reads. `legacy`: the shape these builds had on main before TR-00 (made files are tiles, `step: true`,
 * with no `order`; no commands, plans, workflow or `tried_with`), under build and node ids of their own so both can be seeded at once.
 */
export type FixtureShape = "rule" | "legacy";

/** The kinds that exist only under the tile rule. A legacy build drops them. */
const RULE_ONLY: ReadonlySet<Kind> = new Set<Kind>(["command", "text"]);
const T = "2026-11-20T09:00:00Z";
const pad = (n: number) => String(n).padStart(12, "0");

export function makeBuild(spec: BuildSpec, shape: FixtureShape = "rule") {
  const rule = shape === "rule";
  // A legacy copy is the same build under other ids: build 7 for build 2, 8 for 3, 9 for 4.
  const n = rule ? spec.n : spec.n + 5;
  const buildId = `10000000-0000-4000-8000-0000000000b${n}`;
  const key = (i: number) => `typed-2000000${n}-0000-4000-8000-${pad(i + 1)}`;
  let seq = 0;
  const nid = () => `3000000${n}-0000-4000-8000-${pad(++seq)}`;
  // The pieces the tile rule adds take ids from 501 up, so every id main had stays the id of the same node.
  let added = 500;
  const addedId = () => `3000000${n}-0000-4000-8000-${pad(++added)}`;
  // LP-00: what the LP series adds takes ids from 601 up, for the same reason.
  let later = 600;
  const laterId = () => `3000000${n}-0000-4000-8000-${pad(++later)}`;
  const nodes: Record<string, unknown>[] = [];
  const named = new Map<string, string>(); // output title -> node id
  const moments: Record<string, number> = {};
  const boxes: Record<string, unknown> = {};
  const meta: Record<string, unknown> = {};
  spec.sessions.forEach((s, i) => {
    const k = key(i);
    meta[k] = { tool: s.tool, model: s.model, date: s.date, title: s.title, workstream: s.part, ...(s.withAbove ? { withAbove: true } : null), messages: 6 + i, ...(s.beside ? { parallelWith: s.beside.map((other) => key(other - 1)) } : null), ...s.facts };
    boxes[k] = { description: s.description, picture: s.picture, layout: s.layout, align: s.align, fill: s.fill };
    for (const st of s.steps) {
      const id = st.later ? laterId() : nid();
      moments[id] = st.moment;
      if (!named.has(st.title)) named.set(st.title, id);
      const uses = [
        ...(st.uses ?? []).map((name) => named.get(name)).filter(Boolean).map((node_id) => ({ kind: "output", node_id })),
        ...(st.branches ?? []).map((other) => ({ kind: "branch", node_id: key(other - 1) })),
      ];
      const payload: Record<string, unknown> = { session: k, ...(st.extra ?? {}) };
      // TR-00 (reference README, Decision 9): a Check names the commands it was tried with, by node id.
      if (rule && st.tried_with) payload.tried_with = st.tried_with.map((name) => named.get(name)).filter(Boolean);
      if (st.kind === "prompt" || st.kind === "system_prompt") Object.assign(payload, { model: s.model, text: st.text ?? st.title, uses });
      // MV-01 answer 1: a system prompt added from Add is a tile (`step: true`, CA-15 P9), so the List and the Map both draw it,
      // even in a session that holds nothing else (the newsletter's House style).
      if (st.kind === "system_prompt") payload.step = true;
      if (st.kind === "eval_run") Object.assign(payload, { tested: st.text ?? st.title, passing: "Every case passes", status: "pass", uses });
      if (st.kind === "manual_step") Object.assign(payload, { text: st.text ?? st.title, tool: s.tool, ...(uses.length > 0 ? { uses } : null) });
      if (st.kind === "dataset") Object.assign(payload, { step: true, description: st.text ?? st.title, format: "csv", columns: ["id", "value"] });
      if (st.kind === "integration") Object.assign(payload, { step: true, service: st.title, connection: "mcp", scopes: st.text ?? "" });
      if (st.kind === "agent_config") Object.assign(payload, { model: s.model, system_prompt: st.text ?? st.title, uses, trigger: { kind: "event", detail: "a new item arrives" } });
      nodes.push({ id, build_id: buildId, parent_id: null, position: nodes.length, type: st.kind, title: st.title, note: null, payload, source_ref: null, event_id: null, is_gap: false, created_at: T });
      const from = (inner: Inner) => (inner.from ? { uses: [{ kind: "output", node_id: named.get(inner.from[0]), agent_version: inner.from[1] }] } : null);
      const innerRow = (inner: Inner, parent: string | null, position: number, payload: Record<string, unknown>) => {
        const innerId = laterId();
        named.set(inner.as ?? inner.title, innerId);
        nodes.push({ id: innerId, build_id: buildId, parent_id: parent, position, type: inner.kind, title: inner.title, note: null, payload: { session: k, ...inner.payload, ...from(inner), ...payload }, source_ref: null, event_id: null, is_gap: false, created_at: T });
      };
      for (const setup of st.setups ?? []) innerRow(setup, null, nodes.length, { made_by: id });
      (st.inside ?? []).forEach((inner, at) => innerRow(inner, id, at + 1, inner.kind === "agent_config" ? { subagent: true } : {}));
      let order = 0;
      for (const [kind, name, own = {}] of st.makes ?? []) {
        if (!rule && (RULE_ONLY.has(kind) || own.workflow)) continue;
        const { as, revision_of: revisionOf, ran_against: ranAgainst, log_line: logLine, note = null, later: isLater = st.later, version_of: versionOf, ...keys } = own as { as?: string; revision_of?: string; ran_against?: string[]; log_line?: number; note?: string; later?: true; version_of?: string } & Record<string, unknown>;
        // `version_of` names the piece of code this one is a later version of (stored as `based_on`).
        const basedOn = versionOf ? { based_on: named.get(versionOf) } : null;
        const oid = isLater ? laterId() : RULE_ONLY.has(kind) || keys.workflow ? addedId() : nid();
        named.set((as as string | undefined) ?? name, oid);
        const op: Record<string, unknown> = { session: k, made_by: id, ...(rule ? { order: ++order } : null) };
        if (kind === "code") Object.assign(op, { filename: name, language: "ts", source: `// ${name}\nexport {};\n`, tool: s.tool, ...keys, ...basedOn });
        else if (kind === "command") Object.assign(op, { command: name, requested_by: "harness", harness: s.tool, ...keys, ...(ranAgainst ? { uses: ranAgainst.map((used) => named.get(used)).filter(Boolean).map((node_id) => ({ kind: "output", node_id })) } : null) });
        else if (kind === "text") {
          const plan = keys.plan as Record<string, unknown> | undefined;
          Object.assign(op, { heading: name, ...keys, ...(plan && revisionOf ? { plan: { ...plan, revision_of: named.get(revisionOf) } } : null) });
        } else Object.assign(op, { ...(rule ? null : { step: true }), title: name, size: 24_000, summary: `Made by ${st.title}`, ...keys });
        const title = kind === "code" ? name : null;
        nodes.push({ id: oid, build_id: buildId, parent_id: null, position: nodes.length, type: kind, title, note, payload: op, source_ref: logLine ? { source: s.tool, session_id: k, index: st.moment, record_index: logLine } : null, event_id: null, is_gap: false, created_at: T });
      }
    }
  });
  const order = spec.sessions.map((_, i) => key(i));
  const links = spec.links?.({ node: (name) => named.get(name) ?? "", session: (n) => key(n - 1) });
  const making = {
    sessions: [],
    workstreams: spec.parts.map(([k, name]) => ({ key: k, name })),
    part_labels: "numbers",
    session_order: order,
    sessions_meta: meta,
    map_moments: moments,
    map_boxes: boxes,
    map_canvas: spec.canvas,
    ...(links ? { links } : null),
  };
  const build = {
    id: buildId, creator_id: ME, slug: rule ? spec.slug : `${spec.slug}-legacy`, title: spec.title, outcome: spec.outcome, shape: "app", status: "published", completeness: 0,
    hero_node_id: null, cover_media_id: null, parent_build_id: null, rebuild_note: null, made_with: [...new Set(spec.sessions.map((s) => s.tool))],
    created_at: T, updated_at: T, published_at: "2026-12-01T10:00:00Z", making,
  };
  const sessions = order.map((k, i) => ({ build_id: buildId, session_key: k, import_id: null, position: i, collapsed: false }));
  return { build, nodes, sessions };
}

/* TR-00: the plan Step 4 of the CLI build came back with, as the reference README's sample data has it. */
const PLAN_TEXT = "Read every key through one zod schema. Load v1 files through a migration so nothing breaks on upgrade. Then move each command to the typed config, one per commit.";
const PLAN_ITEMS = [
  { text: "Write the schema from config-by-command.md", recorded_state: "completed" },
  { text: "Add a migration for v1 files", recorded_state: "completed" },
  { text: "Move build, serve, deploy and init to the schema", recorded_state: "pending" },
  { text: "Turn schema errors into messages that name the file and line", recorded_state: "pending" },
];
/* TR-05: the two test runs, whole as the session kept them: 31 lines and 29. */
const VITEST_FAILED = [
  " RUN  v3.2.4 /work/cli",
  "",
  " ❯ test/migrate.test.ts (6 tests | 1 failed) 41ms",
  "   ✓ loads a v1 file with no keys",
  "   ✓ renames output to outDir",
  "   ✓ keeps unknown keys under legacy",
  "   × keeps comments in a v1 YAML file",
  "   ✓ reads JSON and YAML alike",
  "   ✓ writes nothing to disk",
  "",
  " Failed Tests 1",
  "",
  "   expected:",
  "     # build output",
  "     outDir: dist",
  "   received:",
  "     outDir: dist",
  "",
  " ❯ test/migrate.test.ts:58:22",
  "     56|   const out = toYaml(migrate(v1));",
  "     57|   expect(out).toContain(\"outDir: dist\");",
  "     58|   expect(out).toContain(\"# build output\");",
  "       |               ^",
  "     59| });",
  "",
  " FAIL  test/migrate.test.ts > keeps comments",
  "AssertionError: expected 'outDir: dist' to",
  "  contain '# build output'",
  " Test Files  1 failed (1)",
  "      Tests  1 failed | 5 passed (6)",
  "   Duration  1.80s",
].join("\n");
const VITEST_PASSED = [
  " RUN  v3.2.4 /work/cli",
  "",
  " ✓ test/migrate.test.ts (6 tests) 38ms",
  "   ✓ loads a v1 file with no keys",
  "   ✓ renames output to outDir",
  "   ✓ keeps unknown keys under legacy",
  "   ✓ keeps comments in a v1 YAML file",
  "   ✓ reads JSON and YAML alike",
  "   ✓ writes nothing to disk",
  "",
  " stdout | test/migrate.test.ts > loads a v1 file with no keys",
  " migrated 0 keys",
  "",
  " stdout | test/migrate.test.ts > renames output to outDir",
  " migrated 1 key: output to outDir",
  "",
  " stdout | test/migrate.test.ts > keeps unknown keys under legacy",
  " migrated 2 keys, 1 kept under legacy",
  "",
  " stdout | test/migrate.test.ts > keeps comments in a v1 YAML file",
  " migrated 1 key, 3 comments kept",
  "",
  " stdout | test/migrate.test.ts > reads JSON and YAML alike",
  " migrated 4 keys",
  "",
  " Test Files  1 passed (1)",
  "      Tests  6 passed (6)",
  "   Start at  14:22:07",
  "   Duration  1.70s",
].join("\n");

/* TR-00: the newsletter's n8n workflow, credential names only, the auth header removed on import. */
const SEND_WORKFLOW = {
  platform: "n8n",
  nodes: [
    { key: "n1", name: "Every Monday 07:00", type: "Schedule Trigger" },
    { key: "n2", name: "Get the approved page", type: "Notion", credential: "Notion account" },
    { key: "n3", name: "Approved?", type: "Filter" },
    { key: "n4", name: "Create campaign", type: "Mailchimp", credential: "Mailchimp account" },
    { key: "n5", name: "Send campaign", type: "Mailchimp" },
  ],
  edges: [{ from: "n1", to: "n2" }, { from: "n2", to: "n3" }, { from: "n3", to: "n4", label: "true" }, { from: "n4", to: "n5" }],
  to_use: [
    { action: "connect", what: "Notion", where: "n2", note: "Read access to the newsletter database" },
    { action: "connect", what: "Mailchimp", where: "n4" },
    { action: "replace", what: "Database ID", where: "n2" },
    { action: "replace", what: "Audience ID", where: "n4" },
  ],
  importable: true,
};
/* TR-07: the file as it is kept: what n8n exports, less the header that was removed. */
const SEND_FILE = JSON.stringify({ name: "Send the issue", nodes: SEND_WORKFLOW.nodes.map(({ key, name, type, credential }) => ({ id: key, name, type, ...(credential ? { credentials: { account: { name: credential } } } : null) })), connections: {} }, null, 2);

/* A newsletter made from a podcast every week: automation, a light canvas in amber. */
const newsletterSpec: BuildSpec = {
  n: 2, slug: "podcast-to-newsletter", title: "Podcast to weekly newsletter", canvas: "paper",
  outcome: "Every Friday's episode becomes Monday's newsletter: transcript, draft, cover art, an editor's read, then sent.",
  parts: [["c", "Capture"], ["w", "Write"], ["s", "Send"]],
  sessions: [
    { tool: "n8n", model: "Workflow", date: "2026-11-17", title: "Episode watcher", part: "c", fill: "amber", align: "left", description: "Watches the feed and starts the week's run when a new episode lands.", steps: [
      { kind: "integration", title: "Podcast RSS feed", text: "Polls the feed every hour", moment: 1 },
      { kind: "prompt", title: "Pull the new episode and its show notes", moment: 2, makes: [["document", "episode-142.mp3"]] },
    ] },
    { tool: "claude", model: "Opus 5.5", date: "2026-11-17", title: "House style", part: "c", withAbove: true, fill: "amber", align: "left", description: "The voice every issue is written in, kept once.", steps: [
      { kind: "system_prompt", title: "The newsletter's voice", text: "Write like the hosts talk: warm, concrete, no hype. British English. 600 words at most.", moment: 1 },
    ] },
    { tool: "elevenlabs", model: "Scribe", date: "2026-11-18", title: "Transcript", part: "w", fill: "none", description: "Speaker-labelled transcript with timestamps.", steps: [
      { kind: "prompt", title: "Transcribe with both speakers named", moment: 3, uses: ["episode-142.mp3"], makes: [["document", "transcript-142.md"]] },
    ] },
    { tool: "claude", model: "Sonnet 5.5", date: "2026-11-19", title: "Draft the issue", part: "w", fill: "amber", layout: "picture", picture: "newsletter.jpg", description: "Three ideas from the episode, each with the line it came from.", steps: [
      { kind: "prompt", title: "Pick three ideas and draft the issue", moment: 4, uses: ["transcript-142.md"], makes: [["document", "issue-142.md"]] },
      { kind: "eval_run", title: "Under 600 words, every quote checked", moment: 5, uses: ["issue-142.md"] },
    ] },
    { tool: "chatgpt", model: "GPT Image 2", date: "2026-11-19", title: "Cover art", part: "w", withAbove: true, fill: "none", layout: "picture", picture: "cover.jpg", description: "One square cover in the show's colours.", steps: [
      { kind: "prompt", title: "A square cover from the episode title", moment: 4, makes: [["document", "cover-142.png"]] },
    ] },
    { tool: "notion", model: "Review", date: "2026-11-20", title: "Editor's read", part: "s", fill: "amber", align: "centre", description: "A person reads it before it goes.", steps: [
      { kind: "manual_step", title: "Read, fix and approve in Notion", text: "Open the draft page\nFix anything that sounds wrong\nTick Approved", moment: 6 },
    ] },
    { tool: "n8n", model: "Workflow", date: "2026-11-24", title: "Send", part: "s", fill: "amber", align: "centre", description: "Sends at 7am on Monday to the list.", steps: [
      // TR-00: the tile rule's workflow, 7.1, a File that says what it needs (reference README, Decision 8).
      { kind: "prompt", title: "Send the approved issue with its cover", moment: 7, uses: ["issue-142.md", "cover-142.png"], makes: [
        ["document", "send-the-issue.json", { title: "Send the issue", filename: "send-the-issue.json", size: 14_000, mime: "application/json", summary: "Every Monday at 07:00, takes the page the editor approved and sends it as a Mailchimp campaign.", workflow: SEND_WORKFLOW, text: SEND_FILE, completeness: { secrets_removed: [{ kind: "authentication_header", count: 1 }] } }],
      ] },
    ] },
  ],
};
export const newsletter = makeBuild(newsletterSpec);

/* A long coding build: a CLI moved to typed config. Slate canvas, blue boxes. LP-00: as it was before the LP series (`cli-plain`); `./loops.ts` adds the rest. */
export const cliPlainSessions: SessionSpec[] = [
  { tool: "claude-code", model: "Opus 5.5", date: "2026-11-03", title: "Read the codebase", part: "a", fill: "blue", description: "Map every place config is read today.", steps: [
    { kind: "prompt", title: "List every config read and its default", moment: 1, makes: [["document", "config-audit.md"]] },
    { kind: "prompt", title: "Group the reads by command", moment: 2, uses: ["config-audit.md"], makes: [["document", "config-by-command.md"]] },
  ] },
  { tool: "cursor", model: "GPT-5.5", date: "2026-11-03", title: "Old issues", part: "a", withAbove: true, fill: "none", description: "What users have tripped over.", steps: [
    { kind: "prompt", title: "Summarise the 40 config issues", moment: 1, makes: [["document", "config-issues.md"]] },
  ] },
  { tool: "claude-code", model: "Opus 5.5", date: "2026-11-04", title: "The schema", part: "b", fill: "blue", align: "full", description: "One zod schema, every key typed and documented.", steps: [
    // TR-00: the tile rule's sample data. Step 4 holds 4.1 the plan and 4.2 the schema; Step 5 holds 5.1 the plan's revision,
    // 5.2 the migration and 5.3 to 5.5 three commands; the Check, Step 6, was tried with 5.4 and 5.5.
    { kind: "prompt", title: "Write the schema from the audit", moment: 3, uses: ["config-by-command.md", "config-issues.md"], makes: [
      ["text", "One typed schema, then the commands", { log_line: 171, variant: "plan", text: PLAN_TEXT, plan: { kind: "proposed_approach", items: PLAN_ITEMS, states_from: "Claude Code's to-do list", states_at: "end of Session 3" } }],
      ["code", "src/config/schema.ts"],
    ] },
    { kind: "prompt", title: "Add the migration from v1 files", moment: 4, uses: ["src/config/schema.ts"], makes: [
      ["text", "Run the migration once, when the file loads", { as: "plan-revision", revision_of: "One typed schema, then the commands", log_line: 196, variant: "plan", text: "Run the migration once, when the file loads, not on every read.", plan: { kind: "proposed_approach", items: [PLAN_ITEMS[0], { text: "Run the migration once, when a v1 file loads", recorded_state: "completed" }, PLAN_ITEMS[2], PLAN_ITEMS[3]] } }],
      ["code", "src/config/migrate.ts"],
      ["command", "npx tsc --noEmit", { as: "tsc", ran_against: ["src/config/migrate.ts"], log_line: 214, shell: "bash", where: "project root", end: { kind: "exit", code: 0 }, duration_ms: 3200 }],
      ["command", "npx vitest run test/migrate.test.ts", { as: "vitest-first", note: "before the fix", ran_against: ["src/config/migrate.ts"], log_line: 218, shell: "bash", where: "project root", end: { kind: "exit", code: 1 }, duration_ms: 1800, output: { text: VITEST_FAILED, lines: 31 } }],
      ["command", "npx vitest run test/migrate.test.ts", { as: "vitest-second", note: "after the fix", ran_against: ["src/config/migrate.ts"], log_line: 231, shell: "bash", where: "project root", end: { kind: "exit", code: 0 }, duration_ms: 1700, output: { text: VITEST_PASSED, lines: 29 } }],
    ] },
    { kind: "eval_run", title: "Every v1 fixture loads", moment: 5, uses: ["src/config/migrate.ts"], tried_with: ["vitest-first", "vitest-second"] },
  ] },
  { tool: "codex", model: "GPT-5.3-Codex", date: "2026-11-05", title: "Wire the commands", part: "b", fill: "blue", description: "Each command reads the typed config.", steps: [
    { kind: "prompt", title: "Replace reads in build and serve", moment: 6, uses: ["src/config/schema.ts"], makes: [["code", "src/commands/build.ts"]] },
    { kind: "prompt", title: "Replace reads in deploy and init", moment: 7, uses: ["src/config/schema.ts"], makes: [["code", "src/commands/deploy.ts"]] },
  ] },
  { tool: "cursor", model: "GPT-5.5", date: "2026-11-05", title: "Tests", part: "b", withAbove: true, fill: "none", description: "Tests written alongside the commands.", steps: [
    { kind: "prompt", title: "Tests for build and serve", moment: 6, uses: ["src/config/schema.ts"], makes: [["code", "test/build.test.ts"]] },
    { kind: "prompt", title: "Tests for deploy and init", moment: 7, makes: [["code", "test/deploy.test.ts"]] },
    { kind: "eval_run", title: "312 tests pass", moment: 8, uses: ["test/build.test.ts", "test/deploy.test.ts"] },
  ] },
  { tool: "claude-code", model: "Sonnet 5.5", date: "2026-11-06", title: "Errors people can read", part: "c", fill: "blue", align: "centre", description: "A wrong key says which file, which line and what to write.", steps: [
    { kind: "prompt", title: "Turn schema errors into plain messages", moment: 9, uses: ["src/config/schema.ts"], makes: [["code", "src/config/errors.ts"]] },
    { kind: "eval_run", title: "Every error names the file and line", moment: 10, uses: ["src/config/errors.ts"] },
  ] },
  { tool: "codex", model: "GPT-5.3-Codex", date: "2026-11-07", title: "Docs", part: "c", fill: "none", description: "The reference page made from the schema.", steps: [
    { kind: "prompt", title: "Generate the config reference", moment: 11, uses: ["src/config/schema.ts"], makes: [["document", "docs/config.md"]] },
  ] },
  { tool: "claude", model: "Opus 5.5", date: "2026-11-08", title: "Release notes", part: "c", fill: "none", description: "What changes for people upgrading.", steps: [
    { kind: "prompt", title: "Write the upgrade notes", moment: 12, uses: ["src/config/migrate.ts", "docs/config.md"], makes: [["document", "UPGRADING.md"]] },
  ] },
  { tool: "claude-code", model: "Haiku 5.5", date: "2026-11-10", title: "Release", part: "d", fill: "blue", align: "centre", description: "Version, changelog, tag.", steps: [
    { kind: "prompt", title: "Bump to 3.0 and write the changelog", moment: 13, uses: ["UPGRADING.md"], makes: [["document", "CHANGELOG.md"]] },
    { kind: "manual_step", title: "Tag and publish to npm", text: "git tag v3.0.0\nnpm publish", moment: 14 },
  ] },
];
export const cliSpec: BuildSpec = {
  n: 3, slug: "cli-typed-config", title: "Typed config for an open-source CLI", canvas: "slate",
  outcome: "A CLI's 60 loose config reads replaced by one typed schema, with a migration, readable errors and generated docs.",
  parts: [["a", "Understand"], ["b", "Schema and commands"], ["c", "Errors and docs"], ["d", "Release"]],
  sessions: cliPlainSessions,
};
/** LP-00: the CLI build with no subagents, fan-out, loop, join or links, under ids of its own. */
export const cliPlain = makeBuild({ ...cliSpec, n: 5, slug: "cli-typed-config-plain", title: `${cliSpec.title}, plain` });

/* Launch visuals for a coffee roaster: images in parallel, a plum canvas in violet. */
const launchSpec: BuildSpec = {
  n: 4, slug: "roaster-spring-launch", title: "Spring launch visuals for a coffee roaster", canvas: "#1D1922",
  outcome: "A moodboard, three label designs, a poster and six social posts for a single-origin spring release.",
  parts: [["m", "Direction"], ["d", "Designs"], ["o", "Out"]],
  sessions: [
    { tool: "claude", model: "Opus 5.5", date: "2026-11-11", title: "The brief", part: "m", fill: "violet", align: "left", description: "Tasting notes, audience and the three words the release should feel like.", steps: [
      { kind: "prompt", title: "Turn the roaster's notes into a brief", moment: 1, makes: [["document", "brief.md"]] },
    ] },
    { tool: "midjourney", model: "v8", date: "2026-11-11", title: "Moodboard", part: "m", withAbove: true, fill: "none", layout: "picture", picture: "mood.jpg", description: "Spring light, paper textures, pale greens.", steps: [
      { kind: "prompt", title: "Twelve images for the mood", moment: 1, makes: [["document", "moodboard.png"]] },
      { kind: "prompt", title: "Four more in the chosen direction", moment: 2, makes: [["document", "direction.png"]] },
    ] },
    { tool: "chatgpt", model: "GPT-5.5", date: "2026-11-12", title: "Names and lines", part: "d", fill: "violet", align: "right", description: "A name for the release and a line for each post.", steps: [
      { kind: "prompt", title: "Ten names, then the short list", moment: 3, uses: ["brief.md"], makes: [["document", "names.md"]] },
    ] },
    { tool: "figma", model: "Figma Make", date: "2026-11-12", title: "Labels", part: "d", withAbove: true, fill: "violet", layout: "picture-left", picture: "labels.jpg", description: "Three label designs on the bag's dieline.", steps: [
      { kind: "prompt", title: "Three labels from the direction", moment: 3, uses: ["direction.png", "brief.md"], makes: [["document", "labels.fig"]] },
      { kind: "manual_step", title: "Print and pick one with the roaster", text: "Print all three\nPick one at the roastery", moment: 4 },
    ] },
    { tool: "canva", model: "Magic Design", date: "2026-11-14", title: "Poster and posts", part: "o", fill: "none", layout: "picture", picture: "poster.jpg", description: "One A2 poster and six square posts in the chosen label's style.", steps: [
      { kind: "prompt", title: "The A2 poster", moment: 5, uses: ["labels.fig", "names.md"], makes: [["document", "poster-a2.pdf"]] },
      { kind: "prompt", title: "Six square posts", moment: 6, uses: ["labels.fig", "names.md"], makes: [["document", "posts.zip"]] },
    ] },
    { tool: "claude", model: "Sonnet 5.5", date: "2026-11-14", title: "Captions", part: "o", withAbove: true, fill: "violet", align: "left", description: "A caption for each post, in the brief's voice.", steps: [
      { kind: "prompt", title: "Six captions with alt text", moment: 6, uses: ["brief.md", "names.md"], makes: [["document", "captions.md"]] },
    ] },
  ],
};
export const launch = makeBuild(launchSpec);

/** TR-00: the three builds as main stored them before the tile rule, for TR-02's proof that old builds still read. */
export const legacyBuilds = { newsletter: makeBuild(newsletterSpec, "legacy"), cli: makeBuild(cliSpec, "legacy"), launch: makeBuild(launchSpec, "legacy") };
