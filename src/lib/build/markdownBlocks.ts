/**
 * VW-03 Part 2: a markdown file as the blocks the text stage draws: headings, paragraphs, lists, tables, quotes and code. A small
 * reader, because the repository has none and the viewers add no dependency. Anything else stays the words it is, and nothing in a
 * file is ever drawn as HTML.
 *
 * PURE.
 */

export type Inline = { text: string; mark?: "bold" | "italic" | "code" };
export type MarkdownBlock =
  | { kind: "heading"; level: number; words: Inline[] }
  | { kind: "paragraph" | "quote"; words: Inline[] }
  | { kind: "list"; ordered: boolean; start: number; items: Inline[][] }
  | { kind: "table"; head: Inline[][]; rows: Inline[][][] }
  | { kind: "code"; text: string }
  | { kind: "rule" };

const INLINE = /`([^`]+)`|\*\*([^*]+)\*\*|__([^_]+)__|\*([^*\s][^*]*)\*|!?\[([^\]]*)\]\([^)]*\)/g;

/** Bold, italic and code; a link or a picture is its words. */
export function inlineOf(text: string): Inline[] {
  const out: Inline[] = [];
  let from = 0;
  for (const found of text.matchAll(INLINE)) {
    if (found.index > from) out.push({ text: text.slice(from, found.index) });
    const [, code, bold, underlined, italic, link] = found;
    if (code !== undefined) out.push({ text: code, mark: "code" });
    else if (bold ?? underlined) out.push({ text: (bold ?? underlined) as string, mark: "bold" });
    else if (italic !== undefined) out.push({ text: italic, mark: "italic" });
    else if (link) out.push({ text: link });
    from = found.index + found[0].length;
  }
  if (from < text.length) out.push({ text: text.slice(from) });
  return out;
}

const HEADING = /^(#{1,6})\s+(.*?)\s*#*\s*$/;
const ITEM = /^\s*(?:[-*+]|(\d+)[.)])\s+(.*)$/;
const FENCE = /^\s*(```|~~~)/;
const RULE = /^\s*([-*_])(?:\s*\1){2,}\s*$/;
const DIVIDER = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/;

const cellsOf = (line: string): Inline[][] => {
  const inner = line.trim().replace(/^\|/, "").replace(/(^|[^\\])\|$/, "$1");
  return inner.split(/(?<!\\)\|/).map((cell) => inlineOf(cell.trim().replace(/\\\|/g, "|")));
};

export function markdownBlocksOf(source: string): MarkdownBlock[] {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const out: MarkdownBlock[] = [];
  let words: string[] = [];
  const flush = () => {
    if (words.length > 0) out.push({ kind: "paragraph", words: inlineOf(words.join(" ")) });
    words = [];
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const fence = FENCE.exec(line)?.[1];
    if (fence) {
      flush();
      const code: string[] = [];
      for (i++; i < lines.length && !lines[i].trimStart().startsWith(fence); i++) code.push(lines[i]);
      out.push({ kind: "code", text: code.join("\n") });
      continue;
    }
    if (!line.trim()) {
      flush();
      continue;
    }
    const heading = HEADING.exec(line);
    if (heading) {
      flush();
      out.push({ kind: "heading", level: heading[1].length, words: inlineOf(heading[2]) });
      continue;
    }
    if (line.includes("|") && DIVIDER.test(lines[i + 1] ?? "") && lines[i + 1].includes("-")) {
      flush();
      const head = cellsOf(line);
      const rows: Inline[][][] = [];
      for (i += 2; i < lines.length && lines[i].includes("|"); i++) {
        const cells = cellsOf(lines[i]);
        rows.push(head.map((_, at) => cells[at] ?? []));
      }
      i--;
      out.push({ kind: "table", head, rows });
      continue;
    }
    if (RULE.test(line)) {
      flush();
      out.push({ kind: "rule" });
      continue;
    }
    const item = ITEM.exec(line);
    // A number opens a list only where no words are running: "in\n2027. Then" is a sentence.
    if (item && (words.length === 0 || item[1] === undefined)) {
      flush();
      const last = out[out.length - 1];
      const ordered = item[1] !== undefined;
      // A gap between two items is still one list.
      if (last?.kind === "list" && last.ordered === ordered) last.items.push(inlineOf(item[2]));
      else out.push({ kind: "list", ordered, start: Number(item[1] ?? 1), items: [inlineOf(item[2])] });
      continue;
    }
    if (/^\s*>/.test(line)) {
      flush();
      const said = [line];
      while (/^\s*>/.test(lines[i + 1] ?? "")) said.push(lines[++i]);
      out.push({ kind: "quote", words: inlineOf(said.map((one) => one.replace(/^\s*>\s?/, "")).join(" ")) });
      continue;
    }
    words.push(line.trim());
  }
  flush();
  return out;
}
