import { describe, expect, it } from "vitest";

import { buildSteps } from "@/lib/build/graph";
import type { NodeTree } from "@/lib/build/types";

import { asksForCode, deriveClassification, GAP_QUESTION_COPY, languageNamedIn, type DeriveBuild } from "./derive";
import { emptyClassification, shapeFromBuilt, shownValues } from "./facets";
import { cardLines } from "./lines";
import type { Facet } from "./taxonomy";

let counter = 0;
const node = (type: string, payload: Record<string, unknown> = {}, children: NodeTree[] = [], over: Record<string, unknown> = {}): NodeTree => {
  counter += 1;
  const id = `n${counter}`;
  const made = { id, build_id: "b1", type, title: null, payload, position: counter, parent_id: null, source_ref: null, is_gap: false, created_at: "2026-10-22T00:00:00Z", children, ...over } as unknown as NodeTree;
  for (const child of children) (child as unknown as { parent_id: string }).parent_id = id;
  return made;
};
const prompt = (text = "Write the intro", extra: Record<string, unknown> = {}) => node("prompt", { text, ...extra });
const agent = (extra: Record<string, unknown> = {}, children: NodeTree[] = []) => node("agent_config", { system_prompt: "You help.", ...extra }, children);
const code = (source = "const a = 1;", language = "typescript") => node("code", { source, language });
const result = (extra: Record<string, unknown> = {}) => node("result", { summary: "It works", ...extra });
const tool = (service: string, extra: Record<string, unknown> = {}) => node("integration", { service, ...extra });
const file = (title: string, extra: Record<string, unknown> = {}) => node("document", { title, ...extra });
const check = () => node("eval_run", { tested: "Does it answer?" });
const decision = (extra: Record<string, unknown> = {}) => node("decision", { provider: "x", model: "y", questions: [{ id: "team", type: "yesno", instructions: "Is it urgent?" }], ...extra });

const run = (tree: NodeTree[], build: DeriveBuild = {}) => deriveClassification(buildSteps(tree), { tree, ...build });
const values = (tree: NodeTree[], facet: Facet, build: DeriveBuild = {}) => run(tree, build).derived[facet]?.values ?? [];

