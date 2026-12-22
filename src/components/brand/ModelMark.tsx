// A model, lab or tool's real logo (UI-P83): the logo alone. No tile, no padding, no border, no background, no radius,
// no shadow, and never recoloured, cropped or redrawn.
//
// The files are Lobe Icons' static SVGs and the files in `src/assets/tool-logos/` (LG-01; their licences are in its
// `LICENCES.md`). The first eleven are inlined; every other one is imported with `?no-inline`, so it ships as its own
// small file fetched only when drawn. A `-color` file, and a full-colour file in `tool-logos/` (`OWN_COLOUR`), is the
// brand's own colours and is drawn as an image, unaltered. A mono file (a Lobe file with no `-color`, or a `-mono` file in
// `tool-logos/`) is one flat shape, so it is drawn as a mask over `currentColor` and takes the ink of whatever it sits in
// (`--text` unless a parent sets one). No other component imports a logo. `mail` is not a brand: it is the refined glyph.
// On Dusk only, a near-black full-colour file (`DUSK_INK`) draws as a mask over `currentColor` too, and Next.js's mark draws
// as a disc with its N cut out (`DUSK_CUT_OUT`); on Noon both draw as an image, unaltered. The room is `useRoom()`.
// LG-04: a full-colour pack file that cannot be seen in one room draws, in that room only, as the pack's own one-colour file of the
// same mark over `currentColor` (`ROOM_ONE_COLOUR`).
//
// Decorative: the name beside it is the label, so the mark is `aria-hidden` with an empty alt. No key, no output.

import anthropic from "@lobehub/icons-static-svg/icons/anthropic.svg";
import claudeColor from "@lobehub/icons-static-svg/icons/claude-color.svg";
import claudeCodeColor from "@lobehub/icons-static-svg/icons/claudecode-color.svg";
import cursor from "@lobehub/icons-static-svg/icons/cursor.svg";
import deepseekColor from "@lobehub/icons-static-svg/icons/deepseek-color.svg";
import geminiColor from "@lobehub/icons-static-svg/icons/gemini-color.svg";
import googleColor from "@lobehub/icons-static-svg/icons/google-color.svg";
import grok from "@lobehub/icons-static-svg/icons/grok.svg";
import openai from "@lobehub/icons-static-svg/icons/openai.svg";
import vercel from "@lobehub/icons-static-svg/icons/vercel.svg";
import xai from "@lobehub/icons-static-svg/icons/xai.svg";

