/* The small controls the comments section is made of (RC-P17): the secondary treatment, the one text field, a tertiary text action and
   a tertiary icon action. Moved out of `Comments.tsx` unchanged, so CS-07's work boxes (`CommentWork.tsx`) draw the same ones. */

import { forwardRef, type ButtonHTMLAttributes, type CSSProperties, type ReactNode } from "react";

import { useReferenceField } from "@/components/references/useReferenceField";
import { buttonStyle, fieldStyle } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { r } from "@/lib/theme/radius";
import { useIsPhone } from "@/components/shell/useMinWidth";
import { SPACE_COMPACT as SPACE } from "@/lib/theme/space";
import { body, label as labelType } from "@/lib/theme/type";
import { COMMENT_MAX } from "@/lib/social";

/** The secondary treatment: transparent, a --line border (STATES.md row 2). */
/* UI-P59 (density): a control drawn 44 tall is 36 through the table, and keeps 44 on a phone, the touch target. */
export const target = (phone: boolean) => (phone ? 44 : 36);
export const secondary = (phone: boolean): CSSProperties => ({ background: "transparent", borderRadius: r.control, minHeight: target(phone) });

interface TextBoxProps {
  boxRef?: React.MutableRefObject<HTMLTextAreaElement | null>;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  rows?: number;
  maxLength?: number;
}

const boxStyle = (state: Parameters<typeof fieldStyle>[0], phone: boolean): CSSProperties => ({
  ...fieldStyle(state),
  ...body,
  flex: 1,
  minWidth: 0,
  width: "100%",
  minHeight: target(phone),
  padding: "7px 9px",
  resize: "vertical",
});

/** The one text field treatment: --recess, --line, --r-control, 16px text. */
export function TextBox({ boxRef, label, value, onChange, placeholder, rows = 2, maxLength = COMMENT_MAX }: TextBoxProps) {
  const { state, handlers } = useInteractive<HTMLTextAreaElement>();
  const phone = useIsPhone();
  return (
    <textarea
      ref={boxRef}
      aria-label={label}
      placeholder={placeholder}
      value={value}
      maxLength={maxLength}
      rows={rows}
      onChange={(event) => onChange(event.target.value)}
      {...handlers}
      style={boxStyle(state, phone)}
    />
  );
}

/** CN-04: the same box, completing references: a comment's own words. This build's steps come first. */
export function ReferenceBox({ boxRef, label, value, onChange, placeholder, rows = 2, maxLength = COMMENT_MAX, buildSlug }: TextBoxProps & { buildSlug: string | null }) {
  const { field, close, list } = useReferenceField({ value, onChange, buildSlug, maxLength });
  const { state, handlers } = useInteractive<HTMLTextAreaElement>({ onBlur: close });
  const phone = useIsPhone();
  return (
    <div style={{ position: "relative", flex: 1, minWidth: 0 }}>
      <textarea ref={boxRef} aria-label={label} placeholder={placeholder} rows={rows} {...field} {...handlers} style={{ ...boxStyle(state, phone), display: "block" }} />
      {list}
    </div>
  );
}

/** The same as the text action below, for what opens a menu: the menu gives it its press. */
export const TextTrigger = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { phone: boolean }>(function TextTrigger({ phone, style, ...rest }, ref) {
  const { state, handlers } = useInteractive<HTMLButtonElement>(rest);
  return <button ref={ref} type="button" {...rest} {...handlers} style={{ ...buttonStyle("ghost", state), ...labelType, minHeight: target(phone), padding: `0 ${SPACE.xs}px`, ...style }} />;
});

/** A tertiary text action on a comment: --text2, no fill, 36 tall (44 on a phone). */
export function TextAction({ label, onPress, phone, disabled = false, testId }: { label: string; onPress: () => void; phone: boolean; disabled?: boolean; testId?: string }) {
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  return (
    <button
      type="button"
      onClick={onPress}
      disabled={disabled}
      data-testid={testId}
      {...handlers}
      style={{
        ...buttonStyle("ghost", state),
        ...labelType,
        minHeight: target(phone),
        padding: `0 ${SPACE.xs}px`,
      }}
    >
      {label}
    </button>
  );
}

/** A tertiary icon-only action, 36 by 36 (44 by 44 on a phone). */
export function IconAction({ label, onPress, phone, children, testId }: { label: string; onPress: () => void; phone: boolean; children: ReactNode; testId?: string }) {
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onPress}
      data-testid={testId}
      {...handlers}
      style={{
        ...buttonStyle("ghost", state),
        minWidth: target(phone),
        minHeight: target(phone),
        padding: 0,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {children}
    </button>
  );
}