describe("deriveClassification: What was built", () => {
  // CL-02: was "reads a deployed result or a link as a Web app". A link is never a Web app; a deployed page suggests one.
  it("never reads a link as a Web app; a deployed result whose link opens a page suggests one, with its tile", () => {
    const r = result({ url: "https://example.com", kind: "deployed" });
    const got = run([prompt(), r]);
    expect(got.derived.built?.values ?? []).not.toContain("web-app");
    expect(got.suggested.built?.values).toEqual(["web-app"]);
    expect(got.suggested.built?.from).toEqual([r.id]);
    expect(values([prompt(), result({ url: "https://example.com" })], "built")).not.toContain("web-app");
    expect(run([prompt(), result({ url: "https://example.com" })]).suggested.built).toBeUndefined();
    expect(run([prompt()], { live_url: "https://example.com" }).suggested.built).toBeUndefined();
    expect(run([prompt(), result({ url: "https://example.com/report.pdf", kind: "deployed" })]).suggested.built).toBeUndefined();
    expect(run([prompt(), result({ url: "https://github.com/a/b", kind: "deployed" })]).suggested.built).toBeUndefined();
  });

  it("reads picture and video results as Image set and Video", () => {
    const pic = result({ media_id: "m1" });
    const vid = result({ media_id: "m2" });
    const kinds = new Map([["m1", "image" as const], ["m2", "video" as const]]);
    const got = run([prompt(), pic, vid], { mediaKinds: kinds }).derived.built?.values;
    expect(got).toEqual(expect.arrayContaining(["image-set", "video"]));
  });

  it("reads a text result as a Document or report and a table as a Spreadsheet or data model", () => {
    expect(values([prompt(), result()], "built")).toContain("document-or-report");
    expect(values([prompt(), result({ media_id: "m1", file_name: "sales.csv", file_mime: "text/csv", file_size: 10 })], "built")).toContain("spreadsheet-or-data-model");
    expect(values([prompt(), result({ metric: "accuracy 0.9" })], "built")).toContain("spreadsheet-or-data-model");
  });

  it("reads a trained model result as a Fine-tuned model", () => {
    expect(values([result({ kind: "trained-model", base_model: "llama", method: "LoRA" })], "built")).toContain("fine-tuned-model");
  });

  it("reads a dataset tile as a Dataset", () => {
    expect(values([file("ratings.csv")], "built")).toContain("dataset");
    expect(values([file("notes.txt")], "built")).not.toContain("dataset");
  });

  // CL-02: were "reads a single agent as an Autonomous agent and a team as a Multi-agent system", "reads Decision tiles as
  // an AI feature in a product" and "reads MCP with a repository made in this build as an MCP server".
  it("never reads agents, a team, a Decision, or MCP with a repository as the result", () => {
    expect(values([agent()], "built")).not.toContain("autonomous-agent");
    expect(values([agent(), agent()], "built")).not.toContain("multi-agent-system");
    expect(values([node("team", {}, [agent(), agent()])], "built")).not.toContain("multi-agent-system");
    expect(values([decision()], "built")).not.toContain("ai-feature-in-a-product");
    expect(values([tool("github", { created: true }), tool("Slack", { connection: "mcp" })], "built")).not.toContain("mcp-server");
  });

  it("reads a trigger with a tool as an Automation workflow", () => {
    const tree = [agent({ runs: { how: "schedule" } }), tool("Slack")];
    expect(values(tree, "built")).toContain("automation-workflow");
  });

  it("reads only prompts with a system prompt or variables as a Prompt library", () => {
    expect(values([prompt("Hello {{name}}"), prompt("Bye")], "built")).toContain("prompt-library");
    expect(values([prompt("Hello"), prompt("Bye")], "built")).not.toContain("prompt-library");
    expect(values([prompt("Hello {{name}}"), code()], "built")).not.toContain("prompt-library");
  });

  it("reads Code tiles with no deployed result as a Script or tool", () => {
    expect(values([code()], "built")).toContain("script-or-tool");
    expect(values([code(), result({ url: "https://example.com" })], "built")).not.toContain("script-or-tool");
  });
});

describe("deriveClassification: results that count (CL-05)", () => {
  const counted = (extra: Record<string, unknown> = {}) => result({ counts: true, ...extra });

  it("a screenshot with counts: false gives no Image", () => {
    const got = run([prompt(), counted({ summary: "The report" }), result({ counts: false, media_id: "m1", caption: "Screenshot" })]);
    expect(got.derived.built?.values).toEqual(["document-or-report"]);
    expect(got.suggested.built).toBeUndefined();
  });

  it("a remote MCP server with no repository gives MCP server", () => {
    const got = run([prompt(), counted({ kind: "deployed", url: "https://tax.example.com/mcp" })]);
    expect(got.derived.built?.values).toEqual(["mcp-server"]);
    expect(got.derived.built?.scope).toBe("result");
  });

  it("coding subagents that made a report give Document or report, not Multi-agent system", () => {
    const subagents = [agent({ harness: "claude-code" }), agent({ harness: "claude-code" }), agent({ harness: "claude-code" })];
    const report = counted({ kind: "text", text: "The audit", uses: subagents.map((a) => ({ kind: "output", node_id: a.id })) });
    const got = values([...subagents, report], "built");
    expect(got).toEqual(["document-or-report"]);
    expect(got).not.toContain("multi-agent-system");
  });

  it("only one main: the main result is the first value", () => {
    const report = counted({ summary: "Printed summary" });
    const app = counted({ media_id: "m1", file_name: "iht-desk-calculator.html", main: true });
    const second = counted({ media_id: "m2", file_name: "deck.pptx", main: true });
    const tree = [prompt(), report, app, second];
    expect(values(tree, "built")).toEqual(["web-app", "document-or-report", "presentation"]);
    // The card line and the old shape read the main result first.
    const c = { ...emptyClassification(), derived: run(tree).derived };
    expect(cardLines(c).line1[0]).toBe("Web app");
    expect(shapeFromBuilt(shownValues(c, "built").values)).toBe("app");
  });

  it("a result not yet answered gives a suggestion, never a value", () => {
    const pending = result({ media_id: "m1", file_name: "train.ipynb" });
    const got = run([prompt(), counted({ summary: "The report" }), pending]);
    expect(got.derived.built?.values).toEqual(["document-or-report"]);
    expect(got.suggested.built?.values).toEqual(["notebook"]);
    expect(got.suggested.built?.from).toEqual([pending.id]);
  });

  it("once answered, tiles that are not results give no What was built", () => {
    const tree = [file("estates.csv"), code(), prompt("You are {{role}}", { role: "system" }), result({ counts: false })];
    expect(run(tree).derived.built).toBeUndefined();
  });

  it("old builds read as before: no answer, the same values", () => {
    const tree = [prompt(), result({ media_id: "m1" }), result(), file("estates.csv"), result({ kind: "trained-model", base_model: "llama", method: "LoRA" })];
    expect(values(tree, "built")).toEqual(["image-set", "document-or-report", "fine-tuned-model", "dataset"]);
    expect(run(tree).derived.built?.scope).toBe("result");
  });
});

