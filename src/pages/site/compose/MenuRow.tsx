/* CS-05: a row of a menu on the composer's recipe. Shared by the List's menus and the piece menu. */

import * as Menu from "@radix-ui/react-dropdown-menu";
import type { ReactNode } from "react";

import { shortcutLabel, type ShortcutId } from "@/lib/build/shortcuts";

import { menuItem } from "./refinedStyles";
import { COUNT } from "./modalRecipes";
import { useReason } from "./removePieces";

export function MenuRow({ children, disabled, onSelect, phone, reason, shortcut }: { children: ReactNode; disabled?: boolean; onSelect?: () => void; phone: boolean; reason?: string; shortcut?: ShortcutId }) {
  const why = useReason(disabled ? reason : undefined);
  return (
    <>
      <Menu.Item disabled={disabled} onSelect={onSelect} style={shortcut && !phone ? { ...menuItem(!disabled, phone), justifyContent: "space-between", gap: 12 } : menuItem(!disabled, phone)} {...why.props}>
        {shortcut && !phone ? (
          <>
            <span>{children}</span>
            <span aria-hidden="true" style={COUNT}>{shortcutLabel(shortcut)}</span>
          </>
        ) : (
          children
        )}
      </Menu.Item>
      {why.note}
    </>
  );
}
