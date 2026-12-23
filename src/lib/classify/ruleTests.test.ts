// CL-02 Part 2: the 74 cases of design/reference/classification/register/rule-tests.csv.
//
// Every row is live: a small fixture for its false positive, asserting the old wrong value is not given, and beside it, where
// the steps can show the value, one that is. CL-02 changed the first rules (`LIVE`), CL-05 the `built` rows, CL-06 `autonomy`
// and `oversight`, CL-10 the techniques and Local models, CL-11 the rest.

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { buildSteps } from "@/lib/build/graph";
import type { NodeTree } from "@/lib/build/types";

import { deriveClassification, GAP_QUESTION_COPY, type DeriveBuild } from "./derive";
import { valueOf, type Facet } from "./taxonomy";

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

/** CL-05: the `built` rows, turned on. Each builds a build whose results are answered and asserts the old wrong value is not
    given, and that a counted result of that kind gives it. */
const code = (source = "print('hi')") => node("code", { source, language: "python" });
const check = () => node("eval_run", { tested: "Does it answer?" });
const counted = (extra: Record<string, unknown> = {}) => result({ counts: true, ...extra });
const along = (extra: Record<string, unknown> = {}) => result({ counts: false, ...extra });
const builtOf = (tree: NodeTree[], build: DeriveBuild = {}) => valuesOf(tree, "built", build);

const CL05: Record<string, () => void> = {
  "built|Image set / Video / Audio": () => {
    // A screenshot illustrates a text report; it is not the deliverable.
    const got = builtOf([prompt(), counted({ summary: "Quarterly report" }), along({ media_id: "m1", caption: "Screenshot of the report" })]);
    expect(got).toEqual(["document-or-report"]);
    expect(builtOf([prompt(), counted({ media_id: "m1" })], { mediaKinds: new Map([["m1", "video" as const]]) })).toEqual(["video"]);
  },
  "built|Document or report": () => {
    // A text result is a short error message or JSON response.
    expect(builtOf([prompt(), along({ summary: "Error: 500" }), counted({ kind: "message", channel: "email", message: "Sent" })])).toEqual([]);
    expect(builtOf([prompt(), counted({ kind: "text", text: "The brief" })])).toEqual(["document-or-report"]);
  },
  "built|Spreadsheet or data model": () => {
    // A metric is the accuracy of a classifier, not a spreadsheet.
    const got = builtOf([prompt(), counted({ kind: "metric", value: "0.91", label: "accuracy" })]);
    expect(got).not.toContain("spreadsheet-or-data-model");
    expect(got).not.toContain("spreadsheet");
    expect(builtOf([prompt(), counted({ media_id: "m1", file_name: "estates.csv" })])).toEqual(["spreadsheet"]);
  },
  "built|Fine-tuned model": () => {
    // A model tile links an existing downloaded model.
    expect(builtOf([along({ kind: "trained-model", base_model: "llama", method: "downloaded" }), counted()])).not.toContain("fine-tuned-model");
    expect(builtOf([counted({ kind: "trained-model", base_model: "llama", method: "QLoRA" })])).toEqual(["model-adapter"]);
  },
  "built|Dataset": () => {
    // Input dataset is cleaned transiently but not offered as a deliverable.
    expect(builtOf([node("document", { title: "estates-clean.csv" }), prompt(), counted()])).not.toContain("dataset");
    expect(builtOf([prompt(), counted({ media_id: "m1", file_name: "labels.jsonl" })])).toEqual(["dataset"]);
  },
  "built|Automation workflow": () => {
    // A scheduled agent and unrelated tool tile coexist.
    expect(builtOf([agent({ runs: { how: "schedule" } }), tool("Slack"), counted()])).not.toContain("automation-workflow");
    expect(builtOf([prompt(), counted({ media_id: "m1", file_name: "n8n-invoices.json" })])).toEqual(["automation-workflow"]);
  },
  "built|Prompt library": () => {
    // An ordinary chat has a system prompt and variables but publishes only a report.
    const tree = [prompt("You are {{role}}", { role: "system" }), prompt("Write about {{topic}}"), counted({ summary: "The report" })];
    expect(builtOf(tree)).toEqual(["document-or-report"]);
    expect(builtOf([prompt("Summarise {{text}}"), counted({ summary: "Twelve prompts", built: "prompt-library" })])).toEqual(["prompt-library"]);
  },
  "built|Script or tool": () => {
    // Code merely demonstrates a deployed web app.
    expect(builtOf([code(), counted({ kind: "deployed", url: "https://crumb.example" })])).toEqual(["web-app"]);
    // Deployment does not exclude a script the builder marks as the result.
    expect(builtOf([code(), counted({ kind: "deployed", url: "https://crumb.example" }), counted({ media_id: "m1", file_name: "rename.py" })])).toEqual(["web-app", "script-or-tool"]);
  },
  "built|Mobile app / Browser extension / API or service / Game": () => {
    // No current rule; borrowed examples must not become outputs.
    expect(builtOf([prompt("Like the mobile app Duolingo, or a browser extension"), counted()])).toEqual(["document-or-report"]);
    expect(builtOf([prompt(), counted({ summary: "Pocket quiz", built: "mobile-app" })])).toEqual(["mobile-app"]);
  },
  "built|Chatbot or assistant / Configured assistant": () => {
    // Session ChatGPT is mistaken for a created assistant.
    const got = builtOf([prompt("Draft it", { tool: "chatgpt" }), counted({ summary: "The draft" })]);
    expect(got).not.toContain("chatbot-or-assistant");
    expect(got).not.toContain("configured-assistant");
    expect(builtOf([prompt(), counted({ summary: "Tax helper", built: "configured-assistant" }), counted({ summary: "Its chat page", built: "chatbot-or-assistant" })])).toEqual(["configured-assistant", "chatbot-or-assistant"]);
  },
  "built|Evaluation suite / Presentation": () => {
    // An incidental test or a single chart is not an evaluation suite or slides.
    const got = builtOf([check(), counted({ media_id: "m1", caption: "Accuracy by month" })]);
    expect(got).not.toContain("evaluation-suite");
    expect(got).not.toContain("presentation");
    expect(builtOf([prompt(), counted({ media_id: "m1", file_name: "launch.pptx" })])).toEqual(["presentation"]);
  },
};

