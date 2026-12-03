/* CS-10 Part 2: a reply's suggested edit of one step, being written. The composer's tile (`PieceTile`, the notepad layer under the key
   text), the word "Suggestion" after the kind, and the step's words as the field. What is sent keeps the step as it was in `was`, so
   the reply is drawn with its changes marked, as CS-07 draws a comment's suggestion. */

import type { CSSProperties } from "react";

import { VisuallyHidden } from "@/components/brand/VisuallyHidden";
import { PieceTile } from "@/components/social/PieceTile";
import type { PieceSnapshot } from "@/lib/social/work";
import { WORK_COPY } from "@/lib/social/work";
import { fieldStyle } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { FIGTREE } from "@/lib/theme/type";

export const SUGGEST_COPY = {
  open: (place: string) => `Suggest an edit to ${place}`,
  close: "Drop the suggestion",
  field: (place: string) => `Your edit of ${place}`,
  noChange: "Change the step's words first.",
} as const;

const AREA: CSSProperties = { boxSizing: "border-box", width: "100%", minHeight: 88, padding: "8px 12px", fontFamily: FIGTREE, lineHeight: "20px", resize: "vertical", outline: "none" };

export function SuggestionEditor({ live, badge, place, text, onText, id, phone = false }: { live: PieceSnapshot; badge: string; place: string; text: string; onText: (text: string) => void; id: string; phone?: boolean }) {
  const area = useInteractive<HTMLTextAreaElement>();
  return (
    <PieceTile
      testId="reply-suggestion-editor"
      badge={badge}
      name={place}
      snapshot={live}
      mark={WORK_COPY.suggestion}
      phone={phone}
      editor={
        <>
          <label htmlFor={id}>
            <VisuallyHidden>{SUGGEST_COPY.field(place)}</VisuallyHidden>
          </label>
          <textarea id={id} rows={4} value={text} onChange={(event) => onText(event.target.value)} {...area.handlers} style={{ ...AREA, ...fieldStyle(area.state, "area") }} />
        </>
      }
    />
  );
}
