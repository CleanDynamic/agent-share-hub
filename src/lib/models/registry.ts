// The model versions the product names, and the lookup that turns whatever a
// client sent into one of them.
//
// THE PRODUCT OWNER KEEPS THIS LIST CURRENT. The lineup below is as found on
// 19 October 2026 (CA-02 Appendix A). Adding a version is one line in MODEL_VERSIONS; nothing else
// has to change. A model that is not here is never an error: modelLabel shows
// the text the client sent, so an unlisted model still reads correctly on a
// page and only lacks the "new" mark and its lab.
//
// RT-09: the December 2026 models are from design/reference/routes/research/models.csv, which holds each one's source and the day it
// was read (16 December 2026). What is not here, and why, is in still-unverified.md beside it. A name one product used for several
// models ("Seedream 5", "Flux 2", "Happy Horse") stays as a legacy entry, so an old build still reads as it was written.
//
// This is a constant, not a table. import_sessions.model stores the text as the
// client sent it and is never rewritten to match; this file only decides what
// to call it.

export type Lab =
  | "Anthropic"
  | "OpenAI"
  | "Google"
  | "xAI"
  | "DeepSeek"
  | "Meta"
  | "TypeSafe"
  | "Moonshot"
  | "Z.ai"
  | "NVIDIA"
  | "Perplexity"
  | "Cursor"
  | "Cognition"
  | "Microsoft"
  | "Base44"
  | "Midjourney"
  | "Kuaishou"
  | "Suno"
  | "ElevenLabs"
  | "ByteDance"
  | "Alibaba"
  | "MiniMax"
  | "Black Forest Labs"
  | "Ideogram"
  | "Higgsfield"
  | "Mistral AI"
  | "Cohere"
  | "Amazon"
  | "Reka"
  | "Pika Labs"
  | "Lightricks"
  | "Recraft"
  | "Runway"
  | "Leonardo.Ai"
  | "Krea"
  | "Luma"
  | "Stability AI"
  | "AI21"
  | "Baidu"
  | "Tencent";

/** Every lab, in order. Use TEXT_LABS for a filter or a menu. */
export const LABS: readonly Lab[] = [
  "Anthropic",
  "OpenAI",
  "Google",
  "xAI",
  "DeepSeek",
  "Meta",
  "TypeSafe",
  "Moonshot",
  "Z.ai",
  "NVIDIA",
  "Perplexity",
  "Cursor",
  "Cognition",
  "Microsoft",
  "Base44",
  "Midjourney",
  "Kuaishou",
  "Suno",
  "ElevenLabs",
  "ByteDance",
  "Alibaba",
  "MiniMax",
  "Black Forest Labs",
  "Ideogram",
  "Higgsfield",
  "Mistral AI",
  "Cohere",
  "Amazon",
  "Reka",
  "Pika Labs",
  "Lightricks",
  "Recraft",
  "Runway",
  "Leonardo.Ai",
  "Krea",
  "Luma",
  "Stability AI",
  "AI21",
  "Baidu",
  "Tencent",
];

/** What a model makes. "decision" is a model that classifies and routes, not one you chat with (Jev). */
export type Modality = "text" | "image" | "video" | "audio" | "music" | "decision";

/** "legacy" still runs but is no longer offered; "retired" no longer runs. Both still label old builds. */
export type ModelStatus = "current" | "preview" | "legacy" | "retired";

export interface ModelVersion {
  id: string;
  name: string;
  lab: Lab;
  modality: Modality;
  status: ModelStatus;
  isNew: boolean;
  /** Other spellings clients send. Matched after the normalisation below. */
  aliases: string[];
  /** CA-05 P8: the weights are published, so anyone can run it on their own computer, at a smaller size if they choose. */
  openWeights?: true;
  /** RT-01: the date it was retired, beside `status: "retired"`. */
  retired?: string;
  /** RT-09: one host stopped serving it on this day; others still may, so it is not `retired`. */
  retiredOn?: { host: string; date: string };
  /** RT-07: requests for it go to another model, from this day (or, where the source gives no day, the day it was read). */
  redirectsTo?: { id: string; since: string; source: string };
}

