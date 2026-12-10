// SW-09 Part 1: describe-step, with a fake model. And the shared model module generate-build-layers now imports, unchanged.

import { describe, expect, it, vi } from "vitest";

import { describeStep, systemPrompt, DESCRIBE_STEP_COPY, type DescribeDeps } from "../../supabase/functions/describe-step/core";
import * as edge from "../../supabase/functions/describe-step/keys";
import { RATE_RULES, withinLimitFor } from "../../supabase/functions/_shared/rateLimit";
import { BUILD_LAYERS_NAMES, missingKeyMessage as sharedMissing, resolveModel as sharedResolve } from "../../supabase/functions/_shared/model/index";
import { extractJson, missingKeyMessage, ModelError, resolveModel } from "../../supabase/functions/generate-build-layers/model";

import { DESCRIBE_FIELDS, DESCRIBE_KINDS, DESCRIBE_TEXT_MAX, checkFound, describedModel } from "@/lib/build/describeIt";
import { MODEL_VERSIONS } from "@/lib/models/registry";
import { pairCheck } from "@/lib/tools/modelRules";

/** A fake model: records what it was sent and answers `reply`. */
function fake(reply: string | (() => never)) {
  const sent: { system: string; user: string }[] = [];
  const deps: DescribeDeps = {
    call: async (system, user) => {
      sent.push({ system, user });
      return typeof reply === "string" ? reply : reply();
    },
    missingKey: "No key.",
    withinLimit: async () => true,
  };
  return { deps, sent };
}

/** Every fake secret is built at run time, so no line of this file holds one. */
const fakeKey = () => ["sk", "ant", "api03", "Zq8w".repeat(10)].join("-");

describe("describe-step: a full description", () => {
  it("answers every key it said, and leaves nothing unread", async () => {
    const { deps, sent } = fake(JSON.stringify({ harness: "Claude Code", model: "Claude Sonnet 4.5", effort: "high", environment: "local", isolation: "worktree", approval_mode: "risky", goal: "Fix the login bug" }));
    const reply = await describeStep({ kind: "session", text: "Claude Code in a git worktree on my machine, asked before risky edits, Sonnet 4.5 on high, to fix the login bug" }, deps);
    expect(reply.status).toBe(200);
    expect(reply.body).toEqual({
      answers: { harness: "Claude Code", model: "Claude Sonnet 4.5", effort: "high", environment: "local", isolation: "worktree", approval_mode: "risky", goal: "Fix the login bug" },
      unread: [],
    });
    expect(sent).toHaveLength(1);
    expect(sent[0].system).toContain("approval_mode: one of \"full\", \"risky\", \"every\", \"reviewer\"");
  });
});

describe("describe-step: a partial description", () => {
  it("returns what it found and names the required questions it could not answer", async () => {
    const { deps } = fake(JSON.stringify({ tested: "The login form" }));
    const reply = await describeStep({ kind: "check", text: "I tested the login form" }, deps);
    expect(reply.body).toEqual({ answers: { tested: "The login form" }, unread: ["tests", "happened"] });
  });

  it("never answers a team's agents: they are added one by one", async () => {
    const { deps } = fake(JSON.stringify({ name: "Router", pattern: "lead", agents: ["a", "b"] }));
    const reply = await describeStep({ kind: "team", text: "A lead and two helpers" }, deps);
    expect(reply.body).toEqual({ answers: { name: "Router", pattern: "lead" }, unread: ["agents"] });
  });
});

describe("describe-step: a key in the description", () => {
  it("is redacted before the model sees it", async () => {
    const key = fakeKey();
    const { deps, sent } = fake("{}");
    await describeStep({ kind: "tool", text: `GitHub over MCP, with ${key} as the token` }, deps);
    expect(sent[0].user).not.toContain(key);
    expect(sent[0].user).not.toContain(key.slice(-12));
    expect(sent[0].user).toContain("GitHub over MCP");
  });
});

describe("describe-step: a model the harness does not have", () => {
  it("comes back as the words said, never an id; the client drops it because the harness does not offer it", async () => {
    const claude = MODEL_VERSIONS.find((version) => version.lab === "Anthropic" && version.status === "current");
    expect(claude).toBeDefined();
    const { deps } = fake(JSON.stringify({ harness: "ChatGPT", model: claude?.name, model_id: claude?.id }));
    const reply = await describeStep({ kind: "session", text: `ChatGPT with ${claude?.name}` }, deps);
    const answers = (reply.body as { answers: Record<string, unknown> }).answers;
    expect(answers).toEqual({ harness: "ChatGPT", model: claude?.name });
    // The harness's models are the client's registry, which the function cannot read: the window checks the pair (`describedModel`).
    expect(pairCheck("chatgpt", claude?.name)).toBe("not-offered");
    expect(describedModel("chatgpt", claude?.name ?? null)).toBeNull();
    expect(describedModel("claude-code", claude?.name ?? null)).toBe(claude?.name);
  });
});

