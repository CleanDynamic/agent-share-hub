// PhoneStepViewer: the step viewer below 768 (ST-02). The frame is the picture viewer's (`PhoneFrame`); the step's card stands in
// the picture's place, and under it, from the top down: the title, the place line, what it takes in and gives, the pills, and the
// comment box. A step's conversation comes up in a sheet.

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";

import { ConversationSheet } from "@/components/post/media/ConversationSheet";
import { PhoneFrame } from "@/components/post/media/PhoneFrame";
import { PICTURE_INK } from "@/components/post/media/shade";
import { CommentBox, Pill, PillGroup } from "@/components/post/media/viewerControls";
import { VIEWER_COPY } from "@/components/post/media/viewerCopy";
import { noMotion } from "@/components/post/media/viewerMotion";
import { STEP, VIEWER_PHONE, VIEWER_TIMING } from "@/components/post/media/viewerRecipe";
import type { ViewerActions } from "@/components/post/media/useViewerActions";
import { STEP_WINDOW_COPY } from "@/components/build/stepWindowKit";
import { pieceHash } from "@/lib/build/addresses";
import type { StepViewerItem, StepViewerResult, StepViewerStep } from "@/lib/build/stepViewer";
import { DM_MONO, FIGTREE } from "@/lib/theme/type";

import { ResultCard, StepCard } from "./StepCard";
import { StepLinks } from "./StepLinks";
import { STEP_VIEWER_COPY, itemTitle, placeLine } from "./stepViewerCopy";
import type { StepLayoutProps } from "./StepViewer";

const C = STEP.phoneCard;
const B = STEP.phoneBlock;

const titleStyle: CSSProperties = { margin: 0, fontFamily: FIGTREE, fontSize: B.titleSize, lineHeight: `${B.titleLine}px`, fontWeight: B.titleWeight, color: PICTURE_INK, display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: B.titleLines, overflow: "hidden", overflowWrap: "anywhere" };
const placeStyle: CSSProperties = { margin: 0, fontFamily: DM_MONO, fontSize: B.placeSize, lineHeight: "18px", color: PICTURE_INK, opacity: 0.64 };

/** The pills of a step: Comment, Suggest an edit (Edit on the builder's own) and Rebuild from here share the width; Copy and Save are rounds. */
function StepPills({ item, props, onSheet }: { item: StepViewerStep; props: StepLayoutProps; onSheet: (mode: "comment" | "suggest", from: HTMLElement) => void }) {
  const { actions, source } = props;
  const { published } = source.build;
  const counts = actions.counts(item);
  const comment = useRef<HTMLButtonElement | null>(null);
  const suggest = useRef<HTMLButtonElement | null>(null);
  const saved = actions.isSaved(item.id);
  return (
    <PillGroup>
      {published ? <Pill ref={comment} label={STEP_WINDOW_COPY.comment} icon="reply" count={counts.comments} noun={STEP_VIEWER_COPY.nouns.comment} onPress={() => comment.current && onSheet("comment", comment.current)} testId="step-comment" /> : null}
      {actions.builder ? (
        <Pill label={STEP_WINDOW_COPY.edit} icon="compose" count={counts.suggestions} noun={STEP_VIEWER_COPY.nouns.suggestion} onPress={() => actions.onEdit(item.id)} testId="step-edit" />
      ) : published ? (
        <Pill ref={suggest} label={STEP_WINDOW_COPY.suggest} icon="compose" count={counts.suggestions} noun={STEP_VIEWER_COPY.nouns.suggestion} onPress={() => suggest.current && onSheet("suggest", suggest.current)} testId="step-suggest" />
      ) : null}
      {published ? <Pill label={STEP_WINDOW_COPY.rebuild} icon="rebuild" onPress={() => actions.onRebuild(item.id)} testId="step-rebuild" /> : null}
      <Pill round label={STEP_VIEWER_COPY.copy} icon="copy" onPress={() => actions.onCopy(item)} testId="step-copy" />
      {published ? <Pill round label={saved ? STEP_VIEWER_COPY.unsave : STEP_VIEWER_COPY.save} icon={saved ? "savef" : "save"} pressed={saved} onPress={() => actions.onSave(item.id)} testId="step-save" /> : null}
    </PillGroup>
  );
}

