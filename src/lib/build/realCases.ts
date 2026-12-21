// RT-00 Part 2: THE REAL CASES. Every setup the build editor must be able to record once the RT series is done. Each names the
// products and models it uses (a registry id where the registry has one, else the name as its source writes it), the jobs it uses
// (`lib/tools/jobs.ts`), and where it comes from: a row of one of the research tables in `design/reference/routes/research/`
// (`row` is the line in the file, the header being line 1), or the series README when the research names it nowhere.
//
// Pure data. RT-11 turns each case into a test that builds it in the editor. A model the source does not name is left out and
// `note` says so: nothing here is filled from memory.

import type { JobNumber } from "@/lib/tools/jobs";

export type RealCaseTable = "combinations.csv" | "products.csv" | "models.csv";

export type RealCaseSource =
  | { table: RealCaseTable; row: number; url: string }
  | { table: "README"; path: "design/prompts/rt-series/README.md" };

export interface RealCase {
  id: string;
  /** A short name, as the series README words it. */
  name: string;
  /** Harnesses, tools, servers and hosts, in route order where there is one. */
  products: readonly string[];
  models: readonly string[];
  jobs: readonly JobNumber[];
  source: RealCaseSource;
  /** What the source leaves open. */
  note?: string;
}

const README: RealCaseSource = { table: "README", path: "design/prompts/rt-series/README.md" };

