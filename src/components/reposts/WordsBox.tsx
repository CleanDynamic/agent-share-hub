/* RP-04: where the words of a repost are written: no fill, no edge and no ring, growing with what is in it. It completes references as every
   other box does (a step of the build first, then builds and people). */

import { useLayoutEffect, useRef, type Ref } from "react";

import { useReferenceField } from "@/components/references/useReferenceField";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";

export interface WordsBoxProps {
  value: string;
  onChange: (words: string) => void;
  label: string;
  /** What it says while it is empty, where that isn't its name. */
  placeholder?: string;
  /** The build whose steps a reference names first. */
  buildSlug: string | null;
  phone: boolean;
  boxRef?: Ref<HTMLTextAreaElement>;
}

/** Taller than this it scrolls inside, so the thing under it stays in sight. */
const TALLEST = { phone: 176, desktop: 220 };

export function WordsBox({ value, onChange, label, placeholder = label, buildSlug, phone, boxRef }: WordsBoxProps) {
  const own = useRef<HTMLTextAreaElement | null>(null);
  const reference = useReferenceField({ value, onChange, buildSlug });
  const tallest = phone ? TALLEST.phone : TALLEST.desktop;
  useLayoutEffect(() => {
    const box = own.current;
    if (!box) return;
    box.style.height = "0px";
    const wants = Math.max(40, box.scrollHeight);
    box.style.height = `${Math.min(tallest, wants)}px`;
    box.style.overflowY = wants > tallest ? "auto" : "hidden";
  }, [value, tallest]);
  return (
    <div style={{ position: "relative", minWidth: 0 }}>
      <textarea
        data-testid="repost-words"
        data-repost-words=""
        ref={(box) => {
          own.current = box;
          if (typeof boxRef === "function") boxRef(box);
          else if (boxRef) boxRef.current = box;
        }}
        rows={1}
        aria-label={label}
        placeholder={placeholder}
        {...reference.field}
        onBlur={reference.close}
        style={{ display: "block", boxSizing: "border-box", width: "100%", height: 40, minHeight: 40, padding: "8px 0", border: 0, outline: "none", boxShadow: "none", resize: "none", background: "transparent", color: t.text, fontFamily: FIGTREE, fontSize: 17, lineHeight: "24px" }}
      />
      {reference.list}
    </div>
  );
}
