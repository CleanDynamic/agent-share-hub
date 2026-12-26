// RP-05: what a copy of a draft's work kept, when it was too long to keep whole, and why there can be no copy. The copy carries the numbers;
// the words are here, for the box it is chosen in, the tile readers see and the copy opened.

/** A session's or a part's copy that keeps the words of its prompts and nothing else. */
export interface KeptPrompts {
  prompts: number;
  of: number;
}

const prompts = (count: number) => `${count} ${count === 1 ? "prompt" : "prompts"}`;

export const KEPT_COPY = {
  /** The code a piece that can't be copied is refused with: its words are for the reader (`sayOf`). */
  code: "BGWORK",
  gone: (size: "build" | "part" | "session" | "step") => `That ${size} isn't there any more.`,
  empty: "That session has no steps yet.",
  tooLong: (size: "build" | "part" | "session" | "step") => `That ${size} is too long to copy into a post.`,
  prompts: (kept: number, of: number) => (kept < of ? `Too long to copy whole. This keeps the words of the first ${kept} of its ${prompts(of)}.` : `Too long to copy whole. This keeps the words of its ${prompts(of)}.`),
  pieces: (count: number) => `Too long to copy whole. This keeps the step, without the ${count === 1 ? "piece" : `${count} pieces`} sent with it.`,
} as const;

const count = (value: unknown): value is number => typeof value === "number" && value > 0;

/** The line that says what a copy kept, or null for one that is whole. */
export function keptLine(copy: unknown): string | null {
  if (!copy || typeof copy !== "object") return null;
  const { kept, more } = copy as { kept?: Partial<KeptPrompts> | null; more?: unknown };
  if (kept && count(kept.prompts) && count(kept.of)) return KEPT_COPY.prompts(kept.prompts, kept.of);
  return count(more) ? KEPT_COPY.pieces(more) : null;
}

/** Why a piece can't be copied, in words for the reader, or null for any other failure. */
export const cantCopyLine = (error: unknown): string | null => {
  const { code, message } = (error ?? {}) as { code?: unknown; message?: unknown };
  return code === KEPT_COPY.code && typeof message === "string" ? message : null;
};
