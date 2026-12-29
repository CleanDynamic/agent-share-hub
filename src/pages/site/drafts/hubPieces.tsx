/* What the hub's panels and RE-08's are drawn from: the sheet at the right of Drafts, a field, and three text styles. */
import type { CSSProperties, ReactNode } from "react";

import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { useIsPhone } from "@/components/shell/useMinWidth";
import { fieldStyle } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";

export const sub: CSSProperties = { fontSize: 13, lineHeight: "18px", color: t.label };
/** A connected tool opens in its own tab: the anchor `Button` draws carries these through. */
export const NEW_TAB = { target: "_blank", rel: "noopener noreferrer" } as object;
export const label: CSSProperties = { margin: 0, fontSize: 13, fontWeight: 600, lineHeight: "18px", color: t.text };

/** The sheet each panel sits in: 560 wide on a desktop (as the picture), the whole width on a phone. */
export function HubSheet({ open, onClose, title, description, testId, children }: { open: boolean; onClose: () => void; title: string; description: string; testId: string; children: ReactNode }) {
  const phone = useIsPhone();
  return (
    <Sheet open={open} onOpenChange={(next) => (next ? undefined : onClose())}>
      <SheetContent
        side="right"
        data-testid={testId}
        style={{ width: phone ? "100%" : 560, maxWidth: "100%", padding: "20px 24px", overflowY: "auto", fontFamily: FIGTREE, color: t.text, display: "flex", flexDirection: "column", gap: 16 }}
      >
        <div style={{ paddingRight: 24 }}>
          <SheetTitle style={{ margin: 0, fontFamily: FIGTREE, fontSize: 20, fontWeight: 600, lineHeight: "24px", color: t.text }}>{title}</SheetTitle>
          <SheetDescription style={{ ...sub, marginTop: 4 }}>{description}</SheetDescription>
        </div>
        {children}
      </SheetContent>
    </Sheet>
  );
}

/** One line, or several with `rows`. 16px on a phone, so the page isn't zoomed when it is touched. */
export function Field({ id, label: name, value, onChange, max, rows, placeholder }: { id: string; label: string; value: string; onChange: (value: string) => void; max: number; rows?: number; placeholder?: string }) {
  const phone = useIsPhone();
  const field = useInteractive<HTMLTextAreaElement & HTMLInputElement>();
  const shared = { id, value, maxLength: max, placeholder, className: "placeholder:text-[color:var(--label)]", ...field.handlers };
  const style: CSSProperties = { ...fieldStyle(field.state), fontFamily: FIGTREE, fontSize: phone ? 16 : 15, lineHeight: "20px", width: "100%", padding: "8px 12px", boxSizing: "border-box" };
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <label htmlFor={id} style={label}>{name}</label>
      {rows ? (
        <textarea {...shared} rows={rows} onChange={(event) => onChange(event.target.value)} style={{ ...style, resize: "vertical" }} />
      ) : (
        <input {...shared} onChange={(event) => onChange(event.target.value)} style={{ ...style, height: phone ? 44 : 36 }} />
      )}
    </div>
  );
}