describe("describe-step: a reply that is not JSON", () => {
  it("is a 502 with one plain line, and nothing is answered", async () => {
    const { deps } = fake("Sure! The harness is Claude Code.");
    const reply = await describeStep({ kind: "session", text: "Claude Code" }, deps);
    expect(reply).toEqual({ status: 502, body: { error: DESCRIBE_STEP_COPY.unreadable } });
  });

  it("a model that fails is the same line, with its own status for a timeout or a limit", async () => {
    const { deps } = fake(() => {
      throw new ModelError("The model did not answer within 30 seconds.", 504);
    });
    expect(await describeStep({ kind: "session", text: "Claude Code" }, deps)).toEqual({ status: 504, body: { error: DESCRIBE_STEP_COPY.unreadable } });
  });
});

describe("describe-step: only the progression's keys and options", () => {
  it("drops an unknown key, an option not on the list, and cuts text to the field's maximum", async () => {
    const long = "x".repeat(500);
    const { deps } = fake(JSON.stringify({ service: "GitHub", connection: "telepathy", account: "own", plan: long, secret_sauce: "yes", runs_at: "local" }));
    const reply = await describeStep({ kind: "tool", text: "GitHub" }, deps);
    const answers = (reply.body as { answers: Record<string, unknown> }).answers;
    expect(answers).toEqual({ service: "GitHub", account: "own", plan: "x".repeat(edge.TOOL_PLAN_MAX) });
  });

  it("keeps a detail only with its own option, and refuses more passed than run", async () => {
    const { deps } = fake(JSON.stringify({ who: "builder", who_name: "Sam", where: "terminal", app: "iTerm", lines: ["Ran the migration", 7, "Checked the logs"] }));
    const manual = await describeStep({ kind: "manual", text: "I ran the migration in the terminal" }, deps);
    expect((manual.body as { answers: unknown }).answers).toEqual({ who: "builder", where: "terminal", lines: ["Ran the migration", "Checked the logs"] });

    const check = fake(JSON.stringify({ tested: "Login", passing: "All pass", passed: 41, total: 40 }));
    expect((await describeStep({ kind: "check", text: "41 of 40" }, check.deps)).body).toEqual({ answers: { tested: "Login", passing: "All pass" }, unread: ["happened"] });
  });
});

describe("describe-step: the request", () => {
  it("refuses a kind not on the list, no text, or text over 2,000 characters, before the model", async () => {
    const { deps, sent } = fake("{}");
    expect((await describeStep({ kind: "decision", text: "x" }, deps)).status).toBe(400);
    expect((await describeStep({ kind: "tool", text: "   " }, deps)).status).toBe(400);
    expect((await describeStep({ kind: "tool", text: "x".repeat(DESCRIBE_TEXT_MAX + 1) }, deps)).status).toBe(400);
    expect(sent).toHaveLength(0);
  });

  it("answers 503 with the missing key's sentence, counting nothing, when no key is set", async () => {
    const withinLimit = vi.fn(async () => true);
    const reply = await describeStep({ kind: "tool", text: "GitHub" }, { call: null, missingKey: "No key.", withinLimit });
    expect(reply).toEqual({ status: 503, body: { error: "No key." } });
    expect(withinLimit).not.toHaveBeenCalled();
  });

  it("answers 429 with a plain line past the builder's 20 an hour", async () => {
    const { deps, sent } = fake("{}");
    const reply = await describeStep({ kind: "tool", text: "GitHub" }, { ...deps, withinLimit: async () => false });
    expect(reply).toEqual({ status: 429, body: { error: DESCRIBE_STEP_COPY.limit } });
    expect(sent).toHaveLength(0);
    expect(RATE_RULES["describe-step"]).toEqual({ limit: 20, windowSeconds: 3600 });
  });

  it("counts per builder under a hash of the id, and lets the call through when the store cannot answer", async () => {
    const buckets: string[] = [];
    const store = { hit: async (bucket: string) => (buckets.push(bucket), true) };
    expect(await withinLimitFor("describe-step", "user-1", RATE_RULES["describe-step"], store)).toBe(true);
    expect(buckets[0]).toMatch(/^describe-step:[0-9a-f]{64}$/);
    expect(buckets[0]).not.toContain("user-1");
    const broken = { hit: async () => Promise.reject(new Error("down")) };
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await withinLimitFor("describe-step", "user-1", RATE_RULES["describe-step"], broken)).toBe(true);
    quiet.mockRestore();
  });

  it("reads its own provider and model names", () => {
    const env = (values: Record<string, string>) => (name: string) => values[name];
    const names = { provider: "DESCRIBE_STEP_PROVIDER", model: "DESCRIBE_STEP_MODEL" };
    expect(sharedResolve(env({ ANTHROPIC_API_KEY: "k", OPENAI_API_KEY: "o", DESCRIBE_STEP_PROVIDER: "openai", DESCRIBE_STEP_MODEL: "m" }), names)).toMatchObject({ provider: "openai", model: "m" });
    // The build layers' names do not steer it.
    expect(sharedResolve(env({ ANTHROPIC_API_KEY: "k", BUILD_LAYERS_PROVIDER: "openai", BUILD_LAYERS_MODEL: "x" }), names)).toMatchObject({ provider: "anthropic", model: "claude-opus-5" });
    expect(sharedMissing(env({ DESCRIBE_STEP_PROVIDER: "anthropic" }), names, "Why.")).toBe("No language model key is configured for this deployment. Set one of ANTHROPIC_API_KEY in Supabase Dashboard > Edge Functions > Secrets. Why.");
  });
});

