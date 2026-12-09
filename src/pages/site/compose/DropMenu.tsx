/* SW-05a Part 1: the menu a tile let go on a step opens. The List had no drop menu, so this one is built from the site's menu recipe
   (`MenuContent`, `MenuRow` on `menuItem`) and anchored to the step the tile was let go on: the tile itself settles back to where
   it was while the menu is open, so Escape leaves it there. Enter or a click picks a choice; the first takes the focus. */

import * as Menu from "@radix-ui/react-dropdown-menu";
import { useLayoutEffect, useRef, useState } from "react";

import { DROP_MENU_COPY, type DropChoice } from "@/lib/build/dropChoices";

import { MenuContent } from "./ComposeMenu";
import { MenuRow } from "./MenuRow";
import { menuSurface } from "./refinedStyles";

const cssEscape = (value: string) => (typeof CSS !== "undefined" && CSS.escape ? CSS.escape(value) : value.replace(/["\\]/g, "\\$&"));

/** The menu opens over the step, just under its first line, not below a tall tile. */
const ANCHOR_HEIGHT = 40;

export interface DropMenuProps {
  /** The tile's name, for the menu's label. */
  name: string;
  /** The step it was let go on: its number, and its element's id in the List (`data-skel-id`). */
  stepNumber: string;
  anchorId: string;
  /** The tile that was let go: the focus goes back to its handle when the menu closes. */
  heldId: string;
  /** The session's number, for "Add to Session 2 setup". */
  sessionNumber: number | null;
  choices: readonly DropChoice[];
  phone: boolean;
  onChoose: (choice: DropChoice) => void;
  /** Escape, or a click away: nothing is written. */
  onCancel: () => void;
}

export function DropMenu({ name, stepNumber, anchorId, heldId, sessionNumber, choices, phone, onChoose, onCancel }: DropMenuProps) {
  const [at, setAt] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const chosen = useRef(false);
  const content = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = document.querySelector(`[data-skel-id="${cssEscape(anchorId)}"]`);
    const box = el?.getBoundingClientRect();
    setAt(box ? { x: box.left, y: box.top, w: box.width, h: box.height } : { x: window.innerWidth / 2, y: window.innerHeight / 3, w: 0, h: 0 });
  }, [anchorId]);
  if (!at) return null;
  const label = (choice: DropChoice) => (choice === "send" ? DROP_MENU_COPY.sendWith(stepNumber) : choice === "setup" ? DROP_MENU_COPY.addToSetup(sessionNumber ?? 0) : DROP_MENU_COPY.ownStep);
  return (
    <Menu.Root
      open
      modal={false}
      onOpenChange={(open) => {
        if (!open && !chosen.current) onCancel();
      }}
    >
      <Menu.Trigger asChild>
        <span aria-hidden="true" data-testid="drop-menu-anchor" style={{ position: "fixed", left: at.x, top: at.y, width: at.w, height: Math.min(at.h, ANCHOR_HEIGHT), pointerEvents: "none" }} />
      </Menu.Trigger>
      <Menu.Portal>
        <MenuContent data-testid="drop-menu" aria-label={DROP_MENU_COPY.label(name)} align="start" side="bottom" sideOffset={4}
          style={menuSurface()}
          ref={content}
          onFocusOutside={(event) => {
            // The drag gives the focus back to the tile's handle as it ends; the menu takes it back rather than closing.
            const target = event.target as HTMLElement | null;
            if (!target?.closest(`[data-skel-id="${cssEscape(heldId)}"]`)) return;
            event.preventDefault();
            window.requestAnimationFrame(() => content.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus());
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            document.querySelector<HTMLElement>(`[data-skel-id="${cssEscape(heldId)}"] [data-testid$="drag-handle"]`)?.focus();
          }}
        >
          {choices
            .filter((choice) => choice !== "setup" || sessionNumber !== null)
            .map((choice) => (
              <MenuRow
                key={choice}
                phone={phone}
                onSelect={() => {
                  chosen.current = true;
                  onChoose(choice);
                }}
              >
                {label(choice)}
              </MenuRow>
            ))}
        </MenuContent>
      </Menu.Portal>
    </Menu.Root>
  );
}
