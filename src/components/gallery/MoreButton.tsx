import { forwardRef, type ButtonHTMLAttributes } from "react";

import { MobileIcon } from "@/components/brand/MobileIcon";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { t } from "@/lib/theme/tokens";

interface MoreButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "style" | "children" | "onClick"> {
  /** Absent where a menu opens it (RP-01): the menu's trigger passes its own handlers. */
  onPress?: () => void;
  box?: number;
  hit?: number;
}

/** The feed's More: three dots at 18 in Text 3, in a 32 hit area at the right edge (the 44 target is its row's height). */
export const MoreButton = forwardRef<HTMLButtonElement, MoreButtonProps>(function MoreButton({ onPress, box = 32, hit = 44, onPointerDown, onFocus, onBlur, ...rest }, ref) {
  const { state, handlers } = useInteractive<HTMLButtonElement>({ onPointerDown, onFocus, onBlur });
  return (
    <button
      ref={ref}
      type="button"
      aria-label="More"
      data-testid="feed-more"
      {...rest}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onPress?.();
      }}
      {...handlers}
      style={{ flex: "none", position: "relative", width: box, height: box, margin: box === 32 ? "-6px -8px -6px 0" : `${-Math.max(0, box - 20) / 2}px 0`, padding: 0, border: 0, borderRadius: 999, background: "transparent", color: t.label, display: "inline-flex", alignItems: "center", justifyContent: "center", cursor: "pointer", ...ring(state.focusVisible) }}
    >
      <MobileIcon name="more" size={18} />
      {/* Touch: the hit area reaches 44 by 44 (32 on desktop) without moving the dots. */}
      <span aria-hidden="true" style={{ position: "absolute", inset: -(hit - box) / 2 }} />
    </button>
  );
});
