// SessionBar: the bar over a session, which stays (RP-07 Part 1): Close; which session this is; which step is being read, which lists the
// steps; Previous session and Next session.

import * as Dialog from "@radix-ui/react-dialog";
import { useState, type ButtonHTMLAttributes, type CSSProperties, type Ref } from "react";

import { MobileIcon } from "@/components/brand/MobileIcon";
import type { MobileIconName } from "@/components/brand/mobileIcons";
import { useResolvedTheme } from "@/contexts/ThemeContext";
import type { ReadSession } from "@/lib/build/readSession";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import type { ThemeKey } from "@/lib/theme/resolve";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";

import { SessionSteps } from "./SessionSteps";
import { SESSION_VIEWER_COPY } from "./sessionViewerCopy";

/** The bar's height, and each button's side. */
const BAR = 56;
const SIDE = 44;

/** By day a control is the colour of the page it stands on here, so what stands on the page itself is on a tile's ground. */
export const onPage = (theme: ThemeKey): CSSProperties => (theme === "noon" ? { ["--control" as string]: t.module } : {});

export function BarIcon({ label, icon, size = 20, shown = true, ref, ...rest }: { label: string; icon: MobileIconName; size?: number; /** At the end there is nowhere to go: its place is kept. */ shown?: boolean; ref?: Ref<HTMLButtonElement> } & ButtonHTMLAttributes<HTMLButtonElement>) {
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      title={label}
      {...rest}
      {...handlers}
      style={{ appearance: "none", border: 0, margin: 0, padding: 0, width: SIDE, height: SIDE, flex: "none", borderRadius: 8, background: state.hovered ? t.control : "transparent", color: t.text, display: "inline-flex", alignItems: "center", justifyContent: "center", cursor: "pointer", visibility: shown ? undefined : "hidden", ...ring(state.focusVisible) }}
    >
      <MobileIcon name={icon} size={size} />
    </button>
  );
}

export interface SessionBarProps {
  session: ReadSession;
  /** The step being read, by its place in the session. */
  at: number;
  phone: boolean;
  onPrevious: (() => void) | null;
  onNext: (() => void) | null;
  onStep: (id: string) => void;
}

export function SessionBar({ session, at, phone, onPrevious, onNext, onStep }: SessionBarProps) {
  const [listed, setListed] = useState(false);
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  const theme = useResolvedTheme();
  const now = session.steps[at] ?? session.steps[0];
  return (
    <div data-testid="session-bar" style={{ flex: "none", position: "relative", zIndex: 2, display: "flex", alignItems: "center", gap: 8, minHeight: BAR, padding: phone ? "0 8px" : "0 20px", background: t.bg, ...onPage(theme) }}>
      <Dialog.Close asChild>
        <BarIcon label={SESSION_VIEWER_COPY.close} icon="close" size={22} />
      </Dialog.Close>
      <div style={{ flex: "1 1 0", minWidth: 0, display: "flex", flexDirection: "column", gap: 2, alignItems: phone ? "flex-start" : "center" }}>
        <p aria-live="polite" style={{ margin: 0, fontFamily: FIGTREE, fontSize: 15, lineHeight: "20px", fontWeight: 600, color: t.text }}>
          {SESSION_VIEWER_COPY.place(session.number, session.of)}
        </p>
        <SessionSteps steps={session.steps} current={now?.step.id ?? null} phone={phone} open={listed} onOpenChange={setListed} onChoose={onStep}>
          <button
            type="button"
            data-testid="session-reading"
            data-hit=""
            {...handlers}
            style={{ appearance: "none", border: 0, margin: 0, padding: 0, background: "transparent", display: "inline-flex", alignItems: "center", gap: 4, fontFamily: FIGTREE, fontSize: 13, lineHeight: "18px", fontVariantNumeric: "tabular-nums", color: state.hovered || listed ? t.text : t.label, borderRadius: 4, cursor: "pointer", ...ring(state.focusVisible) }}
          >
            {now ? SESSION_VIEWER_COPY.step(now.step.number, at + 1, session.steps.length) : null}
            <MobileIcon name="chev" size={14} />
          </button>
        </SessionSteps>
      </div>
      <BarIcon data-testid="session-previous" label={SESSION_VIEWER_COPY.previous} icon="back" shown={onPrevious !== null} onClick={() => onPrevious?.()} />
      <BarIcon data-testid="session-next" label={SESSION_VIEWER_COPY.next} icon="chevr" shown={onNext !== null} onClick={() => onNext?.()} />
    </div>
  );
}
