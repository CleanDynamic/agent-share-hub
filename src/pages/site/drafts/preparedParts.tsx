/* What the two prepared reviews share: the type, the field and the time (MC-14, RE-16). */

import type { CSSProperties } from "react";

import { fieldStyle } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { t } from "@/lib/theme/tokens";
import { FIGTREE, typeSize } from "@/lib/theme/type";

/** The type area's sizes (typeSize): 15 for what is read, 13 for labels and meta; a heading is 15 at 500. */
export const preparedText = (size: "body" | "meta" | "heading", color: string, extra: CSSProperties = {}): CSSProperties => ({
  fontFamily: FIGTREE,
  fontSize: size === "meta" ? typeSize.meta : typeSize.body,
  lineHeight: size === "meta" ? "16px" : "20px",
  fontWeight: size === "heading" ? 500 : 400,
  color,
  margin: 0,
  ...extra,
});

export function Field({ id, label, value, onChange, max, rows }: { id: string; label: string; value: string; onChange: (v: string) => void; max: number; rows?: number }) {
  const field = useInteractive<HTMLTextAreaElement & HTMLInputElement>();
  const style: CSSProperties = { ...fieldStyle(field.state), ...preparedText("body", t.text), width: "100%", padding: "6px 12px", boxSizing: "border-box" };
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      <label htmlFor={id} style={preparedText("meta", t.label)}>
        {label}
      </label>
      {rows ? (
        <textarea id={id} value={value} maxLength={max} rows={rows} onChange={(e) => onChange(e.target.value)} {...field.handlers} style={{ ...style, resize: "vertical", whiteSpace: "pre-wrap" }} />
      ) : (
        <input id={id} value={value} maxLength={max} onChange={(e) => onChange(e.target.value)} {...field.handlers} style={{ ...style, height: 32 }} />
      )}
    </div>
  );
}

export const preparedWhen = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
