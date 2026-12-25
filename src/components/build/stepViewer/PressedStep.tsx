// PressedStep: a piece carried in a post, a comment or a reply, whose steps open the step viewer (ST-04 Part 3).
//
// A press on a step, or Enter on it, opens the viewer on that step of its build. The step's own controls (its menu, Copy, Show all,
// its chips and links) keep their jobs. A suggested edit is one tile, so the whole of it is the step it edits (`only`). Pressed inside
// the viewer of the same build, it moves that viewer in place of opening a second.
//
// VW-02: a posted suggestion's tile (`suggestion`) is pressed the same way and opens the suggestion viewer on it.

import { Suspense, lazy, useCallback, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";

import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { r } from "@/lib/theme/radius";
import { pressesStep } from "@/pages/site/compose/BuildList";

import { useSuggestionViewerGo } from "../suggestionViewer/suggestionViewerGo";
import { useStepViewerGo } from "./stepViewerSource";

const BuildStepViewer = lazy(() => import("./BuildStepViewer"));
const BuildSuggestionViewer = lazy(() => import("../suggestionViewer/BuildSuggestionViewer"));

export function PressedStep({ slug, only, suggestion, name, children }: { slug: string; /** The one step it is, for a suggested edit's tile. */ only: string | null; /** The comment whose suggestion the tile is. */ suggestion?: string; name: string; children: ReactNode }) {
  const inStep = useStepViewerGo();
  const inSuggestion = useSuggestionViewerGo();
  const inViewer = suggestion ? inSuggestion : inStep;
  const [open, setOpen] = useState<{ id: string; from: HTMLElement } | null>(null);
  const { state, handlers } = useInteractive<HTMLDivElement>();
  const close = useCallback(() => setOpen(null), []);
  const go = (id: string, from: HTMLElement) => {
    if (id && !inViewer?.(slug, suggestion ?? id)) setOpen({ id, from });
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
  const tile = only ? { role: "group", "aria-label": name, tabIndex: 0, ...handlers } : {};
  return (
    <>
      <div data-opens-step="" {...tile} onClick={onClick} onKeyDown={onKeyDown} aria-busy={open ? true : undefined} style={{ minWidth: 0, ...(only ? { cursor: "pointer", borderRadius: r.card, outline: "none", ...ring(state.focusVisible) } : null) }}>
        {children}
      </div>
      {open ? (
        <Suspense fallback={null}>
          {suggestion ? <BuildSuggestionViewer slug={slug} target={{ comment: suggestion }} returnTo={open.from} onClose={close} /> : <BuildStepViewer slug={slug} openId={open.id} returnTo={open.from} onClose={close} />}
        </Suspense>
      ) : null}
    </>
  );
}
