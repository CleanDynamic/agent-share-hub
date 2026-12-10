// The bottom sheet (UI-P19): a real dialog that rises from the bottom edge.
//
// Built on `@radix-ui/react-dialog`, so focus is trapped, Escape closes and the
// page behind is inert. The overlay is `--sheet-dim`; the sheet is `--solid`
// with a 1px `--glass-border` top edge and `--shadow-sheet`, radius 22px 22px
// 0 0, padded to clear the home indicator, at most 88dvh tall and scrolling on
// its own. A grabber (40×5, `--line`) sits centred at the top: dragging it down
// more than 80px closes the sheet. A visible Close control (an `IconButton`) is
// there for keyboard and pointer users who do not drag. The title is required —
// it is the dialog's accessible name — and may be visually hidden.
//
// NOTHING BLURS: the sheet is solid on purpose; only the header and dock blur.
//
// DENSER SINCE UI-P55: 9 between its parts, 7px 12px 17px around them, the title
// 15px; the grabber, its 80px drag and the Close control's drawn 38 are as they
// were (the IconButton renders that 38 at 31).

import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";

import { escapeClears, useWindowFocus } from "@/lib/focus/windowFocus";
import { IconButton } from "@/components/brand/IconButton";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";
import { VISUALLY_HIDDEN } from "@/components/brand/VisuallyHidden";
import { PhoneBottomSheet, type PhoneSheetHeight } from "@/components/phone/BottomSheet";

import { useIsPhone } from "./useMinWidth";

/** A downward drag of more than this many px on the grabber closes the sheet. */
export const SHEET_DRAG_CLOSE_PX = 80;

export interface BottomSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Required: the dialog's accessible name. */
  title: string;
  /** Hide the visible title (the name stays). */
  hideTitle?: boolean;
  children?: ReactNode;
  /** Phone only (prompt 17): one line under the title. */
  line?: string;
  /** Phone only: `content` (default, at most 90%), `half` (drags up to full) or `full`. */
  height?: PhoneSheetHeight;
  /** Phone only: force whether closing asks "Discard changes?". Absent: the sheet watches its fields. */
  dirty?: boolean;
  /** Phone only: a pinned footer, a status line at the left and buttons at the right. */
  footer?: { status?: ReactNode; actions?: ReactNode };
  /** Phone only: the sheet's shade; `menu` (29d) is the short list of choices with no header. */
  tone?: "card" | "notepad" | "menu";
}

/** From 768 up the sheet is the one drawn below; below it, the phone's sheet (prompt 17) with the same name, Close and behaviour. */
export function BottomSheet(props: BottomSheetProps) {
  const phone = useIsPhone();
  return phone ? <PhoneBottomSheet {...props} /> : <WideBottomSheet {...props} />;
}

function WideBottomSheet({ open, onOpenChange, title, hideTitle = false, children }: BottomSheetProps) {
  /* UI-P87, refined: the window recipe, as a side sheet: `--window`, a 1px `--window-border`, radius 12 at the top,
     `--sheet-shadow`, over `--scrim`, no blur. Everything else, the drag to close included, is the same. */
  const focus = useWindowFocus(open);
  const start = useRef<number | null>(null);
  const [drag, setDrag] = useState(0);

  const onDown = (event: PointerEvent<HTMLDivElement>) => {
    start.current = event.clientY;
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };
  const onMove = (event: PointerEvent<HTMLDivElement>) => {
    if (start.current === null) return;
    setDrag(Math.max(0, event.clientY - start.current));
  };
  const onUp = () => {
    const far = drag > SHEET_DRAG_CLOSE_PX;
    start.current = null;
    setDrag(0);
    if (far) onOpenChange(false);
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay data-motion="scrim" style={{ position: "fixed", inset: 0, background: t.scrim, zIndex: 40 }} />
        <Dialog.Content
          data-testid="bottom-sheet"
          data-motion="sheet"
          aria-describedby={undefined}
          onOpenAutoFocus={focus.onOpenAutoFocus}
          onCloseAutoFocus={focus.onCloseAutoFocus}
          onEscapeKeyDown={escapeClears}
          style={{
            position: "fixed",
            left: 0,
            right: 0,
            bottom: 0,
            zIndex: 41,
            display: "flex",
            flexDirection: "column",
            gap: 9,
            maxHeight: "88dvh",
            overflowY: "auto",
            boxSizing: "border-box",
            padding: "7px 12px calc(17px + env(safe-area-inset-bottom))",
            ...{
              borderRadius: "12px 12px 0 0",
              background: t.window,
              border: `1px solid ${t.windowBorder}`,
              borderBottom: 0,
              boxShadow: t.sheetShadow,
            },
            color: t.text,
            fontFamily: FIGTREE,
            transform: drag ? `translateY(${drag}px)` : undefined,
          }}
        >
          <div
            data-testid="sheet-grabber"
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            style={{ alignSelf: "center", padding: "4px 17px", touchAction: "none", cursor: "grab" }}
          >
            <div style={{ width: 40, height: 5, borderRadius: 3, background: t.line }} />
          </div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 9 }}>
            <Dialog.Title
              style={
                hideTitle
                  ? VISUALLY_HIDDEN
                  : { margin: 0, fontFamily: FIGTREE, fontSize: 15, fontWeight: 500, color: t.text }
              }
            >
              {title}
            </Dialog.Title>
            <Dialog.Close asChild>
              <IconButton icon={X} glyph="x" label={`Close ${title}`} size={32} style={{ marginLeft: "auto" }} />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export default BottomSheet;