import aistudio from "@lobehub/icons-static-svg/icons/aistudio.svg?no-inline";
import antigravityColor from "@lobehub/icons-static-svg/icons/antigravity-color.svg?no-inline";
import codexColor from "@lobehub/icons-static-svg/icons/codex-color.svg?no-inline";
import comfyuiColor from "@lobehub/icons-static-svg/icons/comfyui-color.svg?no-inline";
import devinColor from "@lobehub/icons-static-svg/icons/devin-color.svg?no-inline";
import elevenlabs from "@lobehub/icons-static-svg/icons/elevenlabs.svg?no-inline";
import figmaColor from "@lobehub/icons-static-svg/icons/figma-color.svg?no-inline";
import githubcopilot from "@lobehub/icons-static-svg/icons/githubcopilot.svg?no-inline";
import hermesagent from "@lobehub/icons-static-svg/icons/hermesagent.svg?no-inline";
import klingColor from "@lobehub/icons-static-svg/icons/kling-color.svg?no-inline";
import lovableColor from "@lobehub/icons-static-svg/icons/lovable-color.svg?no-inline";
import makeColor from "@lobehub/icons-static-svg/icons/make-color.svg?no-inline";
import manus from "@lobehub/icons-static-svg/icons/manus.svg?no-inline";
import metaColor from "@lobehub/icons-static-svg/icons/meta-color.svg?no-inline";
import midjourney from "@lobehub/icons-static-svg/icons/midjourney.svg?no-inline";
import n8nColor from "@lobehub/icons-static-svg/icons/n8n-color.svg?no-inline";
import nanobananaColor from "@lobehub/icons-static-svg/icons/nanobanana-color.svg?no-inline";
import notebooklm from "@lobehub/icons-static-svg/icons/notebooklm.svg?no-inline";
import notion from "@lobehub/icons-static-svg/icons/notion.svg?no-inline";
import openclawColor from "@lobehub/icons-static-svg/icons/openclaw-color.svg?no-inline";
import perplexityColor from "@lobehub/icons-static-svg/icons/perplexity-color.svg?no-inline";
import replitColor from "@lobehub/icons-static-svg/icons/replit-color.svg?no-inline";
import soraColor from "@lobehub/icons-static-svg/icons/sora-color.svg?no-inline";
import suno from "@lobehub/icons-static-svg/icons/suno.svg?no-inline";
import v0 from "@lobehub/icons-static-svg/icons/v0.svg?no-inline";
import zapierColor from "@lobehub/icons-static-svg/icons/zapier-color.svg?no-inline";
import cloudflareColor from "@lobehub/icons-static-svg/icons/cloudflare-color.svg?no-inline";
import github from "@lobehub/icons-static-svg/icons/github.svg?no-inline";
import mcp from "@lobehub/icons-static-svg/icons/mcp.svg?no-inline";
import microsoftColor from "@lobehub/icons-static-svg/icons/microsoft-color.svg?no-inline";
import ollama from "@lobehub/icons-static-svg/icons/ollama.svg?no-inline";
import lmstudio from "@lobehub/icons-static-svg/icons/lmstudio.svg?no-inline";
import langgraphColor from "@lobehub/icons-static-svg/icons/langgraph-color.svg?no-inline";
import langsmithColor from "@lobehub/icons-static-svg/icons/langsmith-color.svg?no-inline";
import crewaiColor from "@lobehub/icons-static-svg/icons/crewai-color.svg?no-inline";
import vllmColor from "@lobehub/icons-static-svg/icons/vllm-color.svg?no-inline";
import langfuseColor from "@lobehub/icons-static-svg/icons/langfuse-color.svg?no-inline";
import obsidianColor from "@lobehub/icons-static-svg/icons/obsidian-color.svg?no-inline";
import openrouterColor from "@lobehub/icons-static-svg/icons/openrouter-color.svg?no-inline";
import kimiColor from "@lobehub/icons-static-svg/icons/kimi-color.svg?no-inline";
import moonshot from "@lobehub/icons-static-svg/icons/moonshot.svg?no-inline";
import zai from "@lobehub/icons-static-svg/icons/zai.svg?no-inline";
import nvidiaColor from "@lobehub/icons-static-svg/icons/nvidia-color.svg?no-inline";
import bytedanceColor from "@lobehub/icons-static-svg/icons/bytedance-color.svg?no-inline";
import qwenColor from "@lobehub/icons-static-svg/icons/qwen-color.svg?no-inline";
import alibabaColor from "@lobehub/icons-static-svg/icons/alibaba-color.svg?no-inline";
import minimaxColor from "@lobehub/icons-static-svg/icons/minimax-color.svg?no-inline";
import flux from "@lobehub/icons-static-svg/icons/flux.svg?no-inline";
import bfl from "@lobehub/icons-static-svg/icons/bfl.svg?no-inline";
import ideogram from "@lobehub/icons-static-svg/icons/ideogram.svg?no-inline";
/* RT-09: the pack's files for the new products and model makers. */
import geminicliColor from "@lobehub/icons-static-svg/icons/geminicli-color.svg?no-inline";
import opencode from "@lobehub/icons-static-svg/icons/opencode.svg?no-inline";
import ampColor from "@lobehub/icons-static-svg/icons/amp-color.svg?no-inline";
import cline from "@lobehub/icons-static-svg/icons/cline.svg?no-inline";
import kiroColor from "@lobehub/icons-static-svg/icons/kiro-color.svg?no-inline";
import gooseMark from "@lobehub/icons-static-svg/icons/goose.svg?no-inline";
import krea from "@lobehub/icons-static-svg/icons/krea.svg?no-inline";
import meshyColor from "@lobehub/icons-static-svg/icons/meshy-color.svg?no-inline";
import tripoColor from "@lobehub/icons-static-svg/icons/tripo-color.svg?no-inline";
import lightricks from "@lobehub/icons-static-svg/icons/lightricks.svg?no-inline";
import recraft from "@lobehub/icons-static-svg/icons/recraft.svg?no-inline";
import reka from "@lobehub/icons-static-svg/icons/reka.svg?no-inline";
import roocode from "@lobehub/icons-static-svg/icons/roocode.svg?no-inline";
import falColor from "@lobehub/icons-static-svg/icons/fal-color.svg?no-inline";
import cohereColor from "@lobehub/icons-static-svg/icons/cohere-color.svg?no-inline";
import novaColor from "@lobehub/icons-static-svg/icons/nova-color.svg?no-inline";
import lumaColor from "@lobehub/icons-static-svg/icons/luma-color.svg?no-inline";
import ai21 from "@lobehub/icons-static-svg/icons/ai21.svg?no-inline";
import wenxinColor from "@lobehub/icons-static-svg/icons/wenxin-color.svg?no-inline";
import hunyuanColor from "@lobehub/icons-static-svg/icons/hunyuan-color.svg?no-inline";
import boltColor from "@/assets/tool-logos/bolt-color.svg?no-inline";
import canvaColor from "@/assets/tool-logos/canva-color.svg?no-inline";
import higgsfield from "@/assets/tool-logos/higgsfield.svg?no-inline";
/* LG-01: the new keys, each its own file fetched only when drawn. */
import adobeColor from "@lobehub/icons-static-svg/icons/adobe-color.svg?no-inline";
import adobefireflyColor from "@lobehub/icons-static-svg/icons/adobefirefly-color.svg?no-inline";
import awsColor from "@lobehub/icons-static-svg/icons/aws-color.svg?no-inline";
import azureColor from "@lobehub/icons-static-svg/icons/azure-color.svg?no-inline";
import azureaiColor from "@lobehub/icons-static-svg/icons/azureai-color.svg?no-inline";
import bedrockColor from "@lobehub/icons-static-svg/icons/bedrock-color.svg?no-inline";
import copilotColor from "@lobehub/icons-static-svg/icons/copilot-color.svg?no-inline";
import dalleColor from "@lobehub/icons-static-svg/icons/dalle-color.svg?no-inline";
import deepmindColor from "@lobehub/icons-static-svg/icons/deepmind-color.svg?no-inline";
import difyColor from "@lobehub/icons-static-svg/icons/dify-color.svg?no-inline";
import googlecloudColor from "@lobehub/icons-static-svg/icons/googlecloud-color.svg?no-inline";
import huggingfaceColor from "@lobehub/icons-static-svg/icons/huggingface-color.svg?no-inline";
import langchainColor from "@lobehub/icons-static-svg/icons/langchain-color.svg?no-inline";
import llamaindexColor from "@lobehub/icons-static-svg/icons/llamaindex-color.svg?no-inline";
import metaaiColor from "@lobehub/icons-static-svg/icons/metaai-color.svg?no-inline";
import mistralColor from "@lobehub/icons-static-svg/icons/mistral-color.svg?no-inline";
import museColor from "@lobehub/icons-static-svg/icons/muse-color.svg?no-inline";
import poeColor from "@lobehub/icons-static-svg/icons/poe-color.svg?no-inline";
import snowflakeColor from "@lobehub/icons-static-svg/icons/snowflake-color.svg?no-inline";
import stabilityColor from "@lobehub/icons-static-svg/icons/stability-color.svg?no-inline";
import tavilyColor from "@lobehub/icons-static-svg/icons/tavily-color.svg?no-inline";
import togetherColor from "@lobehub/icons-static-svg/icons/together-color.svg?no-inline";
import udioColor from "@lobehub/icons-static-svg/icons/udio-color.svg?no-inline";
import vertexaiColor from "@lobehub/icons-static-svg/icons/vertexai-color.svg?no-inline";
import coze from "@lobehub/icons-static-svg/icons/coze.svg?no-inline";
import groq from "@lobehub/icons-static-svg/icons/groq.svg?no-inline";
import inflection from "@lobehub/icons-static-svg/icons/inflection.svg?no-inline";
import openwebui from "@lobehub/icons-static-svg/icons/openwebui.svg?no-inline";
import phind from "@lobehub/icons-static-svg/icons/phind.svg?no-inline";
import pika from "@lobehub/icons-static-svg/icons/pika.svg?no-inline";
import replicate from "@lobehub/icons-static-svg/icons/replicate.svg?no-inline";
import runway from "@lobehub/icons-static-svg/icons/runway.svg?no-inline";
import typesafeai from "@lobehub/icons-static-svg/icons/typesafeai.svg?no-inline";
import windsurf from "@lobehub/icons-static-svg/icons/windsurf.svg?no-inline";
import activepieces from "@/assets/tool-logos/activepieces.svg?no-inline";
import aider from "@/assets/tool-logos/aider.svg?no-inline";
import airtable from "@/assets/tool-logos/airtable.svg?no-inline";
import anythingllm from "@/assets/tool-logos/anythingllm.svg?no-inline";
import apple from "@/assets/tool-logos/apple.svg?no-inline";
import c from "@/assets/tool-logos/c.svg?no-inline";
import cPlusplus from "@/assets/tool-logos/c-plusplus.svg?no-inline";
import cSharp from "@/assets/tool-logos/c-sharp.svg?no-inline";
import continueLogo from "@/assets/tool-logos/continue.svg?no-inline";
import descriptIcon from "@/assets/tool-logos/descript-icon.svg?no-inline";
import djangoIcon from "@/assets/tool-logos/django-icon.svg?no-inline";
import dockerIcon from "@/assets/tool-logos/docker-icon.svg?no-inline";
import dspy from "@/assets/tool-logos/dspy.svg?no-inline";
import duckdbIcon from "@/assets/tool-logos/duckdb-icon.svg?no-inline";
import fastapiIcon from "@/assets/tool-logos/fastapi-icon.svg?no-inline";
import flowise from "@/assets/tool-logos/flowise.svg?no-inline";
import flutterIcon from "@/assets/tool-logos/flutter-icon.svg?no-inline";
import githubActions from "@/assets/tool-logos/github-actions.svg?no-inline";
import gitlabIcon from "@/assets/tool-logos/gitlab-icon.svg?no-inline";
import go from "@/assets/tool-logos/go.svg?no-inline";
import godotIcon from "@/assets/tool-logos/godot-icon.svg?no-inline";
import googleCalendar from "@/assets/tool-logos/google-calendar.svg?no-inline";
import googleDrive from "@/assets/tool-logos/google-drive.svg?no-inline";
import googleGmail from "@/assets/tool-logos/google-gmail.svg?no-inline";
import gpt4all from "@/assets/tool-logos/gpt4all.svg?no-inline";
import grafana from "@/assets/tool-logos/grafana.svg?no-inline";
import humeIcon from "@/assets/tool-logos/hume-icon.svg?no-inline";
import java from "@/assets/tool-logos/java.svg?no-inline";
import javascript from "@/assets/tool-logos/javascript.svg?no-inline";
import jax from "@/assets/tool-logos/jax.svg?no-inline";
import jira from "@/assets/tool-logos/jira.svg?no-inline";
import kotlinIcon from "@/assets/tool-logos/kotlin-icon.svg?no-inline";
import kubernetes from "@/assets/tool-logos/kubernetes.svg?no-inline";
import laravel from "@/assets/tool-logos/laravel.svg?no-inline";
import librechat from "@/assets/tool-logos/librechat.svg?no-inline";
import linearIcon from "@/assets/tool-logos/linear-icon.svg?no-inline";
import llamaCppServer from "@/assets/tool-logos/llama-cpp-server.svg?no-inline";
import localai from "@/assets/tool-logos/localai.svg?no-inline";
import mem0Icon from "@/assets/tool-logos/mem0-icon.svg?no-inline";
import mongodbIcon from "@/assets/tool-logos/mongodb-icon.svg?no-inline";
import netlifyIcon from "@/assets/tool-logos/netlify-icon.svg?no-inline";
import nextjsIcon from "@/assets/tool-logos/nextjs-icon.svg?no-inline";
import pineconeIcon from "@/assets/tool-logos/pinecone-icon.svg?no-inline";
import pipedream from "@/assets/tool-logos/pipedream.svg?no-inline";
import postgresql from "@/assets/tool-logos/postgresql.svg?no-inline";
import prometheus from "@/assets/tool-logos/prometheus.svg?no-inline";
import python from "@/assets/tool-logos/python.svg?no-inline";
import pytorchIcon from "@/assets/tool-logos/pytorch-icon.svg?no-inline";
import qdrantIcon from "@/assets/tool-logos/qdrant-icon.svg?no-inline";
import rLang from "@/assets/tool-logos/r-lang.svg?no-inline";
import react from "@/assets/tool-logos/react.svg?no-inline";
import redis from "@/assets/tool-logos/redis.svg?no-inline";
import resendIcon from "@/assets/tool-logos/resend-icon.svg?no-inline";
import rust from "@/assets/tool-logos/rust.svg?no-inline";
import shopify from "@/assets/tool-logos/shopify.svg?no-inline";
import slackIcon from "@/assets/tool-logos/slack-icon.svg?no-inline";
import solidity from "@/assets/tool-logos/solidity.svg?no-inline";
import supabaseIcon from "@/assets/tool-logos/supabase-icon.svg?no-inline";
import svelteIcon from "@/assets/tool-logos/svelte-icon.svg?no-inline";
import swift from "@/assets/tool-logos/swift.svg?no-inline";
import tailscale from "@/assets/tool-logos/tailscale.svg?no-inline";
import telegram from "@/assets/tool-logos/telegram.svg?no-inline";
import tensorflow from "@/assets/tool-logos/tensorflow.svg?no-inline";
import terraformIcon from "@/assets/tool-logos/terraform-icon.svg?no-inline";
import twilioIcon from "@/assets/tool-logos/twilio-icon.svg?no-inline";
import typescriptIcon from "@/assets/tool-logos/typescript-icon.svg?no-inline";
import unity from "@/assets/tool-logos/unity.svg?no-inline";
import unrealengineIcon from "@/assets/tool-logos/unrealengine-icon.svg?no-inline";
import vue from "@/assets/tool-logos/vue.svg?no-inline";
import whatsappIcon from "@/assets/tool-logos/whatsapp-icon.svg?no-inline";
import googlebigquery from "@/assets/tool-logos/googlebigquery-mono.svg?no-inline";
import googleclassroom from "@/assets/tool-logos/googleclassroom-mono.svg?no-inline";
import googlesheets from "@/assets/tool-logos/googlesheets-mono.svg?no-inline";
import ifttt from "@/assets/tool-logos/ifttt-mono.svg?no-inline";
import langflow from "@/assets/tool-logos/langflow-mono.svg?no-inline";
import ros from "@/assets/tool-logos/ros-mono.svg?no-inline";
import rubyonrails from "@/assets/tool-logos/rubyonrails-mono.svg?no-inline";
import semanticscholar from "@/assets/tool-logos/semanticscholar-mono.svg?no-inline";
import sqlite from "@/assets/tool-logos/sqlite-mono.svg?no-inline";
import stripe from "@/assets/tool-logos/stripe-mono.svg?no-inline";
/* LG-04: Julia and Arduino as their icons, not their wordmarks, which could not be read at 16. */
import arduino from "@/assets/tool-logos/arduino-mono.svg?no-inline";
import julia from "@/assets/tool-logos/julia-mono.svg?no-inline";
/* LG-04: the pack's own one-colour file of a full-colour logo that cannot be seen in one room (ROOM_ONE_COLOUR). */
import awsOne from "@lobehub/icons-static-svg/icons/aws.svg?no-inline";
import crewaiOne from "@lobehub/icons-static-svg/icons/crewai.svg?no-inline";
import langchainOne from "@lobehub/icons-static-svg/icons/langchain.svg?no-inline";
import langgraphOne from "@lobehub/icons-static-svg/icons/langgraph.svg?no-inline";
import langsmithOne from "@lobehub/icons-static-svg/icons/langsmith.svg?no-inline";
import llamaindexOne from "@lobehub/icons-static-svg/icons/llamaindex.svg?no-inline";
import poeOne from "@lobehub/icons-static-svg/icons/poe.svg?no-inline";
import kimiOne from "@lobehub/icons-static-svg/icons/kimi.svg?no-inline";
import comfyuiOne from "@lobehub/icons-static-svg/icons/comfyui.svg?no-inline";
import nanobananaOne from "@lobehub/icons-static-svg/icons/nanobanana.svg?no-inline";
import openrouterOne from "@lobehub/icons-static-svg/icons/openrouter.svg?no-inline";
import tripoOne from "@lobehub/icons-static-svg/icons/tripo.svg?no-inline";

