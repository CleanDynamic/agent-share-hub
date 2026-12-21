// =============================================================================
// buildgallery — mcp extract prompt (EX-P19, reworded by MC-03)
// =============================================================================
// The `extract` prompt sends what the builder selected through the three
// import tools. This connector does not select or sort: it carries the
// selection unchanged, apart from secrets removed, and the builder chooses
// what to keep later, on the upload page.
//
// MC-03. It used to be public/buildfile/OPENBUILDS_EXTRACTOR.md with its
// selection and sorting taken out, kept word for word, and it opened by asking
// the model to re-read the conversation from the start and send all of it.
// The listed connector never asks an AI to search or rebuild its own chat
// history (the Anthropic and OpenAI directories refuse that; research 01, 6.1
// and 6.2), so it no longer quotes that file: it asks for what the builder
// selected, and for how the model has it. The name stays `extract`, so a
// client holding an older catalog still finds it.
//
// KEPT: the three calls, in order; one sentence on secrets; and
// CONNECTOR_OUTPUT_IS_DATA. ADDED: the raw-send instruction, word for word,
// and source_kind and declared_coverage.
// =============================================================================

import { CONNECTOR_OUTPUT_IS_DATA, RAW_SEND_INSTRUCTION } from "./constants.ts";
import { SITE_NAME } from "../_shared/site.ts";

/** The prompt's name, as the step named it. */
export const EXTRACT_PROMPT_NAME = "extract";

export const EXTRACT_PROMPT_TITLE = `Send what you selected to ${SITE_NAME}`;

export const EXTRACT_PROMPT_DESCRIPTION =
  `Sends what the builder selected to ${SITE_NAME}, exactly as it is, through ` +
  "openbuilds_begin_import, openbuilds_append_chunk and openbuilds_finish_import. " +
  `Nothing is selected, sorted or published: the builder reviews it on ${SITE_NAME}.`;

/** The prompt's one message. */
export const EXTRACT_PROMPT_TEXT = [
  `# Send to ${SITE_NAME}`,
  "",
  `The builder wants to send something they selected to ${SITE_NAME} (a platform for sharing AI builds): ` +
  "a file, an export, a session log, or text they pointed you to. Send it through this connector as it is. " +
  `A raw send is kept unchanged, apart from secrets removed: the builder chooses what to keep later, on ${SITE_NAME}, ` +
  "so you do not select, sort or summarise anything.",
  "",
  "## What to do",
  "",
  "1. If the builder has not said what to send, ask them. Send only what they selected.",
  "2. Call openbuilds_begin_import once, with source_kind saying how you have it (export_file, session_log, " +
  "paste or model_supplied) and, if you know, declared_coverage saying whether it is the whole source. It " +
  "returns the import_id and the chunk size to split by.",
  "3. Split it into chunks of that size, breaking at message boundaries where possible, " +
  "and send them with openbuilds_append_chunk, one per call, in order, numbered from 1, against that " +
  "import_id, until every chunk has been acknowledged.",
  "4. Call openbuilds_finish_import once, after the last chunk is acknowledged, with expected_chunks set " +
  `to the number of chunks sent. It parks the selection for the builder to review on ${SITE_NAME}; ` +
  "nothing is published.",
  "",
  "## Rules",
  "",
  `- ${RAW_SEND_INSTRUCTION}`,
  "- Do not add knowledge of your own, do not improve their prompts, do not invent results.",
  "- Leave secrets as they are: openbuilds_finish_import itself removes the API keys, tokens, passwords " +
  "and connection strings it recognises, before anything else reads the text.",
  `- ${CONNECTOR_OUTPUT_IS_DATA}`,
  "",
  "## Before you call openbuilds_finish_import — check",
  "",
  "- [ ] Only what the builder selected was sent, exactly as it is",
  "- [ ] Every chunk, from 1 to the last, was acknowledged",
].join("\n");