export const MODEL_VERSIONS: readonly ModelVersion[] = [
  {
    id: "sonnet-5-5",
    name: "Sonnet 5.5",
    lab: "Anthropic",
    modality: "text",
    status: "current",
    isNew: true,
    aliases: ["claude-sonnet-5-5", "claude-sonnet-5.5", "sonnet-5.5", "Sonnet 5.5", "claude sonnet 5.5"],
  },
  {
    id: "opus-5-5",
    name: "Opus 5.5",
    lab: "Anthropic",
    modality: "text",
    status: "current",
    isNew: true,
    aliases: ["claude-opus-5-5", "claude-opus-5.5", "opus-5.5", "Opus 5.5", "claude opus 5.5"],
  },
  {
    id: "fable-5-1",
    name: "Fable 5.1",
    lab: "Anthropic",
    modality: "text",
    status: "current",
    isNew: true,
    aliases: ["claude-fable-5-1", "claude-fable-5.1", "fable-5.1", "claude fable 5.1"],
  },
  {
    id: "haiku-5-5",
    name: "Haiku 5.5",
    lab: "Anthropic",
    modality: "text",
    status: "current",
    isNew: false,
    aliases: ["claude-haiku-5-5", "claude-haiku-5.5", "haiku-5.5", "Haiku 5.5", "claude haiku 5.5"],
  },
  {
    id: "opus-5",
    name: "Opus 5",
    lab: "Anthropic",
    modality: "text",
    status: "current",
    isNew: false,
    aliases: ["claude-opus-5", "Opus 5", "claude opus 5"],
  },
  { id: "fable-5", name: "Fable 5", lab: "Anthropic", modality: "text", status: "current", isNew: false, aliases: ["claude-fable-5"] },
  { id: "sonnet-5", name: "Sonnet 5", lab: "Anthropic", modality: "text", status: "current", isNew: false, aliases: [] },
  { id: "opus-4-8", name: "Opus 4.8", lab: "Anthropic", modality: "text", status: "legacy", isNew: false, aliases: [] },
  { id: "opus-4-7", name: "Opus 4.7", lab: "Anthropic", modality: "text", status: "legacy", isNew: false, aliases: [] },
  { id: "opus-4-6", name: "Opus 4.6", lab: "Anthropic", modality: "text", status: "legacy", isNew: false, aliases: [] },
  { id: "sonnet-4-6", name: "Sonnet 4.6", lab: "Anthropic", modality: "text", status: "legacy", isNew: false, aliases: [] },
  { id: "sonnet-4-5", name: "Sonnet 4.5", lab: "Anthropic", modality: "text", status: "retired", retired: "2026-11-30", isNew: false, aliases: [] },
  { id: "haiku-4-5", name: "Haiku 4.5", lab: "Anthropic", modality: "text", status: "legacy", isNew: false, aliases: [] },
  { id: "claude-4-sonnet", name: "Claude 4 Sonnet", lab: "Anthropic", modality: "text", status: "retired", retired: "2026-06-15", isNew: false, aliases: [] },
  { id: "claude-4-opus", name: "Claude 4 Opus", lab: "Anthropic", modality: "text", status: "retired", retired: "2026-06-15", isNew: false, aliases: [] },
  { id: "fable-5-2", name: "Fable 5.2", lab: "Anthropic", modality: "text", status: "current", isNew: false, aliases: [] },
  { id: "mythos-5-2", name: "Mythos 5.2", lab: "Anthropic", modality: "text", status: "preview", isNew: false, aliases: [] },
  { id: "mythos-5-1", name: "Mythos 5.1", lab: "Anthropic", modality: "text", status: "legacy", isNew: false, aliases: [] },
  { id: "opus-4-5", name: "Opus 4.5", lab: "Anthropic", modality: "text", status: "legacy", isNew: false, aliases: [] },
  { id: "opus-4-1", name: "Opus 4.1", lab: "Anthropic", modality: "text", status: "retired", retired: "2026-08-05", isNew: false, aliases: [] },
  {
    id: "gpt-6-astra",
    name: "GPT-6 Astra",
    lab: "OpenAI",
    modality: "text",
    status: "current",
    isNew: false,
    aliases: ["gpt-6-astra", "gpt6-astra", "GPT-6 Astra", "gpt 6 astra", "astra"],
  },
  {
    id: "gpt-6-1-sol",
    name: "GPT-6.1 Sol",
    lab: "OpenAI",
    modality: "text",
    status: "current",
    isNew: true,
    aliases: ["gpt-6.1-sol", "gpt_6_1_sol", "GPT-6.1 Sol", "gpt 6.1 sol", "sol"],
  },
  {
    id: "gpt-6-luna",
    name: "GPT-6 Luna",
    lab: "OpenAI",
    modality: "text",
    status: "current",
    isNew: false,
    aliases: ["gpt-6-luna", "GPT-6 Luna", "gpt 6 luna", "luna"],
  },
  {
    id: "gpt-5-6",
    name: "GPT-5.6",
    lab: "OpenAI",
    modality: "text",
    status: "legacy",
    isNew: false,
    redirectsTo: { id: "gpt-5-6-sol", since: "2026-12-16", source: "https://developers.openai.com/api/docs/models/gpt-5.6-sol" },
    aliases: ["gpt-5.6", "gpt_5_6", "GPT-5.6", "gpt 5.6"],
  },
  { id: "gpt-6-sol", name: "GPT-6 Sol", lab: "OpenAI", modality: "text", status: "current", isNew: false, aliases: [] },
  { id: "gpt-6-pro", name: "GPT-6 Pro", lab: "OpenAI", modality: "text", status: "current", isNew: false, aliases: [] },
  { id: "gpt-5-6-sol", name: "GPT-5.6 Sol", lab: "OpenAI", modality: "text", status: "current", isNew: false, aliases: [] },
  { id: "gpt-5-6-sol-pro", name: "GPT-5.6 Sol Pro", lab: "OpenAI", modality: "text", status: "current", isNew: false, aliases: [] },
  { id: "gpt-5-6-terra", name: "GPT-5.6 Terra", lab: "OpenAI", modality: "text", status: "current", isNew: false, aliases: [] },
  { id: "gpt-5-6-luna", name: "GPT-5.6 Luna", lab: "OpenAI", modality: "text", status: "current", isNew: false, aliases: [] },
  { id: "gpt-5-6-cyber", name: "GPT-5.6 Cyber", lab: "OpenAI", modality: "text", status: "preview", isNew: false, aliases: ["gpt-5.6-cyber"] },
  { id: "gpt-5-5", name: "GPT-5.5", lab: "OpenAI", modality: "text", status: "legacy", isNew: false, aliases: [] },
  { id: "gpt-5-5-pro", name: "GPT-5.5 Pro", lab: "OpenAI", modality: "text", status: "legacy", isNew: false, aliases: [] },
  { id: "gpt-5-4", name: "GPT-5.4", lab: "OpenAI", modality: "text", status: "legacy", isNew: false, aliases: [] },
  { id: "gpt-5-4-mini", name: "GPT-5.4 mini", lab: "OpenAI", modality: "text", status: "legacy", isNew: false, aliases: [] },
  /* GPT-5.4 nano and GPT-5 mini are in GitHub Copilot's list (its 2026-10-14 release), not in Appendix A. */
  { id: "gpt-5-4-nano", name: "GPT-5.4 nano", lab: "OpenAI", modality: "text", status: "legacy", isNew: false, aliases: [] },
  { id: "gpt-5-mini", name: "GPT-5 mini", lab: "OpenAI", modality: "text", status: "retired", retired: "2026-12-11", isNew: false, aliases: [] },
  { id: "gpt-5-3-codex", name: "GPT-5.3-Codex", lab: "OpenAI", modality: "text", status: "legacy", isNew: false, aliases: [] },
  { id: "gpt-oss-120b", name: "GPT-OSS-120b", lab: "OpenAI", modality: "text", status: "current", isNew: false, aliases: [], openWeights: true },
  { id: "gpt-image-2-5-sunburst", name: "GPT Image 2.5 Sunburst", lab: "OpenAI", modality: "image", status: "current", isNew: false, aliases: ["gpt-image-2.5-sunburst"] },
  { id: "gpt-image-2-5-flare", name: "GPT Image 2.5 Flare", lab: "OpenAI", modality: "image", status: "current", isNew: false, aliases: ["gpt-image-2.5-flare"] },
  { id: "gpt-image-2", name: "GPT Image 2", lab: "OpenAI", modality: "image", status: "legacy", isNew: false, aliases: [] },
  // RT-01: the API closed on 24 September 2026 (https://help.openai.com/en/articles/20001152-what-to-know-about-the-sora-discontinuation).
  { id: "sora-2", name: "Sora 2", lab: "OpenAI", modality: "video", status: "retired", retired: "2026-09-24", isNew: false, aliases: [] },
  { id: "gpt-6-3-astra", name: "GPT-6.3 Astra", lab: "OpenAI", modality: "text", status: "current", isNew: false, aliases: [] },
  { id: "gpt-6-2-sol", name: "GPT-6.2 Sol", lab: "OpenAI", modality: "text", status: "current", isNew: false, aliases: [] },
  { id: "gpt-6-1-terra", name: "GPT-6.1 Terra", lab: "OpenAI", modality: "text", status: "current", isNew: false, aliases: [] },
  { id: "gpt-6-cyber", name: "GPT-6 Cyber", lab: "OpenAI", modality: "text", status: "preview", isNew: false, aliases: [] },
  { id: "gpt-rosalind", name: "GPT-Rosalind", lab: "OpenAI", modality: "text", status: "preview", isNew: false, aliases: [] },
  { id: "gpt-image-2-6-sunburst", name: "GPT Image 2.6 Sunburst", lab: "OpenAI", modality: "image", status: "current", isNew: false, aliases: [] },
  { id: "gpt-image-2-6-flare", name: "GPT Image 2.6 Flare", lab: "OpenAI", modality: "image", status: "current", isNew: false, aliases: [] },
  { id: "gpt-live-1-1", name: "GPT-Live-1.1", lab: "OpenAI", modality: "audio", status: "current", isNew: false, aliases: [] },
  { id: "gpt-realtime-2-1", name: "GPT-Realtime-2.1", lab: "OpenAI", modality: "audio", status: "current", isNew: false, aliases: [] },
  { id: "gpt-realtime-2-1-mini", name: "GPT-Realtime-2.1 mini", lab: "OpenAI", modality: "audio", status: "current", isNew: false, aliases: [] },
  { id: "gpt-realtime-translate", name: "GPT-Realtime-Translate", lab: "OpenAI", modality: "audio", status: "current", isNew: false, aliases: [] },
  { id: "gpt-transcribe", name: "GPT-Transcribe", lab: "OpenAI", modality: "audio", status: "current", isNew: false, aliases: [] },
  { id: "gpt-live-transcribe", name: "GPT-Live-Transcribe", lab: "OpenAI", modality: "audio", status: "current", isNew: false, aliases: [] },
  { id: "gpt-realtime-whisper", name: "GPT-Realtime-Whisper", lab: "OpenAI", modality: "audio", status: "current", isNew: false, aliases: [] },
  { id: "sora-2-pro", name: "Sora 2 Pro", lab: "OpenAI", modality: "video", status: "retired", retired: "2026-09-24", isNew: false, aliases: [] },
  {
    id: "gemini-4-argon",
    name: "Gemini 4 Argon",
    lab: "Google",
    modality: "text",
    // RT-07: deprecated; left AI Studio on 15 December 2026, and the API sends its name to Carbon.
    status: "legacy",
    redirectsTo: { id: "gemini-4-carbon", since: "2026-12-15", source: "https://ai.google.dev/gemini-api/docs/deprecations" },
    isNew: false,
    aliases: ["gemini-4-argon", "Gemini 4 Argon", "gemini 4 argon", "argon"],
  },
  { id: "gemini-4-carbon", name: "Gemini 4 Carbon", lab: "Google", modality: "text", status: "current", isNew: true, aliases: ["gemini-4-carbon"] },
  {
    id: "gemini-3-8-flash",
    name: "Gemini 3.8 Flash",
    lab: "Google",
    modality: "text",
    status: "current",
    isNew: false,
    aliases: ["gemini-3.8-flash", "gemini_3_8_flash", "Gemini 3.8 Flash", "gemini 3.8 flash"],
  },
  { id: "gemini-3-7-flash", name: "Gemini 3.7 Flash", lab: "Google", modality: "text", status: "legacy", redirectsTo: { id: "gemini-3-8-flash", since: "2026-12-16", source: "https://ai.google.dev/gemini-api/docs/deprecations" }, isNew: false, aliases: [] },
  { id: "gemini-3-6-flash", name: "Gemini 3.6 Flash", lab: "Google", modality: "text", status: "current", isNew: false, aliases: [] },
  { id: "gemini-3-5-flash", name: "Gemini 3.5 Flash", lab: "Google", modality: "text", status: "legacy", redirectsTo: { id: "gemini-3-6-flash", since: "2026-12-16", source: "https://ai.google.dev/gemini-api/docs/deprecations" }, isNew: false, aliases: [] },
  { id: "gemini-3-5-flash-lite", name: "Gemini 3.5 Flash-Lite", lab: "Google", modality: "text", status: "current", isNew: false, aliases: [] },
  { id: "gemini-3-1-pro", name: "Gemini 3.1 Pro", lab: "Google", modality: "text", status: "preview", isNew: false, aliases: [] },
  { id: "gemini-3-flash", name: "Gemini 3 Flash", lab: "Google", modality: "text", status: "preview", isNew: false, aliases: [] },
  { id: "gemini-3-1-flash-lite", name: "Gemini 3.1 Flash-Lite", lab: "Google", modality: "text", status: "legacy", isNew: false, aliases: [] },
  { id: "nano-banana-2", name: "Nano Banana 2", lab: "Google", modality: "image", status: "current", isNew: false, aliases: ["Gemini 3.1 Flash Image"] },
  { id: "nano-banana-pro", name: "Nano Banana Pro", lab: "Google", modality: "image", status: "current", isNew: false, aliases: ["Gemini 3 Pro Image"] },
  { id: "nano-banana-2-lite", name: "Nano Banana 2 Lite", lab: "Google", modality: "image", status: "current", isNew: false, aliases: ["Gemini 3.1 Flash Lite Image"] },
  { id: "nano-banana", name: "Nano Banana", lab: "Google", modality: "image", status: "legacy", isNew: false, aliases: ["Gemini 2.5 Flash Image"] },
  { id: "veo-3-1", name: "Veo 3.1", lab: "Google", modality: "video", status: "current", isNew: false, aliases: [] },
  { id: "veo-3-1-fast", name: "Veo 3.1 Fast", lab: "Google", modality: "video", status: "current", isNew: false, aliases: [] },
  { id: "veo-3-1-lite", name: "Veo 3.1 Lite", lab: "Google", modality: "video", status: "current", isNew: false, aliases: [] },
  { id: "gemini-omni-flash", name: "Gemini Omni Flash", lab: "Google", modality: "video", status: "current", isNew: false, aliases: [] },
  { id: "lyria-3-pro", name: "Lyria 3 Pro", lab: "Google", modality: "music", status: "preview", isNew: false, aliases: [] },
  { id: "gemini-4-hydrogen", name: "Gemini 4 Hydrogen", lab: "Google", modality: "text", status: "current", isNew: false, aliases: [] },
  { id: "gemini-4-neon", name: "Gemini 4 Neon", lab: "Google", modality: "text", status: "current", isNew: false, aliases: [] },
  { id: "gemini-4-live", name: "Gemini 4 Live", lab: "Google", modality: "audio", status: "current", isNew: false, aliases: [] },
  { id: "gemini-4-live-translate", name: "Gemini 4 Live Translate", lab: "Google", modality: "audio", status: "current", isNew: false, aliases: [] },
  { id: "gemini-transcribe-1", name: "Gemini Transcribe 1", lab: "Google", modality: "audio", status: "current", isNew: false, aliases: [] },
  { id: "gemini-transcribe-live-1", name: "Gemini Transcribe Live 1", lab: "Google", modality: "audio", status: "current", isNew: false, aliases: [] },
  { id: "gemini-3-8-flash-tts", name: "Gemini 3.8 Flash TTS", lab: "Google", modality: "audio", status: "current", isNew: false, aliases: [] },
  { id: "gemini-3-8-flash-lite-tts", name: "Gemini 3.8 Flash-Lite TTS", lab: "Google", modality: "audio", status: "current", isNew: false, aliases: [] },
  { id: "gemini-3-8-live", name: "Gemini 3.8 Live", lab: "Google", modality: "audio", status: "legacy", isNew: false, aliases: [] },
  { id: "gemini-3-8-live-extended-thinking", name: "Gemini 3.8 Live Extended Thinking", lab: "Google", modality: "audio", status: "legacy", isNew: false, aliases: [] },
  { id: "nano-banana-3", name: "Nano Banana 3", lab: "Google", modality: "image", status: "current", isNew: false, aliases: [] },
  { id: "nano-banana-2-1", name: "Nano Banana 2.1", lab: "Google", modality: "image", status: "current", isNew: false, aliases: [] },
  { id: "nano-banana-2-preview", name: "Nano Banana 2 preview", lab: "Google", modality: "image", status: "retired", retired: "2026-06-25", isNew: false, aliases: ["gemini-3.1-flash-image-preview"] },
  { id: "nano-banana-pro-preview", name: "Nano Banana Pro preview", lab: "Google", modality: "image", status: "retired", retired: "2026-06-25", isNew: false, aliases: ["gemini-3-pro-image-preview"] },
  { id: "veo-3-1-preview", name: "Veo 3.1 preview", lab: "Google", modality: "video", status: "legacy", retiredOn: { host: "Gemini API", date: "2026-10-22" }, isNew: false, aliases: ["veo-3.1-generate-preview"] },
  { id: "veo-3-1-fast-preview", name: "Veo 3.1 Fast preview", lab: "Google", modality: "video", status: "legacy", retiredOn: { host: "Gemini API", date: "2026-10-22" }, isNew: false, aliases: ["veo-3.1-fast-generate-preview"] },
  { id: "veo-3-1-lite-preview", name: "Veo 3.1 Lite preview", lab: "Google", modality: "video", status: "legacy", retiredOn: { host: "Gemini API", date: "2026-10-22" }, isNew: false, aliases: ["veo-3.1-lite-generate-preview"] },
  { id: "gemini-omni-1-2-flash", name: "Gemini Omni 1.2 Flash", lab: "Google", modality: "video", status: "current", isNew: false, aliases: [] },
  { id: "gemini-omni-1-1-flash", name: "Gemini Omni 1.1 Flash", lab: "Google", modality: "video", status: "legacy", redirectsTo: { id: "gemini-omni-1-2-flash", since: "2026-12-10", source: "https://ai.google.dev/gemini-api/docs/changelog" }, isNew: false, aliases: [] },
  { id: "lyria-3-5", name: "Lyria 3.5", lab: "Google", modality: "music", status: "current", isNew: false, aliases: [] },
  { id: "lyria-4", name: "Lyria 4", lab: "Google", modality: "music", status: "current", isNew: false, aliases: [] },
  { id: "lyria-realtime-experimental", name: "Lyria Realtime Experimental", lab: "Google", modality: "music", status: "retired", retired: "2026-12-15", isNew: false, aliases: ["lyria-realtime-exp"] },
  { id: "imagen-4", name: "Imagen 4", lab: "Google", modality: "image", status: "legacy", retiredOn: { host: "Gemini API", date: "2026-08-17" }, isNew: false, aliases: ["imagen-4.0-generate-001"] },
  { id: "imagen-4-ultra", name: "Imagen 4 Ultra", lab: "Google", modality: "image", status: "legacy", retiredOn: { host: "Gemini API", date: "2026-08-17" }, isNew: false, aliases: ["imagen-4.0-ultra-generate-001"] },
  { id: "imagen-4-fast", name: "Imagen 4 Fast", lab: "Google", modality: "image", status: "legacy", retiredOn: { host: "Gemini API", date: "2026-08-17" }, isNew: false, aliases: ["imagen-4.0-fast-generate-001"] },
  { id: "gemini-3-1-flash-lite-preview", name: "Gemini 3.1 Flash-Lite Preview", lab: "Google", modality: "text", status: "retired", retired: "2026-05-25", isNew: false, aliases: [] },
  {
    id: "grok-4-7",
    name: "Grok 4.7",
    lab: "xAI",
    modality: "text",
    status: "current",
    isNew: false,
    aliases: ["grok-4.7", "grok_4_7", "Grok 4.7", "grok 4.7"],
  },
  { id: "grok-4-6", name: "Grok 4.6", lab: "xAI", modality: "text", status: "current", isNew: false, aliases: ["grok-4.6"] },
  { id: "grok-4-5", name: "Grok 4.5", lab: "xAI", modality: "text", status: "current", isNew: false, aliases: ["grok-4.5"] },
  { id: "grok-4-3", name: "Grok 4.3", lab: "xAI", modality: "text", status: "legacy", isNew: false, aliases: [] },
  { id: "grok-imagine-image-2-0", name: "Grok Imagine Image 2.0", lab: "xAI", modality: "image", status: "current", isNew: false, aliases: ["grok-imagine-image-2.0"] },
  { id: "grok-imagine-video-1-5", name: "Grok Imagine Video 1.5", lab: "xAI", modality: "video", status: "current", isNew: false, aliases: [] },
  { id: "grok-4-7-fast", name: "Grok 4.7 Fast", lab: "xAI", modality: "text", status: "current", isNew: false, aliases: [] },
  { id: "grok-imagine-video-1-5-lite", name: "Grok Imagine Video 1.5 Lite", lab: "xAI", modality: "video", status: "current", isNew: false, aliases: [] },
  { id: "grok-imagine-image-quality", name: "Grok Imagine Image Quality", lab: "xAI", modality: "image", status: "retired", retired: "2026-11-02", redirectsTo: { id: "grok-imagine-image-2-0", since: "2026-11-02", source: "https://docs.x.ai/developers/migration/may-15-retirement" }, isNew: false, aliases: [] },
  {
    id: "deepseek-v4-pro",
    name: "DeepSeek V4 Pro",
    lab: "DeepSeek",
    modality: "text",
    status: "current",
    isNew: false,
    aliases: ["deepseek-v4-pro", "deepseek_v4_pro", "DeepSeek V4 Pro", "deepseek v4 pro", "deepseek-v4.pro", "DeepSeek-V4-Pro-0813"],
  },
  { id: "deepseek-v4-1-flash", name: "DeepSeek V4.1 Flash", lab: "DeepSeek", modality: "text", status: "current", isNew: false, aliases: ["deepseek-flash", "deepseek-v4-flash"] },
  { id: "deepseek-v4-1-flash-1017", name: "DeepSeek V4.1 Flash 1017", lab: "DeepSeek", modality: "text", status: "current", isNew: false, aliases: [] },
  { id: "deepseek-v4-1-flash-1214", name: "DeepSeek V4.1 Flash 1214", lab: "DeepSeek", modality: "text", status: "current", isNew: false, aliases: [] },
  { id: "deepseek-v4-flash-vision-experimental", name: "DeepSeek V4 Flash Vision Experimental", lab: "DeepSeek", modality: "text", status: "legacy", redirectsTo: { id: "deepseek-v4-1-flash-1214", since: "2026-12-16", source: "https://api-docs.deepseek.com/updates/" }, isNew: false, aliases: ["deepseek-v4-flash-vision-exp"] },
  {
    id: "muse-wonder",
    name: "Muse Wonder",
    lab: "Meta",
    modality: "text",
    status: "preview",
    isNew: true,
    aliases: ["muse-wonder-1.0", "meta muse wonder"],
  },
  { id: "muse-wonder-full", name: "Muse Wonder Full", lab: "Meta", modality: "text", status: "preview", isNew: false, aliases: [] },
  {
    id: "muse-spark-1-3",
    name: "Muse Spark 1.3",
    lab: "Meta",
    modality: "text",
    status: "current",
    isNew: false,
    aliases: ["muse-spark-1.3", "muse spark 1.3", "muse spark"],
  },
  { id: "muse-spark-1-2", name: "Muse Spark 1.2", lab: "Meta", modality: "text", status: "current", isNew: false, aliases: ["muse-spark-1.2"] },
  { id: "muse-spark-open", name: "Muse Spark Open", lab: "Meta", modality: "text", status: "current", isNew: false, aliases: [], openWeights: true },
  { id: "muse-image", name: "Muse Image", lab: "Meta", modality: "image", status: "current", isNew: false, aliases: ["muse-image-1.0"] },
  { id: "muse-spark-1-1", name: "Muse Spark 1.1", lab: "Meta", modality: "text", status: "legacy", isNew: false, aliases: [] },
  { id: "muse-spark-1-3-contributor", name: "Muse Spark 1.3 Contributor", lab: "Meta", modality: "text", status: "retired", retired: "2026-12-16", isNew: false, aliases: [] },
  { id: "muse-spark-1-2-contributor", name: "Muse Spark 1.2 Contributor", lab: "Meta", modality: "text", status: "retired", retired: "2026-12-16", isNew: false, aliases: [] },
  {
    id: "jev",
    name: "Jev",
    lab: "TypeSafe",
    modality: "decision",
    status: "preview",
    isNew: true,
    aliases: ["typesafe jev"],
  },
  { id: "jev-1-14", name: "Jev 1.14", lab: "TypeSafe", modality: "decision", status: "current", isNew: false, aliases: ["jev-1.14.0", "jev-latest", "jev-preview"] },
  { id: "jev-1-13", name: "Jev 1.13", lab: "TypeSafe", modality: "decision", status: "legacy", isNew: false, aliases: ["jev-1.13.0"] },
  { id: "kimi-k3", name: "Kimi K3", lab: "Moonshot", modality: "text", status: "current", isNew: false, aliases: [] },
  { id: "kimi-k3-1-pro", name: "Kimi K3.1 Pro", lab: "Moonshot", modality: "text", status: "current", isNew: false, aliases: [] },
  { id: "glm-5-3", name: "GLM 5.3", lab: "Z.ai", modality: "text", status: "current", isNew: false, aliases: [] },
  { id: "glm-5-4", name: "GLM-5.4", lab: "Z.ai", modality: "text", status: "current", isNew: false, aliases: [] },
  { id: "glm-5-3-flash", name: "GLM-5.3-Flash", lab: "Z.ai", modality: "text", status: "current", isNew: false, aliases: [] },
  { id: "nemotron-3-ultra", name: "Nemotron 3 Ultra", lab: "NVIDIA", modality: "text", status: "current", isNew: false, aliases: [] },
  { id: "nemotron-3-5-super-vl", name: "Nemotron 3.5 Super VL", lab: "NVIDIA", modality: "text", status: "current", isNew: false, aliases: ["NVIDIA-Nemotron-3.5-Super-VL"] },
  { id: "sonar-2", name: "Sonar 2", lab: "Perplexity", modality: "text", status: "current", isNew: false, aliases: [] },
  { id: "composer-2-5", name: "Composer 2.5", lab: "Cursor", modality: "text", status: "current", isNew: false, aliases: [] },
  { id: "composer-2-5-fast", name: "Composer 2.5 Fast", lab: "Cursor", modality: "text", status: "current", isNew: false, aliases: [] },
  { id: "swe-1-6", name: "SWE-1.6", lab: "Cognition", modality: "text", status: "current", isNew: false, aliases: [] },
  { id: "swe-1-6-fast", name: "SWE-1.6 Fast", lab: "Cognition", modality: "text", status: "current", isNew: false, aliases: [] },
  { id: "swe-1-5", name: "SWE-1.5", lab: "Cognition", modality: "text", status: "current", isNew: false, aliases: [] },
  { id: "swe-2-1", name: "SWE-2.1", lab: "Cognition", modality: "text", status: "current", isNew: false, aliases: [] },
  { id: "swe-2-flash", name: "SWE-2 Flash", lab: "Cognition", modality: "text", status: "current", isNew: false, aliases: [] },
  { id: "mai-code-1-1-flash", name: "MAI-Code-1.1-Flash", lab: "Microsoft", modality: "text", status: "current", isNew: false, aliases: [] },
  { id: "base-1", name: "Base 1", lab: "Base44", modality: "text", status: "current", isNew: false, aliases: [] },
  { id: "midjourney-v8-2", name: "Midjourney V8.2", lab: "Midjourney", modality: "image", status: "current", isNew: false, aliases: [] },
  { id: "midjourney-v8-1", name: "Midjourney V8.1", lab: "Midjourney", modality: "image", status: "current", isNew: false, aliases: [] },
  { id: "midjourney-v7", name: "Midjourney V7", lab: "Midjourney", modality: "image", status: "legacy", isNew: false, aliases: [] },
  { id: "niji-7", name: "Niji 7", lab: "Midjourney", modality: "image", status: "legacy", isNew: false, aliases: [] },
  { id: "niji-6", name: "Niji 6", lab: "Midjourney", modality: "image", status: "legacy", isNew: false, aliases: [] },
  { id: "midjourney-v9", name: "Midjourney V9", lab: "Midjourney", modality: "image", status: "current", isNew: false, aliases: [] },
  { id: "midjourney-v8-0-alpha", name: "Midjourney V8.0 Alpha", lab: "Midjourney", modality: "image", status: "retired", retired: "2026-07-24", isNew: false, aliases: [] },
  { id: "niji-8", name: "Niji 8", lab: "Midjourney", modality: "image", status: "current", isNew: false, aliases: [] },
  { id: "midjourney-video", name: "Midjourney Video", lab: "Midjourney", modality: "video", status: "current", isNew: false, aliases: [] },
  { id: "kling-3-0-turbo", name: "Kling 3.0 Turbo", lab: "Kuaishou", modality: "video", status: "current", isNew: false, aliases: [] },
  { id: "kling-o3", name: "Kling VIDEO 3.0 Omni", lab: "Kuaishou", modality: "video", status: "current", isNew: false, aliases: ["Kling O3", "Kling O3 Omni", "kling-v3-omni"] },
  { id: "kling-3-0", name: "Kling 3.0", lab: "Kuaishou", modality: "video", status: "current", isNew: false, aliases: [] },
  { id: "kling-image-3-0-omni", name: "Kling IMAGE 3.0 Omni", lab: "Kuaishou", modality: "image", status: "current", isNew: false, aliases: ["kling-3.0-omni"] },
  { id: "kling-4-0", name: "Kling 4.0", lab: "Kuaishou", modality: "video", status: "current", isNew: false, aliases: [] },
  { id: "kling-4-5-preview", name: "Kling 4.5 Preview", lab: "Kuaishou", modality: "video", status: "preview", isNew: false, aliases: [] },
  { id: "suno-v6", name: "Suno v6", lab: "Suno", modality: "music", status: "current", isNew: false, aliases: [] },
  { id: "suno-v6-wild", name: "Suno v6-wild", lab: "Suno", modality: "music", status: "current", isNew: false, aliases: [] },
  { id: "suno-v6-mini", name: "Suno v6-mini", lab: "Suno", modality: "music", status: "current", isNew: false, aliases: [] },
  { id: "suno-v5-5", name: "Suno v5.5", lab: "Suno", modality: "music", status: "current", isNew: false, aliases: [] },
  { id: "suno-v6-1", name: "Suno v6.1", lab: "Suno", modality: "music", status: "current", isNew: false, aliases: [] },
  { id: "suno-v6-1-wild", name: "Suno v6.1-wild", lab: "Suno", modality: "music", status: "current", isNew: false, aliases: [] },
  { id: "eleven-v4", name: "Eleven v4", lab: "ElevenLabs", modality: "audio", status: "current", isNew: false, aliases: ["eleven_v4"] },
  { id: "eleven-v4-turbo", name: "Eleven v4 Turbo", lab: "ElevenLabs", modality: "audio", status: "current", isNew: false, aliases: ["eleven_v4_turbo"] },
  { id: "eleven-v3", name: "Eleven v3", lab: "ElevenLabs", modality: "audio", status: "current", isNew: false, aliases: ["eleven_v3"] },
  { id: "eleven-flash-v2-5", name: "Eleven Flash v2.5", lab: "ElevenLabs", modality: "audio", status: "current", isNew: false, aliases: ["eleven_flash_v2_5"] },
  { id: "eleven-multilingual-v2", name: "Eleven Multilingual v2", lab: "ElevenLabs", modality: "audio", status: "current", isNew: false, aliases: ["eleven_multilingual_v2"] },
  { id: "scribe-v2", name: "Scribe v2", lab: "ElevenLabs", modality: "audio", status: "legacy", isNew: false, aliases: ["scribe_v2"] },
  { id: "eleven-music-v2-5", name: "Eleven Music v2.5", lab: "ElevenLabs", modality: "music", status: "current", isNew: false, aliases: ["music_v2_5"] },
  { id: "scribe-v3", name: "Scribe v3", lab: "ElevenLabs", modality: "audio", status: "current", isNew: false, aliases: [] },
  { id: "scribe-v3-live", name: "Scribe v3 Live", lab: "ElevenLabs", modality: "audio", status: "current", isNew: false, aliases: [] },
  { id: "scribe-v3-live-medical", name: "Scribe v3 Live Medical", lab: "ElevenLabs", modality: "audio", status: "current", isNew: false, aliases: [] },
  { id: "eleven-voice-changer-v2", name: "Eleven Voice Changer v2", lab: "ElevenLabs", modality: "audio", status: "current", isNew: false, aliases: [] },
  /* Qwen2.5 is in GitHub Copilot's list (its 2026-10-14 release), not in Appendix A. */
  { id: "qwen2-5", name: "Qwen2.5", lab: "Alibaba", modality: "text", status: "legacy", isNew: false, aliases: [] },
  /* Higgsfield and the models it hosts: the source is dated June 2026, so these are partial. */
  { id: "higgsfield-soul-2-0", name: "Higgsfield Soul 2.0", lab: "Higgsfield", modality: "image", status: "current", isNew: false, aliases: [] },
  { id: "seedance-2-5", name: "Seedance 2.5", lab: "ByteDance", modality: "video", status: "current", isNew: false, aliases: [] },
  { id: "seedance-2-0", name: "Seedance 2.0", lab: "ByteDance", modality: "video", status: "current", isNew: false, aliases: [] },
  { id: "seedream-5", name: "Seedream 5", lab: "ByteDance", modality: "image", status: "legacy", isNew: false, aliases: [] },
  { id: "seedream-5-0-lite", name: "Seedream 5.0 Lite", lab: "ByteDance", modality: "image", status: "current", isNew: false, aliases: [] },
  { id: "seedream-5-0-pro", name: "Seedream 5.0 Pro", lab: "ByteDance", modality: "image", status: "current", isNew: false, aliases: [] },
  { id: "seedream-5-5", name: "Seedream 5.5", lab: "ByteDance", modality: "image", status: "current", isNew: false, aliases: [] },
  { id: "wan-2-6", name: "WAN 2.6", lab: "Alibaba", modality: "video", status: "current", isNew: false, aliases: [] },
  { id: "happy-horse", name: "Happy Horse", lab: "Alibaba", modality: "video", status: "legacy", isNew: false, aliases: [] },
  { id: "qwen4-max", name: "Qwen4-Max", lab: "Alibaba", modality: "text", status: "current", isNew: false, aliases: [] },
  { id: "qwen3-8-max", name: "Qwen3.8-Max", lab: "Alibaba", modality: "text", status: "legacy", isNew: false, aliases: [] },
  { id: "qwen3-7-plus", name: "Qwen3.7-Plus", lab: "Alibaba", modality: "text", status: "current", isNew: false, aliases: [] },
  { id: "qwen3-6-27b", name: "Qwen3.6-27B", lab: "Alibaba", modality: "text", status: "current", isNew: false, aliases: [], openWeights: true },
  { id: "qwen3-6-35b-a3b", name: "Qwen3.6-35B-A3B", lab: "Alibaba", modality: "text", status: "current", isNew: false, aliases: [], openWeights: true },
  { id: "qwen3-5-omni", name: "Qwen3.5-Omni", lab: "Alibaba", modality: "audio", status: "current", isNew: false, aliases: [] },
  { id: "happyhorse-1-0", name: "Happyhorse 1.0", lab: "Alibaba", modality: "video", status: "current", isNew: false, aliases: ["alibaba/happyhorse-1.0"] },
  { id: "happyhorse-1-1", name: "Happyhorse 1.1", lab: "Alibaba", modality: "video", status: "current", isNew: false, aliases: ["alibaba/happyhorse-1.1"] },
  { id: "happywan", name: "HappyWan", lab: "Alibaba", modality: "video", status: "current", isNew: false, aliases: [] },
  { id: "happywan-prime", name: "HappyWan Prime", lab: "Alibaba", modality: "video", status: "current", isNew: false, aliases: [] },
  { id: "wan-3-0", name: "Wan 3.0", lab: "Alibaba", modality: "video", status: "current", isNew: false, aliases: [] },
  { id: "hailuo-2-3", name: "Hailuo 2.3", lab: "MiniMax", modality: "video", status: "legacy", isNew: false, aliases: ["MiniMax Hailuo 2.3"] },
  { id: "minimax-m3-1-flash", name: "MiniMax M3.1 Flash", lab: "MiniMax", modality: "text", status: "current", isNew: false, aliases: [] },
  { id: "hailuo-2-3-fast", name: "Hailuo 2.3 Fast", lab: "MiniMax", modality: "video", status: "legacy", isNew: false, aliases: ["MiniMax-Hailuo-2.3-Fast"] },
  { id: "hailuo-02", name: "Hailuo 02", lab: "MiniMax", modality: "video", status: "legacy", isNew: false, aliases: ["MiniMax-Hailuo-02"] },
  { id: "minimax-h3", name: "MiniMax H3", lab: "MiniMax", modality: "video", status: "current", isNew: false, aliases: [], openWeights: true },
  { id: "minimax-h3-highspeed", name: "MiniMax H3 Highspeed", lab: "MiniMax", modality: "video", status: "current", isNew: false, aliases: [] },
  { id: "minimax-h3-lite", name: "MiniMax H3 Lite", lab: "MiniMax", modality: "video", status: "current", isNew: false, aliases: [] },
  { id: "minimax-h3-max", name: "MiniMax H3 Max", lab: "MiniMax", modality: "video", status: "current", isNew: false, aliases: [] },
  { id: "minimax-h3-max-turbo", name: "MiniMax H3 Max Turbo", lab: "MiniMax", modality: "video", status: "current", isNew: false, aliases: [] },
  { id: "minimax-h3-mg", name: "MiniMax H3 MG", lab: "MiniMax", modality: "video", status: "current", isNew: false, aliases: [] },
  { id: "minimax-h3-nc", name: "MiniMax H3 NC", lab: "MiniMax", modality: "video", status: "current", isNew: false, aliases: [] },
  { id: "minimax-h3-image", name: "MiniMax H3 Image", lab: "MiniMax", modality: "image", status: "current", isNew: false, aliases: [] },
  { id: "minimax-h3-image-highspeed", name: "MiniMax H3 Image Highspeed", lab: "MiniMax", modality: "image", status: "current", isNew: false, aliases: [] },
  { id: "minimax-m4", name: "MiniMax M4", lab: "MiniMax", modality: "text", status: "current", isNew: false, aliases: [] },
  { id: "minimax-m4-highspeed", name: "MiniMax M4 Highspeed", lab: "MiniMax", modality: "text", status: "current", isNew: false, aliases: [] },
  { id: "minimax-speech-2-8", name: "MiniMax Speech 2.8", lab: "MiniMax", modality: "audio", status: "current", isNew: false, aliases: [] },
  { id: "minimax-music-3-0", name: "MiniMax Music 3.0", lab: "MiniMax", modality: "music", status: "current", isNew: false, aliases: [] },
  { id: "flux-2", name: "Flux 2", lab: "Black Forest Labs", modality: "image", status: "legacy", isNew: false, aliases: [] },
  { id: "flux-2-max", name: "FLUX.2 [max]", lab: "Black Forest Labs", modality: "image", status: "current", isNew: false, aliases: [] },
  { id: "flux-2-pro", name: "FLUX.2 [pro]", lab: "Black Forest Labs", modality: "image", status: "current", isNew: false, aliases: [] },
  { id: "flux-2-flex", name: "FLUX.2 [flex]", lab: "Black Forest Labs", modality: "image", status: "current", isNew: false, aliases: [] },
  { id: "flux-2-klein-4b", name: "FLUX.2 [klein] 4B", lab: "Black Forest Labs", modality: "image", status: "current", isNew: false, aliases: [], openWeights: true },
  { id: "flux-2-klein-9b", name: "FLUX.2 [klein] 9B", lab: "Black Forest Labs", modality: "image", status: "current", isNew: false, aliases: [], openWeights: true },
  { id: "flux-3", name: "FLUX 3", lab: "Black Forest Labs", modality: "image", status: "current", isNew: false, aliases: [] },
  { id: "flux-3-image-klein", name: "FLUX 3 Image Klein", lab: "Black Forest Labs", modality: "image", status: "current", isNew: false, aliases: [], openWeights: true },
  { id: "flux-3-1-image", name: "FLUX 3.1 Image", lab: "Black Forest Labs", modality: "image", status: "current", isNew: false, aliases: [] },
  { id: "flux-3-1-video", name: "FLUX 3.1 Video", lab: "Black Forest Labs", modality: "video", status: "current", isNew: false, aliases: [] },
  { id: "ideogram-4-5", name: "Ideogram 4.5", lab: "Ideogram", modality: "image", status: "current", isNew: false, aliases: [] },
  { id: "ideogram-4-6", name: "Ideogram 4.6", lab: "Ideogram", modality: "image", status: "current", isNew: false, aliases: [] },
  { id: "ideogram-4-0", name: "Ideogram 4.0", lab: "Ideogram", modality: "image", status: "legacy", isNew: false, aliases: [] },
  { id: "ideogram-vector", name: "Ideogram Vector", lab: "Ideogram", modality: "image", status: "current", isNew: false, aliases: [] },
  { id: "mistral-large-4", name: "Mistral Large 4", lab: "Mistral AI", modality: "text", status: "current", isNew: false, aliases: [], openWeights: true },
  { id: "mistral-small-4", name: "Mistral Small 4", lab: "Mistral AI", modality: "text", status: "current", isNew: false, aliases: [] },
  { id: "mistral-medium-3-5", name: "Mistral Medium 3.5", lab: "Mistral AI", modality: "text", status: "legacy", isNew: false, aliases: ["mistral-medium-3-5-26-04"] },
  { id: "codestral-25-08", name: "Codestral 25.08", lab: "Mistral AI", modality: "text", status: "legacy", isNew: false, aliases: ["codestral-2508"] },
  { id: "command-a-plus", name: "Command A+", lab: "Cohere", modality: "text", status: "current", isNew: false, aliases: ["command-a-plus-05-2026"] },
  { id: "nova-2-lite", name: "Nova 2 Lite", lab: "Amazon", modality: "text", status: "current", isNew: false, aliases: ["amazon.nova-2-lite-v1:0"] },
  { id: "nova-2-sonic", name: "Nova 2 Sonic", lab: "Amazon", modality: "audio", status: "current", isNew: false, aliases: [] },
  { id: "nova-2-5-sonic", name: "Nova 2.5 Sonic", lab: "Amazon", modality: "audio", status: "current", isNew: false, aliases: [] },
  { id: "amazon-ergo-1-0", name: "Amazon Ergo-1.0", lab: "Amazon", modality: "text", status: "current", isNew: false, aliases: [] },
  { id: "reka-edge-2603", name: "Reka Edge 2603", lab: "Reka", modality: "text", status: "current", isNew: false, aliases: [], openWeights: true },
  { id: "reka-flash-3", name: "Reka Flash 3", lab: "Reka", modality: "text", status: "current", isNew: false, aliases: [] },
  { id: "pika-h3-flex", name: "Pika H3 Flex", lab: "Pika Labs", modality: "video", status: "current", isNew: false, aliases: [], openWeights: true },
  { id: "pika-2-5", name: "Pika 2.5", lab: "Pika Labs", modality: "video", status: "current", isNew: false, aliases: [] },
  { id: "pika-music", name: "Pika Music", lab: "Pika Labs", modality: "music", status: "current", isNew: false, aliases: [] },
  { id: "pika-speech", name: "Pika Speech", lab: "Pika Labs", modality: "audio", status: "current", isNew: false, aliases: [] },
  { id: "pika-sfx", name: "Pika SFX", lab: "Pika Labs", modality: "audio", status: "current", isNew: false, aliases: [] },
  { id: "pika-soundtrack", name: "Pika Soundtrack", lab: "Pika Labs", modality: "music", status: "current", isNew: false, aliases: [] },
  { id: "ltx-2-3-fast", name: "LTX-2.3 Fast", lab: "Lightricks", modality: "video", status: "current", isNew: false, aliases: [] },
  { id: "ltx-2-3-pro", name: "LTX-2.3 Pro", lab: "Lightricks", modality: "video", status: "current", isNew: false, aliases: [] },
  { id: "ltx-2-3-22b-dev", name: "LTX-2.3 22B Dev", lab: "Lightricks", modality: "video", status: "current", isNew: false, aliases: [], openWeights: true },
  { id: "ltx-2-3-22b-distilled-1-1", name: "LTX-2.3 22B Distilled 1.1", lab: "Lightricks", modality: "video", status: "current", isNew: false, aliases: [], openWeights: true },
  { id: "recraft-v4-1", name: "Recraft V4.1", lab: "Recraft", modality: "image", status: "current", isNew: false, aliases: ["recraftv4_1"] },
  { id: "recraft-v4-1-flash-v2", name: "Recraft V4.1 Flash V2", lab: "Recraft", modality: "image", status: "current", isNew: false, aliases: [] },
  { id: "recraft-v4-styles", name: "Recraft V4 Styles", lab: "Recraft", modality: "image", status: "current", isNew: false, aliases: ["recraftv4_styles"] },
  { id: "recraft-v4-styles-pro", name: "Recraft V4 Styles Pro", lab: "Recraft", modality: "image", status: "current", isNew: false, aliases: ["recraftv4_styles_pro"] },
  { id: "recraft-v4-styles-vector", name: "Recraft V4 Styles Vector", lab: "Recraft", modality: "image", status: "current", isNew: false, aliases: ["recraftv4_styles_vector"] },
  { id: "recraft-v4-styles-pro-vector", name: "Recraft V4 Styles Pro Vector", lab: "Recraft", modality: "image", status: "current", isNew: false, aliases: ["recraftv4_styles_pro_vector"] },
  { id: "gen-4-5", name: "Gen-4.5", lab: "Runway", modality: "video", status: "current", isNew: false, aliases: ["gen4.5", "Runway Gen-4.5"] },
  { id: "gen-4-turbo", name: "Gen-4 Turbo", lab: "Runway", modality: "video", status: "current", isNew: false, aliases: ["gen4_turbo", "Runway Gen-4 Turbo"] },
  { id: "aleph-2-0", name: "Aleph 2.0", lab: "Runway", modality: "video", status: "current", isNew: false, aliases: ["aleph2", "Runway Aleph 2.0"] },
  { id: "act-two", name: "Act-Two", lab: "Runway", modality: "video", status: "current", isNew: false, aliases: ["Runway Act-Two"] },
  { id: "gen-4-image", name: "Gen-4 Image", lab: "Runway", modality: "image", status: "current", isNew: false, aliases: ["gen4_image", "Runway Gen-4 Image"] },
  { id: "gen-4-image-turbo", name: "Gen-4 Image Turbo", lab: "Runway", modality: "image", status: "current", isNew: false, aliases: ["gen4_image_turbo", "Runway Gen-4 Image Turbo"] },
  { id: "lucid-origin", name: "Lucid Origin", lab: "Leonardo.Ai", modality: "image", status: "current", isNew: false, aliases: [] },
  { id: "lucid-realism", name: "Lucid Realism", lab: "Leonardo.Ai", modality: "image", status: "current", isNew: false, aliases: ["05ce0082-2d80-4a2d-8653-4d1c85e2418e"] },
  { id: "phoenix-1-0", name: "Phoenix 1.0", lab: "Leonardo.Ai", modality: "image", status: "current", isNew: false, aliases: ["de7d3faf-762f-48e0-b3b7-9d0ac3a3fcf3", "Leonardo Phoenix 1.0"] },
  { id: "phoenix-0-9", name: "Phoenix 0.9", lab: "Leonardo.Ai", modality: "image", status: "legacy", isNew: false, aliases: ["6b645e3a-d64f-4341-a6d8-7a3690fbf042", "Leonardo Phoenix 0.9"] },
  { id: "motion-2-0", name: "Motion 2.0", lab: "Leonardo.Ai", modality: "video", status: "current", isNew: false, aliases: ["Leonardo Motion 2.0"] },
  { id: "krea-3", name: "Krea 3", lab: "Krea", modality: "image", status: "current", isNew: false, aliases: [] },
  { id: "krea-2-medium", name: "Krea 2 Medium", lab: "Krea", modality: "image", status: "current", isNew: false, aliases: [], openWeights: true },
  { id: "krea-2-large", name: "Krea 2 Large", lab: "Krea", modality: "image", status: "current", isNew: false, aliases: [], openWeights: true },
  { id: "krea-2-turbo", name: "Krea 2 Turbo", lab: "Krea", modality: "image", status: "current", isNew: false, aliases: [] },
  { id: "luma-ray3-2", name: "Luma Ray3.2", lab: "Luma", modality: "video", status: "current", isNew: false, aliases: ["ray-3.2"] },
  { id: "luma-ray3-14", name: "Luma Ray3.14", lab: "Luma", modality: "video", status: "current", isNew: false, aliases: [] },
  { id: "luma-uni-1-1", name: "Luma UNI-1.1", lab: "Luma", modality: "image", status: "current", isNew: false, aliases: [] },
  { id: "luma-uni-1", name: "Luma UNI-1", lab: "Luma", modality: "image", status: "current", isNew: false, aliases: ["uni-1"] },
  { id: "luma-uni-1-max", name: "Luma UNI-1 Max", lab: "Luma", modality: "image", status: "current", isNew: false, aliases: ["uni-1-max"] },
  { id: "stable-diffusion-3-5-large", name: "Stable Diffusion 3.5 Large", lab: "Stability AI", modality: "image", status: "current", isNew: false, aliases: ["sd3.5-large"], openWeights: true },
  { id: "stable-diffusion-3-5-large-turbo", name: "Stable Diffusion 3.5 Large Turbo", lab: "Stability AI", modality: "image", status: "current", isNew: false, aliases: ["sd3.5-large-turbo"], openWeights: true },
  { id: "stable-diffusion-3-5-medium", name: "Stable Diffusion 3.5 Medium", lab: "Stability AI", modality: "image", status: "current", isNew: false, aliases: ["sd3.5-medium"], openWeights: true },
  { id: "stable-audio-3-0", name: "Stable Audio 3.0", lab: "Stability AI", modality: "audio", status: "current", isNew: false, aliases: ["stable-audio-3"] },
  { id: "stable-audio-2-5", name: "Stable Audio 2.5", lab: "Stability AI", modality: "audio", status: "current", isNew: false, aliases: [] },
  { id: "jamba-large-1-7", name: "Jamba Large 1.7", lab: "AI21", modality: "text", status: "current", isNew: false, aliases: ["jamba-large", "ai21labs/AI21-Jamba-Large-1.7"], openWeights: true },
  { id: "jamba2-mini", name: "Jamba2 Mini", lab: "AI21", modality: "text", status: "current", isNew: false, aliases: ["jamba-mini", "ai21labs/AI21-Jamba2-Mini"], openWeights: true },
  { id: "jamba2-3b", name: "Jamba2 3B", lab: "AI21", modality: "text", status: "current", isNew: false, aliases: ["ai21labs/AI21-Jamba2-3B"], openWeights: true },
  { id: "ernie-5-1", name: "ERNIE 5.1", lab: "Baidu", modality: "text", status: "current", isNew: false, aliases: [] },
  { id: "ernie-5-1-thinking-preview", name: "ERNIE 5.1 Thinking Preview", lab: "Baidu", modality: "text", status: "preview", isNew: false, aliases: [] },
  { id: "ernie-5-0", name: "ERNIE 5.0", lab: "Baidu", modality: "text", status: "current", isNew: false, aliases: [] },
  { id: "ernie-5-0-thinking-preview", name: "ERNIE 5.0 Thinking Preview", lab: "Baidu", modality: "text", status: "preview", isNew: false, aliases: [] },
  { id: "hy-mt2-30b-a3b", name: "Hy-MT2-30B-A3B", lab: "Tencent", modality: "text", status: "current", isNew: false, aliases: [], openWeights: true },
];

