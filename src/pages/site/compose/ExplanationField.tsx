/* MS-09 — the one field that edits an explanation: a frame's line under its tab here, and a box's (MS-10) with the same
   component. It is an input, so a keyboard and a screen reader reach it like any field: it takes the focus when it opens,
   Enter or leaving it keeps what was typed, Escape leaves the explanation as it was. Empty takes the explanation away. The
   limit is `MAP_LIMITS.explanation`; the caller applies the text with `setExplanation`, which refuses a longer one. */

import { useEffect, useRef, useState } from "react";

import { MAP_LIMITS } from "@/lib/build/mapLayout";
import { t } from "@/lib/theme/tokens";
import { FIGTREE, textStep } from "@/lib/theme/type";

const PLACEHOLDER = "Add an explanation";

export function ExplanationField({ value, label, onCommit, onCancel }: { value: string; label: string; onCommit: (text: string) => void; onCancel: () => void }) {
  const [text, setText] = useState(value);
  const el = useRef<HTMLInputElement | null>(null);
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
  return (
    <input
      ref={el}
      data-testid="map-explanation-field"
      aria-label={label}
      placeholder={PLACEHOLDER}
      value={text}
      maxLength={MAP_LIMITS.explanation}
      onChange={(event) => setText(event.target.value)}
      onBlur={() => finish(true)}
      onClick={(event) => event.stopPropagation()}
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
      style={{ width: "100%", boxSizing: "border-box", height: 22, padding: "0 6px", fontFamily: FIGTREE, fontSize: textStep.meta, color: t.text, background: t.window, border: `1px solid ${t.moduleBorder}`, borderRadius: 4 }}
    />
  );
}
