// =============================================================================
// buildgallery — the tools an import can say it came from (RT-10)
// =============================================================================
// The site's registry (src/lib/tools/registry.ts) says which products run an
// agent or a chat: its harness surfaces, job 1. An edge function bundles its own
// folder and _shared/ alone, so the ids and names it needs are written here from
// the registry. src/test/importClients.test.ts writes them and fails when they
// fall behind.
//
// STORED_CLIENTS are the six `import_sessions_client_check` has taken since it
// was made. The rest are taken once RT-10's migration is applied; until then an
// import from one is stored as "unknown", with its real id in the proposal's
// provenance (mcp/provenance.ts).
// =============================================================================

// <harnesses: written by src/test/importClients.test.ts>
const HARNESSES: Record<string, string> = {
  "adobe-firefly": "Adobe Firefly",
  "aider": "Aider",
  "amp": "Amp",
  "antigravity": "Antigravity",
  "antigravity-cli": "Antigravity CLI",
  "autoclaw": "AutoClaw",
  "base44": "Base44",
  "bedrock-agentcore": "Amazon Bedrock AgentCore",
  "bolt": "Bolt",
  "canva": "Canva",
  "character-ai": "Character.AI",
  "chatgpt": "ChatGPT",
  "chatgpt-desktop-browser": "ChatGPT desktop browser",
  "claude": "Claude",
  "claude-code": "Claude Code",
  "claude-console": "Claude Console",
  "claude-design": "Claude Design",
  "claude-in-chrome": "Claude in Chrome",
  "claude-managed-agents": "Claude Managed Agents",
  "cline": "Cline",
  "codex": "Codex",
  "codex-cloud": "Codex cloud",
  "comet": "Comet",
  "comfyui": "ComfyUI",
  "conductor": "Conductor",
  "conductor-cloud": "Conductor Cloud",
  "copilot-cli": "GitHub Copilot CLI",
  "copilot-cloud-agent": "GitHub Copilot cloud agent",
  "cursor": "Cursor",
  "cursor-cloud-agents": "Cursor Cloud Agents",
  "deepseek": "DeepSeek",
  "deepseek-harness": "DeepSeek Harness",
  "devin-cli": "Devin CLI",
  "devin-desktop": "Devin Desktop",
  "devin-local": "Devin Local",
  "elevenagents": "ElevenAgents",
  "elevencreative": "ElevenCreative",
  "figma": "Figma",
  "foundry-agent-service": "Foundry Agent Service",
  "freepik": "Freepik",
  "gamma": "Gamma",
  "gemini": "Gemini",
  "gemini-cli": "Gemini CLI",
  "gemini-notebook": "Gemini Notebook",
  "github-copilot": "GitHub Copilot",
  "google-ai-studio": "Google AI Studio",
  "google-ai-studio-build": "Google AI Studio Build",
  "google-stitch": "Google Stitch",
  "goose": "Goose",
  "grok": "Grok",
  "grok-bot": "Grok Bot",
  "grok-build": "Grok Build",
  "hermes-agent": "Hermes Agent",
  "heygen": "HeyGen",
  "higgsfield": "Higgsfield",
  "hume": "Hume",
  "kiro": "Kiro",
  "kiro-cli": "Kiro CLI",
  "kiro-crew": "Kiro Crew",
  "kling": "Kling",
  "krea": "Krea",
  "langsmith-managed-agents": "LangSmith Managed Agents",
  "leonardo-ai": "Leonardo.Ai",
  "letta": "Letta",
  "letta-code": "Letta Code",
  "llama-cpp": "llama.cpp",
  "lm-studio": "LM Studio",
  "lovable": "Lovable",
  "ltx-desktop": "LTX Desktop",
  "manus": "Manus",
  "meshy": "Meshy",
  "microsoft-foundry": "Microsoft Foundry",
  "midjourney": "Midjourney",
  "muse": "Muse",
  "muse-code": "Muse Code",
  "n8n": "n8n",
  "netlify-agent-runners": "Netlify Agent Runners",
  "notion": "Notion",
  "ollama": "Ollama",
  "openai-agents-api": "OpenAI Agents API",
  "openclaw": "OpenClaw",
  "opencode": "OpenCode",
  "perplexity": "Perplexity",
  "perplexity-computer": "Perplexity Computer",
  "pika": "Pika",
  "pika-agent": "Pika Agent",
  "qwen-code": "Qwen Code",
  "qwen-studio": "Qwen Studio",
  "recraft-studio": "Recraft Studio",
  "replit": "Replit",
  "roo-code": "Roo Code",
  "roo-code-cloud": "Roo Code Cloud",
  "roomote": "Roomote",
  "runway": "Runway",
  "sora": "Sora",
  "suno": "Suno",
  "tripo-studio": "Tripo Studio",
  "v0": "v0",
  "zcode": "ZCode",
};
// </harnesses>

/** The clients the CHECK took before RT-10. */
export const STORED_CLIENTS = ["claude", "claude-code", "chatgpt", "cursor", "web", "unknown"] as const;

/** Every client an import can name: the six, then the registry's other harness surfaces. */
export const KNOWN_CLIENTS: readonly string[] = [
  ...STORED_CLIENTS,
  ...Object.keys(HARNESSES).filter((id) => !(STORED_CLIENTS as readonly string[]).includes(id)),
];

/** A client's name; none for `web` and `unknown`, which name no tool. */
export const CLIENT_NAMES: Readonly<Record<string, string>> = HARNESSES;

/** Whether the CHECK takes this client before RT-10's migration. */
export const alwaysStored = (client: string): boolean => (STORED_CLIENTS as readonly string[]).includes(client);