describe("deriveClassification: Role of AI and Autonomy", () => {
  // CL-02: were "is Made with AI for prompts alone", "is Runs on AI for a Decision, a scheduled agent, or a deployed result
  // with an agent" and "is Both when it also produced results from prompts".
  it("is Made with AI only when a step made a result with a model, from that step and the result", () => {
    expect(values([prompt()], "role")).toEqual([]);
    const p = prompt();
    const r = result({ uses: [{ kind: "output", node_id: p.id }] });
    const got = run([p, r]).derived.role;
    expect(got?.values).toEqual(["made-with-ai"]);
    expect(got?.from).toEqual(expect.arrayContaining([p.id, r.id]));
    const a = agent();
    expect(values([a, result({ uses: [{ kind: "output", node_id: a.id }] })], "role")).toEqual(["made-with-ai"]);
  });

  it("never says Runs on AI or Both", () => {
    expect(values([decision()], "role")).toEqual([]);
    expect(values([agent({ runs: { how: "event" } })], "role")).toEqual([]);
    expect(values([agent(), result({ url: "https://x.example", kind: "deployed" })], "role")).toEqual([]);
    const p = prompt();
    expect(values([p, decision(), result({ uses: [{ kind: "output", node_id: p.id }] })], "role")).toEqual(["made-with-ai"]);
  });

  // CL-06: was "You do each step with no agents" and "reads agents by trigger and guard". Agents that only made the build, and
  // agents whose tools nobody recorded, say nothing; `actions.test.ts` holds the rules.
  it("has no Actions without approval value until the result's tools and approvals are recorded", () => {
    expect(values([], "autonomy")).toEqual([]);
    expect(values([prompt()], "autonomy")).toEqual([]);
    expect(values([agent()], "autonomy")).toEqual([]);
    expect(values([agent({ runs: { how: "schedule" }, limits: ["Ask before sending"] })], "autonomy")).toEqual([]);
    expect(values([agent({ approval_mode: "full" })], "autonomy")).toEqual([]);
  });
});