export const REAL_CASES: readonly RealCase[] = [
  {
    id: "higgsfield-mcp-claude-code",
    name: "Higgsfield over MCP (remote) in Claude Code, running Seedance 2.5",
    products: ["claude-code", "higgsfield"],
    models: ["seedance-2-5"],
    jobs: [1, 2, 3, 4, 5, 6],
    source: { table: "combinations.csv", row: 40, url: "https://github.com/robonuggets/higgsfield-skill" },
  },
  {
    id: "opus-haiku-subagents",
    name: "Opus 5.5 planning in Claude Code with two Haiku 5.5 subagents",
    products: ["claude-code"],
    models: ["opus-5-5", "haiku-5-5"],
    jobs: [1, 2],
    source: { table: "combinations.csv", row: 3, url: "https://code.claude.com/docs/en/sub-agents" },
  },
  {
    id: "antigravity-planner-executor",
    name: "A planner and an executor in one Antigravity conversation",
    products: ["antigravity"],
    models: ["Gemini 4 Neon", "Gemini 4 Hydrogen"],
    jobs: [1, 2],
    source: { table: "combinations.csv", row: 2, url: "https://antigravity.google/docs/models/" },
  },
  {
    id: "amp-model-switch",
    name: "A model switch mid-thread in Amp",
    products: ["Amp"],
    models: ["gpt-6-1-sol"],
    jobs: [1, 2, 6],
    source: { table: "combinations.csv", row: 4, url: "https://ampcode.com/docs/model-selector" },
    note: "The source names GPT-6.1 Sol as its example; the model switched from is the maker's.",
  },
  {
    id: "krea-seedance",
    name: "Seedance reached through Krea",
    products: ["Krea"],
    models: ["seedance-2-5"],
    jobs: [1, 2, 6],
    source: README,
    note: "products.csv lists Krea as a harness and intermediary (jobs 1, 2, 5, 6, 9) but no row confirms Seedance in it.",
  },
  {
    id: "n8n-fal",
    name: "A model through fal from n8n",
    products: ["n8n", "fal", "OpenRouter", "elevenlabs"],
    models: ["GPT-4", "FLUX", "Kling"],
    jobs: [2, 5, 6, 7, 9],
    source: { table: "combinations.csv", row: 34, url: "https://n8n.io/workflows/5596-generate-brand-marketing-shorts-with-gpt-4-fal-ai-and-elevenlabs-for-social-media/" },
  },
  {
    id: "openrouter-serving-hosts",
    name: "The same Claude model served by Anthropic, Bedrock and Vertex through OpenRouter",
    products: ["openrouter", "Anthropic", "Amazon Bedrock", "Google Vertex AI"],
    models: [],
    jobs: [2, 6, 7],
    source: { table: "combinations.csv", row: 8, url: "https://openrouter.ai/docs/guides/overview/auth/byok" },
    note: "The source names no one Claude model.",
  },
  {
    id: "codex-local-model",
    name: "Codex using a local model in LM Studio or Ollama",
    products: ["codex", "lm-studio", "ollama"],
    models: [],
    jobs: [1, 2, 7],
    source: { table: "combinations.csv", row: 9, url: "https://developers.openai.com/codex/config-file/config-advanced" },
    note: "The checkpoint is the maker's choice.",
  },
  {
    id: "copilot-own-key",
    name: "Copilot with your own key",
    products: ["github-copilot"],
    models: [],
    jobs: [1, 2, 5],
    source: { table: "combinations.csv", row: 10, url: "https://docs.github.com/en/copilot/how-tos/copilot-sdk/auth/byok" },
    note: "Anthropic, OpenAI, Foundry, Ollama or vLLM endpoint; the model is the maker's.",
  },
  {
    id: "claude-code-codex-plugin",
    name: "Claude Code calling Codex through OpenAI's Codex plugin",
    products: ["claude-code", "codex-plugin-cc", "codex"],
    models: [],
    jobs: [1, 2, 5, 7],
    source: { table: "combinations.csv", row: 21, url: "https://github.com/openai/codex-plugin-cc" },
    note: "Codex runs its configured model.",
  },
  {
    id: "goose-claude-code-provider",
    name: "Goose using Claude Code as its provider",
    products: ["Goose", "claude-code"],
    models: [],
    jobs: [1, 2, 3, 5, 7],
    source: { table: "combinations.csv", row: 46, url: "https://goose-docs.ai/docs/getting-started/providers/" },
  },
  {
    id: "conductor-codex",
    name: "Conductor running Codex",
    products: ["Conductor", "codex"],
    models: [],
    jobs: [1, 2, 3, 5],
    source: { table: "products.csv", row: 74, url: "https://www.conductor.build/docs/guides/providers" },
    note: "combinations.csv row 18 records the same shape with Muse Code in place of Codex.",
  },
  {
    id: "midjourney-session",
    name: "A Midjourney session",
    products: ["midjourney"],
    models: ["midjourney-v8-2"],
    jobs: [1, 2],
    source: { table: "products.csv", row: 104, url: "https://docs.midjourney.com/api/v2/help_center/en-us/articles/32199405667853" },
  },
  {
    id: "suno-session",
    name: "A Suno session",
    products: ["suno"],
    models: ["suno-v6"],
    jobs: [1, 2],
    source: { table: "products.csv", row: 109, url: "https://help.suno.com/en/articles/13924737" },
  },
  {
    id: "comfyui-components",
    name: "A ComfyUI workflow with a checkpoint, an encoder, a LoRA and an upscaler",
    products: ["comfyui"],
    models: ["LTX-2.3", "Gemma 3", "distilled LoRA", "spatial upscaler"],
    jobs: [1, 2, 7],
    source: { table: "combinations.csv", row: 17, url: "https://docs.ltx.video/open-source-model/usage-guides/text-to-video" },
  },
  {
    id: "media-by-hand",
    name: "A media file through Midjourney, Kling and CapCut by hand",
    products: ["midjourney", "kling", "CapCut"],
    models: [],
    jobs: [1, 2, 5],
    source: { table: "combinations.csv", row: 43, url: "https://www.youtube.com/watch?v=BFo01ZOzUMc" },
  },
  {
    id: "lovable-on-lovable",
    name: "A Lovable app hosted on Lovable",
    products: ["lovable"],
    models: [],
    jobs: [1, 8],
    source: { table: "combinations.csv", row: 15, url: "https://docs.lovable.dev/features/publish" },
  },
  {
    id: "lovable-to-netlify",
    name: "A Lovable app deployed to Netlify",
    products: ["lovable", "github", "netlify"],
    models: [],
    jobs: [1, 8, 9],
    source: { table: "combinations.csv", row: 16, url: "https://docs.lovable.dev/tips-tricks/external-deployment-hosting" },
  },
  {
    id: "bolt-supabase-stripe",
    name: "Supabase and Stripe wired into Bolt",
    products: ["bolt", "supabase", "stripe"],
    models: [],
    jobs: [1, 5, 7, 8, 9],
    source: { table: "combinations.csv", row: 39, url: "https://support.bolt.new/integrations/stripe" },
  },
  {
    id: "unlisted-mcp-server",
    name: "An MCP server the registry doesn't list (Blender MCP, local)",
    products: ["Blender MCP"],
    models: [],
    jobs: [3, 4],
    source: { table: "combinations.csv", row: 7, url: "https://developers.tripo3d.ai/en/blog/generate-3d-model-with-tripo-in-blender" },
  },
  {
    id: "lora-on-flux-klein",
    name: "A LoRA built on FLUX.2 [klein] 9B, run in ComfyUI",
    products: ["comfyui"],
    models: ["FLUX.2 [klein] 9B"],
    jobs: [1, 2, 7],
    source: { table: "models.csv", row: 233, url: "https://docs.bfl.ai/release-notes" },
  },
  {
    id: "chatgpt-cloud-browser",
    name: "ChatGPT working in its cloud browser",
    products: ["chatgpt", "ChatGPT cloud browser"],
    models: [],
    jobs: [1, 5, 7, 9],
    source: { table: "combinations.csv", row: 25, url: "https://help.openai.com/en/articles/20001280-using-cloud-browser-in-chatgpt" },
  },
  {
    id: "retired-sora-2",
    name: "A retired model on an old build (Sora 2)",
    products: ["sora"],
    models: ["sora-2"],
    jobs: [1, 2],
    source: { table: "models.csv", row: 239, url: "https://help.openai.com/en/articles/20001152-what-to-know-about-the-sora-discontinuation" },
  },
  {
    id: "argon-ran-as-carbon",
    name: "A requested model that ran as another (Gemini 4 Argon to Gemini 4 Carbon)",
    products: ["google-ai-studio"],
    models: ["gemini-4-argon", "Gemini 4 Carbon"],
    jobs: [2],
    source: { table: "models.csv", row: 28, url: "https://ai.google.dev/gemini-api/docs/deprecations" },
  },
];
