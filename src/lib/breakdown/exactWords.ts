/** RE-09: an exact value the builder's edit took out of a prompt, and the prompt with it put back. PURE. */
import { holdsExact } from "../../../supabase/functions/_shared/breakdown/open.ts";

export interface LostValue {
  value: string;
  /** The words with the value back in, and everything else the builder changed as it is. */
  restored: string;
}

/** The values `now` no longer holds that an earlier version did. `earlier` is newest last. */
export function lostValues(values: readonly string[], earlier: readonly string[], now: string): LostValue[] {
  return [...new Set(values)].flatMap((value) => {
    if (holdsExact(now, value)) return [];
    const last = [...earlier].reverse().find((text) => holdsExact(text, value));
    return last === undefined ? [] : [{ value, restored: putBack(last, now, value) }];
  });
}

/** Above this many comparisons the whole changed part goes back as one. */
const MOST = 1_000_000;
const pieces = (text: string): string[] => text.match(/\s+|[^\s]+/g) ?? [];

/** `now` with only the change that lost `value` undone. */
export function putBack(before: string, now: string, value: string): string {
  const a = pieces(before);
  const b = pieces(now);
  const changes = changesBetween(a, b);
  // One change alone, or, for a value several of them broke up, as few neighbours as hold it again.
  for (let size = 1; size <= changes.length; size += 1) {
    for (let at = 0; at + size <= changes.length; at += 1) {
      const text = undo(a, b, changes, at, at + size);
      if (holdsExact(text, value)) return text;
    }
    if (size >= 5) break;
  }
  return before;
}

interface Change { a: [number, number]; b: [number, number] }

function undo(a: string[], b: string[], changes: Change[], from: number, to: number): string {
  const [first, last] = [changes[from], changes[to - 1]];
  return [...b.slice(0, first.b[0]), ...a.slice(first.a[0], last.a[1]), ...b.slice(last.b[1])].join("");
}

function changesBetween(a: string[], b: string[]): Change[] {
  let head = 0;
  while (head < a.length && head < b.length && a[head] === b[head]) head += 1;
  let tail = 0;
  while (tail < a.length - head && tail < b.length - head && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail += 1;
  const [n, m] = [a.length - head - tail, b.length - head - tail];
  if (n === 0 && m === 0) return [];
  if (n * m > MOST) return [{ a: [head, head + n], b: [head, head + m] }];
  const width = m + 1;
  const same = new Uint32Array((n + 1) * width);
  for (let i = n - 1; i >= 0; i -= 1) {
    for (let j = m - 1; j >= 0; j -= 1) {
      same[i * width + j] = a[head + i] === b[head + j] ? same[(i + 1) * width + j + 1] + 1 : Math.max(same[(i + 1) * width + j], same[i * width + j + 1]);
    }
  }
  const out: Change[] = [];
  let [i, j] = [0, 0];
  while (i < n || j < m) {
    if (i < n && j < m && a[head + i] === b[head + j]) { i += 1; j += 1; continue; }
    const [fromA, fromB] = [i, j];
    while ((i < n || j < m) && !(i < n && j < m && a[head + i] === b[head + j])) {
      if (j >= m || (i < n && same[(i + 1) * width + j] >= same[i * width + j + 1])) i += 1;
      else j += 1;
    }
    out.push({ a: [head + fromA, head + i], b: [head + fromB, head + j] });
  }
  return out;
}