describe("deriveClassification: Techniques", () => {
  const tech = (tree: NodeTree[]) => values(tree, "technique");

  it("finds a Prompt chain from two prompts and Prompt variables from placeholders", () => {
    // CL-10: was given for any two prompts. One takes the other's output, or both are in one conversation.
    const first = prompt();
    expect(tech([first, prompt("Next", { uses: [{ kind: "output", node_id: first.id }] })])).toContain("prompt-chain");
    expect(tech([prompt("a", { session: "s1" }), prompt("b", { session: "s1" })])).toContain("prompt-chain");
    expect(tech([prompt(), prompt()])).not.toContain("prompt-chain");
    expect(tech([prompt()])).not.toContain("prompt-chain");
    expect(tech([prompt("Hi {{name}}")])).toContain("prompt-variables");
    expect(tech([prompt("Hi", { variables: ["name"] })])).toContain("prompt-variables");
  });

  it("finds a System prompt from agent instructions", () => {
    expect(tech([agent()])).toContain("system-prompt");
  });

  it("finds Few-shot examples on a Decision", () => {
    expect(tech([decision({ examples: [{ in: "a", out: "b" }] })])).toContain("few-shot-examples");
    expect(tech([decision()])).not.toContain("few-shot-examples");
  });

  it("finds Retrieval (RAG) when a dataset says it is for retrieval or has chunking", () => {
    // CL-10: and what it holds reaches a step that writes.
    for (const extra of [{ use: "retrieval" }, { chunk_size: 500 }]) {
      const docs = file("docs.csv", extra);
      expect(tech([docs, prompt("Answer", { uses: [{ kind: "output", node_id: docs.id }] })])).toContain("retrieval-rag");
      expect(tech([file("docs.csv", extra)])).not.toContain("retrieval-rag");
    }
    expect(tech([file("docs.csv")])).not.toContain("retrieval-rag");
  });

  it("finds Long documents when files are sent with a prompt", () => {
    const p = prompt();
    const f = file("brief.pdf");
    (f as unknown as { parent_id: string }).parent_id = p.id;
    p.children = [f];
    expect(tech([p])).toContain("long-documents");
  });

  it("finds Memory, Tool use, MCP and Multi-agent orchestration", () => {
    expect(tech([agent({ memory: "Keeps a list" })])).toContain("memory");
    // CL-10: a tool a model can call; one beside the steps is a tool someone opened.
    expect(tech([tool("Slack")])).not.toContain("tool-use");
    expect(tech([node("agent_config", { system_prompt: "You help." }, [tool("Slack")])])).toContain("tool-use");
    expect(tech([agent({ tools: [{ tool_ref: "x" }] })])).toContain("tool-use");
    expect(tech([tool("Slack", { connection: "mcp" })])).toContain("mcp");
    // CL-10: was given for any two agents. Something has to join them.
    expect(tech([node("team", {}, [agent(), agent()])])).toContain("multi-agent-orchestration");
    expect(tech([agent(), agent()])).not.toContain("multi-agent-orchestration");
    expect(tech([agent()])).not.toContain("multi-agent-orchestration");
  });

  // CL-06: was also given for an agent started by hand, which approves nothing it does.
  it("finds Human approval gates from a person approving a step that waits", () => {
    const sender = agent({ runs: { how: "schedule" } });
    const gate = (by: string, blocks: string[]) => node("manual_step", { gate: { approves: "The email", by, blocks } });
    expect(tech([gate("client", [sender.id]), sender])).toContain("human-approval-steps");
    expect(tech([gate("reviewer", [sender.id]), sender])).not.toContain("human-approval-steps");
    expect(tech([gate("client", []), sender])).not.toContain("human-approval-steps");
    expect(tech([agent()])).not.toContain("human-approval-steps");
  });

  it("finds Structured output from Decisions and shapes; Classify and Extract are tasks the builder names (CL-10)", () => {
    expect(tech([decision()])).toContain("structured-output");
    expect(tech([decision({ questions: [{ id: "team", type: "choice", instructions: "Which team", options: [{ key: "a" }, { key: "b" }] }] })])).not.toContain("classification");
    expect(tech([prompt("x", { output_shape: { kind: "json", fields: [] } })])).toContain("structured-output");
    expect(tech([decision({ questions: [{ id: "q", type: "choice", instructions: "Extract the name", options: [{ key: "a" }, { key: "b" }] }] })])).not.toContain("extraction");
  });

  it("finds Fine-tuning, Evaluations and Guardrails", () => {
    expect(tech([result({ kind: "trained-model" })])).toContain("fine-tuning");
    // CL-10: a Check needs something said in advance, and an AI's output to test; limits are not guardrails.
    expect(tech([prompt(), node("eval_run", { tested: "Does it answer?", passing: "9 in 10" })])).toContain("evaluations");
    expect(tech([prompt(), check()])).not.toContain("evaluations");
    expect(tech([agent({ limits: { steps: 3 } })])).not.toContain("guardrails");
    expect(tech([agent({ tool_permissions: { gmail: "read" } })])).toContain("guardrails");
  });

  it("never adds Browser use, Computer use, Code execution or Embeddings", () => {
    const all = tech([prompt(), prompt(), agent({ limits: { a: 1 } }, []), code(), tool("Slack", { connection: "mcp" }), check(), decision()]);
    for (const id of ["browser-use", "computer-use", "code-execution", "embeddings"]) expect(all).not.toContain(id);
  });
});

