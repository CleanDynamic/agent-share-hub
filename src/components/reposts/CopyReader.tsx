/* RP-05: a copy, opened. The whole screen: Close, what it is and where it is from, then every step of it open, in one scroll. A step pressed on
   the session's card opens it at that step; one step opens on its own.

   It is part of the post it is in, so it has no address, no comments, no Repost and no Rebuild. It can be copied, and added to a draft of the
   reader's own, which credits its builder. Everything here is from the copy: nothing is read. When RP-07's reader is in, a session is read
   there and here in the same column. */

import * as Dialog from "@radix-ui/react-dialog";
import { useCallback, useMemo } from "react";
import { toast } from "sonner";

import { Button } from "@/components/brand/Button";
import { MobileIcon } from "@/components/brand/MobileIcon";
import { COPY_PIECE_ACTIONS, PieceActionsProvider } from "@/components/build/pieceActions";
import { PieceView } from "@/components/build/PieceView";
import { savedSliceOf } from "@/components/build/savedSlice";
import { useIsPhone } from "@/components/shell/useMinWidth";
import { useResolvedTheme } from "@/contexts/ThemeContext";
import { copyText } from "@/lib/connect/copyText";
import type { PieceToCopy } from "@/lib/openbuilds/addPieceToDraft";
import { keptLine } from "@/lib/openbuilds/copyKept";
import { REPOST_COPY } from "@/lib/reposts/copy";
import { copyNames, type OwnWork } from "@/lib/reposts/ownWork";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";
import { toolName } from "@/lib/tools/registry";
import { copyTextOf } from "@/pages/site/build/BuildSteps";
import { ReadingListContext } from "@/pages/site/compose/BuildList";
import { LAYER } from "@/pages/site/compose/layers";
import { scrimAt } from "@/pages/site/compose/modalRecipes";
import { ToolMark } from "@/pages/site/compose/refinedPieces";
import { StepsFullContext, type StepsFull } from "@/pages/site/compose/stepFull";
import { AddToDraftMenu } from "@/pages/site/openbuilds/AddToDraft";

import { FromLine, OWN_GROUND, nameOf, pieceKeyOf } from "./OwnWork";
import { oneLine, small } from "./repostParts";

/** Every step open, with nothing to fold. */
const ALL_OPEN: StepsFull = { isFull: () => true, toggle: () => undefined, all: true };
const COLUMN = 760;
/** The space left over a step the reader opens at. */
const ABOVE = 16;

export interface CopyReaderProps {
  work: OwnWork;
  /** The step to open at. */
  at?: string | null;
  returnTo: HTMLElement | null;
  onClose: () => void;
}

/** What Add to a draft takes: the copy as it was shared, with its builder's name on it. */
const toCopy = (work: OwnWork): PieceToCopy | null => {
  if (!work.copy) return null;
  if (work.of === "session") return { kind: "session_copy", sessionKey: work.ref, snapshot: work.copy };
  return work.of === "step" ? { kind: "copy", snapshot: work.copy } : null;
};

