// RT-11 Part 1: EVERY REAL CASE CAN BE RECORDED. Each case in `REAL_CASES` is built through the functions the editor's windows
// call (`graph.ts`, `making.ts`, `composePrompts.ts`), against the stand-in database, then read back the way every page reads it:
// each step's route, its models with their roles, its subagents, and the route as words. Nothing is seeded.
//
// A case with no recipe here fails as "the editor can't build <id>". Where the case's source leaves the model open, the recipe
// picks one and says so (`chosen`): the source does not name it.

import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", async () => (await import("./__audit__/fakeSupabase")).clientModule);

import { modelLabel } from "@/lib/models/registry";
import { inputOfServer } from "@/pages/site/compose/AddToolDialog";

import { REPO_SCHEMA, startAuditBackend, type Row } from "./__audit__/fakeSupabase";
import { getBuild } from "./builds";
import { addWrittenPrompt } from "./composePrompts";
import { effectiveSettings } from "./effectiveSettings";
import { addManualStep, addResultTile, addSubagent, addToolTile, addUse, buildSteps, sessionGroups, setExtras, type Step, type ToolTileInput } from "./graph";
import { sessionsMetaOf, setSessionMeta } from "./making";
import { readMcpConfig } from "./mcpConfig";
import { ranAsShown, servedByName } from "./ranAs";
import { REAL_CASES } from "./realCases";
import { routeLabel, routeOf } from "./route";
import type { RouteLink } from "./routeShape";
import { subagentsIn, withSubagentModels } from "./stepModels";
import type { BuildNode, NodeTree } from "./types";

const DRAFT = "0d0d0d0d-0000-4000-8000-000000000001";
const KEY = "typed-a0000000-0000-4000-8000-000000000001";

const record = async () => {
  const read = await getBuild(DRAFT);
  if (!read) throw new Error("no build");
  return read;
};
const treeNow = async (): Promise<NodeTree[]> => (await record()).tree as NodeTree[];
const nodeNow = async (id: string): Promise<BuildNode> => {
  const node = (await treeNow()).find((each) => each.id === id);
  if (!node) throw new Error(`no node ${id}`);
  return node as unknown as BuildNode;
};

/** Add a session: what the composer's session window saves. */
const session = (tool: string, model: string | null, more: Record<string, unknown> = {}) => setSessionMeta(DRAFT, KEY, { tool, model, date: "2026-11-02", ...more });
const prompt = async (text: string, more: { model?: string } = {}): Promise<string> => (await addWrittenPrompt({ buildId: DRAFT, tree: await treeNow(), text, session: KEY, ...more })).id;
const tool = async (input: ToolTileInput): Promise<string> => (await addToolTile(DRAFT, await treeNow(), { session: KEY, ...input })).id;
const through = async (step: string, tile: string) => addUse(await nodeNow(step), { kind: "tool", node_id: tile }, buildSteps(await treeNow()));
const extras = async (id: string, patch: Record<string, unknown>) => setExtras(await nodeNow(id), patch, await treeNow());
const route = (id: string, links: RouteLink[]) => extras(id, { route: links });

/** A build read back, as the build page does. */
async function read() {
  const { build, tree } = await record();
  const steps = buildSteps(tree as NodeTree[]);
  const groups = sessionGroups(steps, [], {}, sessionsMetaOf(build.making));
  return { steps, groups };
}
type Read = Awaited<ReturnType<typeof read>>;
const stepIn = (built: Read, id: string): Step => {
  const step = built.steps.find((each) => each.id === id);
  if (!step) throw new Error(`no step ${id}`);
  return step;
};
/** The models a tool ran, as the tile names them. */
const toolModels = (built: Read, id: string): string[] => (stepIn(built, id).app?.models ?? []).map((model) => (typeof model === "string" ? modelLabel(model) : model.name));
const shown = (built: Read, id: string) => {
  const step = stepIn(built, id);
  const model = effectiveSettings(built, id)?.model ?? null;
  const models = withSubagentModels(step.models ?? [], model, subagentsIn(step)).map((row) => `${row.role}: ${modelLabel(row.model)}`);
  const line = routeLabel(routeOf(step, built), model);
  return { line, models: models.length > 0 ? models : model ? [`main: ${model}`] : [], subagents: subagentsIn(step).map((inner) => `${inner.number} ${inner.title}: ${modelLabel(inner.model ?? "")}`) };
};

/** What a case must read back as. */
interface Reads {
  step: string;
  /** Null for a step done by hand, which has a place and no route. */
  line: string | null;
  models?: string[];
  subagents?: string[];
  /** What else the case is about: who served it, what it ran as, a tool's own models. */
  also?: (built: Read) => void;
}