describe("deriveClassification: Modality", () => {
  const modality = (tree: NodeTree[], build: DeriveBuild = {}) => values(tree, "modality", build);

  // CL-11: each value was given for tiles anywhere in the build. Now one step has to join what went in to what came out.
  const from = (one: NodeTree, extra: Record<string, unknown>) => result({ ...extra, uses: [{ kind: "output", node_id: one.id }] });

  it("gives Text to text for a prompt with a reply and Text to code for code a step made", () => {
    const p = prompt("Write it", { reply: "Done" });
    expect(modality([p, node("code", { source: "const a = 1;", made_by: p.id })])).toEqual(["text-to-text", "text-to-code"]);
    expect(modality([prompt(), code()])).toEqual([]);
  });

  it("gives Text to image and Text to video for results a text prompt made", () => {
    const kinds = new Map([["m1", "image" as const], ["m2", "video" as const]]);
    const p = prompt();
    expect(modality([p, from(p, { media_id: "m1" }), from(p, { media_id: "m2" })], { mediaKinds: kinds })).toEqual(expect.arrayContaining(["text-to-image", "text-to-video"]));
    expect(modality([result({ media_id: "m1" })], { mediaKinds: kinds })).toEqual([]);
  });

  it("gives Image to text for an image sent with a prompt that was answered, and never Speech to text from audio", () => {
    const got = modality([node("prompt", { text: "What is this?", reply: "A fox" }, [file("photo.png"), file("call.mp3")])]);
    expect(got).toContain("image-to-text");
    expect(got).not.toContain("speech-to-text");
  });

  it("gives Document to data and Data to report when one step read the first and made the second", () => {
    const read = node("prompt", { text: "Make a table" }, [file("form.pdf")]);
    expect(modality([read, from(read, { media_id: "m", file_name: "out.csv", file_mime: "text/csv" })])).toContain("document-to-data");
    const told = node("prompt", { text: "Report" }, [file("sales.csv")]);
    expect(modality([told, from(told, {})])).toContain("data-to-report");
    expect(modality([file("form.pdf"), file("sales.csv"), result()])).toEqual([]);
  });
});

describe("deriveClassification: Build method", () => {
  const making = (sessions: { client: string | null }[], session_tools: Record<string, string> = {}) => ({ sessions: sessions.map((s, i) => ({ id: `s${i}`, model: null, prompts: 1, turns: 1, ...s })), excluded_models: [], session_tools });

  it("reads each session's app", () => {
    expect(values([prompt()], "method", { making: making([{ client: "chatgpt" }]) })).toEqual(["chat-assistant"]);
    // CL-11: a coding app only counts when a step shows code.
    expect(values([prompt(), code()], "method", { making: making([{ client: "cursor" }, { client: "lovable" }]) })).toEqual(expect.arrayContaining(["ai-coding-agent", "app-builder"]));
    expect(values([prompt()], "method", { making: making([{ client: null }], { s0: "n8n" }) })).toEqual(["automation-platform"]);
    expect(values([prompt()], "method", { making: making([{ client: "ollama" }]) })).toEqual([]); // CL-10: where a model ran is Where it ran
  });

  it("reads the maker's own code as Direct API", () => {
    // SV-27: only an agent the maker said is Built in code; no harness is Not said, which says nothing about a harness.
    expect(values([agent({ built_in_code: true })], "method")).toContain("direct-api");
    expect(values([agent({ harness: "" })], "method")).not.toContain("direct-api");
    expect(values([agent({ harness: "claude-code" })], "method")).toEqual(["ai-coding-agent"]);
  });
});