import { markFor } from "@/lib/models/marks";
import type { LogoKey } from "@/lib/tools/registry";

import { Glyph } from "./Glyph";
import { useRoom } from "./useRoom";

/** BP-03: 40 and 44 are the harness mark that leads a session row on the build page (phone and desktop). */
export type ModelMarkSize = 14 | 16 | 18 | 20 | 24 | 28 | 40 | 44;

export interface ModelMarkProps {
  tool?: string | null;
  model?: string | null;
  lab?: string | null;
  /** LG-03: a Tools and stack value's id or label. */
  stack?: string | null;
  /** LG-03: a product's name from anywhere (the old upload page's picker). */
  name?: string | null;
  /** BP-05: a key to draw as it is, for a mark no tool, model or lab names (an MCP server with no brand). */
  mark?: LogoKey | null;
  size: ModelMarkSize;
}

const FILES: Readonly<Record<Exclude<LogoKey, "mail">, string>> = {
  anthropic,
  "claude-color": claudeColor,
  "claudecode-color": claudeCodeColor,
  cursor,
  "deepseek-color": deepseekColor,
  "gemini-color": geminiColor,
  "google-color": googleColor,
  grok,
  openai,
  vercel,
  xai,
  "aistudio": aistudio,
  "antigravity-color": antigravityColor,
  "bolt-color": boltColor,
  "canva-color": canvaColor,
  "codex-color": codexColor,
  "comfyui-color": comfyuiColor,
  "devin-color": devinColor,
  "elevenlabs": elevenlabs,
  "figma-color": figmaColor,
  "githubcopilot": githubcopilot,
  "hermesagent": hermesagent,
  "higgsfield": higgsfield,
  "kling-color": klingColor,
  "lovable-color": lovableColor,
  "make-color": makeColor,
  "manus": manus,
  "meta-color": metaColor,
  "midjourney": midjourney,
  "n8n-color": n8nColor,
  "nanobanana-color": nanobananaColor,
  "notebooklm": notebooklm,
  "notion": notion,
  "openclaw-color": openclawColor,
  "perplexity-color": perplexityColor,
  "replit-color": replitColor,
  "sora-color": soraColor,
  "suno": suno,
  "v0": v0,
  "zapier-color": zapierColor,
  "cloudflare-color": cloudflareColor,
  github,
  mcp,
  "microsoft-color": microsoftColor,
  "ollama": ollama,
  "lmstudio": lmstudio,
  "langgraph-color": langgraphColor,
  "langsmith-color": langsmithColor,
  "crewai-color": crewaiColor,
  "vllm-color": vllmColor,
  "langfuse-color": langfuseColor,
  "obsidian-color": obsidianColor,
  "openrouter-color": openrouterColor,
  "kimi-color": kimiColor,
  "moonshot": moonshot,
  "zai": zai,
  "nvidia-color": nvidiaColor,
  "bytedance-color": bytedanceColor,
  "qwen-color": qwenColor,
  "alibaba-color": alibabaColor,
  "minimax-color": minimaxColor,
  "flux": flux,
  "bfl": bfl,
  "ideogram": ideogram,
  "adobe-color": adobeColor,
  "adobefirefly-color": adobefireflyColor,
  "aws-color": awsColor,
  "azure-color": azureColor,
  "azureai-color": azureaiColor,
  "bedrock-color": bedrockColor,
  "copilot-color": copilotColor,
  "dalle-color": dalleColor,
  "deepmind-color": deepmindColor,
  "dify-color": difyColor,
  "googlecloud-color": googlecloudColor,
  "huggingface-color": huggingfaceColor,
  "langchain-color": langchainColor,
  "llamaindex-color": llamaindexColor,
  "metaai-color": metaaiColor,
  "mistral-color": mistralColor,
  "muse-color": museColor,
  "poe-color": poeColor,
  "snowflake-color": snowflakeColor,
  "stability-color": stabilityColor,
  "tavily-color": tavilyColor,
  "together-color": togetherColor,
  "udio-color": udioColor,
  "vertexai-color": vertexaiColor,
  "geminicli-color": geminicliColor,
  "opencode": opencode,
  "amp-color": ampColor,
  "cline": cline,
  "kiro-color": kiroColor,
  "goose": gooseMark,
  "krea": krea,
  "meshy-color": meshyColor,
  "tripo-color": tripoColor,
  "lightricks": lightricks,
  "recraft": recraft,
  "reka": reka,
  "roocode": roocode,
  "fal-color": falColor,
  "cohere-color": cohereColor,
  "nova-color": novaColor,
  "luma-color": lumaColor,
  "ai21": ai21,
  "wenxin-color": wenxinColor,
  "hunyuan-color": hunyuanColor,
  "coze": coze,
  "groq": groq,
  "inflection": inflection,
  "openwebui": openwebui,
  "phind": phind,
  "pika": pika,
  "replicate": replicate,
  "runway": runway,
  "typesafeai": typesafeai,
  "windsurf": windsurf,
  "activepieces": activepieces,
  "aider": aider,
  "airtable": airtable,
  "anythingllm": anythingllm,
  "apple": apple,
  "arduino": arduino,
  "c": c,
  "c-plusplus": cPlusplus,
  "c-sharp": cSharp,
  "continue": continueLogo,
  "descript-icon": descriptIcon,
  "django-icon": djangoIcon,
  "docker-icon": dockerIcon,
  "dspy": dspy,
  "duckdb-icon": duckdbIcon,
  "fastapi-icon": fastapiIcon,
  "flowise": flowise,
  "flutter-icon": flutterIcon,
  "github-actions": githubActions,
  "gitlab-icon": gitlabIcon,
  "go": go,
  "godot-icon": godotIcon,
  "google-calendar": googleCalendar,
  "google-drive": googleDrive,
  "google-gmail": googleGmail,
  "gpt4all": gpt4all,
  "grafana": grafana,
  "hume-icon": humeIcon,
  "java": java,
  "javascript": javascript,
  "jax": jax,
  "jira": jira,
  "julia": julia,
  "kotlin-icon": kotlinIcon,
  "kubernetes": kubernetes,
  "laravel": laravel,
  "librechat": librechat,
  "linear-icon": linearIcon,
  "llama-cpp-server": llamaCppServer,
  "localai": localai,
  "mem0-icon": mem0Icon,
  "mongodb-icon": mongodbIcon,
  "netlify-icon": netlifyIcon,
  "nextjs-icon": nextjsIcon,
  "pinecone-icon": pineconeIcon,
  "pipedream": pipedream,
  "postgresql": postgresql,
  "prometheus": prometheus,
  "python": python,
  "pytorch-icon": pytorchIcon,
  "qdrant-icon": qdrantIcon,
  "r-lang": rLang,
  "react": react,
  "redis": redis,
  "resend-icon": resendIcon,
  "rust": rust,
  "shopify": shopify,
  "slack-icon": slackIcon,
  "solidity": solidity,
  "supabase-icon": supabaseIcon,
  "svelte-icon": svelteIcon,
  "swift": swift,
  "tailscale": tailscale,
  "telegram": telegram,
  "tensorflow": tensorflow,
  "terraform-icon": terraformIcon,
  "twilio-icon": twilioIcon,
  "typescript-icon": typescriptIcon,
  "unity": unity,
  "unrealengine-icon": unrealengineIcon,
  "vue": vue,
  "whatsapp-icon": whatsappIcon,
  "googlebigquery": googlebigquery,
  "googleclassroom": googleclassroom,
  "googlesheets": googlesheets,
  "ifttt": ifttt,
  "langflow": langflow,
  "ros": ros,
  "rubyonrails": rubyonrails,
  "semanticscholar": semanticscholar,
  "sqlite": sqlite,
  "stripe": stripe,
};

