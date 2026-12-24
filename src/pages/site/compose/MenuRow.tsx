/* CS-05: a row of a menu on the composer's recipe. Shared by the List's menus and the piece menu. */

import * as Menu from "@radix-ui/react-dropdown-menu";
import type { ReactNode } from "react";

import { shortcutLabel, type ShortcutId } from "@/lib/build/shortcuts";
import { space } from "@/lib/theme/space";
import { t } from "@/lib/theme/tokens";

import { menuItem } from "./refinedStyles";
import { COUNT } from "./modalRecipes";
import { useReason } from "./removePieces";

/** The line between two groups of rows. */
export const MENU_RULE = { height: 1, margin: `${space[1]}px 0`, background: t.hairline } as const;

export function MenuRow({ children, disabled, hint, onSelect, phone, reason, shortcut }: { children: ReactNode; disabled?: boolean; /** CS-09: a second line under the label. Read as the item's description, not part of its name. */ hint?: string; onSelect?: () => void; phone: boolean; reason?: string; shortcut?: ShortcutId }) {
  const why = useReason(disabled ? reason : undefined);
  return (
    <>
      <Menu.Item disabled={disabled} onSelect={onSelect} style={shortcut && !phone ? { ...menuItem(!disabled, phone), justifyContent: "space-between", gap: 12 } : menuItem(!disabled, phone)} {...(hint ? { "aria-description": hint } : null)} {...why.props}>
        {hint ? (
          <span style={{ display: "flex", flexDirection: "column" }}>
            <span>{children}</span>
            <span aria-hidden="true" style={COUNT}>{hint}</span>
          </span>
        ) : shortcut && !phone ? (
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
