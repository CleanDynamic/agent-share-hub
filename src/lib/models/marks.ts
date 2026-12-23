// Which logo names a tool, a model or a lab (UI-P83).
//
// Pure: it returns a key, and `components/brand/ModelMark.tsx` owns the files. Order matters, and it is the order a
// reader would use: the tool a build was made with first (Claude Code is not Claude), then the model, through
// `normaliseModel` so every spelling a client sends resolves, then the lab on its own (the Gallery's Labs list).
// Anything the site has no logo for is `null` and the name stands alone.
//
// LG-03: it also takes a Tools and stack value (`stack`, by id or label), so the classification lists ask the same question,
// and a bare product name (`name`) for the old upload page's picker: the tool list, then Tools and stack, then the names only
// that picker holds (`NAME_MARKS`, from `logos.csv`). The order is tool, model, lab, stack, name.

import { stackFor, valueOf } from "@/lib/classify/taxonomy";
import { toolFor, type LogoKey } from "@/lib/tools/registry";

import { normaliseModel, type Lab } from "./registry";

export type { LogoKey };

export type MarkKey = LogoKey;

export interface MarkQuery {
  tool?: string | null;
  model?: string | null;
  lab?: string | null;
  /** LG-03: a Tools and stack value's id ("languages.python") or label ("Python"). */
  stack?: string | null;
  /** LG-03: a product's name from anywhere, as the old upload page's picker holds it ("Adobe Firefly"). */
  name?: string | null;
}

/** Lower case, runs of whitespace, `-` and `_` as one space, trimmed. */
const loose = (raw: string | null | undefined): string =>
  typeof raw === "string" ? raw.trim().toLowerCase().replace(/[\s_-]+/g, " ") : "";

/** A model is shown with its maker's product mark, not the company's. Where the pack has no file for the product, the company's own
    mark (BP-05), never a different product's: GLM has none, so Z.ai; marks go by lab, so MiniMax's Hailuo shows MiniMax.
    LG-02: Alibaba's models show Alibaba's own mark, not Qwen's; TypeSafe's show TypeSafe's. Base44 has none (logos.csv: missing). */
/** LG-04: exported for the logo board (`/dev/logos`). */
export const MODEL_MARKS: Readonly<Record<Lab, MarkKey | null>> = {
  Anthropic: "claude-color",
  OpenAI: "openai",
  Google: "gemini-color",
  xAI: "grok",
  DeepSeek: "deepseek-color",
  Meta: "meta-color",
  TypeSafe: "typesafeai",
  Moonshot: "kimi-color",
  "Z.ai": "zai",
  NVIDIA: "nvidia-color",
  Perplexity: "perplexity-color",
  Cursor: "cursor",
  Cognition: "devin-color",
  Microsoft: "microsoft-color",
  Base44: null,
  Midjourney: "midjourney",
  Kuaishou: "kling-color",
  Suno: "suno",
  ElevenLabs: "elevenlabs",
  ByteDance: "bytedance-color",
  Alibaba: "alibaba-color",
  MiniMax: "minimax-color",
  "Black Forest Labs": "flux",
  Ideogram: "ideogram",
  Higgsfield: "higgsfield",
  "Mistral AI": "mistral-color",
  Cohere: "cohere-color",
  Amazon: "nova-color",
  Reka: "reka",
  "Pika Labs": "pika",
  Lightricks: "lightricks",
  Recraft: "recraft",
  Runway: "runway",
  "Leonardo.Ai": null,
  Krea: "krea",
  Luma: "luma-color",
  "Stability AI": "stability-color",
  AI21: "ai21",
  Baidu: "wenxin-color",
  Tencent: "hunyuan-color",
};

const LAB_MARKS: Readonly<Record<string, MarkKey>> = {
  anthropic: "anthropic",
  openai: "openai",
  google: "google-color",
  xai: "xai",
  deepseek: "deepseek-color",
  meta: "meta-color",
  perplexity: "perplexity-color",
  cursor: "cursor",
  cognition: "devin-color",
  midjourney: "midjourney",
  kuaishou: "kling-color",
  suno: "suno",
  elevenlabs: "elevenlabs",
  higgsfield: "higgsfield",
  microsoft: "microsoft-color",
  moonshot: "moonshot",
  "z.ai": "zai",
  nvidia: "nvidia-color",
  bytedance: "bytedance-color",
  alibaba: "alibaba-color",
  typesafe: "typesafeai",
  minimax: "minimax-color",
  "black forest labs": "bfl",
  ideogram: "ideogram",
  "mistral ai": "mistral-color",
  cohere: "cohere-color",
  amazon: "nova-color",
  reka: "reka",
  "pika labs": "pika",
  lightricks: "lightricks",
  recraft: "recraft",
  runway: "runway",
  krea: "krea",
  luma: "luma-color",
  "stability ai": "stability-color",
  ai21: "ai21",
  baidu: "wenxin-color",
  tencent: "hunyuan-color",
};

/** LG-03: the stack value an id or a label names, and its logo; a value with no logo, or no value, is null. */
function stackMark(raw: string | null | undefined): MarkKey | null {
  if (typeof raw !== "string" || raw.trim() === "") return null;
  const value = valueOf("stack", raw.trim()) ?? stackFor(raw);
  return value?.logo ?? null;
}

/** LG-03: names only the old upload page's picker holds, which neither the tool list nor Tools and stack has, with their key from
    `logos.csv`. Keyed by `loose`. Rows marked missing there are not listed, so they show their name alone. */
const NAME_MARKS: Readonly<Record<string, MarkKey>> = {
  "activepieces": "activepieces", "adobe firefly": "adobefirefly-color", "adobe podcast": "adobe-color",
  "aider": "aider", "anthropic api": "anthropic", "anythingllm": "anythingllm", "aws bedrock": "bedrock-color",
  "azure openai": "azureai-color", "codeium": "windsurf", "continue": "continue", "coze": "coze",
  "dall e 3": "dalle-color", "descript": "descript-icon", "devin": "devin-color", "dify": "dify-color",
  "flowise": "flowise", "gpt4all": "gpt4all", "groq": "groq", "ideogram": "ideogram", "ifttt": "ifttt",
  "langflow": "langflow", "librechat": "librechat", "localai": "localai", "meta ai": "metaai-color",
  "microsoft copilot": "copilot-color", "mistral api": "mistral-color", "mistral le chat": "mistral-color",
  "open webui": "openwebui", "openai api": "openai", "phind": "phind", "pi": "inflection", "pika": "pika",
  "pipedream": "pipedream", "poe": "poe-color", "replicate": "replicate", "replit ai": "replit-color",
  "runway": "runway", "semantic scholar": "semanticscholar", "tavily": "tavily-color", "together ai": "together-color",
  "udio": "udio-color", "vertex ai": "vertexai-color",
};

export function markFor({ tool, model, lab, stack, name }: MarkQuery): MarkKey | null {
  const byTool = toolFor(tool)?.logo;
  if (byTool) return byTool;

  const version = normaliseModel(model);
  if (version) return MODEL_MARKS[version.lab];

  const byLab = LAB_MARKS[loose(lab)];
  if (byLab) return byLab;

  const byStack = stackMark(stack);
  if (byStack) return byStack;

  if (typeof name !== "string") return null;
  return toolFor(name)?.logo ?? stackMark(name) ?? NAME_MARKS[loose(name)] ?? null;
}
