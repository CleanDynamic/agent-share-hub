// =============================================================================
// NeoScale — generate-build-layers: the model call
// =============================================================================
// PROVIDER-AGNOSTIC BY RESOLUTION, NOT BY ABSTRACTION. Nothing in this
// repository called an LLM before NS-P22 — generate-ai-pdf builds its PDF with
// pdf-lib, and src/lib/llm.ts deliberately keeps keys out of the bundle by
// copying a prompt to the clipboard — so there was no existing secret to
// inherit. Rather than hardcode a provider the deployment may not have, this
// picks whichever key is actually set:
//
//   LOVABLE_API_KEY    -> the Lovable AI gateway (OpenAI-shaped)
//   ANTHROPIC_API_KEY  -> the Anthropic Messages API
//   OPENAI_API_KEY     -> the OpenAI chat completions API
//
// in that order, unless BUILD_LAYERS_PROVIDER names one. BUILD_LAYERS_MODEL
// overrides the model id for whichever provider is chosen. With no key set at
// all the function answers 503 naming the secrets it looked for, which is a
// deployment fact a caller can act on — not a 500.
//
// SINCE SW-09 the resolution, the provider calls and extractJson live in
// ../_shared/model/, which describe-step uses too. This file keeps the layers'
// own prompts and checks, and reads the same names it always read.
//
// WHAT IS RECORDED. build_layers.model_used is written as `provider:model`,
// e.g. `anthropic:claude-opus-5`, on every row. A layer whose provenance is
// only "some model, once" is not reviewable, and NS-P23 is a review pass.
//
// JSON ONLY, AND VERIFIED. The request asks for JSON and the reply is parsed
// tolerantly (a code fence is stripped, a preamble is skipped), but nothing
// the model returns is trusted: every step is renumbered, every string is
// clipped, and every node_ref is looked up in the ref map built from the real
// tree. A ref that does not resolve becomes null. That is the whole guarantee
// behind acceptance 6.
// =============================================================================

import type { Layer, Step } from "./types.ts";
import { SITE_NAME } from "../_shared/site.ts";
import {
  BUILD_LAYERS_NAMES,
  BUILD_LAYERS_WHY,
  callModel,
  extractJson,
  missingKeyMessage as sharedMissingKeyMessage,
  ModelError,
  resolveModel as sharedResolveModel,
  type ResolvedModel,
} from "../_shared/model/index.ts";

export { extractJson, ModelError };
export type { Provider, ResolvedModel } from "../_shared/model/index.ts";

/** Whichever provider this deployment actually has a key for, or null. Reads BUILD_LAYERS_PROVIDER and BUILD_LAYERS_MODEL. */
export function resolveModel(env: (name: string) => string | undefined): ResolvedModel | null {
  return sharedResolveModel(env, BUILD_LAYERS_NAMES);
}

/** The sentence a caller gets when no key is set anywhere. */
export function missingKeyMessage(env: (name: string) => string | undefined): string {
  return sharedMissingKeyMessage(env, BUILD_LAYERS_NAMES, BUILD_LAYERS_WHY);
}

// --- prompts -----------------------------------------------------------------

const SYSTEM_PROMPT = [
  `You write the explanation layers that sit on top of an ${SITE_NAME} build record.`,
  "",
  "A build record is a typed tree of nodes plus the ordered sequence of events",
  "that produced it. You are given a compact description of one. Everything you",
  "write comes from that description. Never invent a step, a tool, a setting, a",
  "URL or a number that is not in it. If the record does not say, do not say.",
  "",
  "Every node in the description carries a short ref like n7. When a step is",
  "about one particular node, set node_ref to that exact ref. When a step is",
  "not about any single node, set node_ref to null. Never invent a ref.",
  "",
  "A node marked GAP is a hole the creator admitted to, not a working part.",
  "Never write a step that tells someone to rely on it.",
  "",
  "Write plain English a non-technical reader follows. Do not use the words",
  "agent, agentic, LLM, RAG, pipeline or system prompt in your own sentences —",
  "write AI assistant, ready-made setup, automation, or connect your apps",
  "instead. You may still quote a node's own title exactly as it is written.",
  "",
  "Reply with JSON and nothing else. No preamble, no code fence, no commentary:",
  "",
  '{"steps":[{"n":1,"title":"...","body":"...","node_ref":"n3"}]}',
  "",
  "n      the step number, starting at 1 and rising by 1",
  "title  a short line, under 80 characters",
  "body   one short paragraph of one to three sentences",
].join("\n");

const LAYER_PROMPTS: Record<Layer, string> = {
  run: [
    "LAYER: run it.",
    "",
    "Write the ordered steps someone follows to reproduce this build. Do this,",
    "then this. No understanding required: no theory, no background, no",
    "explanation of why anything is the way it is. Each step is one thing the",
    "reader does, in the order they do it. Where the record gives a concrete",
    "value — a link, a model name, a setting, a file — put that value in the",
    "step rather than describing it in the abstract.",
    "",
    "Between 3 and 12 steps.",
  ].join("\n"),
  understand: [
    "LAYER: understand it.",
    "",
    "Explain what each step of this build does and why, in plain language. A",
    "reader who finishes should be able to explain the build to someone else.",
    "Say what each part is for and what would go wrong without it, not which",
    "button to press. Where the record shows a decision, a breakage or a gap,",
    "say what it changed.",
    "",
    "Between 3 and 12 steps.",
  ].join("\n"),
};

function userPrompt(layer: Layer, description: string): string {
  return `${LAYER_PROMPTS[layer]}\n\nTHE RECORD\n\n${description}`;
}

// --- parsing and validation --------------------------------------------------

const MAX_STEPS = 20;
const MAX_TITLE_CHARS = 120;
const MAX_BODY_CHARS = 1_200;

function clip(value: string, max: number): string {
  const flat = value.replace(/\s+/g, " ").trim();
  return flat.length <= max ? flat : `${flat.slice(0, max - 1)}…`;
}

/**
 * Model output in, storable steps out. Steps are renumbered from 1 so the
 * stored order is the stored numbering, whatever the model counted. Every
 * node_ref is resolved against the real tree: unknown becomes null.
 */
export function normaliseSteps(
  parsed: unknown,
  refs: Map<string, string>,
): Step[] {
  const raw = (parsed as { steps?: unknown } | null)?.steps;
  if (!Array.isArray(raw)) {
    throw new ModelError('The model\'s JSON has no "steps" array.');
  }

  const steps: Step[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const entry = item as Record<string, unknown>;

    const title = typeof entry.title === "string" ? clip(entry.title, MAX_TITLE_CHARS) : "";
    const body = typeof entry.body === "string" ? clip(entry.body, MAX_BODY_CHARS) : "";
    if (title === "" && body === "") continue;

    const ref = typeof entry.node_ref === "string" ? entry.node_ref.trim() : "";
    const nodeId = refs.get(ref) ?? null;

    steps.push({
      n: steps.length + 1,
      title: title || `Step ${steps.length + 1}`,
      body,
      node_ref: nodeId,
    });
    if (steps.length >= MAX_STEPS) break;
  }

  if (steps.length === 0) {
    throw new ModelError("The model returned no usable steps.");
  }
  return steps;
}

/** One layer, generated. Throws ModelError; never returns partial content. */
export async function generateLayer(
  resolved: ResolvedModel,
  layer: Layer,
  description: string,
  refs: Map<string, string>,
): Promise<Step[]> {
  const text = await callModel(resolved, SYSTEM_PROMPT, userPrompt(layer, description));
  return normaliseSteps(extractJson(text), refs);
}
