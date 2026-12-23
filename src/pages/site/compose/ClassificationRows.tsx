/* CL-07: the rows of the classification window, drawn once for the builder (`SandboxCard`) and the reader
   (`ClassificationWindow`): a section headed by its fact, and a fact row (key 128, value 15, a 16 chevron where it opens, a
   hairline above) with where the value came from as a small mark under it. Everything is a recipe of `modalRecipes.tsx`. */

import { useId, type CSSProperties, type ReactNode } from "react";

import { Glyph } from "@/components/brand/Glyph";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { r } from "@/lib/theme/radius";
import { size, space } from "@/lib/theme/space";
import { t } from "@/lib/theme/tokens";
import { textStep } from "@/lib/theme/type";

import { FACT_KEY, HINT, LABEL, SECTION_TITLE, Tag, useModalInset } from "./modalRecipes";
import { text } from "./refinedStyles";

/* CL-09: the words and the rows are `reader.ts`, which the build page reads without this file's window recipes. */
export { CLASSIFICATION_COPY, costDate, costWords, NOTICE_ROWS, REBUILD_ROWS, rowLabel, rowWords, USING_ROWS } from "@/lib/classify/reader";

/** A text link's own padding is 4: a row of them pulled out by it, so the words line up with the text above. */
export const FLUSH: CSSProperties = { display: "flex", flexWrap: "wrap", alignItems: "center", gap: space[2], margin: `0 -${space[1]}px` };

/* ── the section ── */

export function WindowSection({ title, fact, action, first = false, testId, children }: { title: string; fact?: string; action?: ReactNode; first?: boolean; testId?: string; children: ReactNode }) {
  const pad = useModalInset();
  const id = useId();
  return (
    <section aria-labelledby={id} data-testid={testId} style={{ padding: `${first ? space[6] : space[8]}px ${pad}px 0`, display: "flex", flexDirection: "column", gap: space[3], minWidth: 0 }}>
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: space[3], minWidth: 0 }}>
        <h3 id={id} data-section-head="" style={SECTION_TITLE}>
          {title}
          {fact ? <span style={{ ...HINT, marginLeft: space[1] }}>{`· ${fact}`}</span> : null}
        </h3>
        {action ? <div style={{ ...FLUSH, flexShrink: 0 }}>{action}</div> : null}
      </div>
      {children}
    </section>
  );
}

/* ── the row ── */

export interface AnswerRowProps {
  label: string;
  words: string;
  /** Drawn in `--label`: a state, not an answer. */
  quiet?: boolean;
  /** Where the value came from: "From 22 steps", "Corrected", "Suggested". */
  mark?: string | null;
  /** Lines under the value, 13 `--label`. */
  lines?: readonly string[];
  /** The section's head is the row's name already: the key is not drawn, only said. */
  headed?: boolean;
  phone: boolean;
  open?: boolean;
  /** Absent: the row opens nothing and has no chevron. */
  onOpen?: () => void;
  testId?: string;
  /** What the row holds while open. */
  children?: ReactNode;
}

/** `--hairline` is the window's own shade in Dusk, so the rule takes the control's edge, which shows in both themes. */
const RULE: CSSProperties = { borderTop: `1px solid ${t.controlBorder}`, minWidth: 0 };

export function AnswerRow({ label, words, quiet = false, mark, lines = [], headed = false, phone, open = false, onOpen, testId, children }: AnswerRowProps) {
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  const uid = useId();
  const body = (
    <>
      {headed ? null : <span style={{ ...LABEL, lineHeight: "22px" }}>{label}</span>}
      <span style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: space[1], minWidth: 0 }}>
        <span data-testid={testId ? `${testId}-value` : undefined} style={{ ...text(textStep.body, 400, quiet ? t.label : t.text), lineHeight: "22px", overflowWrap: "anywhere" }}>
          {words}
        </span>
        {mark ? <Tag testId={testId ? `${testId}-mark` : undefined}>{mark}</Tag> : null}
        {lines.map((line) => (
          <span key={line} style={{ ...HINT, lineHeight: "20px" }}>
            {line}
          </span>
        ))}
      </span>
    </>
  );
  const grid: CSSProperties = { display: "grid", gridTemplateColumns: `${headed ? "" : `${FACT_KEY}px `}minmax(0, 1fr)${onOpen ? ` ${size.icon}px` : ""}`, columnGap: space[3], alignItems: "start", width: "100%", padding: `${space[3]}px 0`, boxSizing: "border-box", textAlign: "left", minHeight: phone && onOpen ? size.touch : undefined };
  return (
    <div data-testid={testId} style={RULE}>
      {onOpen ? (
        <button type="button" aria-expanded={open} aria-controls={open ? `${uid}-open` : undefined} aria-label={`${label}: ${words}${mark ? `. ${mark}` : ""}`} onClick={onOpen} {...handlers} style={{ ...grid, appearance: "none", border: 0, background: "none", cursor: "pointer", borderRadius: r.control, ...ring(state.focusVisible) }}>
          {body}
          <span aria-hidden="true" style={{ display: "inline-flex", height: 22, alignItems: "center", color: state.hovered ? t.text : t.label }}>
            <Glyph name={open ? "chevd" : "chev"} size={size.icon} />
          </span>
        </button>
      ) : (
        <div style={grid}>{body}</div>
      )}
      {open ? (
        <div id={`${uid}-open`} role="group" aria-label={label} style={{ display: "flex", flexDirection: "column", gap: space[3], padding: `0 0 ${space[4]}px`, minWidth: 0 }}>
          {children}
        </div>
      ) : null}
    </div>
  );
}

