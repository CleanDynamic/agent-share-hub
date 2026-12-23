import { describe, expect, it } from "vitest";

import { DEVICE_FAMILIES, COMPUTE_PLACES, benchmarkOf, computeOf, isBenchmarkRun, trainingOf, trainingTechniques } from "./mlRecords";
import { valueOf } from "@/lib/classify/taxonomy";
import { cleanExtras } from "./tileExtras";

const techniques = (raw: unknown) => trainingTechniques(trainingOf(raw)!);

describe("CL-10: a training record", () => {
  it("QLoRA needs LoRA training and a 4-bit base", () => {
    expect(techniques({ adapter: "LoRA", base_precision: "4-bit" })).toEqual(expect.arrayContaining(["lora-training", "qlora-training", "parameter-efficient-fine-tuning", "fine-tuning"]));
    expect(techniques({ adapter: "LoRA", base_precision: "8-bit" })).not.toContain("qlora-training");
    expect(techniques({ adapter: "LoRA" })).not.toContain("qlora-training");
    expect(techniques({ base_precision: "4-bit" })).toEqual([]);
  });

  it("reads each technique from its own field, and nothing from what is missing", () => {
    expect(techniques({ objective: "supervised-fine-tuning", update: "full-parameters" })).toEqual(["supervised-fine-tuning", "full-parameter-fine-tuning", "fine-tuning"]);
    expect(techniques({ algorithm: "DPO" })).toEqual(expect.arrayContaining(["direct-preference-optimisation", "preference-optimisation"]));
    expect(techniques({ algorithm: "GRPO" })).toEqual(expect.arrayContaining(["grpo-training", "reinforcement-learning"]));
    expect(techniques({ teacher: "A bigger model" })).toEqual(["model-distillation"]);
    expect(techniques({ distributed: "2 machines" })).toEqual(["distributed-training"]);
    expect(techniques({ lifecycle: "pre-training" })).toEqual(["pre-training"]);
    expect(techniques({ lifecycle: "data-acquisition" })).toEqual([]);
    expect(techniques({ algorithm: "our own way" })).toEqual([]);
  });

  it("only gives values the register has", () => {
    const all = ["lora", "dora"].flatMap((adapter) => ["DPO", "PPO", "GRPO"].flatMap((algorithm) => techniques({ adapter, algorithm, base_precision: "4-bit", teacher: "x", distributed: "y", lifecycle: "continued-pre-training", objective: "reward-optimisation", update: "full-parameters" })));
    for (const id of new Set(all)) expect(valueOf("technique", id), id).toBeTruthy();
    for (const id of DEVICE_FAMILIES) expect(valueOf("compute", id), id).toBeTruthy();
    for (const id of COMPUTE_PLACES) expect(valueOf("where-it-ran", id), id).toBeTruthy();
  });

  it("is null when it says nothing, and is stored clean", () => {
    for (const raw of [null, [], {}, { adapter: "  " }, { shoe: "size" }]) expect(trainingOf(raw)).toBeNull();
    expect(cleanExtras("code", { training: { adapter: " LoRA ", score: 0.9 } }).training).toEqual({ adapter: "LoRA" });
  });
});

describe("CL-10: compute and benchmarks", () => {
  it("keeps what was said and drops the rest", () => {
    expect(computeOf([{ stage: "training", device_family: "nvidia-gpu", device_model: "A100", count: 2, memory_gb: 80, basis: "used" }, { stage: "training" }, { device_family: "quantum" }])).toEqual([{ stage: "training", device_family: "nvidia-gpu", device_model: "A100", count: 2, memory_gb: 80, basis: "used" }]);
    expect(computeOf({ device_model: "MacBook Pro M4" })).toEqual([{ device_model: "MacBook Pro M4" }]);
  });

  it("needs the version, split and metric before it is a benchmark run, and never keeps a score", () => {
    expect(benchmarkOf({ name: "MMLU", score: 0.91 })).toEqual({ name: "MMLU" });
    expect(isBenchmarkRun({ name: "MMLU" })).toBe(false);
    expect(isBenchmarkRun({ name: "MMLU", version: "1.0", split: "test", metric: "accuracy" })).toBe(true);
  });
});