export function CopyReader({ work, at = null, returnTo, onClose }: CopyReaderProps) {
  const phone = useIsPhone();
  const theme = useResolvedTheme();
  const close = useInteractive<HTMLButtonElement>();
  const { of, ref, copy } = work;
  const piece = useMemo(() => pieceKeyOf({ of, ref }), [of, ref]);
  const names = copyNames(work);
  const badge = names.number ?? "·";
  const drawn = useMemo(() => savedSliceOf(copy, piece, theme, of === "step" ? { badge } : {}), [copy, piece, theme, of, badge]);
  const tool = of === "session" ? (drawn?.copy.sessions[0]?.tool ?? null) : null;
  const harness = tool ? (toolName(tool) ?? tool) : null;
  const name = nameOf(work);
  const kept = keptLine(copy);
  const adding = toCopy(work);

  const scroller = useCallback(
    (box: HTMLDivElement | null) => {
      const step = at ? box?.querySelector<HTMLElement>(`[data-node-id="${CSS.escape(at)}"]`) : null;
      if (box && step) box.scrollTop += step.getBoundingClientRect().top - box.getBoundingClientRect().top - ABOVE;
    },
    [at],
  );
  const copyAll = () => {
    const words = (drawn?.slice.steps ?? []).map(copyTextOf).filter(Boolean).join("\n\n");
    void copyText(words).then((done) => (done ? toast(REPOST_COPY.own.copied) : toast.error(REPOST_COPY.copyFailed)));
  };

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay style={scrimAt(LAYER.promptWindow)} />
        <Dialog.Content
          data-testid="copy-reader"
          aria-describedby={undefined}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (returnTo?.isConnected) returnTo.focus({ preventScroll: true });
          }}
          style={{ position: "fixed", inset: 0, zIndex: LAYER.promptWindow, background: t.bg, color: t.text, fontFamily: FIGTREE, display: "flex", flexDirection: "column", outline: "none", paddingTop: "env(safe-area-inset-top)" }}
        >
          <div style={{ flex: "none", display: "flex", alignItems: "center", gap: 8, minHeight: 56, padding: phone ? "0 8px" : "0 20px" }}>
            <Dialog.Close asChild>
              <button type="button" aria-label={REPOST_COPY.close} {...close.handlers} style={{ appearance: "none", border: 0, background: close.state.hovered ? t.control : "none", padding: 0, width: 44, height: 44, flex: "none", borderRadius: 8, color: t.text, display: "inline-flex", alignItems: "center", justifyContent: "center", cursor: "pointer", ...ring(close.state.focusVisible) }}>
                <MobileIcon name="close" size={22} />
              </button>
            </Dialog.Close>
            <div style={{ minWidth: 0 }}>
              <Dialog.Title style={{ margin: 0, fontFamily: FIGTREE, fontSize: 15, lineHeight: "20px", fontWeight: 600, color: t.text, ...oneLine }}>{name}</Dialog.Title>
              <FromLine work={work} />
            </div>
          </div>
          <div ref={scroller} data-testid="copy-scroll" style={{ flex: "1 1 auto", minHeight: 0, overflowY: "auto", overscrollBehavior: "contain", padding: phone ? "8px 12px calc(24px + env(safe-area-inset-bottom))" : "20px 40px 64px" }}>
            <div style={{ maxWidth: COLUMN, margin: "0 auto", ...(of === "step" && badge.includes(".") ? OWN_GROUND : null) }}>
              {of === "step" ? null : (
                <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
                  {of === "session" ? <ToolMark tool={tool} size={24} /> : null}
                  <div style={{ minWidth: 0 }}>
                    <h2 style={{ margin: 0, fontFamily: FIGTREE, fontSize: 20, lineHeight: "26px", fontWeight: 600, color: t.text, overflowWrap: "anywhere" }}>{names.title ?? name}</h2>
                    {harness ? <p style={small()}>{harness}</p> : null}
                  </div>
                </div>
              )}
              {kept ? (
                <p data-testid="copy-kept" style={{ ...small(t.text2), marginBottom: 16 }}>
                  {kept}
                </p>
              ) : null}
              {/* A reply's menu (Report, Hide) belongs to its tile: the copy opened has the two buttons under it, and Copy on each step. */}
              <PieceActionsProvider value={COPY_PIECE_ACTIONS}>
                <StepsFullContext.Provider value={ALL_OPEN}>
                  <ReadingListContext.Provider value={true}>
                    <PieceView piece={piece} build={{ id: null, slug: null }} saved={copy} prefer="saved" badge={of === "step" ? badge : undefined} name={name} phone={phone} noLink stepsOnly={of === "session"} testId="copy-steps" />
                  </ReadingListContext.Provider>
                </StepsFullContext.Provider>
              </PieceActionsProvider>
              {/* By day a control is the colour of the page it would stand on here, so these stand on a tile's ground. */}
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 16, ...(theme === "noon" ? { ["--control" as string]: t.module } : null) }}>
                <Button variant="secondary" onClick={copyAll} style={{ minHeight: 44 }}>
                  {REPOST_COPY.own.copy}
                </Button>
                {adding ? (
                  <AddToDraftMenu step={adding} label={REPOST_COPY.own.addToDraft}>
                    <Button variant="secondary" style={{ minHeight: 44 }}>
                      {REPOST_COPY.own.addToDraft}
                    </Button>
                  </AddToDraftMenu>
                ) : null}
              </div>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export default CopyReader;
