/* CL-10 Part 1: what a model's own documentation says about it, by registry id.

   PURE. Every record has the page it was read from and the day. A fact the page does not state is left out: it is unknown,
   never "no", and nothing here is worked out from a model's reputation or a third party's page. A builder never types these. */

import { modelById, normaliseModel, type ModelVersion } from "./registry";

export type WeightsAccess = "downloadable" | "hosted";

/** Values of the register's `backbone`, `generative-process`, `sequence-structure` and `parameter-organisation` lists. */
export interface ModelArchitecture {
  backbone?: string;
  "generative-process"?: string;
  "sequence-structure"?: string;
  "parameter-organisation"?: string;
}
export const ARCHITECTURE_LISTS = ["backbone", "generative-process", "sequence-structure", "parameter-organisation"] as const;

export interface ModelFacts {
  total_parameters?: number;
  /** The parameters used for each token, for a mixture of experts. */
  active_parameters?: number;
  context_tokens?: number;
  weights?: WeightsAccess;
  /** An SPDX expression, or the licence's own name. */
  licence?: string;
  architecture?: ModelArchitecture;
  /** The model maker's page. */
  source: string;
  /** ISO date. */
  checked: string;
}

const CHECKED = "2026-12-23";
const B = 1_000_000_000;

const CLAUDE = "https://platform.claude.com/docs/en/models/overview";
const claude = (context_tokens: number): ModelFacts => ({ context_tokens, weights: "hosted", source: CLAUDE, checked: CHECKED });
const GLM = "https://github.com/zai-org/GLM-5";
const FLUX = "https://github.com/black-forest-labs/flux2";
const SD35 = "https://github.com/Stability-AI/sd3.5";
const LTX = "https://github.com/Lightricks/LTX-2";
const QWEN = "https://github.com/QwenLM/Qwen3.6";
const MOE = { "parameter-organisation": "mixture-of-experts" } as const;

const FACTS: Readonly<Record<string, ModelFacts>> = {
  "fable-5-2": claude(1_000_000),
  "fable-5-1": claude(1_000_000),
  "fable-5": claude(1_000_000),
  "mythos-5-2": claude(1_000_000),
  "mythos-5-1": claude(1_000_000),
  "opus-5-5": claude(1_000_000),
  "opus-5": claude(1_000_000),
  "opus-4-8": claude(1_000_000),
  "opus-4-7": claude(1_000_000),
  "opus-4-6": claude(1_000_000),
  "opus-4-5": claude(200_000),
  "opus-4-1": claude(200_000),
  "claude-4-opus": claude(200_000),
  "sonnet-5-5": claude(1_000_000),
  "sonnet-5": claude(1_000_000),
  "sonnet-4-6": claude(1_000_000),
  "sonnet-4-5": claude(200_000),
  "claude-4-sonnet": claude(200_000),
  "haiku-5-5": claude(1_000_000),
  "haiku-4-5": claude(200_000),
  "gpt-oss-120b": { total_parameters: 117 * B, active_parameters: 5.1 * B, weights: "downloadable", licence: "Apache-2.0", architecture: MOE, source: "https://github.com/openai/gpt-oss", checked: CHECKED },
  "glm-5-4": { total_parameters: 744 * B, active_parameters: 40 * B, weights: "downloadable", source: GLM, checked: CHECKED },
  "glm-5-3": { total_parameters: 744 * B, active_parameters: 40 * B, weights: "downloadable", source: GLM, checked: CHECKED },
  "glm-5-3-flash": { total_parameters: 320 * B, active_parameters: 18 * B, weights: "downloadable", source: GLM, checked: CHECKED },
  "qwen3-6-27b": { total_parameters: 27 * B, weights: "downloadable", source: QWEN, checked: CHECKED },
  "qwen3-6-35b-a3b": { total_parameters: 35 * B, active_parameters: 3 * B, weights: "downloadable", source: QWEN, checked: CHECKED },
  "hy-mt2-30b-a3b": { total_parameters: 30 * B, active_parameters: 3 * B, weights: "downloadable", architecture: MOE, source: "https://github.com/Tencent-Hunyuan/Hy-MT2", checked: CHECKED },
  "flux-2-klein-4b": { total_parameters: 4 * B, weights: "downloadable", licence: "Apache-2.0", source: FLUX, checked: CHECKED },
  "flux-2-klein-9b": { total_parameters: 9 * B, weights: "downloadable", licence: "FLUX Non-Commercial License", source: FLUX, checked: CHECKED },
  "stable-diffusion-3-5-large": { weights: "downloadable", architecture: { "generative-process": "diffusion" }, source: SD35, checked: CHECKED },
  "stable-diffusion-3-5-large-turbo": { weights: "downloadable", architecture: { "generative-process": "diffusion" }, source: SD35, checked: CHECKED },
  "stable-diffusion-3-5-medium": { weights: "downloadable", architecture: { "generative-process": "diffusion" }, source: SD35, checked: CHECKED },
  "ltx-2-3-22b-dev": { weights: "downloadable", licence: "LTX-2 Community License", source: LTX, checked: CHECKED },
  "ltx-2-3-22b-distilled-1-1": { weights: "downloadable", licence: "LTX-2 Community License", source: LTX, checked: CHECKED },
};

export const MODEL_FACT_IDS: readonly string[] = Object.keys(FACTS);

/** The facts of a model, by its registry id; null when its documentation has not been read. */
export const modelFacts = (id: string): ModelFacts | null => (Object.prototype.hasOwnProperty.call(FACTS, id) ? FACTS[id] : null);

/** Who can run a model: its documentation's word, else the registry's own mark for published weights. Null is unknown. */
export const weightsOf = (version: ModelVersion): WeightsAccess | null => modelFacts(version.id)?.weights ?? (version.openWeights ? "downloadable" : null);

/** The model a step names, when the registry lists it. */
export const listedModel = (raw: string | null | undefined): ModelVersion | null => (raw ? (modelById(raw) ?? normaliseModel(raw)) : null);

export const MODEL_FACTS_COPY = {
  bands: ["Under 1B", "1B to 3B", "3B to 10B", "10B to 30B", "30B to 100B", "Over 100B"],
  parameters: (name: string, band: string) => `${name}: ${band.charAt(0).toLowerCase()}${band.slice(1)} parameters`,
} as const;

/** Display only: the band a size falls in, from `total_parameters`. Null when the size is unknown. */
export function sizeBand(total: number | null | undefined): string | null {
  if (typeof total !== "number" || !Number.isFinite(total) || total <= 0) return null;
  const at = [1, 3, 10, 30, 100].findIndex((edge) => total < edge * B);
  // Exactly 100B is still in the band that ends there.
  return MODEL_FACTS_COPY.bands[at === -1 ? (total === 100 * B ? 4 : 5) : at];
}

/** "GPT-OSS-120b: over 100B parameters", or null when the size is unknown. */
export function sizeLine(id: string): string | null {
  const version = modelById(id);
  const band = version ? sizeBand(modelFacts(id)?.total_parameters) : null;
  return version && band ? MODEL_FACTS_COPY.parameters(version.name, band) : null;
}
