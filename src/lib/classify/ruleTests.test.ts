// CL-02 Part 2: the 74 cases of design/reference/classification/register/rule-tests.csv.
//
// A row whose rule CL-02 changed is live: a small fixture for its false positive, asserting the old wrong value is not
// given. Every other row needs facts a later prompt adds, and waits as `it.todo` named by its replacement predicate:
// CL-04 (the record: code changes, setup, payment, tool relations), CL-05 (results the builder marks), CL-06 (actions
// and review from the steps) or CL-10 (ML facts). That prompt turns it on.

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { buildSteps } from "@/lib/build/graph";
import type { NodeTree } from "@/lib/build/types";

import { deriveClassification, GAP_QUESTION_COPY, type DeriveBuild } from "./derive";
import type { Facet } from "./taxonomy";

interface Row {
  facet: string;
  old_rule_or_value: string;
  false_positive_example: string;
  replacement_predicate: string;
}

/** A small CSV reader: quoted fields, doubled quotes, commas and line breaks inside quotes. */
function readCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i += 1;
      row.push(field);
      field = "";
      if (row.some((cell) => cell !== "")) rows.push(row);
      row = [];
    } else field += ch;
  }
  row.push(field);
  if (row.some((cell) => cell !== "")) rows.push(row);
  const [head, ...body] = rows;
  return body.map((cells) => Object.fromEntries(head.map((name, at) => [name, cells[at] ?? ""])));
}

const ROWS = readCsv(readFileSync(resolve(__dirname, "../../../design/reference/classification/register/rule-tests.csv"), "utf8")) as unknown as Row[];
const keyOf = (row: Row) => `${row.facet}|${row.old_rule_or_value}`;

let counter = 0;
const node = (type: string, payload: Record<string, unknown> = {}, children: NodeTree[] = []): NodeTree => {
  counter += 1;
  const id = `r${counter}`;
  const made = { id, build_id: "b1", type, title: null, payload, position: counter, parent_id: null, source_ref: null, is_gap: false, created_at: "2026-12-18T00:00:00Z", children } as unknown as NodeTree;
  for (const child of children) (child as unknown as { parent_id: string }).parent_id = id;
  return made;
};
const prompt = (text = "Write the intro", extra: Record<string, unknown> = {}) => node("prompt", { text, ...extra });
const agent = (extra: Record<string, unknown> = {}) => node("agent_config", { system_prompt: "You help.", ...extra });
const tool = (service: string, extra: Record<string, unknown> = {}) => node("integration", { service, ...extra });
const result = (extra: Record<string, unknown> = {}) => node("result", { summary: "It works", ...extra });
const decision = (extra: Record<string, unknown> = {}) => node("decision", { provider: "x", model: "y", questions: [{ id: "colour", type: "choice", instructions: "Which colour scheme?", options: [{ key: "dark" }, { key: "light" }] }], ...extra });

const run = (tree: NodeTree[], build: DeriveBuild = {}) => deriveClassification(buildSteps(tree), { tree, ...build });
const valuesOf = (tree: NodeTree[], facet: Facet, build: DeriveBuild = {}) => run(tree, build).derived[facet]?.values ?? [];