// CL-06: Review replaces Human oversight; `review.test.ts` holds its rules.
describe("deriveClassification: Review", () => {
  it("never writes Human oversight, and never reads a review from a prompt, an agent or a Check", () => {
    for (const tree of [[prompt()], [agent()], [agent({ approval_mode: "every" })], [agent({ approval_mode: "reviewer" }), check()]]) {
      expect(values(tree, "oversight")).toEqual([]);
      expect(run(tree).derived.review).toBeUndefined();
    }
  });
});

describe("deriveClassification: Skill needed", () => {
  const skill = (tree: NodeTree[], build: DeriveBuild = {}) => values(tree, "skill", build);
  const longSource = Array.from({ length: 31 }, (_, i) => `line ${i}`).join("\n");

  // CL-02: was "is Writing code for a repository, …". A repository, its link or owning it, is never Writing code.
  it("is Writing code for a long Code tile, never for a repository or (CL-11) a tool someone connects or runs", () => {
    expect(skill([tool("github", { owned: true })])).toEqual([]);
    expect(skill([prompt()], { repo_url: "https://github.com/a/b" })).toEqual([]);
    expect(skill([code(longSource)])).toEqual(["writing-code"]);
    expect(skill([tool("My service", { connection: "code" })])).toEqual(["some-setup"]);
    expect(skill([tool("Some CLI", { connection: "cli" })])).toEqual(["some-setup"]);
  });

  it("is Some setup for API keys, MCP or short code, not (CL-11) for an automation platform alone", () => {
    expect(skill([code("print(1)", "python")])).toEqual(["some-setup"]);
    expect(skill([tool("Slack", { connection: "mcp" })])).toEqual(["some-setup"]);
    expect(skill([code("client = Client(api_key=KEY)", "python")])).toEqual(["some-setup"]);
    expect(skill([prompt()], { making: { sessions: [{ client: "zapier", prompts: 1, turns: 1, model: null }] } })).toEqual([]);
  });

  // CL-02: was "is No coding otherwise". No code seen is Not recorded.
  it("is nothing otherwise, never No coding", () => {
    expect(skill([prompt()])).toEqual([]);
  });
});

describe("deriveClassification: Cost to use", () => {
  const cost = (tree: NodeTree[], build: DeriveBuild = {}) => values(tree, "cost", build);

  it("is Cost not stated with no entries", () => {
    expect(cost([prompt()])).toEqual([]);
  });

  it("buckets a monthly running cost", () => {
    expect(cost([prompt()], { cost_monthly: 4 })).toEqual(["extra-usage-under-10-a-month"]);
    expect(cost([prompt()], { cost_monthly: 20 })).toEqual(["extra-usage-10-to-50-a-month"]);
    expect(cost([prompt()], { cost_monthly: 80 })).toEqual(["extra-usage-over-50-a-month"]);
  });

  // CL-02: was "reads a per-day run cost on a tile as a monthly estimate". A rate is never multiplied into a month.
  it("never makes a month from a day or hour rate", () => {
    expect(cost([agent({ run_cost: { per: "day", cost: 1, currency: "GBP", source: "maker" } })])).toEqual([]);
    expect(cost([agent({ run_cost: { per: "hour", cost: 2, currency: "GBP", source: "maker" } })])).toEqual([]);
  });

  // CL-02: was "reads a paid Required plan on a Tool tile, …". The plan named may be the builder's own.
  it("never reads a paid plan named on a Tool tile as Needs a paid plan, and never gives Free plans are enough on its own", () => {
    expect(cost([tool("Notion", { required_plan: "Plus £8" })])).toEqual([]);
    expect(cost([tool("Notion", { required_plan: "Free" })])).toEqual([]);
    expect(cost([prompt()])).not.toContain("free-plans-are-enough");
  });
});