/** CL-06: the `autonomy` and `oversight` rows, and Human approval steps. */
const gate = (blocks: string[], over: Record<string, unknown> = {}) => node("manual_step", { gate: { approves: "The email", by: "maker", blocks, ...over } });
const mine = (extra: Record<string, unknown> = {}) => agent({ made_by: "p1", ...extra });
const reviewOf = (tree: NodeTree[]) => run(tree).derived.review?.values ?? [];
const without = (tree: NodeTree[]) => (run(tree).derived.autonomy?.actions ?? []).filter((fact) => fact.approval === "without").map((fact) => fact.group);

const CL06: Record<string, () => void> = {
  "autonomy|No agents -> You do each step": () => {
    // A no-Agent-tile workflow updates a CRM automatically; a static report has nothing to classify.
    expect(valuesOf([prompt(), tool("Airtable", { step: true, permissions: "write" }), counted({ media_id: "m1", file_name: "n8n-crm.json" })], "autonomy")).not.toContain("you-do-each-step");
    const report = run([prompt(), counted({ summary: "The report" })]).derived.autonomy;
    expect(report?.values).toEqual([]);
    expect(report?.state).toBe("not_applicable");
  },
  "autonomy|Any Approval step downgrades full autonomy": () => {
    // A gate approves an image while a parallel branch sends unreviewed emails.
    const image = mine({ tool_permissions: { figma: "write" } });
    const mailer = mine({ tool_permissions: { gmail: "write" }, approval_mode: "full" });
    const tree = [gate([image.id], { approves: "The image" }), image, mailer];
    expect(valuesOf(tree, "autonomy")).toEqual(["mixed-controls"]);
    expect(without(tree)).toEqual(["sends-messages"]);
  },
  "autonomy|Risky actions / AI reviewer -> approval gates": () => {
    // An AI reviewer is not a person; risky is undefined.
    expect(valuesOf([mine({ tool_permissions: { gmail: "write" }, approval_mode: "reviewer" })], "autonomy")).toEqual(["fully-autonomous"]);
    expect(valuesOf([mine({ tool_permissions: { gmail: "write" }, approval_mode: "risky" })], "autonomy")).toEqual([]);
  },
  "autonomy|Every action asks -> suggests and approves": () => {
    // A shell command that a person approves may send emails: the scope is the approval's, never a review of every output.
    const tree = [mine({ harness: "claude-code", built_in_tools: ["Bash"], approval_mode: "every" })];
    expect(valuesOf(tree, "autonomy")).toEqual([]);
    expect(reviewOf(tree)).toEqual([]);
    expect(valuesOf([mine({ tool_permissions: { gmail: "write" }, approval_mode: "every" })], "autonomy")).toEqual(["ai-suggests-and-you-approve"]);
  },
  "autonomy|Started on request -> suggests and approves": () => {
    // A user clicks Start and the agent purchases supplies without further interaction.
    const tree = [mine({ runs: { how: "once" }, tool_permissions: { stripe: "write" }, approval_mode: "full" })];
    expect(valuesOf(tree, "autonomy")).toEqual(["fully-autonomous"]);
    expect(without(tree)).toEqual(["spends-money"]);
  },
  "oversight|Spot checks from AI reviewer / any Check": () => {
    // An AI judge grades every answer; no person reviews any.
    const judged = [prompt(), counted(), node("eval_run", { tested: "Every answer", reviewer: "model", reviewer_model: "Haiku" })];
    expect(reviewOf(judged)).toEqual([]);
    expect(valuesOf(judged, "technique")).toContain("ai-graded-evaluation");
    expect(reviewOf([prompt(), node("manual_step", { text: "Review 10 of 200 cases, at random" })])).toEqual(["sampled-output-review"]);
  },
  "oversight|Every output reviewed from manual autonomy / asks": () => {
    // A person submits prompts but copies replies without reading them.
    expect(reviewOf([prompt(), counted()])).toEqual([]);
    const made = prompt();
    const out = counted({ uses: [{ kind: "output", node_id: made.id }] });
    expect(reviewOf([made, out, node("manual_step", { text: "Read it through and correct the figures", uses: [{ kind: "output", node_id: made.id }] })])).toEqual(["every-final-output-reviewed"]);
  },
  "oversight|Approved before continuing from Approval step": () => {
    // The approver is AI, the gate blocks nothing, or it does not cover the output.
    const sender = mine();
    expect(reviewOf([gate([sender.id], { by: "reviewer", reviewer_agent: "a9" }), sender])).toEqual([]);
    expect(reviewOf([gate([]), sender])).toEqual([]);
    expect(reviewOf([gate([sender.id]), sender])).toEqual(["human-approval-before-continuing"]);
  },
  "technique|Human approval steps": () => {
    // Start on request, then make purchases unattended.
    expect(valuesOf([agent({ runs: { how: "once" }, tool_permissions: { stripe: "write" } })], "technique")).not.toContain("human-approval-steps");
  },
};

