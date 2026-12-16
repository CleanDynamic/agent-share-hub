// WD-11 Part 3 (Decision 22): changes are worked out, not stored. A small line diff, no dependency (WD-00's inventory found none in
// the repo to reuse: Compare and lineage compare whole steps, not lines of text).

export type DiffKind = "same" | "add" | "remove";
export interface DiffLine {
  kind: DiffKind;
  text: string;
}
export interface LineDiff {
  lines: DiffLine[];
  added: number;
  removed: number;
}

const linesOf = (text: string): string[] => (text === "" ? [] : text.replace(/\r\n/g, "\n").split("\n"));

/** The most lines a side can have before the diff stops being worked out (the table is the product of the two). */
export const LINE_DIFF_MAX = 3000;

/** Lines kept, added and removed going from `before` to `after`, by longest common subsequence. */
export function lineDiff(before: string, after: string): LineDiff {
  const a = linesOf(before);
  const b = linesOf(after);
  // Trim what both ends share first, so a small change in a long file stays cheap.
  let head = 0;
  while (head < a.length && head < b.length && a[head] === b[head]) head++;
  let tail = 0;
  while (tail < a.length - head && tail < b.length - head && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail++;
  const midA = a.slice(head, a.length - tail);
  const midB = b.slice(head, b.length - tail);
  const out: DiffLine[] = a.slice(0, head).map((text) => ({ kind: "same", text }));
  if (midA.length > LINE_DIFF_MAX || midB.length > LINE_DIFF_MAX) {
    for (const text of midA) out.push({ kind: "remove", text });
    for (const text of midB) out.push({ kind: "add", text });
  } else {
    const width = midB.length + 1;
    const table = new Uint32Array((midA.length + 1) * width);
    for (let i = midA.length - 1; i >= 0; i--)
      for (let j = midB.length - 1; j >= 0; j--) table[i * width + j] = midA[i] === midB[j] ? table[(i + 1) * width + j + 1] + 1 : Math.max(table[(i + 1) * width + j], table[i * width + j + 1]);
    let i = 0;
    let j = 0;
    while (i < midA.length && j < midB.length) {
      if (midA[i] === midB[j]) {
        out.push({ kind: "same", text: midA[i] });
        i++;
        j++;
      } else if (table[(i + 1) * width + j] >= table[i * width + j + 1]) out.push({ kind: "remove", text: midA[i++] });
      else out.push({ kind: "add", text: midB[j++] });
    }
    while (i < midA.length) out.push({ kind: "remove", text: midA[i++] });
    while (j < midB.length) out.push({ kind: "add", text: midB[j++] });
  }
  for (const text of a.slice(a.length - tail)) out.push({ kind: "same", text });
  return { lines: out, added: out.filter((line) => line.kind === "add").length, removed: out.filter((line) => line.kind === "remove").length };
}

/** "+3 −1"; "No changes" when the two are the same. */
export const diffCounts = (diff: Pick<LineDiff, "added" | "removed">): string => (diff.added === 0 && diff.removed === 0 ? "No changes" : `+${diff.added} \u2212${diff.removed}`);

/** The difference as a patch a person can apply: `+` and `-` lines, unchanged lines with a leading space. */
export const patchOf = (diff: LineDiff): string => diff.lines.map((line) => `${line.kind === "add" ? "+" : line.kind === "remove" ? "-" : " "}${line.text}`).join("\n");
