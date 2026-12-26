// SessionSteps: the steps of the session being read, listed under the bar (RP-07 Part 2). A press on "Step 4 · 1 of 3" opens it, the
// current step marked; a choice goes to the step. Over 20 steps it has a search box. Escape closes the list, and not the session under it.

import * as Popover from "@radix-ui/react-popover";
import { useRef, useState, type KeyboardEvent, type ReactElement } from "react";

import { findSteps } from "@/lib/build/readSession";
import type { ReaderStep } from "@/lib/build/readerSteps";
import { useBackCloses } from "@/lib/routing/backLayers";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";
import { FieldInput } from "@/pages/site/compose/modalRecipes";
import { NumberBadge } from "@/pages/site/compose/tileRecipes";

import { SESSION_VIEWER_COPY, stepName } from "./sessionViewerCopy";

/** More steps than this, and the list can be searched. */
export const SEARCH_OVER = 20;
const WIDTH = 420;
const EDGE = 8;

function Row({ number, title, current, onPress }: { number: string; title: string; current: boolean; onPress: () => void }) {
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  return (
    <button
      type="button"
      data-step-row=""
      aria-label={stepName(number, title)}
      aria-current={current ? "step" : undefined}
      onClick={onPress}
      {...handlers}
      style={{ appearance: "none", border: 0, margin: 0, width: "100%", minHeight: 48, boxSizing: "border-box", display: "flex", alignItems: "center", gap: 12, padding: "4px 10px", borderRadius: 8, background: current || state.hovered ? t.control : "transparent", color: t.text, textAlign: "left", cursor: "pointer", fontFamily: FIGTREE, fontSize: 15, lineHeight: "20px", ...ring(state.focusVisible) }}
    >
      <NumberBadge>{number}</NumberBadge>
      <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>{title}</span>
    </button>
  );
}

export interface SessionStepsProps {
  steps: readonly ReaderStep[];
  current: string | null;
  phone: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onChoose: (id: string) => void;
  /** The button that opens it. */
  children: ReactElement;
}

function List({ steps, current, phone, onOpenChange, onChoose }: Omit<SessionStepsProps, "open" | "children">) {
  const [query, setQuery] = useState("");
  const box = useRef<HTMLDivElement | null>(null);
  const chosen = useRef(false);
  const rows = steps.map((entry) => ({ id: entry.step.id, number: entry.step.number, title: entry.title }));
  const found = findSteps(rows, query);
  const searched = steps.length > SEARCH_OVER;
  useBackCloses(() => onOpenChange(false));

  const choose = (id: string) => {
    chosen.current = true;
    onOpenChange(false);
    onChoose(id);
  };
  /** Up and Down move between the rows, and from the search box into them. */
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const by = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
    const all = [...(box.current?.querySelectorAll<HTMLElement>("input, [data-step-row]") ?? [])];
    if (event.key === "Enter" && event.target instanceof HTMLInputElement && found[0]) {
      event.preventDefault();
      choose(found[0].id);
      return;
    }
    if (!by || all.length === 0) return;
    event.preventDefault();
    const at = all.indexOf(document.activeElement as HTMLElement);
    all[Math.max(0, Math.min(all.length - 1, at + by))]?.focus();
  };

  return (
    <Popover.Content
      ref={box}
      data-testid="session-steps"
      aria-label={SESSION_VIEWER_COPY.list}
      align={phone ? "start" : "center"}
      sideOffset={9}
      collisionPadding={EDGE}
      onKeyDown={onKeyDown}
      onOpenAutoFocus={(event) => {
        event.preventDefault();
        const row = box.current?.querySelector<HTMLElement>("[aria-current]");
        row?.scrollIntoView?.({ block: "nearest" });
        (searched && !phone ? box.current?.querySelector<HTMLElement>("input") : (row ?? box.current))?.focus({ preventScroll: true });
      }}
      onCloseAutoFocus={(event) => {
        // The step that was chosen has the focus.
        if (chosen.current) event.preventDefault();
      }}
      style={{ width: phone ? `calc(100vw - ${EDGE * 2}px)` : WIDTH, maxHeight: "min(70vh, var(--radix-popover-content-available-height))", boxSizing: "border-box", display: "flex", flexDirection: "column", background: t.window, boxShadow: t.windowShadow, borderRadius: 12, outline: "none", zIndex: 1 }}
    >
      {searched ? (
        <div style={{ flex: "none", padding: "8px 8px 0" }}>
          <FieldInput phone={phone} type="search" aria-label={SESSION_VIEWER_COPY.find} placeholder={SESSION_VIEWER_COPY.find} value={query} onChange={(event) => setQuery(event.target.value)} />
        </div>
      ) : null}
      <ol style={{ listStyle: "none", margin: 0, padding: 8, overflowY: "auto", overscrollBehavior: "contain", minHeight: 0 }}>
        {found.map((step) => (
          <li key={step.id}>
            <Row number={step.number} title={step.title} current={step.id === current} onPress={() => choose(step.id)} />
          </li>
        ))}
        {found.length === 0 ? <li style={{ padding: "12px 10px", fontFamily: FIGTREE, fontSize: 15, lineHeight: "20px", color: t.label }}>{SESSION_VIEWER_COPY.none}</li> : null}
      </ol>
    </Popover.Content>
  );
}

export function SessionSteps({ open, onOpenChange, children, ...list }: SessionStepsProps) {
  return (
    <Popover.Root open={open} onOpenChange={onOpenChange}>
      <Popover.Trigger asChild>{children}</Popover.Trigger>
      {open ? <List {...list} onOpenChange={onOpenChange} /> : null}
    </Popover.Root>
  );
}