/** CL-10: the `technique` rows left, and Local models. Each false positive gives nothing; what the steps do show does. */
const techniqueOf = (tree: NodeTree[], build: DeriveBuild = {}) => valuesOf(tree, "technique", build);
const uses = (...from: NodeTree[]) => ({ uses: from.map((one) => ({ kind: "output", node_id: one.id })) });
const file = (title: string, extra: Record<string, unknown> = {}) => node("document", { title, ...extra });

const CL10: Record<string, () => void> = {
  "technique|Prompt chain": () => {
    expect(techniqueOf([prompt("Plan a trip", { session: "a" }), prompt("Fix my CSS", { session: "b" })])).not.toContain("prompt-chain");
    const first = prompt("List the points");
    expect(techniqueOf([first, prompt("Write it up", uses(first))])).toContain("prompt-chain");
  },
  "technique|System prompt": () => {
    expect(techniqueOf([node("agent_config", { name: "Tax helper" }), prompt("Act on this brief")])).not.toContain("system-prompt");
    expect(techniqueOf([agent()])).toContain("system-prompt");
  },
  "technique|Few-shot / Zero-shot": () => {
    const got = techniqueOf([decision({ adaptation: { kind: "fine_tuned", base_model: "gemma" } }), decision({ adaptation: { kind: "few_shot" } }), decision()]);
    expect(got).not.toContain("few-shot-examples");
    expect(got).not.toContain("zero-shot");
    expect(techniqueOf([decision({ examples: [{ input: "a", output: "b" }] })])).toContain("few-shot-examples");
  },
  "technique|Prompt variables": () => {
    expect(techniqueOf([prompt("Fix this:\n```vue\n<p>{{ total }}</p>\n```\nand `{{ name }}`")])).not.toContain("prompt-variables");
    expect(techniqueOf([prompt("Write to {{name}}")])).toContain("prompt-variables");
  },
  "technique|Retrieval (RAG)": () => {
    expect(techniqueOf([file("labels.csv", { use: "retrieval" }), result({ kind: "trained-model", base_model: "x" })])).not.toContain("retrieval-rag");
    const docs = file("docs.csv", { use: "retrieval" });
    expect(techniqueOf([docs, prompt("Answer from the docs", uses(docs))])).toContain("retrieval-rag");
  },
  "technique|Embeddings": () => {
    expect(techniqueOf([node("retrieval_config", { step: true, k: 5, query: "SELECT * FROM orders" })])).not.toContain("embeddings");
    expect(techniqueOf([node("retrieval_config", { step: true, k: 5, embedding_model: "text-embedding-3-small" })])).toContain("embeddings");
  },
  "technique|Reranking": () => {
    expect(techniqueOf([decision({ questions: [{ id: "pizza", type: "choice", instructions: "Which pizza?", options: [{ key: "a" }, { key: "b" }] }] })])).not.toContain("reranking");
  },
  "technique|Long documents": () => {
    // The value says only that a document was supplied, never that it was long.
    expect(valueOf("technique", "long-documents")?.label).toBe("Documents supplied as context");
    expect(techniqueOf([prompt("What is this?"), file("receipt.pdf")])).not.toContain("long-documents");
    expect(techniqueOf([node("prompt", { text: "Read it" }, [file("receipt.pdf")])])).toContain("long-documents");
    expect(techniqueOf([node("prompt", { text: "Look" }, [file("cat.png")])])).not.toContain("long-documents");
  },
  "technique|Memory": () => {
    expect(techniqueOf([agent({ memory: true })])).not.toContain("memory");
    expect(techniqueOf([agent({ memory: "Keeps each customer's last order" })])).toContain("memory");
  },
  "technique|Tool use": () => {
    expect(techniqueOf([prompt(), tool("Figma")])).not.toContain("tool-use");
    expect(techniqueOf([agent({ tools: [{ tool_ref: "x" }] })])).toContain("tool-use");
  },
  "technique|MCP": () => {
    expect(techniqueOf([prompt("Later we could add an MCP server"), node("manual_step", { text: "Plan: an MCP server for Slack" })])).not.toContain("mcp");
    expect(techniqueOf([tool("Slack", { connection: "mcp" })])).toContain("mcp");
  },
  "technique|Multi-agent orchestration": () => {
    expect(techniqueOf([agent(), agent()])).not.toContain("multi-agent-orchestration");
    expect(techniqueOf([node("team", {})])).not.toContain("multi-agent-orchestration");
    expect(techniqueOf([node("team", {}, [agent(), agent()])])).toContain("multi-agent-orchestration");
  },
  "technique|Structured output": () => {
    expect(techniqueOf([prompt("Please use JSON"), result({ summary: "Sure! Here you go" })])).not.toContain("structured-output");
    expect(techniqueOf([prompt("x", { output_shape: { kind: "json", fields: [] } })])).toContain("structured-output");
  },
  "technique|Classification / Extraction": () => {
    const got = techniqueOf([decision(), decision({ questions: [{ id: "q", type: "extract", instructions: "Extract the name" }] })]);
    expect(got).not.toContain("classification");
    expect(got).not.toContain("extraction");
  },
  "technique|Fine-tuning": () => {
    const got = techniqueOf([decision({ adaptation: { kind: "fine_tuned", base_model: "gemma" } }), prompt("Hi", { settings: { model: "my-tuned-llama" } }), result({ kind: "trained-model", base_model: "llama", method: "downloaded" })]);
    expect(got).not.toContain("fine-tuning");
    expect(techniqueOf([result({ kind: "trained-model", base_model: "llama", method: "LoRA" })])).toContain("fine-tuning");
  },
  "technique|Evaluations": () => {
    expect(techniqueOf([prompt(), node("eval_run", { tested: "ESLint", passing: "No errors" }), node("eval_run", { tested: "Later" })])).not.toContain("evaluations");
    expect(techniqueOf([prompt(), node("eval_run", { tested: "Do the answers cite a source?", passing: "9 in 10" })])).toContain("evaluations");
  },
  "technique|Guardrails": () => {
    expect(techniqueOf([agent({ limits: { tokens: 5000, turns: 3 } })])).not.toContain("guardrails");
    expect(techniqueOf([agent({ tool_permissions: { gmail: "read" } })])).toContain("guardrails");
  },
  "technique|Single agent": () => {
    expect(techniqueOf([agent({ harness: "claude-code" }), result()])).not.toContain("single-agent");
  },
  "technique|Browser use": () => {
    expect(techniqueOf([prompt(), result({ url: "https://page.example", kind: "deployed" })])).not.toContain("browser-use");
  },
  "technique|Computer use": () => {
    expect(techniqueOf([prompt("Write a macOS app"), code()])).not.toContain("computer-use");
  },
  "technique|Code execution": () => {
    expect(techniqueOf([prompt("Write a script"), code()])).not.toContain("code-execution");
  },
  "method|Local models": () => {
    const build = { making: { sessions: [{ id: "s0", client: "ollama", model: null, prompts: 1, turns: 1 }], excluded_models: [], session_tools: {} } } as DeriveBuild;
    const got = run([prompt("Hi", { settings: { model: "opus-5" }, modelRun: { where: "computer" } })], build).derived;
    expect(got.method?.values ?? []).not.toContain("local-models");
    expect(got["where-it-ran"]?.values).toEqual(["external-hosted-services"]);
    const local = run([prompt("Hi", { settings: { model: "gpt-oss-120b" }, modelRun: { where: "computer" } })], build).derived;
    expect(local["where-it-ran"]?.values).toEqual(["on-your-device"]);
  },
};

