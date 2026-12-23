// CL-10: models, training, compute, benchmarks and imported files, as the classification reads them.

import { describe, expect, it } from "vitest";

import { buildSteps } from "@/lib/build/graph";
import type { NodeTree } from "@/lib/build/types";

import { deriveClassification } from "./derive";
import { computeFacets, emptyClassification } from "./facets";
import { readerSections } from "./reader";
import { readClassification } from "./record";
import type { Classification } from "./types";

let counter = 0;
const node = (type: string, payload: Record<string, unknown> = {}): NodeTree => {
  counter += 1;
  return { id: `m${counter}`, build_id: "b1", type, title: null, payload, position: counter, parent_id: null, source_ref: null, is_gap: false, created_at: "2026-12-20T00:00:00Z", children: [] } as unknown as NodeTree;
};
const prompt = (model: string, extra: Record<string, unknown> = {}) => node("prompt", { text: "Write it", settings: { model }, ...extra });
const agent = (model: string) => node("agent_config", { system_prompt: "You help.", model });
const file = (filename: string, text: string) => node("document", { title: filename, filename, text });
const derive = (...tree: NodeTree[]) => deriveClassification(buildSteps(tree), { tree }).derived;
const whole = (...tree: NodeTree[]): Classification => ({ ...emptyClassification(), derived: derive(...tree) });

const LORA = JSON.stringify({ nodes: [{ id: 1, type: "LoraLoader", mode: 0 }, { id: 2, type: "SaveImage", mode: 0 }], links: [[1, 1, 0, 2, 0, "IMAGE"]] });

describe("CL-10: models", () => {
  it("works out weights access and architecture from the models used", () => {
    const got = derive(prompt("gpt-oss-120b"));
    expect(got["model-access"]).toMatchObject({ values: ["weights-downloadable"], scope: "made_with" });
    expect(got["parameter-organisation"]?.values).toEqual(["mixture-of-experts"]);
    expect(derive(prompt("gpt-oss-120b"), prompt("opus-5"))["model-access"]?.values).toEqual(["mixed-model-access"]);
  });

  it("says nothing when a model is not known", () => {
    const got = derive(prompt("a model nobody lists"), prompt("gpt-oss-120b"));
    expect(got["model-access"]).toBeUndefined();
    expect(derive(prompt("a model nobody lists"))["where-it-ran"]).toBeUndefined();
  });

  it("shows a size band only for a model whose size is known, and keeps it when stored", () => {
    const stack = (c: Classification) => readerSections(c).flatMap((section) => section.rows).find((row) => row.list === "stack");
    const known = whole(agent("gpt-oss-120b"));
    expect(stack(known)?.lines.join()).toMatch(/over 100B parameters/);
    expect(stack(readClassification(JSON.parse(JSON.stringify(known))))?.lines.join()).toMatch(/over 100B parameters/);
    expect(stack(whole(agent("opus-5")))?.lines).toEqual([]);
  });
});

describe("CL-10: training and running", () => {
  it("a loaded adapter is LoRA application, never training", () => {
    const got = derive(prompt("gpt-oss-120b"), file("poster.json", LORA)).technique?.values;
    expect(got).toContain("lora-application");
    expect(got).not.toContain("lora-training");
  });

  it("a quantised file alone is not Quantised inference; a step that ran it is", () => {
    expect(derive(file("model-Q4_K_M.gguf", ""), prompt("gpt-oss-120b")).technique?.values ?? []).not.toContain("quantised-inference");
    expect(derive(prompt("gpt-oss-120b", { modelRun: { precision: "4-bit" } })).technique?.values).toContain("quantised-inference");
    expect(derive(prompt("gpt-oss-120b", { modelRun: { precision: "full" } })).technique?.values ?? []).not.toContain("quantised-inference");
  });

  it("reads training, its stage and the machine from a step", () => {
    const got = derive(node("code", { source: "train()", training: { lifecycle: "model-adaptation", adapter: "LoRA", base_precision: "4-bit" }, compute: [{ stage: "training", device_family: "nvidia-gpu", count: 1 }] }));
    expect(got.technique?.values).toEqual(expect.arrayContaining(["lora-training", "qlora-training"]));
    expect(got.lifecycle?.values).toEqual(["model-adaptation"]);
    expect(got.compute?.values).toEqual(["nvidia-gpu"]);
  });

  it("an Apple silicon computer is no proof its GPU was used", () => {
    expect(derive(node("code", { source: "x", compute: { device_model: "MacBook Pro M4" } })).compute).toBeUndefined();
  });
});

describe("CL-10: benchmarks and what it is based on", () => {
  it("no score reaches the facets", () => {
    const run = node("eval_run", { tested: "MMLU", metric: "accuracy 0.913", total: 1000, passed: 913, benchmark: { name: "MMLU", version: "1.0", split: "test", metric: "accuracy", score: 0.913 } });
    const c = whole(prompt("gpt-oss-120b"), run);
    expect(c.derived.technique?.values).toContain("benchmark-evaluation");
    const facets = computeFacets(c).join(" ");
    expect(facets).toContain("technique:benchmark-evaluation");
    expect(facets).not.toMatch(/913|mmlu|accuracy/i);
  });

  it("shows Based on with its target and the builder's line", () => {
    const c = emptyClassification();
    c.declared.based_on = [{ id: "a-paper-s-method", target: "LoRA (2021)", changed: "Smaller rank" }];
    const row = readerSections(c)[0].rows.find((one) => one.list === "based-on");
    expect(row).toMatchObject({ label: "Based on", words: "LoRA (2021)" });
    expect(row?.lines).toContain("Smaller rank");
    expect(readerSections(emptyClassification())[0].rows.some((one) => one.list === "based-on")).toBe(false);
  });
});

describe("CL-10: tools a file names", () => {
  it("are mentioned, and never counted or shown as used", () => {
    const c = whole(agent("gpt-oss-120b"), file("requirements.txt", "langchain\nsome-unknown-package\n"));
    const id = Object.entries(c.derived.stack?.relations ?? {}).find(([, relation]) => relation === "mentioned")?.[0];
    expect(id).toMatch(/langchain/);
    expect(c.derived.stack?.values.join()).not.toMatch(/unknown/);
    expect(computeFacets(c)).not.toContain(`stack:${id}`);
    expect(readerSections(c).flatMap((section) => section.rows).find((row) => row.list === "stack")?.words).not.toMatch(/LangChain/);
  });
});