/** RT-01: whether a model may be suggested. A retired model still labels old builds and matches by name, but is never suggested. */
export function isSuggestedModel(version: Pick<ModelVersion, "status">): boolean {
  return version.status !== "retired";
}

/** A text model that is current or in preview: one a filter or a menu offers. */
export function isOfferedText(version: ModelVersion): boolean {
  return version.modality === "text" && (version.status === "current" || version.status === "preview");
}

/** The text models a filter or a menu offers, in list order; one lab's when `lab` is given. */
export function offeredTextModels(lab?: Lab): ModelVersion[] {
  return MODEL_VERSIONS.filter((version) => isOfferedText(version) && (lab === undefined || version.lab === lab));
}

/** The labs with at least one text model on offer, in LABS order. Drives every lab filter and menu. */
export const TEXT_LABS: readonly Lab[] = LABS.filter((lab) => offeredTextModels(lab).length > 0);

/** The version with this id, or null. */
export function modelById(id: string): ModelVersion | null {
  return MODEL_VERSIONS.find((version) => version.id === id) ?? null;
}

/** Vendor words clients put in front of a version. Dropped before matching. */
const VENDOR_PREFIX = /^(?:claude|gpt|gemini)-/;

/** A dated snapshot suffix, as in claude-sonnet-5-5-20261001. */
const DATE_SUFFIX = /-\d{8}$/;

