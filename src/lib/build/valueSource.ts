/**
 * TR-09 Part 2 (tile rule Decision 13): where a piece's value came from, and what it said before the builder changed it. The source is
 * the node's own `source_ref`, which an edit never touches: an import is matched by it. The first time a builder changes an imported
 * value, what it said is kept beside it in `payload.as_imported` under the value's key, less any secret; null where the builder chose
 * not to keep it. PURE.
 */

import { redactSecrets } from "@/lib/secrets/scan";

/** A session's record, word for word from another source, a file, what was said to the tool that made the draft, or that tool's own words. */
export type CameFrom = "session" | "quoted" | "file" | "conversation" | "written";

export interface ValueSourceFacts {
  from: CameFrom;
  /** The builder changed it after it came in. */
  edited: boolean;
  /** What it said when it came in, for More details. Empty when nothing was changed or the builder did not keep it. */
  original: { key: string; label: string; value: string }[];
}

export const VALUE_SOURCE_COPY = {
  source: "Source",
  title: { session: "Imported session", quoted: "Quoted", file: "Imported file", conversation: "Conversation", written: "Written by the tool" } satisfies Record<CameFrom, string>,
  /** A session's own line says its day (`COMMAND_COPY.sessionLog`). */
  line: {
    quoted: "Word for word from a source",
    file: "Read from the file",
    conversation: "Said to the tool that made the draft",
    written: "No source records it",
  } satisfies Record<Exclude<CameFrom, "session">, string>,
  /** RE-09: a prompt an AI wrote from the finished project. */
  fromOutput: "Written from the output",
  edited: "Edited by the builder",
  empty: "Nothing",
  keep: "Keep the imported words in More details",
  kept: "Readers can see what it said before you changed it.",
  notKept: "Readers see that you changed it, not what it said before.",
} as const;

/** The values a builder can change, by node type, each with what its original is called. */
const VALUES: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  text: { heading: "Imported heading", text: "Imported text", items: "Imported items" },
  code: { source: "Imported code" },
  document: { title: "Imported name", summary: "Imported description" },
  command: { command: "Imported command", output: "Imported output" },
};
const LABELS = Object.entries(Object.assign({}, ...Object.values(VALUES)) as Record<string, string>);

const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const words = (value: unknown): string => (typeof value === "string" ? value : "");

/** One value as words: a plan's items are its lines. Never with a secret in it. */
function valueOf(payload: Record<string, unknown>, key: string): string {
  if (key === "output") return redactSecrets(isRecord(payload.output) ? words(payload.output.text) : "");
  if (key !== "items") return redactSecrets(words(payload[key]));
  const items = isRecord(payload.plan) && Array.isArray(payload.plan.items) ? payload.plan.items : [];
  return redactSecrets(items.map((item) => (isRecord(item) ? words(item.text) : "")).join("\n"));
}

const FROM: Readonly<Record<string, CameFrom>> = { quoted: "quoted", read_from_file: "file", from_conversation: "conversation", ai_written: "written", rebuilt: "written", written_from_output: "written" };

/** Where a node came from: null for one made here, copied from another build (its credit says so), or whose record does not say. */
export function cameFromOf(source: unknown): CameFrom | null {
  if (!isRecord(source) || typeof source.node_id === "string") return null;
  if (isRecord(source.composed)) {
    const values = isRecord(source.composed.values) ? source.composed.values : {};
    const main = ["command", "text", "source", "summary", "title"].map((key) => values[key]).find(isRecord);
    return main ? (FROM[words(main.source)] ?? null) : null;
  }
  if (typeof source.entry === "string") return "file";
  return typeof source.import_session_id === "string" || typeof source.record_index === "number" || source.source === "transcript" ? "session" : null;
}

export function valueSourceOf(payload: unknown, source: unknown): ValueSourceFacts | null {
  const from = cameFromOf(source);
  if (!from) return null;
  const was = isRecord(payload) && isRecord(payload.as_imported) ? payload.as_imported : {};
  const original = LABELS.flatMap(([key, label]) => (typeof was[key] === "string" ? [{ key, label, value: (was[key] as string).trim() ? (was[key] as string) : VALUE_SOURCE_COPY.empty }] : []));
  return { from, edited: Object.keys(was).length > 0, original };
}

/** A builder's change to an imported piece, with what it said kept beside it. `keep: false` records that there was a change and not the words. */
export function withOriginal<P extends Record<string, unknown>>(type: string, was: Record<string, unknown>, next: P, source: unknown, keep = true): P {
  if (!cameFromOf(source)) return next;
  const held: Record<string, string | null> = { ...(isRecord(was.as_imported) ? (was.as_imported as Record<string, string | null>) : null) };
  for (const key of Object.keys(VALUES[type] ?? {})) {
    const now = valueOf(next, key);
    // The first original is the one kept; a value put back to it is no longer a change.
    if (key in held) {
      if (held[key]?.trim() === now.trim()) delete held[key];
    } else if (valueOf(was, key).trim() !== now.trim()) held[key] = valueOf(was, key);
  }
  if (!keep) for (const key of Object.keys(held)) held[key] = null;
  const { as_imported: _held, ...rest } = next;
  return (Object.keys(held).length > 0 ? { ...rest, as_imported: held } : rest) as P;
}
