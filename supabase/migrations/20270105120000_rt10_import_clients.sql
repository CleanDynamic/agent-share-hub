-- =============================================================================
-- RT-10 Part 1: an import can name any harness
-- =============================================================================
-- import_sessions.client took six values: four tools, 'web' and 'unknown'. It
-- now takes the id of every harness surface in the site's registry (a product
-- with job 1), so an import from Gemini CLI says so.
--
-- WIDENED, NOT DROPPED. The connector's rule is that what a caller declares is
-- bounded where it is stored, not only by the edge function (MC-02's
-- import_sessions_metadata_length_check). Every value taken before is still
-- taken, and no row is changed.
--
-- NOT APPLIED. Written for Miles to apply. Until it is, the connector stores
-- such an import as 'unknown' and keeps the real id in the proposal
-- (proposal -> 'provenance' ->> 'client'), which the site reads.
--
-- The list is supabase/functions/_shared/clients.ts, which is written from the
-- registry. src/test/importClients.test.ts fails when the two differ.
-- =============================================================================

ALTER TABLE public.import_sessions DROP CONSTRAINT IF EXISTS import_sessions_client_check;
ALTER TABLE public.import_sessions ADD CONSTRAINT import_sessions_client_check
    CHECK (client IN (
      'claude', 'claude-code', 'chatgpt', 'cursor', 'web', 'unknown', 'adobe-firefly', 'aider', 'amp',
      'antigravity', 'antigravity-cli', 'autoclaw', 'base44', 'bedrock-agentcore', 'bolt', 'canva',
      'character-ai', 'chatgpt-desktop-browser', 'claude-console', 'claude-design', 'claude-in-chrome',
      'claude-managed-agents', 'cline', 'codex', 'codex-cloud', 'comet', 'comfyui', 'conductor',
      'conductor-cloud', 'copilot-cli', 'copilot-cloud-agent', 'cursor-cloud-agents', 'deepseek',
      'deepseek-harness', 'devin-cli', 'devin-desktop', 'devin-local', 'elevenagents', 'elevencreative',
      'figma', 'foundry-agent-service', 'freepik', 'gamma', 'gemini', 'gemini-cli', 'gemini-notebook',
      'github-copilot', 'google-ai-studio', 'google-ai-studio-build', 'google-stitch', 'goose', 'grok',
      'grok-bot', 'grok-build', 'hermes-agent', 'heygen', 'higgsfield', 'hume', 'kiro', 'kiro-cli',
      'kiro-crew', 'kling', 'krea', 'langsmith-managed-agents', 'leonardo-ai', 'letta', 'letta-code',
      'llama-cpp', 'lm-studio', 'lovable', 'ltx-desktop', 'manus', 'meshy', 'microsoft-foundry',
      'midjourney', 'muse', 'muse-code', 'n8n', 'netlify-agent-runners', 'notion', 'ollama',
      'openai-agents-api', 'openclaw', 'opencode', 'perplexity', 'perplexity-computer', 'pika', 'pika-agent',
      'qwen-code', 'qwen-studio', 'recraft-studio', 'replit', 'roo-code', 'roo-code-cloud', 'roomote',
      'runway', 'sora', 'suno', 'tripo-studio', 'v0', 'zcode'
    ));