/** LG-01: the files in `src/assets/tool-logos/` that are full colour without a `-color` name. Drawn as an image, unaltered, like a
    `-color` file; a `-mono` file, and every other key, is drawn as a mask over `currentColor`. */
const OWN_COLOUR: ReadonlySet<LogoKey> = new Set<LogoKey>([
  "activepieces", "aider", "airtable", "anythingllm", "apple", "c", "c-plusplus",
  "c-sharp", "continue", "descript-icon", "django-icon", "docker-icon", "dspy", "duckdb-icon", "fastapi-icon",
  "flowise", "flutter-icon", "github-actions", "gitlab-icon", "go", "godot-icon", "google-calendar", "google-drive",
  "google-gmail", "gpt4all", "grafana", "hume-icon", "java", "javascript", "jax", "jira",
  "kotlin-icon", "kubernetes", "laravel", "librechat", "linear-icon", "llama-cpp-server", "localai",
  "mem0-icon", "mongodb-icon", "netlify-icon", "nextjs-icon", "pinecone-icon", "pipedream", "postgresql", "prometheus",
  "python", "pytorch-icon", "qdrant-icon", "r-lang", "react", "redis", "resend-icon",
  "rust", "shopify", "slack-icon", "solidity", "supabase-icon", "svelte-icon", "swift", "tailscale",
  "telegram", "tensorflow", "terraform-icon", "twilio-icon", "typescript-icon", "unity", "unrealengine-icon", "vue",
  "whatsapp-icon",
]);

