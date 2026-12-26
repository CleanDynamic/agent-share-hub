/* RP-04: leaving the repost window with words in it. It stands over the window it asks about, at its foot, and Escape goes back to writing. */

import { useEffect, useRef } from "react";

import { Button } from "@/components/brand/Button";
import { REPOST_COPY } from "@/lib/reposts/copy";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";

export function KeepWords({ onKeep, onDiscard, onContinue }: { onKeep: () => void; onDiscard: () => void; onContinue: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    box.current?.querySelector("button")?.focus({ preventScroll: true });
  }, []);
  const { keep } = REPOST_COPY;
  return (
    <div role="alertdialog" aria-modal="true" aria-label={keep.ask} data-testid="repost-keep" style={{ position: "absolute", inset: 0, zIndex: 1, background: t.scrim, display: "flex", alignItems: "flex-end" }}>
      <div ref={box} style={{ boxSizing: "border-box", width: "100%", background: t.window, padding: "20px 20px calc(20px + env(safe-area-inset-bottom))", display: "flex", flexWrap: "wrap", gap: 8 }}>
        <p style={{ flex: "1 1 100%", margin: 0, fontFamily: FIGTREE, fontSize: 17, lineHeight: "24px", fontWeight: 600, color: t.text }}>{keep.ask}</p>
        <Button variant="primary" onClick={onKeep} style={{ minHeight: 44 }}>
          {keep.keep}
        </Button>
        <Button variant="secondary" onClick={onDiscard} style={{ minHeight: 44 }}>
          {keep.discard}
        </Button>
        <Button variant="secondary" onClick={onContinue} style={{ minHeight: 44 }}>
          {keep.go}
        </Button>
      </div>
    </div>
  );
}
