// CL-10 Parts 2 to 4: what a step records about training, the machine it ran on, and the benchmark a Check used.
//
//   payload.training    on a prompt, an agent, a team, code, a manual step or a result
//   payload.compute     on the same tiles, a Decision and a Check: a list, one entry for each stage
//   payload.benchmark   on a Check
//
// PURE. Every key is optional. A field holds a value of the register's lists or the builder's own words; what is missing is
// unknown. No figure a Check measured is read here: scores stay in the step's own output.

import type { Json } from "@/integrations/supabase/types";

import { clean, registerCleaners } from "./tileExtras";

type Raw = Record<string, unknown>;
const isRecord = (value: unknown): value is Raw => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const oneOf = <T extends string>(values: readonly T[], raw: unknown): T | undefined => (values as readonly unknown[]).includes(raw) ? (raw as T) : undefined;

export const ML_WORDS_MAX = 80;

/* ── training ── */

export const OBJECTIVES = ["supervised-fine-tuning", "preference-optimisation", "reward-optimisation"] as const;
export const UPDATES = ["full-parameters", "parameter-efficient"] as const;
export const BASE_PRECISIONS = ["full", "8-bit", "4-bit"] as const;

const TRAINING_KEYS = ["lifecycle", "objective", "update", "adapter", "base_precision", "algorithm", "teacher", "distributed"] as const;
/** Each field: a listed value, or the builder's words. */
export type TrainingRecord = Partial<Record<(typeof TRAINING_KEYS)[number], string>>;

/** What a step records about training; null when it records nothing. */
export function trainingOf(raw: unknown): TrainingRecord | null {
  if (!isRecord(raw)) return null;
  const out: TrainingRecord = {};
  for (const key of TRAINING_KEYS) {
    const value = clean(raw[key], ML_WORDS_MAX);
    if (value) out[key] = value;
  }
  return Object.keys(out).length > 0 ? out : null;
}

const isAdapter = (training: TrainingRecord, name: RegExp): boolean => name.test(training.adapter ?? "");
const usesAlgorithm = (training: TrainingRecord, name: string): boolean => new RegExp(`\\b${name}\\b`, "i").test(training.algorithm ?? "");

/** The techniques a training record shows, as register ids. Loading an adapter leaves no record, so it is never one of these. */
export function trainingTechniques(training: TrainingRecord): string[] {
  const out = new Set<string>();
  const { lifecycle, objective, update } = training;
  if (lifecycle === "pre-training" || lifecycle === "continued-pre-training") out.add(lifecycle);
  if (objective === "supervised-fine-tuning") out.add("supervised-fine-tuning");
  if (objective === "preference-optimisation") out.add("preference-optimisation");
  if (objective === "reward-optimisation") out.add("reinforcement-learning");
  if (update === "full-parameters") out.add("full-parameter-fine-tuning");
  if (update === "parameter-efficient") out.add("parameter-efficient-fine-tuning");
  // QLoRA is LoRA training on a 4-bit base: the name alone says only LoRA.
  const lora = isAdapter(training, /\bq?lora\b/i);
  if (lora) {
    out.add("lora-training");
    out.add("parameter-efficient-fine-tuning");
    if (training.base_precision === "4-bit") out.add("qlora-training");
  }
  if (usesAlgorithm(training, "DPO")) for (const id of ["direct-preference-optimisation", "preference-optimisation"]) out.add(id);
  if (usesAlgorithm(training, "PPO")) for (const id of ["ppo-training", "reinforcement-learning"]) out.add(id);
  if (usesAlgorithm(training, "GRPO")) for (const id of ["grpo-training", "reinforcement-learning"]) out.add(id);
  const adapts = lifecycle === "model-adaptation" || (out.size > 0 && !out.has("pre-training") && !out.has("continued-pre-training"));
  if (adapts) out.add("fine-tuning");
  if (training.teacher) out.add("model-distillation");
  if (training.distributed) out.add("distributed-training");
  return [...out];
}

/* ── compute ── */

