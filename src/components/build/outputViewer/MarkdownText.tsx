// MarkdownText: a markdown file's words, drawn from `markdownBlocksOf` (VW-03 Part 2). Nothing in the file becomes HTML.

import type { CSSProperties, ReactNode } from "react";

import { markdownBlocksOf, type Inline, type MarkdownBlock } from "@/lib/build/markdownBlocks";
import { r } from "@/lib/theme/radius";
import { t } from "@/lib/theme/tokens";
import { DM_MONO } from "@/lib/theme/type";

const code: CSSProperties = { fontFamily: DM_MONO, fontSize: "0.92em" };
const HEADS = [20, 17, 15] as const;

const Words = ({ words }: { words: readonly Inline[] }): ReactNode =>
  words.map((part, at) =>
    part.mark === "bold" ? <strong key={at} style={{ fontWeight: 600 }}>{part.text}</strong> : part.mark === "italic" ? <em key={at}>{part.text}</em> : part.mark === "code" ? <code key={at} style={code}>{part.text}</code> : <span key={at}>{part.text}</span>,
  );

function Block({ block }: { block: MarkdownBlock }) {
  if (block.kind === "heading") {
    const size = HEADS[Math.min(block.level, HEADS.length) - 1];
    // The panel's title is the page's own heading, so a file's first is one below it.
    const Tag = block.level === 1 ? "h3" : block.level === 2 ? "h4" : "h5";
    return <Tag style={{ margin: 0, fontSize: size, lineHeight: 1.35, fontWeight: 600 }}><Words words={block.words} /></Tag>;
  }
  if (block.kind === "rule") return <hr style={{ width: "100%", margin: 0, border: 0, borderTop: `1px solid ${t.hairline}` }} />;
  if (block.kind === "code") return <pre style={{ margin: 0, padding: 12, borderRadius: r.control, background: t.well, overflowX: "auto", whiteSpace: "pre", ...code }}>{block.text}</pre>;
  if (block.kind === "list") {
    const Tag = block.ordered ? "ol" : "ul";
    return (
      <Tag start={block.ordered ? block.start : undefined} style={{ margin: 0, paddingLeft: 22, listStyle: block.ordered ? "decimal" : "disc", display: "flex", flexDirection: "column", gap: 4 }}>
        {block.items.map((item, at) => (
          <li key={at}><Words words={item} /></li>
        ))}
      </Tag>
    );
  }
  if (block.kind !== "table") return block.kind === "quote" ? <blockquote style={{ margin: 0, paddingLeft: 12, borderLeft: `2px solid ${t.hairline}`, color: t.text2 }}><Words words={block.words} /></blockquote> : <p style={{ margin: 0 }}><Words words={block.words} /></p>;
  const cell: CSSProperties = { minWidth: 72, padding: "10px 12px 10px 0", overflowWrap: "break-word", textAlign: "left", verticalAlign: "top", borderBottom: `1px solid ${t.hairline}` };
  return (
    // A column is never narrower than its longest word: where they do not all fit, the table moves sideways.
    <div style={{ overflowX: "auto", touchAction: "pan-x pan-y" }}>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr>
            {block.head.map((words, at) => (
              <th key={at} scope="col" style={{ ...cell, fontWeight: 600 }}><Words words={words} /></th>
            ))}
          </tr>
        </thead>
        <tbody>
          {block.rows.map((row, at) => (
            <tr key={at}>
              {row.map((words, i) => (
                <td key={i} style={{ ...cell, fontWeight: i === 0 ? 500 : 400, color: i > 0 && i === row.length - 1 && row.length > 2 ? t.text2 : undefined }}><Words words={words} /></td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function MarkdownText({ text }: { text: string }) {
  return markdownBlocksOf(text).map((block, at) => <Block key={at} block={block} />);
}
