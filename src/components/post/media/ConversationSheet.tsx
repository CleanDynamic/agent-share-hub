// ConversationSheet: a viewer's conversation on a phone (ST-02 Part 3; every viewer's since VW-01).
//
// Comment or Suggest an edit brings it up from the bottom, eased: 72% of the screen, the card surface, its top corners rounded, a
// handle. The heading is the fact ("3 comments · 1 suggestion"); the box and the rows under it scroll below a short fade.
// A swipe down on it closes it, as Escape and a tap outside it do, and focus goes back to the pill that opened it. Moving to
// another step is not possible while it is open: its swipes and keys are its own.

import * as Dialog from "@radix-ui/react-dialog";
import { useCallback, useLayoutEffect, useRef, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";

import { useKeyboardInset } from "@/components/phone/useKeyboardInset";
import { STANDARD } from "@/lib/theme/motion";
import { t } from "@/lib/theme/tokens";
import { LAYER } from "@/pages/site/compose/layers";

import { ms, noMotion } from "./viewerMotion";
import { COMMENT_BOX, STEP, VIEWER_SWIPE_CLOSE, VIEWER_TIMING } from "./viewerRecipe";

const S = STEP.sheet;
/** How `Comments` stands in the sheet. */
export const COMMENTS_SHEET = { side: S.side, topFade: S.topFade, bottom: COMMENT_BOX.foot.below } as const;
/** What keeps its own press: the rows, which scroll, and every control. */
const OWN = "[data-conversation-rows], button, a, input, textarea";

export interface ConversationSheetProps {
  title: string;
  /** The box takes focus as the sheet opens; otherwise the sheet does (Suggest an edit focuses the box itself, once it holds the step). */
  focusBox: boolean;
  onClose: () => void;
  returnTo: HTMLElement | null;
  children: ReactNode;
}

function Panel({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const box = useRef<HTMLDivElement | null>(null);
  const from = useRef<number | null>(null);
  const keyboard = useKeyboardInset();
  useLayoutEffect(() => {
    if (!noMotion()) box.current?.animate?.([{ transform: "translateY(100%)" }, { transform: "none" }], { duration: VIEWER_TIMING.panel, easing: STANDARD });
  }, []);
  const place = (by: number, eased: boolean) => {
    if (!box.current) return;
    box.current.style.transition = eased && !noMotion() ? `transform ${VIEWER_TIMING.panel}ms ${STANDARD}` : "none";
    box.current.style.transform = by > 0 ? `translateY(${by}px)` : "none";
  };
  const down = (event: ReactPointerEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest(OWN) || (event.pointerType === "mouse" && event.button !== 0)) return;
    from.current = event.clientY;
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };
  const move = (event: ReactPointerEvent) => {
    if (from.current !== null) place(event.clientY - from.current, false);
  };
  const up = (event: ReactPointerEvent) => {
    if (from.current === null) return;
    const by = event.clientY - from.current;
    from.current = null;
    if (by <= VIEWER_SWIPE_CLOSE) return place(0, true);
    place(box.current?.offsetHeight ?? 800, true);
    window.setTimeout(onClose, ms(VIEWER_TIMING.panel));
  };
  return (
    <div
      ref={box}
      data-step-sheet=""
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={() => {
        from.current = null;
        place(0, true);
      }}
      style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: `${S.height * 100}%`, boxSizing: "border-box", paddingBottom: keyboard || undefined, display: "flex", flexDirection: "column", background: t.surface, color: t.text, borderRadius: `${S.radius}px ${S.radius}px 0 0`, touchAction: "pan-y", overflow: "hidden" }}
    >
      <div style={{ flexShrink: 0, display: "flex", justifyContent: "center", padding: "8px 0 12px", touchAction: "none" }}>
        <span aria-hidden="true" style={{ width: S.handleWidth, height: S.handleHeight, borderRadius: S.handleHeight, background: t.label }} />
      </div>
      {children}
    </div>
  );
}

export function ConversationSheet({ title, focusBox, onClose, returnTo, children }: ConversationSheetProps) {
  const content = useRef<HTMLDivElement | null>(null);
  const close = useCallback(() => onClose(), [onClose]);
  return (
    <Dialog.Root open onOpenChange={(open) => (open ? undefined : close())}>
      <Dialog.Portal>
        <Dialog.Content
          ref={content}
          aria-describedby={undefined}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            const at = focusBox ? content.current?.querySelector<HTMLElement>("textarea, [data-testid='comments-sign-in']") : null;
            (at ?? content.current)?.focus({ preventScroll: true });
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            returnTo?.focus({ preventScroll: true });
          }}
          // Up, Down and a swipe are the sheet's: the track behind it is a React ancestor and would hear them.
          onKeyDown={(event) => event.stopPropagation()}
          onPointerDown={(event) => event.stopPropagation()}
          onPointerMove={(event) => event.stopPropagation()}
          onPointerUp={(event) => event.stopPropagation()}
          onClick={(event) => {
            if (event.target === event.currentTarget) close();
          }}
          style={{ position: "fixed", inset: 0, zIndex: LAYER.promptWindow, outline: "none" }}
        >
          <Dialog.Title style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clipPath: "inset(50%)", margin: 0 }}>{title}</Dialog.Title>
          <Panel onClose={close}>{children}</Panel>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