describe("deriveClassification: Tools and stack", () => {
  it("matches session apps, tool tiles, agent models and code languages against the lists", () => {
    const m = { sessions: [{ id: "s0", client: "claude-code", model: null, prompts: 1, turns: 1 }], excluded_models: [] };
    const tree = [agent({ models: [{ model: "claude-sonnet-4", role: "main" }] }), tool("Supabase"), code("x", "python")];
    const got = run(tree, { making: m }).derived.stack?.values ?? [];
    expect(got).toEqual(expect.arrayContaining(["ai-applications.claude-code", "data-storage.supabase", "languages.python"]));
  });

  it("reads an agent's model name as its family", () => {
    const got = run([agent({ model: "claude-sonnet-4" })]).derived.stack?.values ?? [];
    expect(got).toContain("models.claude");
  });

  it("turns a name the lists do not know into a custom entry, with its tile", () => {
    const t = tool("Acme Orders");
    const got = run([t]).derived.stack;
    expect(got?.values).toContain("custom:Acme Orders");
    expect(got?.from).toContain(t.id);
  });
});

describe("deriveClassification: gap questions", () => {
  const ids = (tree: NodeTree[], build: DeriveBuild = {}) => run(tree, build).questions.map((q) => q.id);

  it("asks about a deployed result with no Code, Tool or GitHub repository tile", () => {
    const r = result({ url: "https://x.example", kind: "deployed" });
    expect(ids([prompt(), r])).toContain("deployed-no-source");
    expect(ids([prompt(), r, code()])).not.toContain("deployed-no-source");
    expect(ids([prompt(), r, tool("Slack")])).not.toContain("deployed-no-source");
    expect(ids([prompt(), r], { repo_url: "https://github.com/a/b" })).not.toContain("deployed-no-source");
    expect(run([prompt(), r]).questions[0].action).toBe("add-code");
    // CL-02 Part 4: it asks how a reader opens or rebuilds the result, never where its code is.
    expect(run([prompt(), r]).questions[0].text).toBe("How can a reader open or rebuild this result?");
  });

  it("asks about a scheduled agent with no result or run evidence", () => {
    const a = agent({ runs: { how: "schedule" } });
    expect(ids([a])).toContain(`trigger-no-run:${a.id}`);
    expect(ids([agent({ runs: { how: "schedule" } }), result()])).toEqual([]);
    expect(ids([agent()])).toEqual([]);
    expect(run([a]).questions[0].text).toBe("Is this a plan, a set-up workflow, or an example that ran?");
  });

  it("asks about a tool naming a paid plan with no cost entry", () => {
    const t = tool("Notion", { required_plan: "Plus £8" });
    expect(ids([t])).toContain(`paid-plan-no-cost:${t.id}`);
    expect(ids([t], { cost_monthly: 8 })).toEqual([]);
    expect(ids([t, agent({ build_cost: { cost: 3, currency: "GBP", source: "maker" } })])).toEqual([]);
    expect(run([t]).questions[0].text).toBe("Does a reader need this plan, or is it the one you used?");
  });

  // CL-02 Part 4: was "asks about a language named in a prompt with no Code tile".
  it("asks for the code only when a step asks for code to be made or run, and no file is linked", () => {
    expect(ids([prompt("Write a Python script that renames files")])).toContain("language-no-code:python");
    expect(run([prompt("Write a Python script that renames files")]).questions[0].text).toBe("A step asks for Python code, and no file is linked. Add the code?");
    expect(ids([prompt("Run this in Python and give me the function")])).toContain("language-no-code:python");
    expect(ids([prompt("Write a Python script"), code("x", "python")])).toEqual([]);
    expect(ids([prompt("Write a Python script"), file("rename.py")])).toEqual([]);
    expect(ids([prompt("Write a Python script"), result({ media_id: "m1", file_name: "rename.py", file_mime: "text/x-python" })])).toEqual([]);
    expect(ids([prompt("Explain in plain words why Python is popular with scientists")])).toEqual([]);
    expect(ids([prompt("Write a poem")])).toEqual([]);
    expect(asksForCode("Write a short essay on the history of Python")).toBe(false);
  });

  it("leaves out a dismissed question, and it never returns for the same tile", () => {
    expect(ids([prompt("Write a Python script")], { dismissed: ["language-no-code:python"] })).toEqual([]);
    const a = agent({ runs: { how: "schedule" } });
    const t = tool("Notion", { required_plan: "Plus £8" });
    const r = result({ url: "https://x.example", kind: "deployed" });
    const dismissed = ["deployed-no-source", `trigger-no-run:${a.id}`, `paid-plan-no-cost:${t.id}`];
    expect(ids([a, t], { dismissed })).toEqual([]);
    expect(ids([prompt(), r], { dismissed })).toEqual([]);
    // Another tile with the same gap is asked about on its own.
    const b = agent({ runs: { how: "event" } });
    expect(ids([a, b, t], { dismissed })).toEqual([`trigger-no-run:${b.id}`]);
  });

  it("keeps every question's words in GAP_QUESTION_COPY", () => {
    const asked = [
      ...run([prompt(), result({ url: "https://x.example", kind: "deployed" })]).questions,
      ...run([agent({ runs: { how: "schedule" } }), tool("Notion", { required_plan: "Plus £8" })]).questions,
    ];
    const words: unknown[] = Object.values(GAP_QUESTION_COPY).filter((value) => typeof value === "string");
    for (const question of asked) {
      expect(words).toContain(question.text);
      expect(words).toContain(question.actionLabel);
    }
  });

  it("reads languages carefully", () => {
    expect(languageNamedIn("use TypeScript here")).toBe("TypeScript");
    expect(languageNamedIn("it went to go and get R&D")).toBeNull();
    expect(languageNamedIn("rewrite it in Go")).toBe("Go");
    expect(languageNamedIn("a C++ program")).toBe("C++");
    expect(languageNamedIn("learn Rust")).toBe("Rust");
    expect(languageNamedIn("the rust on the gate")).toBeNull();
  });
});

