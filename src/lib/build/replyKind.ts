// WD-05 (README Decision 11): whether a prompt's response is the model's words or the builder's summary of them.
//
// `payload.reply_kind` is `verbatim` or `summary`, optional. A prompt saved before WD-05 has none and reads as "Response",
// as it always did: nothing is guessed about it. Every place that names the response reads the label from here.

export type ReplyKind = "verbatim" | "summary";

export const REPLY_KINDS: readonly ReplyKind[] = ["verbatim", "summary"];

/** The kind a stored value names, or null for anything else (no key, an old build, a value from outside). */
export function replyKindOf(value: unknown): ReplyKind | null {
  return value === "verbatim" || value === "summary" ? value : null;
}

export const REPLY_KIND_COPY = {
  /** A response of no recorded kind, and a verbatim one. */
  response: "Response",
  summary: "Response summary",
  verbatim: "Verbatim",
  summaryChoice: "Summary",
  /** The two-button choice's accessible name. */
  choose: "What the response is",
  /** A reader's note under a summary, when an output holds the full words. */
  writtenByBuilder: "Written by the builder. The full output is the file below.",
  writtenByBuilderNoFile: "Written by the builder.",
  /** The reader's gaps line: what a rebuilder needs that wasn't recorded. */
  notRecorded: (what: string) => `Not recorded: ${what}`,
  fullResponse: "the full response",
  theResponse: "the response",
} as const;

/** The name of a prompt's response: "Response summary" for a summary, "Response" for the rest. */
export const replyLabelOf = (kind: ReplyKind | null | undefined): string => (kind === "summary" ? REPLY_KIND_COPY.summary : REPLY_KIND_COPY.response);
