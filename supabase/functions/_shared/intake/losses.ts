// =============================================================================
// buildgallery — what an import left out, in words (RT-10)
// =============================================================================
// A reader counts what the source holds and it did not carry over
// (`ReaderReading.known_losses`). These are those codes as the person importing
// reads them, in the review's note. For the maker alone: never a grade, and
// never said on the build.
// =============================================================================

import type { ParseWarning } from "./envelope.ts";
import type { ReaderReading } from "./reader.ts";

/** One of them, and several. */
const LEFT_OUT: Record<string, readonly [string, string]> = {
  attachment_bytes_not_supplied: ["attachment is named, and the file isn't in the export", "attachments are named, and the files aren't in the export"],
  command_not_a_prompt: ["command to the tool itself isn't a step", "commands to the tool itself aren't steps"],
  compressed_chunk_not_read: ["compressed part of the picture wasn't read", "compressed parts of the picture weren't read"],
  connection_to_unknown_node: ["connection names a node the file doesn't have", "connections name nodes the file doesn't have"],
  content_missing: ["message has no content in the file", "messages have no content in the file"],
  copied_context_not_carried: ["step copied from an earlier session was left out", "steps copied from an earlier session were left out"],
  derived_text_not_carried: ["summary the tool wrote was left out", "summaries the tool wrote were left out"],
  edited_file_named_only: ["edited file is named, and its content isn't in the file", "edited files are named, and their content isn't in the file"],
  graph_cycle: ["conversation loops back on itself, and was read once", "conversations loop back on themselves, and were read once"],
  graph_pointer_missing: ["message points at one that isn't there", "messages point at ones that aren't there"],
  graph_too_deep: ["conversation is too long to read to its start", "conversations are too long to read to their start"],
  image_output_not_carried: ["picture a cell made was left out", "pictures cells made were left out"],
  image_reference_only: ["picture is named, and isn't in the export", "pictures are named, and aren't in the export"],
  injected_context_not_a_prompt: ["message the tool added itself isn't a step", "messages the tool added itself aren't steps"],
  more_runs_in_file: ["other run in the file was left out", "other runs in the file were left out"],
  node_data_not_carried: ["node ran, and the data it passed on was left out", "nodes ran, and the data they passed on was left out"],
  note_cell_not_carried: ["note was left out", "notes were left out"],
  output_cut_by_source: ["output was already cut in the source", "outputs were already cut in the source"],
  piece_kind_not_live: ["command or plan isn't shown yet", "commands and plans aren't shown yet"],
  pinned_data_not_carried: ["node's pinned data was left out", "nodes' pinned data was left out"],
  producing_step_not_recorded: ["piece has no step that made it in the file", "pieces have no step that made them in the file"],
  prompt_not_in_stream: ["prompt was given to the command, not recorded in its output", "prompts were given to the command, not recorded in its output"],
  reasoning_not_carried: ["note of the model's reasoning was left out", "notes of the model's reasoning were left out"],
  result_not_recorded: ["tool call has no result in the file", "tool calls have no result in the file"],
  secrets_removed: ["secret was removed", "secrets were removed"],
  continued_session_not_supplied: ["session it continues in isn't in the file", "sessions it continues in aren't in the file"],
  spilled_output_not_supplied: ["long output is in a file that wasn't sent", "long outputs are in files that weren't sent"],
  subagent_log_not_supplied: ["subagent's own log wasn't sent", "subagents' own logs weren't sent"],
  thinking_not_carried: ["note of the model's thinking was left out", "notes of the model's thinking were left out"],
  tool_activity_not_carried: ["tool call is kept by name only", "tool calls are kept by name only"],
  unknown_output_type: ["output of a kind this can't read was left out", "outputs of a kind this can't read were left out"],
  unknown_part: ["part of a message this can't read was left out", "parts of messages this can't read were left out"],
  unknown_record_type: ["record of a kind this can't read was left out", "records of a kind this can't read were left out"],
  unreadable_line: ["line couldn't be read", "lines couldn't be read"],
};

/** Said once, with no count. */
const SAID_ONCE: Record<string, string> = {
  model_not_recorded: "The file doesn't name the model.",
  outcome_not_recorded: "The file doesn't say how each command ended.",
  shape_not_published: "The tool doesn't publish this file's shape, so some of it may be missing.",
};

/** "3 lines couldn't be read." A code with no words of its own says its code. */
export function lossSentence(code: string, count: number): string {
  if (SAID_ONCE[code]) return SAID_ONCE[code];
  const words = LEFT_OUT[code];
  if (!words) return `${count} × ${code.replace(/_/g, " ")}`;
  return `${count.toLocaleString("en-GB")} ${words[count === 1 ? 0 : 1]}.`;
}

/** Everything a reading left out, as the review's warnings. */
export const lossWarnings = (reading: ReaderReading): ParseWarning[] => reading.known_losses.map(({ code, count }) => ({ code, message: lossSentence(code, count) }));
