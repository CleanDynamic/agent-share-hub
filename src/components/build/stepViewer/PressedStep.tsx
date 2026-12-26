// PressedStep: a piece carried in a post, a comment or a reply, whose steps open the step viewer (ST-04 Part 3).
//
// A press on a step, or Enter on it, opens the viewer on that step of its build. The step's own controls (its menu, Copy, Show all,
// its chips and links) keep their jobs. A suggested edit is one tile, so the whole of it is the step it edits (`only`). Pressed inside
// the viewer of the same build, it moves that viewer in place of opening a second. RP-05: a copy has no build to open, so its place says
// what a press does (`onPress`).
//
// VW-02: a posted suggestion's tile (`suggestion`) is pressed the same way and opens the suggestion viewer on it.

import { Suspense, lazy, useCallback, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";

import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { r } from "@/lib/theme/radius";
import { pressesStep } from "@/pages/site/compose/BuildList";

import type { ViewerStart } from "../sessionViewer/BuildViewers";
import { useSuggestionViewerGo } from "../suggestionViewer/suggestionViewerGo";
import { useStepViewerGo } from "./stepViewerSource";

const BuildViewer = lazy(() => import("../sessionViewer/BuildViewer"));
const BuildSuggestionViewer = lazy(() => import("../suggestionViewer/BuildSuggestionViewer"));

export function PressedStep({ slug, only, suggestion, name, inner = false, onPress, children }: { slug: string; /** The one step it is, for a suggested edit's tile. */ only: string | null; /** The comment whose suggestion the tile is. */ suggestion?: string; name: string; /** A piece from inside a step, on its own. In the List it keeps a press to itself, so the step round it isn't pressed; here there is none, so its press is heard first. */ inner?: boolean; onPress?: (id: string, from: HTMLElement) => void; children: ReactNode }) {
  const inStep = useStepViewerGo();
  const inSuggestion = useSuggestionViewerGo();
  const inViewer = suggestion ? inSuggestion : inStep;
  const [open, setOpen] = useState<{ start: ViewerStart; from: HTMLElement } | null>(null);
  const { state, handlers } = useInteractive<HTMLDivElement>();
  const close = useCallback(() => setOpen(null), []);
  const go = (id: string, from: HTMLElement) => {
    if (onPress) return onPress(id, from);
    if (id && !inViewer?.(slug, suggestion ?? id)) setOpen({ start: { kind: "step", id }, from });
  };
  const cardOf = (target: EventTarget, box: HTMLElement) => (only ? box : ((target as HTMLElement).closest?.<HTMLElement>("[data-node-id]") ?? null));
  const onClick = (event: MouseEvent<HTMLDivElement>) => {
    const card = cardOf(event.target, event.currentTarget);
    if (!card || !event.currentTarget.contains(card) || !pressesStep(card, event.target)) return;
    go(only ?? card.getAttribute("data-node-id") ?? "", card);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const card = cardOf(event.target, event.currentTarget);
    // Enter on the step itself; on a button in it, Enter is the button's.
    if (event.key !== "Enter" || !card || event.target !== card) return;
    event.preventDefault();
    go(only ?? card.getAttribute("data-node-id") ?? "", card);
  };
  const presses = inner ? { onClickCapture: onClick, onKeyDownCapture: onKeyDown } : { onClick, onKeyDown };
  const tile = only ? { role: "group", "aria-label": name, tabIndex: 0, ...handlers } : {};
  return (
    <>
      <div data-opens-step="" {...tile} {...presses} aria-busy={open ? true : undefined} style={{ minWidth: 0, ...(only ? { cursor: "pointer", borderRadius: r.card, outline: "none", ...ring(state.focusVisible) } : null) }}>
        {children}
      </div>
      {open ? (
        <Suspense fallback={null}>
          {suggestion ? <BuildSuggestionViewer slug={slug} target={{ comment: suggestion }} returnTo={open.from} onClose={close} /> : <BuildViewer slug={slug} start={open.start} returnTo={open.from} onClose={close} />}
        </Suspense>
      ) : null}
    </>
  );
}
