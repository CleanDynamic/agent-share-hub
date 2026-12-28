// PieceViewer: the full screen viewer of a build's own pieces, one at a time: its outputs (VW-03), its live result (VW-04) and its code
// (VW-05), its datasets (VW-07), and what a rebuild of it changed (VW-06). The frames, the panel and the phone's block are every viewer's; what differs is the stage, the words and the actions, which
// each gives.
//
// The comments are the item's step's, with a box that says so, or the build's where the item has no step.

import * as Dialog from "@radix-ui/react-dialog";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode, type SyntheticEvent } from "react";
import { useLocation } from "react-router-dom";

import { conversationHead } from "@/components/build/stepWindowKit";
import { COMMENTS_SHEET, ConversationSheet } from "@/components/post/media/ConversationSheet";
import { DesktopFrame } from "@/components/post/media/DesktopFrame";
import { PhoneFrame } from "@/components/post/media/PhoneFrame";
import { ViewerBlock } from "@/components/post/media/ViewerBlock";
import { ViewerPanel } from "@/components/post/media/ViewerPanel";
import { viewerCounter } from "@/components/post/media/viewerCopy";
import type { ViewerAction, ViewerItemDescription } from "@/components/post/media/viewerItem";
import { BLOCK } from "@/components/post/media/viewerRecipe";
import { useIsPhone } from "@/components/shell/useMinWidth";
import { Comments } from "@/components/social/Comments";
import { pieceHash } from "@/lib/build/addresses";
import { useBackCloses } from "@/lib/routing/backLayers";
import { useViewerLayer } from "@/lib/theme/overLayer";

import { useDrawn } from "../stepViewer/PhoneStepViewer";
import { STEP_VIEWER_COPY } from "../stepViewer/stepViewerCopy";
import type { StepViewerSource } from "../stepViewer/stepViewerSource";

/** How the stage is asked for one item. */
export interface StageHow {
  phone: boolean;
  /** It is the item on screen; the ones beside it are drawn too. */
  live: boolean;
}

export interface PieceViewerProps {
  source: Pick<StepViewerSource, "build" | "pieces">;
  /** "output" is `data-testid="output-viewer"`. */
  name: "output" | "result" | "code" | "rebuild" | "dataset";
  /** Each item's node, or its comment. */
  ids: readonly string[];
  index: number;
  onIndex: (next: number) => void;
  onClose: () => void;
  /** Called once it has closed, to put focus back. Absent: `returnTo` takes it. */
  onClosed?: () => void;
  /** What was pressed: the item grows from it. */
  returnTo: HTMLElement | null;
  /** The dialog's title, read and not drawn. */
  title: string;
  labels: { previous: string; next: string; close: string; panel: string };
  describe: (at: number) => ViewerItemDescription;
  /** The step whose comments they are; null, the build's. */
  stepOf: (at: number) => { id: string; number: string } | null;
  /** The build's comment box's name, where it is not "Add a comment": "Comment on the rebuild". */
  commentLabel?: string;
  panelActions: readonly ViewerAction[];
  /** The phone's, after Comment. */
  pills: (at: number, onComment: (from: HTMLElement) => void) => readonly ViewerAction[];
  stage: (at: number, how: StageHow) => ReactNode;
  /** The room at the stage's sides and ends, from `viewerRecipe`. */
  roomOf: (at: number) => { side: number; end: number; phoneSide?: number };
}

const stop = (event: SyntheticEvent) => event.stopPropagation();
const toKeys = (viewer: HTMLElement | null) => viewer?.querySelector<HTMLElement>("[data-viewer-keys]")?.focus({ preventScroll: true });
const MIDDLE: CSSProperties = { display: "flex", alignItems: "center", justifyContent: "center" };

