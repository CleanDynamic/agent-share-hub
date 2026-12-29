/* One text against another, word by word: the site's Suggest an edit (src/lib/social/work.ts) and the connector's prepared one
 * (RE-16) mark a change the same way. PURE: no imports. */

export type MarkedWord = { text: string; mark: "same" | "removed" | "added" };

/** Words and the spaces between them, each its own piece, so a rebuilt string equals the text. */
const tokens = (value: string): string[] => value.match(/\s+|\S+/g) ?? [];

/** The most tokens either side may have before the diff gives up and marks the whole text. */
const DIFF_LIMIT = 1500;

/**
 * The edit marked against the original, word by word: words only in the original are `removed` (struck out), words only in the edit
 * are `added` (highlighted), the rest `same`. The longest common run of words decides; ties keep the original's order.
 */
export function markChanges(original: string, edited: string): MarkedWord[] {
  const a = tokens(original);
  const b = tokens(edited);
  if (original === edited) return a.length ? [{ text: original, mark: "same" }] : [];
  if (a.length > DIFF_LIMIT || b.length > DIFF_LIMIT) {
    return [...(original ? [{ text: original, mark: "removed" as const }] : []), ...(edited ? [{ text: edited, mark: "added" as const }] : [])];
  }
  const width = b.length + 1;
  const table = new Uint16Array((a.length + 1) * width);
  for (let i = a.length - 1; i >= 0; i -= 1) {
    for (let j = b.length - 1; j >= 0; j -= 1) {
      table[i * width + j] = a[i] === b[j] ? table[(i + 1) * width + j + 1] + 1 : Math.max(table[(i + 1) * width + j], table[i * width + j + 1]);
    }
  }
  const out: MarkedWord[] = [];
  const push = (word: string, mark: MarkedWord["mark"]) => {
    const last = out[out.length - 1];
    if (last && last.mark === mark) last.text += word;
    else out.push({ text: word, mark });
  };
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      push(a[i], "same");
      i += 1;
      j += 1;
    } else if (j < b.length && (i === a.length || table[i * width + j + 1] >= table[(i + 1) * width + j])) {
      push(b[j], "added");
      j += 1;
    } else {
      push(a[i], "removed");
      i += 1;
    }
  }
  return out;
}

/** Below this share of words in common, what is suggested is other words rather than an edit of these. */
const KEPT = 0.2;

/** RE-16: nearly every word is another. Counted as words both have, whatever their order, so a long text is told as a short one is. */
export function replacesMost(original: string, edited: string): boolean {
  const words = (value: string) => value.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  const a = words(original);
  const b = words(edited);
  if (a.length < 5 || b.length < 5) return false;
  const left = new Map<string, number>();
  for (const word of a) left.set(word, (left.get(word) ?? 0) + 1);
  let both = 0;
  for (const word of b) {
    const n = left.get(word) ?? 0;
    if (n > 0) {
      both += 1;
      left.set(word, n - 1);
    }
  }
  return both / Math.max(a.length, b.length) < KEPT;
}