export const COMPUTE_STAGES = ["training", "evaluation", "inference"] as const;
export const COMPUTE_BASES = ["used", "minimum"] as const;
/** The register's `compute` list. */
export const DEVICE_FAMILIES = ["cpu", "nvidia-gpu", "amd-gpu", "apple-silicon-gpu", "other-gpu", "tpu", "npu-or-edge-accelerator", "provider-managed-hardware-unspecified"] as const;
/** The register's `where-it-ran` list. */
export const COMPUTE_PLACES = ["on-your-device", "your-own-server-or-private-environment", "external-hosted-services", "mixed-local-and-hosted"] as const;
export const DEVICE_COUNT_MAX = 100_000;
export const DEVICE_MEMORY_MAX_GB = 65_536;
export const COMPUTE_MAX = 6;

export interface ComputeRecord {
  stage?: (typeof COMPUTE_STAGES)[number];
  /** Only what was said. An Apple silicon computer named in `device_model` is no proof that its GPU was used. */
  device_family?: (typeof DEVICE_FAMILIES)[number];
  device_model?: string;
  count?: number;
  /** Memory per device. */
  memory_gb?: number;
  where?: (typeof COMPUTE_PLACES)[number];
  provider?: string;
  /** What was used, or the least a reader needs. */
  basis?: (typeof COMPUTE_BASES)[number];
}

function computeEntry(raw: unknown): ComputeRecord | null {
  if (!isRecord(raw)) return null;
  const count = typeof raw.count === "number" && Number.isInteger(raw.count) && raw.count > 0 && raw.count <= DEVICE_COUNT_MAX ? raw.count : undefined;
  const memory = typeof raw.memory_gb === "number" && raw.memory_gb > 0 && raw.memory_gb <= DEVICE_MEMORY_MAX_GB ? raw.memory_gb : undefined;
  const all: ComputeRecord = {
    stage: oneOf(COMPUTE_STAGES, raw.stage),
    device_family: oneOf(DEVICE_FAMILIES, raw.device_family),
    device_model: clean(raw.device_model, ML_WORDS_MAX) || undefined,
    count,
    memory_gb: memory,
    where: oneOf(COMPUTE_PLACES, raw.where),
    provider: clean(raw.provider, ML_WORDS_MAX) || undefined,
    basis: oneOf(COMPUTE_BASES, raw.basis),
  };
  const out = Object.fromEntries(Object.entries(all).filter(([, value]) => value !== undefined)) as ComputeRecord;
  return Object.keys(out).some((key) => key !== "stage" && key !== "basis") ? out : null;
}

/** What a step records about the machines it ran on; one record or a list. */
export const computeOf = (raw: unknown): ComputeRecord[] => (Array.isArray(raw) ? raw : [raw]).flatMap((entry) => computeEntry(entry) ?? []).slice(0, COMPUTE_MAX);

/* ── the benchmark of a Check ── */

const BENCHMARK_KEYS = ["name", "version", "dataset", "revision", "split", "metric"] as const;
/** A benchmark and its version, the dataset's revision and split, and the metric's name: never a score. Who judged is the Check's `reviewer`. */
export type BenchmarkRecord = Partial<Record<(typeof BENCHMARK_KEYS)[number], string>>;

export function benchmarkOf(raw: unknown): BenchmarkRecord | null {
  if (!isRecord(raw)) return null;
  const out: BenchmarkRecord = {};
  for (const key of BENCHMARK_KEYS) {
    const value = clean(raw[key], ML_WORDS_MAX);
    if (value) out[key] = value;
  }
  return out.name || out.dataset ? out : null;
}

/** A benchmark run names what was run, which version of it, the split and the metric. Anything less is only a mention. */
export const isBenchmarkRun = (record: BenchmarkRecord): boolean => Boolean((record.name || record.dataset) && (record.version || record.revision) && record.split && record.metric);

/* ── the extras writer (`setExtras`) ── */

const CLEANERS = {
  training: (value: unknown): Json | null => trainingOf(value) as Json | null,
  compute: (value: unknown): Json | null => {
    const records = computeOf(value);
    return records.length > 0 ? (records as unknown as Json) : null;
  },
};
for (const type of ["prompt", "agent_config", "team", "code", "manual_step", "result"]) registerCleaners(type, CLEANERS);
registerCleaners("decision", { compute: CLEANERS.compute });
registerCleaners("eval_run", { compute: CLEANERS.compute, benchmark: (value) => benchmarkOf(value) as Json | null });
