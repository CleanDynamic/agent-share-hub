/* CL-07: the rows of the classification window, drawn once for the builder (`SandboxCard`) and the reader
   (`ClassificationWindow`): a section headed by its fact, and a fact row (key 128, value 15, a 16 chevron where it opens, a
   hairline above) with where the value came from as a small mark under it. Everything is a recipe of `modalRecipes.tsx`. */

import { useId, type CSSProperties, type ReactNode } from "react";

import { Glyph } from "@/components/brand/Glyph";
import { answerOf, answerWords, approvalLabels, type Answer } from "@/lib/classify/answers";
import { LIST_LABEL, type List } from "@/lib/classify/taxonomy";
import type { Classification, CostEstimate } from "@/lib/classify/types";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { r } from "@/lib/theme/radius";
import { size, space } from "@/lib/theme/space";
import { t } from "@/lib/theme/tokens";
import { textStep } from "@/lib/theme/type";

import { FACT_KEY, HINT, LABEL, SECTION_TITLE, Tag, useModalInset } from "./modalRecipes";
import { text } from "./refinedStyles";

export const CLASSIFICATION_COPY = {
  eyebrow: (posted: boolean) => `Classification · ${posted ? "Build" : "Draft"}`,
  about: "About it",
  madeWith: "Made with",
  using: "Using it",
  rebuild: "To rebuild",
  notices: "Notices",
  results: "Results",
  approval: "Without approval",
  cost: "Cost",
  information: "Information",
  content: "Content",
  tools: "Tools",
  notAssessed: "OpenBuilds has not assessed it.",
  corrected: "Corrected",
  suggested: "Suggested",
  from: (n: number) => `From ${n} ${n === 1 ? "step" : "steps"}`,
} as const;

/** What a list is called in the window, where its section already says part of it. */
const ROW_LABEL: Partial<Record<List, string>> = { autonomy: CLASSIFICATION_COPY.approval, stack: CLASSIFICATION_COPY.tools, "content-notices": CLASSIFICATION_COPY.content, built: "Result", field: "Subject", cost: CLASSIFICATION_COPY.cost };
export const rowLabel = (list: List): string => ROW_LABEL[list] ?? LIST_LABEL[list];

/** The rows of each section that is always there, in the window's order. */
export const USING_ROWS: readonly List[] = ["ai-making", "ai-when-used", "autonomy", "review"];
export const REBUILD_ROWS: readonly List[] = ["code-changes", "setup", "payment", "cost"];
export const NOTICE_ROWS: readonly List[] = ["sensitive-use", "information", "content-notices"];

/** The words of a row: its answer, or its state, or "Not recorded". */
export function rowWords(c: Classification, list: List): { words: string; quiet: boolean; answer: Answer } {
  const answer = answerOf(c, list);
  const labels = list === "autonomy" ? approvalLabels(c) : answer.labels;
  return labels.length > 0 ? { words: list === "autonomy" ? labels.join(" · ") : labels.join(", "), quiet: false, answer } : { words: answerWords({ ...answer, labels: [] }), quiet: true, answer };
}

/* ── cost ── */

const STAGE_WORDS = { rebuild: "to rebuild", run: "to run", use: "to use" } as const;
const UNIT_WORDS = { per_month: "a month", per_run: "each run", per_1m_tokens: "for 1M tokens", one_off: "" } as const;

const money = (amount: number, currency: string): string => {
  try {
    return new Intl.NumberFormat("en-GB", { style: "currency", currency, minimumFractionDigits: Number.isInteger(amount) ? 0 : 2 }).format(amount);
  } catch {
    return `${amount} ${currency}`;
  }
};

/** "About £18.40 to rebuild", "About £10 to £50 a month to run". */
export function costWords(cost: CostEstimate): string {
  const amount = typeof cost.amount === "number" ? money(cost.amount, cost.currency) : `${money(cost.amount.min, cost.currency)} to ${money(cost.amount.max, cost.currency)}`;
  return ["About", amount, UNIT_WORDS[cost.unit], STAGE_WORDS[cost.stage]].filter(Boolean).join(" ");
}

/** "16 Dec 2026", in UTC; empty for a date that is missing or unreadable. */
export function costDate(cost: CostEstimate): string {
  const at = new Date(cost.checked);
  return cost.checked && !Number.isNaN(at.getTime()) ? at.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "";
}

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

