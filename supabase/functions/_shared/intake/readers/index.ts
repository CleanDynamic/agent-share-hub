// =============================================================================
// NeoScale — the registered readers (NS-P20a)
// =============================================================================
// The one list. Registering a reader is adding a line to it.
//
//   1. Write the reader beside these two, exporting an IntakeReader with a
//      READER_VERSION and a SCHEMA_PROVENANCE recording where each schema it
//      reads was read from and when.
//   2. Import it here and add it to the array below.
//
// That is the whole registration. There is no side-effecting self-registration
// by import, deliberately: a registry you assemble by importing modules for
// their side effects is a registry whose contents depend on import order, and
// this one is read in confidence order with ties broken by position.
//
// ORDER MATTERS. Readers with a schema come first; the transcript reader is
// last because it is the fallback — text is what is left when nothing else
// claims a file. Ties go to the earlier entry, so the fallback is never reached
// while a more specific reader has an equal claim.
// =============================================================================

import { createReaderRegistry, ReaderRegistry } from "../registry.ts";
import { claudeReader } from "./claude.ts";
import { ampReader } from "./amp.ts";
import { aiderReader } from "./aider.ts";
import { atifReader } from "./atif.ts";
import { claudeCodeExportReader } from "./claude-code-export.ts";
import { copilotCliReader } from "./copilot-cli.ts";
import { geminiCliShareReader } from "./gemini-cli-share.ts";
import { gooseReader } from "./goose.ts";
import { kiroReader } from "./kiro.ts";
import { n8nExecutionReader } from "./n8n-execution.ts";
import { openCodeReader } from "./opencode.ts";
import { openCode2Reader } from "./opencode-2.ts";
import { chatgptReader } from "./chatgpt.ts";
import { claudeCodeReader } from "./claude-code.ts";
import { codexReader } from "./codex.ts";
import { geminiCliReader } from "./gemini-cli.ts";
import { comfyUiReader } from "./comfyui.ts";
import { lovableReader } from "./lovable.ts";
import { n8nReader } from "./n8n.ts";
import { notebookReader } from "./notebook.ts";
import { transcriptReader } from "./transcript.ts";

export { claudeReader } from "./claude.ts";
export { ampReader } from "./amp.ts";
export { aiderReader } from "./aider.ts";
export { atifReader } from "./atif.ts";
export { claudeCodeExportReader } from "./claude-code-export.ts";
export { copilotCliReader } from "./copilot-cli.ts";
export { geminiCliShareReader } from "./gemini-cli-share.ts";
export { gooseReader } from "./goose.ts";
export { kiroReader } from "./kiro.ts";
export { n8nExecutionReader } from "./n8n-execution.ts";
export { openCodeReader } from "./opencode.ts";
export { openCode2Reader } from "./opencode-2.ts";
export { chatgptReader } from "./chatgpt.ts";
export { claudeCodeReader } from "./claude-code.ts";
export { codexReader } from "./codex.ts";
export { geminiCliReader } from "./gemini-cli.ts";
export { comfyUiReader } from "./comfyui.ts";
export { lovableReader } from "./lovable.ts";
export { n8nReader } from "./n8n.ts";
export { notebookReader } from "./notebook.ts";
export { transcriptReader } from "./transcript.ts";

/** Every reader NeoScale reads intake with, most specific first. */
export const INTAKE_READERS = [
  lovableReader,
  claudeReader,
  chatgptReader,
  claudeCodeReader,
  codexReader,
  geminiCliReader,
  // RT-10: what each harness exports.
  atifReader,
  openCodeReader,
  openCode2Reader,
  ampReader,
  gooseReader,
  kiroReader,
  copilotCliReader,
  geminiCliShareReader,
  aiderReader,
  claudeCodeExportReader,
  n8nExecutionReader,
  notebookReader,
  n8nReader,
  comfyUiReader,
  transcriptReader,
];

/**
 * The registry the platform routes with.
 *
 * A fresh one, rather than a module-level singleton mutated by whoever imports
 * it: a caller wanting a different set — a test, or a surface that offers only
 * one reader — builds its own with createReaderRegistry.
 */
export function intakeRegistry(): ReaderRegistry {
  return createReaderRegistry(INTAKE_READERS);
}