/** CL-11: the rows left. */
const modalityOf = (tree: NodeTree[], build: DeriveBuild = {}) => valuesOf(tree, "modality", build);
const madeBy = (one: NodeTree, extra: Record<string, unknown>) => result({ ...extra, ...uses(one) });
const session = (client: string) => ({ making: { sessions: [{ id: "s0", client, model: null, prompts: 1, turns: 1 }], excluded_models: [], session_tools: {} } }) as DeriveBuild;

const CL11: Record<string, () => void> = {
  "modality|Text to text / Text to code": () => {
    expect(modalityOf([prompt("A prompt quoted from a paper"), code()])).toEqual([]);
    const asked = prompt("Write it", { reply: "Done" });
    expect(modalityOf([asked, node("code", { source: "x", language: "python", made_by: asked.id })])).toEqual(["text-to-text", "text-to-code"]);
  },
  "modality|Text to image / video / speech": () => {
    expect(modalityOf([prompt(), result({ media_id: "photo" })])).not.toContain("text-to-image");
    const from = node("prompt", { text: "Make it brighter" }, [file("before.png")]);
    expect(modalityOf([from, madeBy(from, { media_id: "after" })])).not.toContain("text-to-image");
    const drawn = prompt("Draw a fox");
    expect(modalityOf([drawn, madeBy(drawn, { media_id: "fox" })])).toEqual(["text-to-image"]);
  },
  "modality|Image to text": () => {
    expect(modalityOf([file("logo.png"), prompt("Write a poem", { reply: "Roses" })])).not.toContain("image-to-text");
    expect(modalityOf([node("prompt", { text: "What is this?", reply: "A fox" }, [file("fox.png")])])).toContain("image-to-text");
  },
  "modality|Speech to text": () => {
    expect(modalityOf([node("prompt", { text: "What key is this in?", reply: "D minor" }, [file("song.mp3")])])).not.toContain("speech-to-text");
  },
  "modality|Document to data": () => {
    expect(modalityOf([file("form.pdf"), prompt(), result({ media_id: "m", file_name: "sales.csv" })])).not.toContain("document-to-data");
    const read = node("prompt", { text: "Put the rows in a table" }, [file("form.pdf")]);
    expect(modalityOf([read, madeBy(read, { media_id: "m", file_name: "rows.csv" })])).toContain("document-to-data");
  },
  "modality|Data to report": () => {
    expect(modalityOf([file("train.csv"), result({ kind: "trained-model", base_model: "x" }), result({ summary: "About the project" })])).not.toContain("data-to-report");
    const told = node("prompt", { text: "Report on these" }, [file("sales.csv")]);
    expect(modalityOf([told, madeBy(told, { summary: "Sales rose" })])).toContain("data-to-report");
  },
  "modality|Multimodal": () => {
    expect(modalityOf([file("shot.png"), file("brief.pdf"), prompt("Write the report", { reply: "Here" })])).not.toContain("multimodal");
    expect(modalityOf([node("prompt", { text: "Compare them", reply: "They match" }, [file("shot.png"), file("brief.pdf")])])).toContain("multimodal");
  },
  "method|Harness registry categories": () => {
    expect(valuesOf([prompt("Is a tomato a fruit?")], "method", session("cursor"))).not.toContain("ai-coding-agent");
    expect(valuesOf([prompt("Fix it"), code()], "method", session("cursor"))).toContain("ai-coding-agent");
  },
  "method|Direct API": () => {
    expect(valuesOf([tool("Weather lookup", { connection: "code" })], "method")).not.toContain("direct-api");
    expect(valuesOf([agent({ built_in_code: true })], "method")).toContain("direct-api");
  },
  "skill|Writing code from CLI/custom-code tools": () => {
    expect(valuesOf([tool("ffmpeg", { connection: "cli" })], "skill")).toEqual(["some-setup"]);
  },
  "skill|Some setup from API keys / automation": () => {
    expect(valuesOf([prompt()], "skill", session("n8n"))).toEqual([]);
  },
  "cost|Otherwise Cost not stated": () => {
    // One cost is known and hosting is left out: nothing is said for the whole.
    expect(valuesOf([agent({ run_cost: { per: "run", cost: 0.1, currency: "GBP", source: "maker" } })], "cost")).toEqual([]);
    expect(valuesOf([prompt()], "cost")).toEqual([]);
  },
  "stack|Harnesses/tools/models/languages/frameworks/providers": () => {
    expect(valuesOf([prompt("Do not use Python")], "stack")).toEqual([]);
    const got = valuesOf([agent({ model: "opus-5" })], "stack");
    expect(got).toContain("models.claude");
    expect(got).not.toContain("ai-applications.claude");
  },
};

/** Every live case, by the prompt that turned it on. */
const LIVE_BY: readonly [string, Record<string, () => void>][] = [
  ["the rules CL-02 changed", LIVE],
  ["results that count (CL-05)", CL05],
  ["actions and review (CL-06)", CL06],
  ["techniques and models (CL-10)", CL10],
  ["inputs, methods, skill, cost and tools (CL-11)", CL11],
];

describe("rule-tests.csv", () => {
  it("has its 74 rows, every one live once, and every live case names a row", () => {
    expect(ROWS.length).toBe(74);
    const keys = new Set(ROWS.map(keyOf));
    expect(keys.size).toBe(74);
    const live = LIVE_BY.flatMap(([, cases]) => Object.keys(cases));
    expect([...live].sort()).toEqual([...keys].sort());
  });
});

for (const [name, cases] of LIVE_BY) {
  describe(`live: ${name}`, () => {
    for (const row of ROWS.filter((r) => cases[keyOf(r)])) it(`${row.facet} · ${row.old_rule_or_value}: ${row.false_positive_example}`, cases[keyOf(row)]);
  });
}
