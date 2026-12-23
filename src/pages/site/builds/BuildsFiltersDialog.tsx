/* BF-06 (A1), CL-08: the one Filters window, the same in Table, Maps and Classification. Pure: it frames what it is given.

   The step windows' recipe (WD-01): 440 wide, its top edge pinned, the header with its three lines, the body that scrolls and
   the footer. Escape and the close square close it, and focus goes back to the button that opened it. It opens over the page
   and under the small windows it opens itself (name or delete a filter set). A phone draws a sheet (`BuildsFiltersPhone`). */

import * as Dialog from "@radix-ui/react-dialog";
import { type ReactNode } from "react";

import { VISUALLY_HIDDEN } from "@/components/brand/VisuallyHidden";
import { useWindowFocus } from "@/lib/focus/windowFocus";
import { MODAL_WIDTH, TITLE, WINDOW_COPY, WindowHeader, bodyStyle, scrimAt, windowPlacement } from "@/pages/site/compose/modalRecipes";

/** Under `SetDialogs`, which draw at the same layer and later. */
const FILTERS_LAYER = 41;

export interface BuildsFiltersDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** "Builds · 120". */
  eyebrow: string;
  /** "6 on" and Clear all. */
  place: ReactNode;
  footer: ReactNode;
  children: ReactNode;
  /** BF-08: called each time the window opens. */
  onOpen?: () => void;
}

export function BuildsFiltersDialog({ open, onOpenChange, eyebrow, place, footer, children, onOpen }: BuildsFiltersDialogProps) {
  const focus = useWindowFocus(open, undefined, onOpen);
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay data-motion="scrim" style={scrimAt(FILTERS_LAYER)} />
        <Dialog.Content data-testid="builds-filters-dialog" onOpenAutoFocus={focus.onOpenAutoFocus} onCloseAutoFocus={focus.onCloseAutoFocus} style={windowPlacement(MODAL_WIDTH.standard, FILTERS_LAYER)}>
          <WindowHeader phone={false} eyebrow={eyebrow} title={<Dialog.Title style={TITLE}>Filters</Dialog.Title>} place={place} onClose={() => onOpenChange(false)} closeLabel={WINDOW_COPY.close} />
          <Dialog.Description style={VISUALLY_HIDDEN}>Choose which builds are shown.</Dialog.Description>
          <div style={{ ...bodyStyle(false), padding: 0, display: "block" }}>{children}</div>
          {footer}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
