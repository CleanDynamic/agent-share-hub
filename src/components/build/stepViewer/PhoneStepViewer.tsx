// PhoneStepViewer: the step viewer below 768 (ST-02). The frame is the picture viewer's (`PhoneFrame`); the step's card stands in
// the picture's place, over the one block of every viewer (`ViewerBlock`, VW-01). A step's conversation, and the build's on the Result,
// comes up in a sheet. RE-13: while the build is being made its bar is at the foot, in place of the pills and the box.

import { useEffect, useState } from "react";

import { ConversationSheet } from "@/components/post/media/ConversationSheet";
import { PhoneFrame } from "@/components/post/media/PhoneFrame";
import { buildPills } from "@/components/post/media/useViewerActions";
import { ViewerBlock } from "@/components/post/media/ViewerBlock";
import { noMotion } from "@/components/post/media/viewerMotion";
import { STEP, VIEWER_TIMING } from "@/components/post/media/viewerRecipe";
import { pieceHash } from "@/lib/build/addresses";
import type { StepViewerItem } from "@/lib/build/stepViewer";

import { ResultCard, StepCard } from "./StepCard";
import { describeStep, stepPills } from "./stepItems";
import { STEP_VIEWER_COPY, itemTitle } from "./stepViewerCopy";
import type { StepLayoutProps } from "./StepViewer";

const C = STEP.phoneCard;

/** The items drawn: the one on screen and its neighbours, and while a number moves the track, everything it passes. */
export function useDrawn(index: number): (at: number) => boolean {
  const [from, setFrom] = useState(index);
  useEffect(() => {
    if (from === index) return;
    const wait = window.setTimeout(() => setFrom(index), noMotion() ? 0 : VIEWER_TIMING.slide);
    return () => window.clearTimeout(wait);
  }, [from, index]);
  return (at) => at >= Math.min(from, index) - 1 && at <= Math.max(from, index) + 1;
}

export function PhoneStepViewer(props: StepLayoutProps) {
  const { items, index, onIndex, onClose, returnTo, ctx, foot } = props;
  const [sheet, setSheet] = useState<{ mode: "comment" | "suggest"; from: HTMLElement; at: number } | null>(null);
  const drawn = useDrawn(index);
  const { build } = props.source;
  const { published } = build;
  const openSheet = (mode: "comment" | "suggest", from: HTMLElement) => setSheet({ mode, from, at: Date.now() });
  const now = items[index];
  const body = (item: StepViewerItem, live: boolean) => (
    <>
      <div style={{ flex: "1 1 0", minHeight: 0, display: "flex", flexDirection: "column", justifyContent: "center", padding: `0 ${C.side}px` }}>
        {item.kind === "step" ? <StepCard item={item} ctx={ctx} live={live} /> : <ResultCard item={item} result={props.result} phone live={live} />}
      </div>
      <ViewerBlock
        item={describeStep(item, props.words)}
        pills={
          foot > 0 ? [] : item.kind === "step"
            ? stepPills({ item, actions: props.actions, published, onSuggest: (from) => openSheet("suggest", from), onComment: (from) => openSheet("comment", from) })
            : buildPills(props.buildActions, (from) => openSheet("comment", from))
        }
        box={!published || foot > 0 ? null : item.kind === "step" ? { build, nodeId: item.id, label: STEP_VIEWER_COPY.commentOn(item.number), back: pieceHash({ kind: "node", id: item.id }) } : { build }}
        current={live}
      />
    </>
  );
  return (
    <PhoneFrame
      count={items.length}
      index={index}
      onIndex={onIndex}
      onClose={onClose}
      returnTo={returnTo}
      grow="box"
      title={itemTitle(now)}
      closeLabel={STEP_VIEWER_COPY.close}
      current={{ "data-viewer-item": now.kind, "data-step-id": now.id ?? undefined }}
      over={
        sheet ? (
          <ConversationSheet title={itemTitle(now)} focusBox={sheet.mode === "comment"} onClose={() => setSheet(null)} returnTo={sheet.from}>
            {props.renderConversation(now, { sheet: true, suggestAt: sheet.mode === "suggest" ? sheet.at : null })}
          </ConversationSheet>
        ) : null
      }
    >
      {() =>
        items.map((item, at) => (
          <section
            key={item.kind === "step" ? item.id : "result"}
            aria-label={itemTitle(item)}
            data-viewer-index={at}
            inert={at !== index}
            style={{ height: `${100 / items.length}%`, position: "relative", boxSizing: "border-box", paddingTop: C.top, paddingBottom: foot, display: "flex", flexDirection: "column", overflow: "hidden" }}
          >
            {drawn(at) ? body(item, at === index) : null}
          </section>
        ))
      }
    </PhoneFrame>
  );
}
