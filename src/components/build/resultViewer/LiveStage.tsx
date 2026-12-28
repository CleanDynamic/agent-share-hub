// LiveStage: the build's app, live, under a Desktop and Phone toggle (VW-04 Part 1). It runs in the sandbox an artifact does (README
// Decision 5): scripts, and nothing else of the site's or the reader's.
//
// The frame is one element for as long as the viewer is open. The toggle only changes its size, eased, so the app keeps what was done in it.
//
// WHERE A SITE REFUSES. A browser tells a page nothing about a refusal: the frame loads the same either way. What can be known is an
// address this page may not frame, and a frame that never loads. Those show the result's picture, where it has one, and the way to open
// the site. Open is in the panel for every other case.

import { useEffect, useId, useState, type CSSProperties, type KeyboardEvent } from "react";

import { ms, noMotion } from "@/components/post/media/viewerMotion";
import { LIVE_RESULT, OUTPUT, STEP, SUGGESTION, VIEWER_TIMING } from "@/components/post/media/viewerRecipe";
import { ARTIFACT_SANDBOX } from "@/lib/build/artifactFrame";
import { appFrameOf, canBeFramed, type AppWidth } from "@/lib/build/liveResult";
import type { MediaRef } from "@/lib/build/media";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { STANDARD } from "@/lib/theme/motion";
import { r } from "@/lib/theme/radius";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";

import { useSignedOutput } from "../outputViewer/useOutputSource";
import { useRoom } from "../pieceViewer/useRoom";
import { RESULT_VIEWER_COPY as COPY } from "./resultViewerCopy";

const L = LIVE_RESULT;
const T = SUGGESTION.tabs;
/** A site that has said nothing by now is taken to have refused. */
export const LOAD_WAIT_MS = 15_000;

function Tab({ at, chosen, id, panel, onChoose, onKeyDown }: { at: AppWidth; chosen: boolean; id: string; panel: string; onChoose: () => void; onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void }) {
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  return (
    <button type="button" role="tab" id={id} aria-selected={chosen} aria-controls={panel} tabIndex={chosen ? 0 : -1} data-hit="" onClick={onChoose} onKeyDown={onKeyDown} {...handlers} style={{ appearance: "none", border: 0, margin: 0, padding: "0 16px", minWidth: 88, height: L.toggle.height, borderRadius: r.full, position: "relative", background: "transparent", color: chosen ? t.text : t.label, fontFamily: FIGTREE, fontSize: T.size, fontWeight: T.weight, cursor: "pointer", ...ring(state.focusVisible) }}>
      {COPY[at]}
    </button>
  );
}

function Toggle({ order, chosen, base, onChoose }: { order: readonly AppWidth[]; chosen: AppWidth; base: string; onChoose: (at: AppWidth) => void }) {
  const at = order.indexOf(chosen);
  const { inset, height } = L.toggle;
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const next = event.key === "ArrowRight" || event.key === "End" ? 1 : event.key === "ArrowLeft" || event.key === "Home" ? 0 : null;
    if (next === null) return;
    event.preventDefault();
    event.stopPropagation();
    onChoose(order[next]);
    event.currentTarget.parentElement?.querySelectorAll<HTMLElement>('[role="tab"]')[next]?.focus({ preventScroll: true });
  };
  return (
    <div role="tablist" aria-label={COPY.widths} data-viewer-rest="" style={{ position: "relative", flexShrink: 0, display: "grid", gridTemplateColumns: "1fr 1fr", padding: inset, borderRadius: r.full, background: t.surface }}>
      <span aria-hidden="true" style={{ position: "absolute", top: inset, left: inset, width: `calc(50% - ${inset}px)`, height, borderRadius: r.full, background: t.control, boxShadow: `inset 0 0 0 1px ${t.hairline}`, transform: `translateX(${at * 100}%)`, transition: noMotion() ? "none" : `transform ${VIEWER_TIMING.slide}ms ${STANDARD}` }} />
      {order.map((one) => (
        <Tab key={one} at={one} chosen={one === chosen} id={`${base}-${one}`} panel={`${base}-app`} onChoose={() => onChoose(one)} onKeyDown={onKeyDown} />
      ))}
    </div>
  );
}