/** The rows CL-02 changed: each its false positive as a fixture, asserting the old wrong value is not given. */
const LIVE: Record<string, () => void> = {
  "built|Web app": () => {
    // A live link opens a PDF, a repository or a video.
    for (const url of ["https://example.com/brief.pdf", "https://github.com/a/b", "https://youtu.be/abc"]) {
      expect(valuesOf([prompt(), result({ url })], "built"), url).not.toContain("web-app");
      expect(valuesOf([prompt(), result({ url, kind: "deployed" })], "built"), url).not.toContain("web-app");
      expect(run([prompt(), result({ url, kind: "deployed" })]).suggested.built, url).toBeUndefined();
    }
    expect(valuesOf([prompt()], "built", { live_url: "https://example.com/brief.pdf" })).not.toContain("web-app");
  },
  "built|Multi-agent system": () => {
    // Three coding subagents build a static poster.
    const tree = [agent({ harness: "claude-code" }), agent({ harness: "claude-code" }), agent({ harness: "claude-code" }), result({ media_id: "m1" })];
    expect(valuesOf(tree, "built")).not.toContain("multi-agent-system");
    expect(valuesOf([node("team", {}, [agent(), agent(), agent()])], "built")).not.toContain("multi-agent-system");
  },
  "built|Autonomous agent": () => {
    // A single helper only drafts a reply and asks before every action.
    expect(valuesOf([agent({ approval_mode: "every" }), result({ summary: "Dear Sam, …" })], "built")).not.toContain("autonomous-agent");
  },
  "built|AI feature in a product": () => {
    // A Decision tile records the builder choosing a colour scheme.
    expect(valuesOf([decision()], "built")).not.toContain("ai-feature-in-a-product");
  },
  "built|MCP server": () => {
    // An MCP client uses an existing server while the builder creates an unrelated repo.
    expect(valuesOf([tool("Slack", { connection: "mcp" }), tool("github", { created: true })], "built")).not.toContain("mcp-server");
  },
  "role|Made with AI": () => {
    // A prompt is quoted as evidence or as an unused proposal.
    expect(valuesOf([prompt("We could ask: write me a launch plan")], "role")).not.toContain("made-with-ai");
    expect(valuesOf([prompt("Proposal, not used"), result({ summary: "Written by hand" })], "role")).not.toContain("made-with-ai");
  },
  "role|Runs on AI / Both": () => {
    // Deployment tiles describe a static site created by AI; the agent was used only during construction.
    const builder = agent({ harness: "claude-code" });
    const site = result({ url: "https://poster.example", kind: "deployed", uses: [{ kind: "output", node_id: builder.id }] });
    const got = valuesOf([builder, site], "role");
    expect(got).not.toContain("runs-on-ai");
    expect(got).not.toContain("both");
  },
  "autonomy|Least guarded agent determines build": () => {
    // An ungated read-only research helper sits behind a mandatory final human send gate.
    const helper = agent({ approval_mode: "full", runs: { how: "schedule" } });
    const sender = agent({ approval_mode: "every" });
    expect(valuesOf([helper, sender], "autonomy")).not.toContain("fully-autonomous");
  },
  "autonomy|Full access -> Fully autonomous": () => {
    // The agent is permitted shell access but is used in one manually supervised call.
    expect(valuesOf([agent({ approval_mode: "full" })], "autonomy")).not.toContain("fully-autonomous");
  },
  "autonomy|Scheduled/event without visible gate -> fully autonomous": () => {
    // A partial export omits the external approval queue.
    expect(valuesOf([agent({ runs: { how: "schedule" } })], "autonomy")).not.toContain("fully-autonomous");
    expect(valuesOf([agent({ runs: { how: "event" } })], "autonomy")).not.toContain("fully-autonomous");
  },
  "oversight|No review from fully autonomous/no checks": () => {
    // A clinician reviews output offline after completion.
    expect(valuesOf([agent({ runs: { how: "event" } }), result()], "oversight")).not.toContain("no-review");
    expect(valuesOf([agent({ approval_mode: "full" })], "oversight")).not.toContain("no-review");
  },
  "skill|Writing code from repo ownership/link": () => {
    // A teacher copies a ready-made workflow from a repository.
    expect(valuesOf([prompt()], "skill", { repo_url: "https://github.com/a/workflow" })).not.toContain("writing-code");
    expect(valuesOf([tool("github", { owned: true })], "skill")).not.toContain("writing-code");
  },
  "skill|Otherwise No coding": () => {
    // The trace is partial and missing setup instructions.
    expect(valuesOf([prompt()], "skill")).not.toContain("no-coding");
    expect(valuesOf([], "skill")).not.toContain("no-coding");
  },
  "cost|Paid plan mentioned -> Needs paid plan": () => {
    // The builder used a paid plan but a reader can rebuild within the free tier.
    expect(valuesOf([tool("Notion", { required_plan: "Plus £8" })], "cost")).not.toContain("needs-a-paid-plan");
  },
  "cost|Monthly band from stated cost / day / hour": () => {
    // A GPU hourly rate is multiplied by every hour in a month despite five-minute use.
    const gpu = agent({ run_cost: { per: "hour", cost: 2, currency: "GBP", source: "maker" } });
    const got = valuesOf([gpu], "cost");
    for (const band of ["extra-usage-under-10-a-month", "extra-usage-10-to-50-a-month", "extra-usage-over-50-a-month"]) expect(got).not.toContain(band);
  },
  "gap|Deployed but no code/tool/repo": () => {
    // A no-code page publication is valid: the question asks how to open or rebuild it, never for its code.
    const q = run([prompt(), result({ url: "https://page.example", kind: "deployed" })]).questions.find((question) => question.id === "deployed-no-source");
    expect(q?.text).toBe(GAP_QUESTION_COPY.deployed);
    expect(q?.text).not.toMatch(/code|repository/i);
  },
  "gap|Scheduled/event agent but nothing worked": () => {
    // The build intentionally shares an unrun design: the question asks what it is, never that it ran.
    const a = agent({ runs: { how: "schedule" } });
    const q = run([a]).questions.find((question) => question.id === `trigger-no-run:${a.id}`);
    expect(q?.text).toBe(GAP_QUESTION_COPY.scheduled);
    expect(q?.text).not.toMatch(/nothing shows it worked/i);
  },
  "gap|Paid plan but no cost": () => {
    // The plan is optional or provided through an employer: no value says a reader needs it, and the question asks.
    const t = tool("Notion", { required_plan: "Business" });
    const got = run([t]);
    expect(got.derived.cost?.values ?? []).not.toContain("needs-a-paid-plan");
    expect(got.questions.find((question) => question.id === `paid-plan-no-cost:${t.id}`)?.text).toBe(GAP_QUESTION_COPY.paidPlan);
  },
  "gap|Prompt names Python but no Code tile": () => {
    // A prompt asks for a prose explanation of Python.
    expect(run([prompt("Explain in plain words why Python is popular with scientists")]).questions).toEqual([]);
    expect(run([prompt("Write a Python script that renames files"), node("document", { title: "rename.py" })]).questions).toEqual([]);
  },
};

