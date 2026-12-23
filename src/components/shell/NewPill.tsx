/* "3 new since you looked": Home's pill, and (CN-09 H30) the comments that arrived while the reader was writing. */

import { Glyph } from "@/components/brand/Glyph";
import { useIsPhone } from "@/components/shell/useMinWidth";
import { ring, touchArea } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { r } from "@/lib/theme/radius";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";

/** "3 new since you looked": centred, small, Inverse fill with an up arrow. Choosing it adds the items at the top in place. */
export function NewPill({ count, onShow }: { count: number; onShow: () => void }) {
  const phone = useIsPhone();
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  if (count <= 0) return null;
  return (
    <div style={{ display: "flex", justifyContent: "center", padding: "12px 16px 0" }}>
      <button
        type="button"
        data-testid="home-new-pill"
        onClick={onShow}
        {...handlers}
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 6,
          height: 32,
          ...touchArea(phone),
          padding: "0 12px 0 8px",
          backgroundColor: t.inverse,
          border: 0,
          borderRadius: r.full,
          fontFamily: FIGTREE,
          fontSize: 13,
          fontWeight: 500,
          lineHeight: "normal",
          color: t.onInverse,
          cursor: "pointer",
          ...ring(state.focusVisible),
        }}
      >
        <Glyph name="up" size={16} />
        {`${count} new since you looked`}
      </button>
    </div>
  );
}