export function PieceViewer({ source, name, ids, index, onIndex, onClose, onClosed, returnTo, title, labels, describe, stepOf, commentLabel, panelActions, pills, stage, roomOf }: PieceViewerProps) {
  const { build, pieces } = source;
  const phone = useIsPhone();
  const layer = useViewerLayer();
  const location = useLocation();
  const [sheet, setSheet] = useState<HTMLElement | null>(null);
  const drawn = useDrawn(index);
  const count = ids.length;
  useBackCloses(onClose);

  /* A link followed from inside it: the page moves, so the viewer is done. */
  const here = useRef(location.key);
  useEffect(() => {
    if (here.current !== location.key) onClose();
  }, [location.key, onClose]);

  const fade = useRef<(() => void) | null>(null);
  const registerClose = useCallback((close: (() => void) | null) => {
    fade.current = close;
  }, []);

  const step = stepOf(index);
  const conversation = (inSheet: boolean) =>
    build.published ? (
      <Comments
        key={step?.id ?? "build"}
        id="piece-viewer-comments"
        build={build}
        builderId={build.builderId}
        pieces={pieces}
        request={null}
        inViewer
        box={commentLabel}
        scope={step ? { nodeId: step.id, box: STEP_VIEWER_COPY.commentOn(step.number), head: (comments, suggestions) => conversationHead(comments, null, suggestions), back: pieceHash({ kind: "node", id: step.id }) } : undefined}
        sheet={inSheet ? COMMENTS_SHEET : undefined}
      />
    ) : null;
  const current = { "data-viewer-item": name, "data-item-id": ids[index] };

  return (
    <div style={{ display: "contents" }} onClick={(event) => event.stopPropagation()} onDoubleClick={stop} onKeyDown={stop} onPointerDown={stop} onPointerUp={stop} onMouseOver={stop} onFocus={stop}>
      <Dialog.Root open onOpenChange={(open) => (open ? undefined : onClose())}>
        <Dialog.Portal>
          <Dialog.Content
            aria-describedby={undefined}
            data-testid={`${name}-viewer`}
            data-viewer-shape={phone ? "phone" : "desktop"}
            onEscapeKeyDown={(event) => {
              if (phone || !fade.current) return;
              event.preventDefault();
              fade.current();
            }}
            onOpenAutoFocus={(event) => {
              // The layout itself, not its first button, so the arrow keys move it and nothing is ringed.
              event.preventDefault();
              toKeys(event.target as HTMLElement | null);
            }}
            onFocus={(event) => {
              // A button that went with its item (Next at the end) leaves focus on the dialog, which hears no arrows.
              if (event.target === event.currentTarget) toKeys(event.currentTarget);
            }}
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              if (onClosed) onClosed();
              else if (returnTo?.isConnected) returnTo.focus({ preventScroll: true });
            }}
            tabIndex={-1}
            style={{ position: "fixed", inset: 0, zIndex: layer, background: "transparent", outline: "none" }}
          >
            {phone ? (
              <PhoneFrame
                count={count}
                index={index}
                onIndex={onIndex}
                onClose={onClose}
                returnTo={returnTo}
                title={title}
                closeLabel={labels.close}
                current={current}
                over={
                  sheet ? (
                    <ConversationSheet title={title} focusBox={false} onClose={() => setSheet(null)} returnTo={sheet}>
                      {conversation(true)}
                    </ConversationSheet>
                  ) : null
                }
              >
                {() =>
                  ids.map((id, at) => {
                    const live = at === index;
                    const height = `${100 / count}%`;
                    if (!drawn(at)) return <section key={id} data-viewer-index={at} inert style={{ height }} />;
                    const its = stepOf(at);
                    const item = describe(at);
                    return (
                      <section key={id} aria-label={item.title ?? undefined} data-viewer-index={at} inert={!live} aria-hidden={live ? undefined : true} style={{ height, position: "relative", boxSizing: "border-box", paddingTop: BLOCK.itemTop, display: "flex", flexDirection: "column", overflow: "hidden" }}>
                        <div style={{ flex: "1 1 0", minHeight: 0, padding: `0 ${roomOf(at).phoneSide ?? BLOCK.side}px`, ...MIDDLE }}>{stage(at, { phone, live })}</div>
                        <ViewerBlock
                          item={item}
                          pills={pills(at, setSheet)}
                          box={!build.published ? null : its ? { build, nodeId: its.id, label: STEP_VIEWER_COPY.commentOn(its.number), back: pieceHash({ kind: "node", id: its.id }) } : { build, label: commentLabel }}
                          current={live}
                        />
                      </section>
                    );
                  })
                }
              </PhoneFrame>
            ) : (
              <DesktopFrame
                count={count}
                index={index}
                onIndex={onIndex}
                onClose={onClose}
                registerClose={registerClose}
                returnTo={returnTo}
                title={title}
                labels={labels}
                counter={count > 1 ? viewerCounter(index, count) : null}
                current={current}
                renderSlide={(at) => <div style={{ position: "absolute", inset: `${roomOf(at).end}px ${roomOf(at).side}px`, ...MIDDLE }}>{stage(at, { phone, live: at === index })}</div>}
              >
                <ViewerPanel index={index} count={count} describe={describe} actions={panelActions} conversation={conversation(false)} />
              </DesktopFrame>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