/** The prompt each waiting row needs, by its key; a facet's default first. */
const WAITS: Record<string, string> = {
  built: "CL-05",
  technique: "CL-06",
  "technique|Fine-tuning": "CL-10",
  "technique|Evaluations": "CL-10",
  modality: "CL-06",
  method: "CL-06",
  "method|Local models": "CL-10",
  autonomy: "CL-06",
  oversight: "CL-06",
  skill: "CL-04",
  cost: "CL-04",
  stack: "CL-04",
};
const waitsFor = (row: Row): string => WAITS[keyOf(row)] ?? WAITS[row.facet] ?? "unassigned";

describe("rule-tests.csv", () => {
  it("has its 74 rows, each live or waiting, and every live case names a row", () => {
    expect(ROWS.length).toBe(74);
    const keys = new Set(ROWS.map(keyOf));
    expect(keys.size).toBe(74);
    for (const key of Object.keys(LIVE)) expect(keys.has(key), key).toBe(true);
    for (const row of ROWS) if (!LIVE[keyOf(row)]) expect(waitsFor(row), keyOf(row)).not.toBe("unassigned");
  });
});

describe("live: the rules CL-02 changed", () => {
  for (const row of ROWS.filter((r) => LIVE[keyOf(r)])) {
    it(`${row.facet} · ${row.old_rule_or_value}: ${row.false_positive_example}`, LIVE[keyOf(row)]);
  }
});

for (const prompt of ["CL-04", "CL-05", "CL-06", "CL-10"]) {
  describe(`waits for ${prompt}`, () => {
    for (const row of ROWS.filter((r) => !LIVE[keyOf(r)] && waitsFor(r) === prompt)) it.todo(row.replacement_predicate);
  });
}