/** The site would not be framed: its picture, where there is one, and the way to it. */
function Refused({ url, name, picture, phone }: { url: string; name: string; picture: MediaRef | null; phone: boolean }) {
  const { state, handlers } = useInteractive<HTMLAnchorElement>();
  const signed = useSignedOutput(picture);
  return (
    <div data-viewer-media="" data-result-refused="" style={{ maxWidth: "100%", maxHeight: "100%", minHeight: 0, boxSizing: "border-box", padding: OUTPUT.audio.padding, borderRadius: (phone ? STEP.phoneCard : STEP.desktopCard).radius, background: t.surface, color: t.text2, display: "flex", flexDirection: "column", alignItems: "center", gap: 16, fontFamily: FIGTREE, fontSize: 14, lineHeight: "20px" }}>
      {signed.data ? <img src={signed.data} alt={COPY.pictureOf(name)} style={{ display: "block", maxWidth: "100%", minHeight: 0, flex: "0 1 auto", objectFit: "contain", borderRadius: r.control }} /> : null}
      <p style={{ margin: 0 }}>{COPY.refused}</p>
      <a href={url} target="_blank" rel="noopener noreferrer" data-hit="" {...handlers} style={{ color: t.text, fontWeight: 600, textDecoration: "underline", textUnderlineOffset: 3, borderRadius: r.chip, outline: "none", ...ring(state.focusVisible) }}>
        {COPY.openTab}
      </a>
    </div>
  );
}

export function LiveStage({ url, name, picture, phone }: { url: string; name: string; picture: MediaRef | null; phone: boolean }) {
  const base = useId();
  const [chosen, setChosen] = useState<AppWidth>(phone ? "phone" : "desktop");
  const [state, setState] = useState<"loading" | "loaded" | "refused">(() => (canBeFramed(url) ? "loading" : "refused"));
  /** The size eases when it was asked to change, not as the window does. */
  const [easing, setEasing] = useState(false);
  const { el, width, height } = useRoom<HTMLDivElement>();
  useEffect(() => {
    if (state !== "loading") return;
    const wait = window.setTimeout(() => setState("refused"), LOAD_WAIT_MS);
    return () => window.clearTimeout(wait);
  }, [state]);
  useEffect(() => {
    if (!easing) return;
    const wait = window.setTimeout(() => setEasing(false), ms(VIEWER_TIMING.slide));
    return () => window.clearTimeout(wait);
  }, [easing, chosen]);
  if (state === "refused") return <Refused url={url} name={name} picture={picture} phone={phone} />;

  const frame = appFrameOf(chosen, { width, height }, L, phone ? 0 : L.phone.edge);
  const { edge } = L.phone;
  const move = `${VIEWER_TIMING.slide}ms ${STANDARD}`;
  const box: CSSProperties = {
    position: "absolute",
    top: edge,
    left: 0,
    width: frame.width,
    height: frame.height,
    transform: `translateX(${frame.left}px) scale(${frame.scale})`,
    transformOrigin: "0 0",
    borderRadius: frame.scale > 0 ? frame.radius / frame.scale : frame.radius,
    boxShadow: `0 0 0 ${frame.scale > 0 ? edge / frame.scale : edge}px ${t.control}`,
    overflow: "hidden",
    background: t.surface,
    transition: easing && !noMotion() ? `width ${move}, height ${move}, transform ${move}, border-radius ${move}, box-shadow ${move}` : "none",
  };
  return (
    <div data-viewer-media="" style={{ width: "100%", height: "100%", minHeight: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: L.toggle.below }}>
      <Toggle
        order={phone ? ["phone", "desktop"] : ["desktop", "phone"]}
        chosen={chosen}
        base={base}
        onChoose={(at) => {
          setEasing(true);
          setChosen(at);
        }}
      />
      <div ref={el} role="tabpanel" id={`${base}-app`} aria-labelledby={`${base}-${chosen}`} data-app-width={chosen} data-app-state={state} style={{ position: "relative", flex: "1 1 0", width: "100%", minHeight: 0 }}>
        <div style={box}>
          <iframe src={url} title={name} sandbox={ARTIFACT_SANDBOX} referrerPolicy="no-referrer" onLoad={() => setState("loaded")} style={{ display: "block", border: 0, width: "100%", height: "100%", opacity: state === "loaded" ? 1 : 0 }} />
        </div>
      </div>
    </div>
  );
}