describe("deriveClassification: nothing built", () => {
  it("derives nothing and asks nothing from an empty build", () => {
    const got = run([]);
    expect(got.questions).toEqual([]);
    // CL-02: was ["cost", "skill"]; No coding is no longer given. CL-11: nor is Cost not stated.
    expect(Object.keys(got.derived)).toEqual([]);
  });

  it("works from steps alone when there is no tree", () => {
    const tree = [prompt("hi", { session: "s1" }), prompt("there", { session: "s1" })];
    const got = deriveClassification(buildSteps(tree), {});
    expect(got.derived.technique?.values).toContain("prompt-chain");
  });
});

describe("deriveClassification: SV-28 P4, an Approval step", () => {
  it("covers the agent it blocks, and says Human approval before continuing, with the step as the source", () => {
    const scheduled = agent({ runs: { how: "schedule", detail: "Mondays" }, tool_permissions: { gmail: "write" } });
    const gate = node("manual_step", { gate: { approves: "The client email draft", by: "maker", blocks: [scheduled.id] } });
    const got = run([gate, scheduled]).derived;
    expect(got.autonomy?.values).toEqual(["ai-suggests-and-you-approve"]);
    expect(got.autonomy?.from).toContain(gate.id);
    expect(got.review?.values).toEqual(["human-approval-before-continuing"]);
    expect(got.review?.from).toEqual([gate.id]);
  });
});