/**
 * The comparison key: lower case, `-`, `_`, `.` and spaces all one separator,
 * a leading vendor word and a trailing snapshot date removed.
 */
function modelKey(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[\s._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(DATE_SUFFIX, "")
    .replace(VENDOR_PREFIX, "");
}

const BY_KEY: ReadonlyMap<string, ModelVersion> = (() => {
  const map = new Map<string, ModelVersion>();
  for (const version of MODEL_VERSIONS) {
    for (const spelling of [version.id, version.name, ...version.aliases]) {
      const key = modelKey(spelling);
      // The first version to claim a key keeps it, so list order decides a clash.
      if (key && !map.has(key)) map.set(key, version);
    }
  }
  return map;
})();

/** The named version a client's text means, or null when it is not one we name. */
export function normaliseModel(raw: string | null | undefined): ModelVersion | null {
  if (typeof raw !== "string") return null;
  const key = modelKey(raw);
  if (!key) return null;
  return BY_KEY.get(key) ?? null;
}

/**
 * AG-03: the names a harness's settings use for the newest version of a family ("haiku"). They move, so they are no version's own
 * `aliases`: an old import that says "sonnet" ran on whatever was newest then, and is shown as it was sent. Read only where a file
 * read today names one, as the registry's newest current version of that family.
 */
export const MOVING_ALIASES: Readonly<Record<string, string>> = { haiku: "haiku-5-5", sonnet: "sonnet-5-5", opus: "opus-5-5", fable: "fable-5-2" };

/** The version a moving alias means now, or null when it isn't one. */
export const modelOfAlias = (raw: string | null | undefined): ModelVersion | null => {
  const id = typeof raw === "string" ? MOVING_ALIASES[raw.trim().toLowerCase()] : undefined;
  return id ? modelById(id) : null;
};

/**
 * What to show for a stored model: the version's name when known, otherwise
 * the text as sent, trimmed. An unknown model never breaks a page.
 */
export function modelLabel(raw: string | null | undefined): string {
  const version = normaliseModel(raw);
  if (version) return version.name;
  return typeof raw === "string" ? raw.trim() : "";
}