/** LG-01 follow-up (Miles): full-colour files that are black or near-black, so on Dusk they vanish. On Noon they draw as an
    image, unaltered; on Dusk the same file draws as a mask over `currentColor`, the text colour. */
const DUSK_INK: ReadonlySet<LogoKey> = new Set<LogoKey>([
  "apple", "flowise", "gpt4all", "hume-icon", "linear-icon", "localai", "pipedream", "resend-icon", "rust", "solidity",
  "unity", "unrealengine-icon",
  /* LG-04: near-black on Dusk too. */
  "mem0-icon", "pinecone-icon", "tailscale",
  /* RT-09: Aider's dark green wordmark. */
  "aider",
]);

/** LG-04: full-colour pack files that cannot be seen in one room, each with the pack's own one-colour file of the same mark.
    In that room the one-colour file draws as a mask over `currentColor`; in the other the full-colour file draws as an image.
    On Dusk: AWS's and Poe's letters are `currentColor`, which is black inside an image; LangGraph's and LangSmith's dark pills and
    CrewAI's maroon are too dark, and Kimi's K and Tripo's V are black. On Noon: LlamaIndex's and LangChain's pale colours, ComfyUI's and Nano
    Banana's yellow and OpenRouter's lime are too light. */
const ROOM_ONE_COLOUR: Readonly<Record<"noon" | "dusk", Partial<Record<LogoKey, string>>>> = {
  dusk: {
    "aws-color": awsOne,
    "poe-color": poeOne,
    "langgraph-color": langgraphOne,
    "langsmith-color": langsmithOne,
    "crewai-color": crewaiOne,
    "kimi-color": kimiOne,
    "tripo-color": tripoOne,
  },
  noon: {
    "llamaindex-color": llamaindexOne,
    "langchain-color": langchainOne,
    "comfyui-color": comfyuiOne,
    "nanobanana-color": nanobananaOne,
    "openrouter-color": openrouterOne,
  },
};