function StepBlock({ item, props, onSheet }: { item: StepViewerStep; props: StepLayoutProps; onSheet: (mode: "comment" | "suggest", from: HTMLElement) => void }) {
  const { build } = props.source;
  return (
    <>
      <h2 title={item.title} style={titleStyle}>
        {item.title}
      </h2>
      <p style={placeStyle}>{placeLine(item.place, false)}</p>
      <StepLinks item={item} phone steps={props.ctx.parts.steps} names={props.ctx.parts.names ?? {}} canOpen={props.canOpen} onGo={props.onGo} onOpen={props.ctx.onGo} />
      <StepPills item={item} props={props} onSheet={onSheet} />
      {build.published ? <CommentBox build={build} nodeId={item.id} label={STEP_VIEWER_COPY.commentOn(item.number)} back={pieceHash({ kind: "node", id: item.id })} /> : null}
    </>
  );
}

/** The Result's block: the build's title, the end, the build's own pills, and the box posting to the build. */
function ResultBlock({ item, props }: { item: StepViewerResult; props: StepLayoutProps }) {
  const box = useRef<HTMLTextAreaElement | null>(null);
  const setBox = useCallback((el: HTMLTextAreaElement | null) => {
    box.current = el;
  }, []);
  const actions = props.buildActions;
  return (
    <>
      {item.buildTitle ? <h2 style={titleStyle}>{item.buildTitle}</h2> : null}
      <p style={placeStyle}>{STEP_VIEWER_COPY.endOfBuild(item.steps)}</p>
      {actions ? <BuildPills actions={actions} onComment={() => (actions.onComment() ? box.current?.focus() : undefined)} /> : null}
      {props.source.build.published ? <CommentBox build={props.source.build} boxRef={setBox} /> : null}
    </>
  );
}

function BuildPills({ actions, onComment }: { actions: ViewerActions; onComment: () => void }) {
  const N = VIEWER_COPY.nouns;
  return (
    <PillGroup>
      <Pill label={VIEWER_COPY.comment} icon="reply" count={actions.commentCount} noun={N.comment} onPress={onComment} testId="viewer-comment" />
      <Pill label={VIEWER_COPY.rebuild} icon="rebuild" count={actions.rebuildCount} noun={N.rebuild} onPress={actions.onRebuild} testId="viewer-rebuild" />
      <Pill label={actions.liked ? VIEWER_COPY.unlike : VIEWER_COPY.like} icon={actions.liked ? "heartf" : "heart"} count={actions.likes} noun={N.like} pressed={actions.liked} onPress={actions.onLike} testId="viewer-like" />
      <Pill round label={actions.saved ? VIEWER_COPY.unsave : VIEWER_COPY.save} icon={actions.saved ? "savef" : "save"} pressed={actions.saved} onPress={actions.onSave} testId="viewer-save" />
      <Pill round label={VIEWER_COPY.share} icon="share" onPress={actions.onShare} testId="viewer-share" />
    </PillGroup>
  );
}

/** The items drawn: the one on screen and its neighbours, and while a number moves the track, everything it passes. */
function useDrawn(index: number): (at: number) => boolean {
  const [from, setFrom] = useState(index);
  useEffect(() => {
    if (from === index) return;
    const wait = window.setTimeout(() => setFrom(index), noMotion() ? 0 : VIEWER_TIMING.slide);
    return () => window.clearTimeout(wait);
  }, [from, index]);
  return (at) => at >= Math.min(from, index) - 1 && at <= Math.max(from, index) + 1;
}

export function PhoneStepViewer(props: StepLayoutProps) {
  const { items, index, onIndex, onClose, returnTo, ctx } = props;
  const [sheet, setSheet] = useState<{ mode: "comment" | "suggest"; from: HTMLElement; at: number } | null>(null);
  const drawn = useDrawn(index);
  const now = items[index];
  const body = (item: StepViewerItem, live: boolean) => (
    <>
      <div style={{ flex: "1 1 0", minHeight: 0, display: "flex", flexDirection: "column", justifyContent: "center", padding: `0 ${C.side}px` }}>
        {item.kind === "step" ? <StepCard item={item} ctx={ctx} live={live} /> : <ResultCard item={item} result={props.result} phone live={live} />}
      </div>
      <div data-viewer-block="" data-viewer-rest="" style={{ flexShrink: 0, marginTop: C.aboveBlock, padding: `0 ${B.side}px ${VIEWER_PHONE.commentBottom}px`, display: "flex", flexDirection: "column", gap: B.gap }}>
        {item.kind === "step" ? <StepBlock item={item} props={props} onSheet={(mode, from) => setSheet({ mode, from, at: Date.now() })} /> : <ResultBlock item={item} props={props} />}
      </div>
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
        sheet && now.kind === "step" ? (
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
            style={{ height: `${100 / items.length}%`, boxSizing: "border-box", paddingTop: C.top, display: "flex", flexDirection: "column", overflow: "hidden" }}
          >
            {drawn(at) ? body(item, at === index) : null}
          </section>
        ))
      }
    </PhoneFrame>
  );
}
