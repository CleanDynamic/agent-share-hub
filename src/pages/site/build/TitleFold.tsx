/* BP-01 — the title block folds, as the post group does.

   One component for both views. It draws the title (the caller's h1 style) with a chevron button after it, and
   the rest of the title block (summary, outcome, credit, rebuild note, byline) as its body. It opens with the
   page at every width; a fold lasts for this visit only, nothing is stored. Folded, the title stays on one line, cut
   with an ellipsis, and the body waits; the actions beside or under it stay in view, as they are not part of the body.

   The chevron is 32 on desktop and 44 on a phone, ghost, `chevd` when open and `chev` when folded, with
   `aria-expanded` and `aria-controls`. Enter and Space fold it, as it is a button. */

import { useId, useState, type CSSProperties, type ReactNode } from "react";

import { Glyph } from "@/components/brand/Glyph";
import { size } from "@/lib/theme/space";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { t } from "@/lib/theme/tokens";

export const TITLE_FOLD_COPY = { fold: "Fold the title", open: "Open the title" } as const;

const ONE_LINE: CSSProperties = { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" };

export interface TitleFoldProps {
  title: string;
  /** The h1's own look: desktop's `WORK_TITLE`, a phone's 26 Sentient. */
  titleStyle: CSSProperties;
  phone: boolean;
  /** Everything that waits behind the title when it is folded. */
  children: ReactNode;
  /** The gap between the title and the body, and inside the body. */
  gap?: number;
}

export function TitleFold({ title, titleStyle, phone, children, gap = 4 }: TitleFoldProps) {
  const [folded, setFolded] = useState(false);
  const bodyId = useId();
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  const box = phone ? size.touch : size.control;
  return (
    <>
      <div data-testid="build-title-row" style={{ display: "flex", alignItems: "flex-start", columnGap: phone ? 0 : 8, minWidth: 0 }}>
        <h1 style={{ ...titleStyle, flex: "1 1 auto", minWidth: 0, ...(folded ? ONE_LINE : { overflowWrap: "anywhere" }) }} title={folded ? title : undefined}>
          {title}
        </h1>
        <button
          type="button"
          data-testid="title-fold"
          aria-expanded={!folded}
          aria-controls={bodyId}
          aria-label={folded ? TITLE_FOLD_COPY.open : TITLE_FOLD_COPY.fold}
          onClick={() => setFolded((was) => !was)}
          {...handlers}
          style={{
            flexShrink: 0,
            width: box,
            height: box,
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            margin: 0,
            padding: 0,
            border: 0,
            borderRadius: 6,
            background: state.hovered ? t.module : "transparent",
            color: t.text2,
            cursor: "pointer",
            ...ring(state.focusVisible),
          }}
        >
          <Glyph name={folded ? "chev" : "chevd"} size={size.icon} />
        </button>
      </div>
      <div id={bodyId} data-testid="build-title-body" hidden={folded} style={{ display: folded ? "none" : "flex", flexDirection: "column", gap, minWidth: 0 }}>
        {children}
      </div>
    </>
  );
}

export default TitleFold;
