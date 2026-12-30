/** RE-09: whose words a composed prompt holds. PURE. A node's `source_ref.composed.values` says where its text came from; the composer adds
 * `edited` beside it when the builder changes the words, so the composer, the build page and `composed_line` read one fact. */
import type { Json } from "@/integrations/supabase/types";

const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);

export interface PromptWords {
  /** "written_from_output", "quoted" and so on; null for a prompt nobody composed, or copied from another build. */
  source: string | null;
  /** The builder changed the words since. */
  edited: boolean;
  /** The key the document gave it: a breakdown's details name it. */
  key: string | null;
}

export function promptWordsOf(ref: unknown): PromptWords {
  const composed = isRecord(ref) && typeof ref.node_id !== "string" && isRecord(ref.composed) ? ref.composed : {};
  const text = isRecord(composed.values) && isRecord(composed.values.text) ? composed.values.text : {};
  return { source: typeof text.source === "string" ? text.source : null, edited: composed.edited === true, key: typeof composed.key === "string" ? composed.key : null };
}

/** The prompt is as the AI wrote it from the finished project. */
export function writtenFromOutput(ref: unknown): boolean {
  const { source, edited } = promptWordsOf(ref);
  return source === "written_from_output" && !edited;
}

/** What a write that changes a composed prompt's words adds to its row. Nothing when they are the same, or nobody composed it. */
export function wordsChanged(ref: Json | null, before: string, after: string | undefined): { source_ref?: Json } {
  if (after === undefined || after === before || !isRecord(ref) || !isRecord(ref.composed)) return {};
  return { source_ref: { ...ref, composed: { ...ref.composed, edited: true } } as Json };
}
