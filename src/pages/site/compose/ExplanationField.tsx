/* MS-09 — the one field that edits an explanation: a frame's line under its tab here, and a box's (MS-10) with the same
   component. It is an input, so a keyboard and a screen reader reach it like any field: it takes the focus when it opens,
   Enter or leaving it keeps what was typed, Escape leaves the explanation as it was. Empty takes the explanation away. The
   limit is `MAP_LIMITS.explanation`; the caller applies the text with `setExplanation`, which refuses a longer one.

   MS-10: the same field edits a box's title (`MAP_LIMITS.title`) and a tile's note (`MAP_LIMITS.note`), with its own limit,
   label and placeholder. Its limits display: in the last `NEAR` characters it says how many are left beside the text, and
   says it to screen readers through the field's description. Text is plain: no Markdown. */

import { useEffect, useId, useRef, useState } from "react";

import { MAP_LIMITS } from "@/lib/build/mapLayout";
import { t } from "@/lib/theme/tokens";
import { DM_MONO, FIGTREE, textStep } from "@/lib/theme/type";

/** Every string the field says. */
export const EXPLANATION_FIELD_COPY = {
  placeholder: "Add an explanation",
  left: (count: number) => (count === 1 ? "1 left" : `${count} left`),
};

/** How close to the limit the count shows. */
const NEAR = 20;

export interface ExplanationFieldProps {
  value: string;
  label: string;
  onCommit: (text: string) => void;
  onCancel: () => void;
  /** The most characters: an explanation's when not given. */
  limit?: number;
  placeholder?: string;
  testId?: string;
}

export function ExplanationField({ value, label, onCommit, onCancel, limit = MAP_LIMITS.explanation, placeholder = EXPLANATION_FIELD_COPY.placeholder, testId = "map-explanation-field" }: ExplanationFieldProps) {
  const [text, setText] = useState(value);
  const el = useRef<HTMLInputElement | null>(null);
  const countId = useId();
  // Enter and blur both commit; Escape's cancel must not be followed by a blur's commit.
  const done = useRef(false);
  useEffect(() => {
    el.current?.focus();
    el.current?.select();
  }, []);
  const finish = (commit: boolean) => {
    if (done.current) return;
    done.current = true;
    if (commit) onCommit(text.trim());
    else onCancel();
  };
  const left = limit - text.length;
  const near = left <= NEAR;
  return (
    <span style={{ position: "relative", display: "block", width: "100%" }}>
      <input
        ref={el}
        data-testid={testId}
        aria-label={label}
        aria-describedby={near ? countId : undefined}
        placeholder={placeholder}
        value={text}
        maxLength={limit}
        onChange={(event) => setText(event.target.value)}
        onBlur={() => finish(true)}
        onClick={(event) => event.stopPropagation()}
        onPointerDown={(event) => event.stopPropagation()}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            event.stopPropagation();
            finish(true);
          } else if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            finish(false);
          }
        }}
        style={{ width: "100%", boxSizing: "border-box", height: 22, padding: near ? "0 52px 0 6px" : "0 6px", fontFamily: FIGTREE, fontSize: textStep.meta, color: t.text, background: t.window, border: `1px solid ${t.moduleBorder}`, borderRadius: 4 }}
      />
      {near ? (
        <span id={countId} data-testid="map-field-left" style={{ position: "absolute", right: 6, top: 2, fontFamily: DM_MONO, fontSize: textStep.meta, lineHeight: "18px", color: left === 0 ? t.lit : t.text2, pointerEvents: "none" }}>
          {EXPLANATION_FIELD_COPY.left(left)}
        </span>
      ) : null}
    </span>
  );
}
