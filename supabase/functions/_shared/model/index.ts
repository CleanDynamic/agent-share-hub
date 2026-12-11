// =============================================================================
// The language model call, shared (SW-09). Moved from generate-build-layers/model.ts.
// =============================================================================
// PROVIDER-AGNOSTIC BY RESOLUTION, NOT BY ABSTRACTION. Whichever key the
// deployment actually has is used:
//
//   LOVABLE_API_KEY    -> the Lovable AI gateway (OpenAI-shaped)
//   ANTHROPIC_API_KEY  -> the Anthropic Messages API
//   OPENAI_API_KEY     -> the OpenAI chat completions API
//
// in that order, unless the function's own provider name (BUILD_LAYERS_PROVIDER
// for generate-build-layers, DESCRIBE_STEP_PROVIDER for describe-step) names one.
// Its own model name (BUILD_LAYERS_MODEL, DESCRIBE_STEP_MODEL) overrides the
// model id. With no key set the caller answers 503 with missingKeyMessage, a
// deployment fact a caller can act on, not a 500.
//
// Pure TypeScript and fetch: no Deno global, so Vitest loads it as it is.
// =============================================================================

export type Provider = "lovable" | "anthropic" | "openai";

export interface ResolvedModel {
  provider: Provider;
  model: string;
  key: string;
  /** `provider:model`, e.g. `anthropic:claude-opus-5`. */
  label: string;
}

/** A model call that failed in a way the caller should report, not swallow. */
export class ModelError extends Error {
  readonly status: number;
  constructor(message: string, status = 502) {
    super(message);
    this.name = "ModelError";
    this.status = status;
  }
}

/** The two names a function reads to choose a provider and a model. */
export interface ModelNames {
  provider: string;
  model: string;
}

/** generate-build-layers' names, the default: what it read before the move. */
export const BUILD_LAYERS_NAMES: ModelNames = { provider: "BUILD_LAYERS_PROVIDER", model: "BUILD_LAYERS_MODEL" };

export const DEFAULT_MODELS: Record<Provider, string> = {
  // The gateway a Lovable project provisions for itself. Fast and cheap.
  lovable: "google/gemini-2.5-flash",
  anthropic: "claude-opus-5",
  openai: "gpt-4o-mini",
};

export const KEY_NAMES: Record<Provider, string> = {
  lovable: "LOVABLE_API_KEY",
  anthropic: "ANTHROPIC_API_KEY",
  openai: "OPENAI_API_KEY",
};

const ORDER: Provider[] = ["lovable", "anthropic", "openai"];

type Env = (name: string) => string | undefined;

/** Whichever provider this deployment actually has a key for, or null. */
export function resolveModel(env: Env, names: ModelNames = BUILD_LAYERS_NAMES): ResolvedModel | null {
  const forced = env(names.provider)?.trim().toLowerCase();
  const candidates = ORDER.filter((p) => !forced || p === forced);

  for (const provider of candidates) {
    const key = env(KEY_NAMES[provider])?.trim();
    if (!key) continue;
    const model = env(names.model)?.trim() || DEFAULT_MODELS[provider];
    return { provider, model, key, label: `${provider}:${model}` };
  }
  return null;
}

/** The build layers' last sentence, kept as it was. */
export const BUILD_LAYERS_WHY =
  `Explanation layers are generated from the record, so this function cannot ` +
  `answer without one.`;

/** The sentence a caller gets when no key is set anywhere. `why` is the caller's own last sentence. */
export function missingKeyMessage(env: Env, names: ModelNames = BUILD_LAYERS_NAMES, why: string = BUILD_LAYERS_WHY): string {
  const forced = env(names.provider)?.trim().toLowerCase();
  const looked = ORDER.filter((p) => !forced || p === forced).map((p) => KEY_NAMES[p]);
  return `No language model key is configured for this deployment. Set one of ` +
    `${looked.join(", ")} in Supabase Dashboard > Edge Functions > Secrets. ` +
    why;
}

// --- the call ----------------------------------------------------------------

export interface CallOptions {
  /** Default 90 seconds. */
  timeoutMs?: number;
  /** Default 8,000. */
  maxTokens?: number;
  /** What a cut-off answer would be, in the output-limit error: "layer" (the default) or "answer". */
  what?: string;
}

const REQUEST_TIMEOUT_MS = 90_000;
const MAX_OUTPUT_TOKENS = 8_000;

