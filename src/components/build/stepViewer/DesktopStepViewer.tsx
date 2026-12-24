// DesktopStepViewer: the step viewer from 768 (ST-03). The frame is the picture viewer's (`DesktopFrame`): the step's card stands on
// the stage in the picture's place, at most 720 wide and centred, and the panel says the rest: the place line with the day, the
// title, what the step takes in and gives, the bar, then the step's conversation and its box. The Result's panel is the build's:
// its title, its own actions and its comments.

import { useState, type CSSProperties } from "react";

import { Comments } from "@/components/social/Comments";
import { STEP_WINDOW_COPY } from "@/components/build/stepWindowKit";
import { DesktopFrame } from "@/components/post/media/DesktopFrame";
import { BarButton, BarGroup } from "@/components/post/media/viewerControls";
import { VIEWER_COPY } from "@/components/post/media/viewerCopy";
import { STEP } from "@/components/post/media/viewerRecipe";
import type { ViewerActions } from "@/components/post/media/useViewerActions";
import type { StepViewerItem, StepViewerStep } from "@/lib/build/stepViewer";
import { t } from "@/lib/theme/tokens";
import { DM_MONO, FIGTREE } from "@/lib/theme/type";

import { ResultCard, StepCard } from "./StepCard";
import { StepLinks } from "./StepLinks";
import { STEP_VIEWER_COPY, itemCounter, itemTitle, placeLine } from "./stepViewerCopy";
import type { StepLayoutProps } from "./StepViewer";

const C = STEP.desktopCard;
const P = STEP.panel;

const STAGE: CSSProperties = { position: "absolute", inset: `${C.stageEnd}px ${C.stageSide}px`, display: "flex", alignItems: "center", justifyContent: "center" };

function Lines({ item, props }: { item: StepViewerItem; props: StepLayoutProps }) {
  const title = item.kind === "step" ? item.title : item.buildTitle;
  return (
    <>
      <p style={{ margin: 0, fontFamily: DM_MONO, fontSize: P.placeSize, lineHeight: "18px", color: t.label }}>{item.kind === "step" ? placeLine(item.place, true) : STEP_VIEWER_COPY.endOfBuild(item.steps)}</p>
      {title ? <h2 style={{ margin: `${P.titleBelow}px 0 0`, fontFamily: FIGTREE, fontSize: P.titleSize, lineHeight: `${P.titleLine}px`, fontWeight: P.titleWeight, color: t.text, overflowWrap: "anywhere" }}>{title}</h2> : null}
      {item.kind === "step" && item.sentWith.length + item.made.length + item.usedIn.length + (item.madeBy ? 1 : 0) > 0 ? (
        <div style={{ marginTop: P.linksBelow }}>
          <StepLinks item={item} phone={false} steps={props.ctx.parts.steps} names={props.ctx.parts.names ?? {}} canOpen={props.canOpen} onGo={props.onGo} onOpen={props.ctx.onGo} />
        </div>
      ) : null}
    </>
  );
}

/** Suggest an edit (Edit on the builder's own), Rebuild from here, Copy and Save. No Comment: the conversation is right under it. */
function StepBar({ item, props, onSuggest }: { item: StepViewerStep; props: StepLayoutProps; onSuggest: () => void }) {
  const { actions, source } = props;
  const { published } = source.build;
  const { suggestions } = actions.counts(item);
  const saved = actions.isSaved(item.id);
  return (
    <BarGroup>
      {actions.builder ? (
        <BarButton label={STEP_WINDOW_COPY.edit} icon="compose" count={suggestions} noun={STEP_VIEWER_COPY.nouns.suggestion} onPress={() => actions.onEdit(item.id)} testId="step-edit" />
      ) : published ? (
        <BarButton label={STEP_WINDOW_COPY.suggest} icon="compose" count={suggestions} noun={STEP_VIEWER_COPY.nouns.suggestion} onPress={onSuggest} testId="step-suggest" />
      ) : null}
      {published ? <BarButton label={STEP_WINDOW_COPY.rebuild} icon="rebuild" onPress={() => actions.onRebuild(item.id)} testId="step-rebuild" /> : null}
      <BarButton label={STEP_VIEWER_COPY.copy} icon="copy" onPress={() => actions.onCopy(item)} testId="step-copy" />
      {published ? <BarButton label={saved ? STEP_VIEWER_COPY.unsave : STEP_VIEWER_COPY.save} icon={saved ? "savef" : "save"} pressed={saved} onPress={() => actions.onSave(item.id)} testId="step-save" /> : null}
    </BarGroup>
  );
}

function BuildBar({ actions }: { actions: ViewerActions }) {
  const N = VIEWER_COPY.nouns;
  return (
    <BarGroup>
      <BarButton label={VIEWER_COPY.rebuild} icon="rebuild" count={actions.rebuildCount} noun={N.rebuild} onPress={actions.onRebuild} testId="viewer-rebuild" />
      <BarButton label={actions.liked ? VIEWER_COPY.unlike : VIEWER_COPY.like} icon={actions.liked ? "heartf" : "heart"} count={actions.likes} noun={N.like} pressed={actions.liked} onPress={actions.onLike} testId="viewer-like" />
      <BarButton label={actions.saved ? VIEWER_COPY.unsave : VIEWER_COPY.save} icon={actions.saved ? "savef" : "save"} pressed={actions.saved} onPress={actions.onSave} testId="viewer-save" />
      <BarButton label={VIEWER_COPY.share} icon="share" onPress={actions.onShare} testId="viewer-share" />
    </BarGroup>
  );
}

export function DesktopStepViewer(props: StepLayoutProps & { registerClose: (close: (() => void) | null) => void }) {
  const { items, index, onIndex, onClose, returnTo, registerClose, ctx, source } = props;
  /** The step Suggest an edit was pressed on: its box opens for the edit. */
  const [suggest, setSuggest] = useState<{ id: string; at: number } | null>(null);
  const now = items[index];
  const { build } = source;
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
          <div style={STAGE}>
            <div data-step-stage="" style={{ width: "100%", maxWidth: C.maxWidth, maxHeight: "100%", display: "flex", minHeight: 0 }}>
              {item.kind === "step" ? <StepCard item={item} ctx={ctx} live={at === index} /> : <ResultCard item={item} result={props.result} phone={false} live={at === index} />}
            </div>
          </div>
        );
      }}
      renderLines={(at) => <Lines item={items[at]} props={props} />}
    >
      {now.kind === "step" ? <StepBar item={now} props={props} onSuggest={() => setSuggest({ id: now.id, at: Date.now() })} /> : props.buildActions ? <BuildBar actions={props.buildActions} /> : null}
      {build.published ? (
        <div data-viewer-comments="" style={{ marginTop: P.headingBelow }}>
          {now.kind === "step" ? (
            props.renderConversation(now, { sheet: false, suggestAt: suggest?.id === now.id ? suggest.at : null })
          ) : (
            <Comments id="step-viewer-comments" build={build} builderId={build.builderId} pieces={source.pieces} request={null} inViewer />
          )}
        </div>
      ) : null}
    </DesktopFrame>
  );
}
