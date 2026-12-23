/* SW-05 Part 3: "Made in this session", below a session's last step. The label is the List's quiet group label (the one between
   "Sent with it" and "Output"); each piece the session made as its output is an inner tile, unnumbered, as an output tile is drawn
   (`OutputTile` in BuildList.tsx): its kind, then its name and where it was made (AG-01: "Ticket router · v1, made in Step 3"; an
   agent this session changed is "v2, changed in Step 7"). "made in Step 3" selects that step, which scrolls it into view. Selecting the tile selects the piece; Enter opens its
   window. On the build page each has the piece menu, size `step`. Nothing here is stored: where it sits is worked out (Decision 13). */

import type { KeyboardEvent, ReactNode } from "react";

import { KIND_NAME, stepTitle, type Step } from "@/lib/build/graph";
import { PLACEMENT_COPY, builtLine, type BuiltPiece } from "@/lib/build/placement";
import { SELECT_RING } from "@/lib/theme/refinedControl";
import { t } from "@/lib/theme/tokens";
import { textStep } from "@/lib/theme/type";

import { useItemRing } from "./buildFocus";
import { TextButton } from "./composeControls";
import { Quiet } from "./refinedPieces";
import { ellipsis, text, tileStyle } from "./refinedStyles";

export interface BuiltPiecesProps {
  pieces: readonly BuiltPiece[];
  /** The session's number, for "Made in Session 2". */
  sessionNumber: number | null;
  phone: boolean;
  selectedId?: string | null;
  onSelect: (id: string) => void;
  /** Enter, or a double click: the piece's window. */
  onOpen?: (step: Step) => void;
  /** The build page's piece menu for a piece. */
  menu?: (piece: BuiltPiece, name: string) => ReactNode;
}

export function BuiltPieces({ pieces, sessionNumber, phone, selectedId, onSelect, onOpen, menu }: BuiltPiecesProps) {
  if (pieces.length === 0) return null;
  return (
    <section data-testid="built-in-session" aria-label={PLACEMENT_COPY.builtHeading} style={{ display: "flex", flexDirection: "column", gap: 8, minWidth: 0 }}>
      <div data-testid="built-label">
        <Quiet>{PLACEMENT_COPY.builtHeading}</Quiet>
      </div>
      {pieces.map((piece) => (
        <BuiltTile key={`${piece.step.id}:${piece.version ?? ""}`} piece={piece} sessionNumber={sessionNumber} phone={phone} selected={selectedId === piece.step.id} onSelect={onSelect} onOpen={onOpen} menu={menu} />
      ))}
    </section>
  );
}

/** SW-05a Part 2: the map draws the same compact tile. */
export function BuiltTile({ piece, sessionNumber, phone, selected, onSelect, onOpen, menu }: { piece: BuiltPiece; sessionNumber: number | null; phone: boolean; selected: boolean; onSelect: (id: string) => void; onOpen?: (step: Step) => void; menu?: BuiltPiecesProps["menu"] }) {
  const { step } = piece;
  const focus = useItemRing(step.id);
  const kind = KIND_NAME[step.kind];
  const line = builtLine(piece, sessionNumber);
  const title = stepTitle(step);
  const name = sessionNumber ? `${title} · ${PLACEMENT_COPY.builtIn(sessionNumber)}` : title;
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === "Enter" && onOpen) {
      event.preventDefault();
      event.stopPropagation();
      onOpen(step);
    } else if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      event.stopPropagation();
      onSelect(step.id);
    }
  };
  return (
    <div
      role="group"
      aria-label={`${kind} · ${line}: ${title}`}
      data-testid="built-tile"
      data-node-id={step.id}
      data-skel-kind="nested"
      data-skel-id={step.id}
      data-selected={selected ? "true" : undefined}
      tabIndex={0}
      {...focus.bind}
      onClick={(event) => {
        event.stopPropagation();
        onSelect(step.id);
      }}
      onDoubleClick={onOpen ? () => onOpen(step) : undefined}
      onKeyDown={onKeyDown}
      style={{ ...tileStyle, padding: 12, display: "flex", flexDirection: "column", gap: 6, outline: "none", ...focus.ring, cursor: "pointer", ...(selected ? { boxShadow: SELECT_RING } : null) }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
        <Quiet style={{ ...ellipsis, minWidth: 0, flexGrow: 1 }}>{piece.madeBy ? kind : `${kind} · ${line}`}</Quiet>
        {menu ? <span style={{ marginLeft: "auto", flexShrink: 0 }}>{menu(piece, name)}</span> : null}
      </div>
      {/* AG-01: one line, "Ticket router · v1, made in Step 2"; what follows the name selects that step. */}
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", columnGap: 6, minWidth: 0 }}>
        <span style={{ ...text(textStep.body, 500, t.text), overflowWrap: "anywhere" }}>{title}</span>
        {piece.madeBy ? (
          <>
            <Quiet>·</Quiet>
            <TextButton
              target={phone}
              underline
              aria-label={`${line}: show Step ${piece.madeBy.number}`}
              onClick={(event) => {
                event.stopPropagation();
                if (piece.madeBy) onSelect(piece.madeBy.id);
              }}
              style={{ ...text(textStep.meta, 400, t.text2), ...ellipsis, minWidth: 0 }}
            >
              {line}
            </TextButton>
          </>
        ) : null}
      </div>
    </div>
  );
}