describe("describe-step: its lists are the client's", () => {
  it("every kind, key, question, option list and maximum equals the client's own", () => {
    expect([...edge.DESCRIBE_KINDS]).toEqual([...DESCRIBE_KINDS]);
    expect(edge.DESCRIBE_TEXT_MAX).toBe(DESCRIBE_TEXT_MAX);
    for (const kind of DESCRIBE_KINDS) {
      const server = Object.fromEntries(Object.entries(edge.KIND_FIELDS[kind]).map(([key, { means: _means, ...spec }]) => [key, { ...spec, ...("options" in spec ? { options: [...spec.options] } : null) }]));
      const client = Object.fromEntries(Object.entries(DESCRIBE_FIELDS[kind]).map(([key, spec]) => [key, { ...spec, ...("options" in spec ? { options: [...spec.options] } : null) }]));
      expect(server, kind).toEqual(client);
    }
  });

  it("the client drops what the function could never have sent", () => {
    expect(checkFound("session", { approval_mode: "yolo", effort: "high", harness: 7, invented: "x" })).toEqual({ effort: "high" });
  });

  it("asks the model for this kind's keys only", () => {
    const prompt = systemPrompt("check");
    expect(prompt).toContain("passed: a whole number from 0 to 10000");
    expect(prompt).not.toContain("approval_mode");
  });
});

describe("generate-build-layers after the move: unchanged", () => {
  const env = (values: Record<string, string>) => (name: string) => values[name];

  it("resolves the same provider and model from the same names", () => {
    expect(resolveModel(env({}))).toBeNull();
    expect(resolveModel(env({ LOVABLE_API_KEY: "l", ANTHROPIC_API_KEY: "a" }))).toEqual({ provider: "lovable", model: "google/gemini-2.5-flash", key: "l", label: "lovable:google/gemini-2.5-flash" });
    expect(resolveModel(env({ LOVABLE_API_KEY: "l", ANTHROPIC_API_KEY: "a", BUILD_LAYERS_PROVIDER: "Anthropic", BUILD_LAYERS_MODEL: "claude-x" }))).toEqual({ provider: "anthropic", model: "claude-x", key: "a", label: "anthropic:claude-x" });
    expect(resolveModel(env({ ANTHROPIC_API_KEY: "a", DESCRIBE_STEP_PROVIDER: "openai" }))?.provider).toBe("anthropic");
    expect(BUILD_LAYERS_NAMES).toEqual({ provider: "BUILD_LAYERS_PROVIDER", model: "BUILD_LAYERS_MODEL" });
  });

  it("says the same sentence with no key", () => {
    expect(missingKeyMessage(env({}))).toBe(
      "No language model key is configured for this deployment. Set one of LOVABLE_API_KEY, ANTHROPIC_API_KEY, OPENAI_API_KEY in Supabase Dashboard > Edge Functions > Secrets. Explanation layers are generated from the record, so this function cannot answer without one.",
    );
  });

  it("reads JSON from a fence or a preamble, and refuses none", () => {
    expect(extractJson('```json\n{"steps":[]}\n```')).toEqual({ steps: [] });
    expect(extractJson('Here you go: {"a":1} thanks')).toEqual({ a: 1 });
    expect(() => extractJson("no json here")).toThrow(ModelError);
  });
});