async function postJson(
  url: string,
  headers: Record<string, string>,
  body: unknown,
  timeoutMs: number,
): Promise<Record<string, unknown>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (error) {
    if ((error as Error).name === "AbortError") {
      throw new ModelError(`The model did not answer within ${Math.round(timeoutMs / 1000)} seconds.`, 504);
    }
    throw new ModelError(`The model could not be reached: ${(error as Error).message}`);
  } finally {
    clearTimeout(timer);
  }

  const text = await response.text();
  if (!response.ok) {
    // A 429 is a rate limit and worth telling apart from "the call failed".
    const status = response.status === 429 ? 429 : 502;
    throw new ModelError(
      `The model returned ${response.status}: ${text.slice(0, 400)}`,
      status,
    );
  }

  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    throw new ModelError("The model returned a body that is not JSON.");
  }
}

/** Anthropic Messages API. No sampling parameters: they are rejected there. */
async function callAnthropic(resolved: ResolvedModel, system: string, user: string, options: Required<CallOptions>): Promise<string> {
  const data = await postJson(
    "https://api.anthropic.com/v1/messages",
    {
      "x-api-key": resolved.key,
      "anthropic-version": "2023-06-01",
    },
    {
      model: resolved.model,
      max_tokens: options.maxTokens,
      system,
      output_config: { effort: "medium" },
      messages: [{ role: "user", content: user }],
    },
    options.timeoutMs,
  );

  if (data.stop_reason === "refusal") {
    const details = data.stop_details as { explanation?: string } | undefined;
    throw new ModelError(
      `The model declined to answer${details?.explanation ? `: ${details.explanation}` : "."}`,
    );
  }
  if (data.stop_reason === "max_tokens") {
    throw new ModelError(
      `The model hit its output limit before finishing, so the ${options.what} would be truncated.`,
    );
  }

  const blocks = Array.isArray(data.content) ? data.content : [];
  const text = blocks
    .filter((b): b is { type: string; text: string } =>
      !!b && typeof b === "object" && (b as { type?: string }).type === "text"
    )
    .map((b) => b.text)
    .join("");

  if (!text.trim()) throw new ModelError("The model returned no text.");
  return text;
}

/** OpenAI chat completions, and the Lovable gateway, which speaks the same shape. */
async function callChatCompletions(resolved: ResolvedModel, system: string, user: string, options: Required<CallOptions>): Promise<string> {
  const url = resolved.provider === "lovable"
    ? "https://ai.gateway.lovable.dev/v1/chat/completions"
    : "https://api.openai.com/v1/chat/completions";

  const body: Record<string, unknown> = {
    model: resolved.model,
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
  };
  // Only asked of OpenAI itself: the gateway fronts several model families and
  // rejects the parameter for the ones that do not implement it.
  if (resolved.provider === "openai") {
    body.response_format = { type: "json_object" };
  }

  const data = await postJson(url, { Authorization: `Bearer ${resolved.key}` }, body, options.timeoutMs);

  const choices = Array.isArray(data.choices) ? data.choices : [];
  const message = (choices[0] as { message?: { content?: unknown } } | undefined)?.message;
  const content = message?.content;

  const text = typeof content === "string"
    ? content
    : Array.isArray(content)
    ? content
      .map((part) =>
        part && typeof part === "object" && typeof (part as { text?: unknown }).text === "string"
          ? (part as { text: string }).text
          : ""
      )
      .join("")
    : "";

  if (!text.trim()) throw new ModelError("The model returned no text.");
  return text;
}

/** One call: a system prompt and a user message in, the model's text out. Throws ModelError. */
export function callModel(resolved: ResolvedModel, system: string, user: string, options: CallOptions = {}): Promise<string> {
  const full = { timeoutMs: options.timeoutMs ?? REQUEST_TIMEOUT_MS, maxTokens: options.maxTokens ?? MAX_OUTPUT_TOKENS, what: options.what ?? "layer" };
  return resolved.provider === "anthropic"
    ? callAnthropic(resolved, system, user, full)
    : callChatCompletions(resolved, system, user, full);
}

// --- parsing -----------------------------------------------------------------

/**
 * The JSON object inside whatever the model actually sent. A fenced block, a
 * sentence of preamble and a trailing apology are all survivable; anything
 * without a balanced object is not.
 */
export function extractJson(raw: string): unknown {
  const trimmed = raw.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    // fall through
  }

  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();
  try {
    return JSON.parse(unfenced);
  } catch {
    // fall through
  }

  const start = unfenced.indexOf("{");
  const end = unfenced.lastIndexOf("}");
  if (start !== -1 && end > start) {
    try {
      return JSON.parse(unfenced.slice(start, end + 1));
    } catch {
      // fall through
    }
  }
  throw new ModelError("The model did not return usable JSON.");
}