/** LG-01 follow-up: Next.js's mark is a black disc with a white N. On Dusk it draws as Next.js's own dark mark: a disc in
    `currentColor` with the N cut out of it (the file's shape, less the file's light parts). */
const DUSK_CUT_OUT: ReadonlySet<LogoKey> = new Set<LogoKey>(["nextjs-icon"]);

export function ModelMark({ tool, model, lab, stack, name, mark, size }: ModelMarkProps) {
  const room = useRoom();
  const key = mark ?? markFor({ tool, model, lab, stack, name });
  if (key === null) return null;

  const box = {
    display: "inline-block",
    flexShrink: 0,
    verticalAlign: "middle",
    width: size,
    height: size,
  } as const;

  if (key === "mail") {
    return (
      <span aria-hidden="true" data-mark={key} style={{ ...box, lineHeight: 0 }}>
        <Glyph name="mail" size={size} />
      </span>
    );
  }

  const oneColour = ROOM_ONE_COLOUR[room][key];
  const file = oneColour ?? FILES[key];

  const dusk = room === "dusk";

  if (dusk && DUSK_CUT_OUT.has(key)) {
    const layer = `url("${file}")`;
    return (
      <span
        aria-hidden="true"
        data-mark={key}
        data-room-ink="cut-out"
        style={{
          ...box,
          backgroundColor: "currentColor",
          maskImage: `${layer}, ${layer}`,
          maskMode: "alpha, luminance",
          maskComposite: "subtract",
          maskSize: "contain",
          maskRepeat: "no-repeat",
          maskPosition: "center",
        }}
      />
    );
  }

  if (!oneColour && (key.endsWith("-color") || OWN_COLOUR.has(key)) && !(dusk && DUSK_INK.has(key))) {
    return (
      <img
        src={file}
        alt=""
        width={size}
        height={size}
        aria-hidden="true"
        draggable={false}
        data-mark={key}
        style={box}
      />
    );
  }

  /* Quoted: Vite inlines a small SVG as a data URI, whose quotes and brackets make an unquoted `url()` invalid, and
     the browser then drops the mask and paints the whole box. */
  const mask = `url("${file}")`;
  return (
    <span
      aria-hidden="true"
      data-mark={key}
      style={{
        ...box,
        backgroundColor: "currentColor",
        maskImage: mask,
        WebkitMaskImage: mask,
        maskSize: "contain",
        WebkitMaskSize: "contain",
        maskRepeat: "no-repeat",
        WebkitMaskRepeat: "no-repeat",
        maskPosition: "center",
        WebkitMaskPosition: "center",
      }}
    />
  );
}

export default ModelMark;
