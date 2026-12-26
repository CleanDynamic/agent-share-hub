// BuildViewers: the full screen viewers of one build, and which is open over which (RP-07). A step, a session, the Result.
//
// RP-08: a step's place names its session, which opens it at that step; in a session, a step's number opens it on its own.
//
// TWO LAYERS AT MOST. What was opened from a viewer stands over it, and closing it comes back to where the reader was: the one under it
// is still there. A third takes the place of the one furthest down. Going to a session from a step that was opened inside one is going back.
// The browser's Back, Escape and Close each close the one on top.

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

import { useBackCloses } from "@/lib/routing/backLayers";

import { StepViewer } from "../stepViewer/StepViewer";
import type { StepViewerSource, StepViewerView } from "../stepViewer/stepViewerSource";
import { SessionViewer } from "./SessionViewer";

export type ViewerStart = { kind: "step"; id: string } | { kind: "session"; key: string; step?: string | null } | { kind: "result" };

interface Layer {
  n: number;
  start: ViewerStart;
  /** What was pressed, which has the focus back. */
  from: HTMLElement | null;
}

export interface BuildViewersProps {
  source: StepViewerSource;
  view: StepViewerView;
  start: ViewerStart;
  returnTo: HTMLElement | null;
  onClose: () => void;
  /** The page moved under them: they leave for good. Absent: `onClose`. */
  onLeft?: () => void;
  /** Called once the last has closed, to put focus back. Absent: `returnTo` takes it. */
  onClosed?: () => void;
}

/** One entry in the browser's history for as long as it is open. */
function BackLayer({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  useBackCloses(onClose);
  return children;
}

export function BuildViewers({ source, view, start, returnTo, onClose, onLeft = onClose, onClosed }: BuildViewersProps) {
  const count = useRef(0);
  const [layers, setLayers] = useState<Layer[]>(() => [{ n: 0, start, from: returnTo }]);
  const open = useRef(layers);
  open.current = layers;
  /** The one left by going back to the session under it, which puts the focus on the step it was asked for. */
  const wentBack = useRef<number | null>(null);
  const openOver = useCallback((next: ViewerStart, from: HTMLElement | null) => {
    const [under, top] = open.current.slice(-2);
    if (next.kind === "session" && top && under.start.kind === "session") {
      wentBack.current = top.n;
      return setLayers([{ ...under, start: next }]);
    }
    count.current += 1;
    setLayers([...open.current.slice(-1), { n: count.current, start: next, from }]);
  }, []);
  const close = useCallback((n: number) => setLayers((was) => was.filter((layer) => layer.n !== n)), []);
  const none = layers.length === 0;
  /** Focus goes back to what was pressed: on the page once the last has closed, in the viewer under it before that. */
  const closed = (n: number, from: HTMLElement | null) => {
    const top = open.current[open.current.length - 1];
    // Another took its place, or the session under it was asked for: the focus is there.
    if ((top && top.n > n) || wentBack.current === n) return;
    if (!top && onClosed) return onClosed();
    const to = top ? from : returnTo;
    if (to?.isConnected) to.focus({ preventScroll: true });
  };
  const done = useRef(onClose);
  done.current = onClose;
  useEffect(() => {
    if (none) done.current();
  }, [none]);

  const onResult = useCallback((from: HTMLElement) => openOver({ kind: "result" }, from), [openOver]);
  const onSession = useCallback((key: string, step: string, from: HTMLElement) => openOver({ kind: "session", key, step }, from), [openOver]);
  const onOpenStep = useCallback((id: string, from: HTMLElement) => openOver({ kind: "step", id }, from), [openOver]);
  return layers.map(({ n, start: at, from }) => {
    const shared = { source, view, onClose: () => close(n), onLeft, onClosed: () => closed(n, from) };
    return (
      <BackLayer key={n} onClose={shared.onClose}>
        {at.kind === "session" ? <SessionViewer {...shared} at={at} onResult={view.results.length > 0 ? onResult : undefined} onOpenStep={onOpenStep} /> : <StepViewer {...shared} returnTo={from} openId={at.kind === "step" ? at.id : null} onSession={onSession} />}
      </BackLayer>
    );
  });
}

export default BuildViewers;
