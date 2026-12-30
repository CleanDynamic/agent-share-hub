// DesktopStepViewer: the step viewer from 768 (ST-03). The frame is the picture viewer's (`DesktopFrame`): the step's card stands on
// the stage in the picture's place, at most 720 wide and centred, and the panel, the one of every viewer (`ViewerPanel`, VW-01), says
// the rest. The Result's panel is the build's: its title, its own actions and its comments.

import { useState, type CSSProperties } from "react";

import { DesktopFrame } from "@/components/post/media/DesktopFrame";
import { buildPanelActions } from "@/components/post/media/useViewerActions";
import { ViewerPanel } from "@/components/post/media/ViewerPanel";
import { STEP } from "@/components/post/media/viewerRecipe";

import { useLinksHeld } from "../DefinedLinks";
import { ResultCard, StepCard } from "./StepCard";
import { describeStep, stepPanelActions } from "./stepItems";
import { STEP_VIEWER_COPY, itemCounter, itemTitle } from "./stepViewerCopy";
import type { StepLayoutProps } from "./StepViewer";

const C = STEP.desktopCard;

const STAGE: CSSProperties = { position: "absolute", inset: `${C.stageEnd}px ${C.stageSide}px`, display: "flex", alignItems: "center", justifyContent: "center" };

export function DesktopStepViewer(props: StepLayoutProps & { registerClose: (close: (() => void) | null) => void }) {
  const { items, index, onIndex, onClose, returnTo, registerClose, ctx, source } = props;
  /** The step Suggest an edit was pressed on: its box opens for the edit. */
  const [suggest, setSuggest] = useState<{ id: string; at: number } | null>(null);
  const now = items[index];
  const { build } = source;
  const { groups } = useLinksHeld();
  return (
    <DesktopFrame
      count={items.length}
      index={index}
      onIndex={onIndex}
      onClose={onClose}
      registerClose={registerClose}
      returnTo={returnTo}
      grow="box"
      title={itemTitle(now)}
      labels={STEP_VIEWER_COPY}
      counter={itemCounter(now)}
      current={{ "data-viewer-item": now.kind, "data-step-id": now.id ?? undefined }}
      renderSlide={(at) => {
        const item = items[at];
        return (
          <div style={props.foot ? { ...STAGE, bottom: props.foot + 16 } : STAGE}>
            <div data-step-stage="" style={{ width: "100%", maxWidth: C.maxWidth, maxHeight: "100%", display: "flex", minHeight: 0 }}>
              {item.kind === "step" ? <StepCard item={item} ctx={ctx} live={at === index} /> : <ResultCard item={item} result={props.result} phone={false} live={at === index} />}
            </div>
          </div>
        );
      }}
    >
      <ViewerPanel
        index={index}
        count={items.length}
        describe={(at) => describeStep(items[at], { ...props.words, rows: { groups, canOpen: props.canOpen, onGo: props.onGo, onOpen: ctx.onGo } })}
        actions={now.kind === "step" ? stepPanelActions({ item: now, actions: props.actions, published: build.published, onSuggest: () => setSuggest({ id: now.id, at: Date.now() }) }) : buildPanelActions(props.buildActions)}
        conversation={build.published ? props.renderConversation(now, { sheet: false, suggestAt: suggest?.id === now.id ? suggest.at : null }) : null}
      />
    </DesktopFrame>
  );
}