const RECIPES: Record<string, () => Promise<Reads[]>> = {
  "higgsfield-mcp-claude-code": async () => {
    await session("claude-code", null);
    const higgsfield = await tool({ service: "Higgsfield", connection: "mcp", runsAt: "web", server: { official: true }, models: ["seedance-2-5"] });
    const step = await prompt("Make a six second clip of the kettle");
    await through(step, higgsfield);
    return [
      {
        step,
        line: "Claude Code › Higgsfield (MCP)",
        also: (built) => {
          expect(toolModels(built, higgsfield)).toEqual(["Seedance 2.5"]);
          expect(routeOf(stepIn(built, step), built)[1]).toMatchObject({ runs_at: "web", server: { official: true } });
        },
      },
    ];
  },

  "opus-haiku-subagents": async () => {
    await session("claude-code", "Opus 5.5");
    const step = await prompt("Plan the change, then have two subagents read the code");
    await addSubagent(DRAFT, await treeNow(), step, { title: "Read the routes", model: "Haiku 5.5", returned: "Twelve routes", messages: 9 });
    await addSubagent(DRAFT, await treeNow(), step, { title: "Read the tests", model: "Haiku 5.5" });
    return [{ step, line: "Claude Code › Opus 5.5", models: ["main: Opus 5.5", "subagent: Haiku 5.5"], subagents: ["1.2 Read the routes: Haiku 5.5", "1.3 Read the tests: Haiku 5.5"] }];
  },

  "antigravity-planner-executor": async () => {
    await session("antigravity", "Gemini 4 Neon");
    const step = await prompt("Plan the migration, then carry it out");
    await extras(step, { models: [{ model: "Gemini 4 Neon", role: "main" }, { model: "Gemini 4 Hydrogen", role: "acts" }] });
    return [{ step, line: "Antigravity › Gemini 4 Neon", models: ["main: Gemini 4 Neon", "acts: Gemini 4 Hydrogen"], subagents: [] }];
  },

  "amp-model-switch": async () => {
    // chosen: the model switched from.
    await session("amp", "Opus 5.5");
    // The editor has no control for a session's own switch (`model_changes`: an import writes it). A maker changes the model on the
    // prompt it changed at, and the prompts after it carry it.
    const first = await prompt("Find the slow query");
    const second = await prompt("Now rewrite it");
    await extras(second, { settings: { model: "gpt-6-1-sol", effort: "default", instructions: "" } });
    const third = await prompt("And add a test");
    return [
      { step: first, line: "Amp › Opus 5.5" },
      { step: second, line: "Amp › GPT-6.1 Sol", models: ["main: GPT-6.1 Sol"] },
      { step: third, line: "Amp › GPT-6.1 Sol" },
    ];
  },

  "krea-seedance": async () => {
    await session("krea", "seedance-2-5");
    return [{ step: await prompt("The kettle on a slow turntable"), line: "Krea › Seedance 2.5", models: ["main: Seedance 2.5"] }];
  },

  "n8n-fal": async () => {
    await session("n8n", "GPT-4");
    const router = await tool({ service: "OpenRouter", connection: "api_key", models: ["GPT-4"] });
    const fal = await tool({ service: "fal", connection: "api_key", models: ["FLUX", "Kling"] });
    const voice = await tool({ service: "ElevenLabs", connection: "api_key" });
    const step = await prompt("Write the script, make the clips, then read it aloud");
    for (const tile of [router, fal, voice]) await through(step, tile);
    return [
      {
        step,
        line: "n8n › OpenRouter (API) › fal (API) › ElevenLabs (API) › GPT-4",
        also: (built) => expect(toolModels(built, fal)).toEqual(["FLUX", "Kling"]),
      },
    ];
  },

  "openrouter-serving-hosts": async () => {
    // chosen: the Claude model, and the maker's own code as the harness.
    const steps: [string, string][] = [];
    for (const [ref, name] of [[{ custom: true as const, kind: "tool" as const, name: "Anthropic" }, "Anthropic"], ["amazon-bedrock", "Amazon Bedrock"], ["gemini-platform", null]] as const) {
      const step = await prompt("Same question again", { model: "Opus 5.5" });
      await route(step, [{ role: "host", ref: "openrouter", connection: "api_key" }]);
      await extras(step, { served_by: ref });
      steps.push([step, name ?? "gemini-platform"]);
    }
    return steps.map(([step, name]) => ({
      step,
      line: "OpenRouter (API) › Opus 5.5",
      also: (built: Read) => {
        const served = servedByName(stepIn(built, step).servedBy, built);
        if (name === "gemini-platform") expect(served).toMatch(/Gemini|Vertex/);
        else expect(served).toBe(name);
      },
    }));
  },

  "codex-local-model": async () => {
    await session("codex", null);
    const reads: Reads[] = [];
    // chosen: the checkpoint. It is a model of the maker's own, so it is kept whole.
    for (const [host, name] of [["lm-studio", "LM Studio"], ["ollama", "Ollama"]]) {
      const step = await prompt(`Run the tests with the model in ${name}`);
      await extras(step, { settings: { model: { custom: true, kind: "model", name: "My local checkpoint", model_kind: "checkpoint", ran_in: host }, effort: "default", instructions: "" }, served_by: host });
      reads.push({
        step,
        line: "Codex › My local checkpoint",
        also: (built) => {
          expect(servedByName(stepIn(built, step).servedBy, built)).toBe(name);
          expect(stepIn(built, step).settings?.modelEntry).toMatchObject({ model_kind: "checkpoint", ran_in: host });
        },
      });
    }
    return reads;
  },

  "copilot-own-key": async () => {
    // chosen: the key's provider and the model.
    await session("github-copilot", "Opus 5.5");
    const step = await prompt("Explain this file");
    await route(step, [{ role: "harness", ref: "github-copilot" }, { role: "host", ref: "microsoft-foundry", connection: "api_key" }]);
    return [{ step, line: "GitHub Copilot › Microsoft Foundry (API) › Opus 5.5" }];
  },

  "claude-code-codex-plugin": async () => {
    await session("claude-code", null);
    const step = await prompt("Ask Codex to review the diff");
    await route(step, [{ role: "harness", ref: "claude-code" }, { role: "harness", ref: "codex", connection: "plugin" }]);
    return [{ step, line: "Claude Code › Codex (Plugin)" }];
  },

  "goose-claude-code-provider": async () => {
    await session("goose", null);
    const step = await prompt("Tidy the changelog");
    await route(step, [{ role: "harness", ref: "goose" }, { role: "harness", ref: "claude-code", connection: "cli" }]);
    return [{ step, line: "Goose › Claude Code (CLI)" }];
  },

  "conductor-codex": async () => {
    await session("conductor", null);
    const step = await prompt("Fix the failing test in its own worktree");
    await route(step, [{ role: "harness", ref: "conductor" }, { role: "harness", ref: "codex" }]);
    return [{ step, line: "Conductor › Codex" }];
  },

  "midjourney-session": async () => {
    await session("midjourney", "midjourney-v8-2");
    return [{ step: await prompt("A brass kettle on slate, north light"), line: "Midjourney › Midjourney V8.2", models: ["main: Midjourney V8.2"] }];
  },

  "suno-session": async () => {
    await session("suno", "suno-v6");
    return [{ step: await prompt("A slow waltz for a kettle"), line: "Suno › Suno v6" }];
  },

  "comfyui-components": async () => {
    await session("comfyui", "LTX-2.3");
    const step = await prompt("Steam rising from the kettle");
    await extras(step, {
      models: [
        { model: "LTX-2.3", role: "main" },
        { model: "Gemma 3", role: "encoder" },
        { model: "distilled LoRA", role: "adapter" },
        { model: "spatial upscaler", role: "upscaler" },
      ],
    });
    return [{ step, line: "ComfyUI › LTX-2.3", models: ["main: LTX-2.3", "encoder: Gemma 3", "adapter: distilled LoRA", "upscaler: spatial upscaler"] }];
  },

  "media-by-hand": async () => {
    // Three places, three sessions; the last is by hand, so it is a manual step.
    await setSessionMeta(DRAFT, KEY, { tool: "midjourney", date: "2026-11-02" });
    await setSessionMeta(DRAFT, `${KEY}-b`, { tool: "kling", date: "2026-11-02" });
    const still = await prompt("A brass kettle on slate");
    const clip = (await addWrittenPrompt({ buildId: DRAFT, tree: await treeNow(), text: "Animate the still", session: `${KEY}-b` })).id;
    await addUse(await nodeNow(clip), { kind: "output", node_id: still }, buildSteps(await treeNow()));
    const cut = await addManualStep(DRAFT, await treeNow(), { where: { kind: "app", name: "CapCut", url: null }, lines: ["Cut the clip to six seconds"] });
    return [
      { step: still, line: "Midjourney" },
      { step: clip, line: "Kling" },
      // A step done by hand has a place, not a route: it went through no harness and no model.
      { step: cut.id, line: null, also: (built) => expect(stepIn(built, cut.id).tool).toBe("CapCut") },
    ];
  },

  "lovable-on-lovable": async () => {
    await session("lovable", null);
    const step = await prompt("A booking page for the workshop");
    const result = await addResultTile(DRAFT, await treeNow(), { kind: "deployed", url: "https://workshop.lovable.app" });
    return [{ step, line: "Lovable", also: () => expect(result.payload).toMatchObject({ kind: "deployed", url: expect.stringContaining("workshop.lovable.app") }) }];
  },

  "lovable-to-netlify": async () => {
    await session("lovable", null);
    const github = await tool({ service: "GitHub", connection: "app" });
    const netlify = await tool({ service: "Netlify", connection: "app" });
    const step = await prompt("Sync it to the repository and deploy it");
    await through(step, github);
    await through(step, netlify);
    await addResultTile(DRAFT, await treeNow(), { kind: "deployed", url: "https://workshop.netlify.app" });
    return [{ step, line: "Lovable › GitHub › Netlify" }];
  },

  "bolt-supabase-stripe": async () => {
    await session("bolt", null);
    const supabase = await tool({ service: "Supabase", connection: "app" });
    const stripe = await tool({ service: "Stripe", connection: "app" });
    const step = await prompt("Add accounts and a paid plan");
    await through(step, supabase);
    await through(step, stripe);
    return [{ step, line: "Bolt › Supabase › Stripe" }];
  },

  "unlisted-mcp-server": async () => {
    // chosen: the harness. The server is read out of a pasted config, as "Paste an MCP config" does.
    await session("claude-code", null);
    const [found] = readMcpConfig('{"mcpServers":{"Blender MCP":{"command":"uvx","args":["blender-mcp"],"env":{"BLENDER_TOKEN":"made-up"}}}}').servers;
    const blender = await tool(inputOfServer(found));
    const step = await prompt("Model the kettle");
    await through(step, blender);
    return [
      {
        step,
        line: "Claude Code › Blender MCP (MCP)",
        also: (built) => {
          expect(routeOf(stepIn(built, step), built)[1]).toMatchObject({ runs_at: "local", custom: { custom: true, kind: "server" } });
          expect(JSON.stringify(stepIn(built, blender))).not.toContain("made-up");
        },
      },
    ];
  },

  "lora-on-flux-klein": async () => {
    await session("comfyui", null);
    const step = await prompt("The kettle in the workshop's own style");
    await extras(step, { settings: { model: { custom: true, kind: "model", name: "Workshop style", model_kind: "lora", built_on: "FLUX.2 [klein] 9B", ran_in: "comfyui" }, effort: "default", instructions: "" } });
    return [{ step, line: "ComfyUI › Workshop style", also: (built) => expect(stepIn(built, step).settings?.modelEntry).toMatchObject({ model_kind: "lora", built_on: "FLUX.2 [klein] 9B", ran_in: "comfyui" }) }];
  },

  "chatgpt-cloud-browser": async () => {
    await session("chatgpt", null);
    const browser = await tool({ service: "ChatGPT cloud browser", connection: "app" });
    const step = await prompt("Compare the prices on these three sites");
    await through(step, browser);
    return [{ step, line: "ChatGPT › ChatGPT cloud browser" }];
  },

  "retired-sora-2": async () => {
    await session("sora", "sora-2");
    return [{ step: await prompt("A kettle boiling, one take"), line: "Sora › Sora 2" }];
  },

  "argon-ran-as-carbon": async () => {
    await session("google-ai-studio", "gemini-4-argon");
    const step = await prompt("Summarise the paper");
    await extras(step, { ran_as: "Gemini 4 Carbon" });
    return [{ step, line: "Google AI Studio › Gemini 4 Argon", also: (built) => expect(ranAsShown("gemini-4-argon", stepIn(built, step).ranAs, "2026-11-02")).toEqual({ model: "Gemini 4 Carbon", from: "maker" }) }];
  },
};

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  startAuditBackend({
    schema: REPO_SCHEMA,
    seed: (rows) => {
      rows.build_nodes = rows.build_nodes.filter((row) => row.build_id !== DRAFT);
      rows.build_sessions = rows.build_sessions.filter((row) => row.build_id !== DRAFT);
      (rows.builds.find((row) => row.id === DRAFT) as Row).making = {};
    },
  });
});

describe("RT-11: every real case can be built in the editor", () => {
  for (const each of REAL_CASES) {
    const recipe = RECIPES[each.id];
    it(recipe ? each.name : `the editor can't build ${each.id}: no recipe says how`, async () => {
      expect(recipe, each.id).toBeTypeOf("function");
      const reads = await recipe();
      const built = await read();
      for (const { step, line, models, subagents, also } of reads) {
        const got = shown(built, step);
        if (line !== null) expect(got.line).toBe(line);
        if (models) expect(got.models).toEqual(models);
        if (subagents) expect(got.subagents).toEqual(subagents);
        also?.(built);
      }
    });
  }

  it("has no recipe for a case that is gone", () => {
    const ids = REAL_CASES.map((each) => each.id);
    expect(Object.keys(RECIPES).filter((id) => !ids.includes(id))).toEqual([]);
  });
});
