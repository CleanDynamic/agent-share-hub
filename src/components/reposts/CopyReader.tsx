/* RP-05: a copy, opened. The whole screen: Close, what it is and where it is from, then every step of it open, in one scroll. A step pressed on
   the session's card opens it at that step; one step opens on its own.

   It is part of the post it is in, so it has no address, no comments, no Repost and no Rebuild. It can be copied, and added to a draft of the
   reader's own, which credits its builder. Everything here is from the copy: nothing is read. A session is read here in the same column as a
   build's (`SessionScroll`, RP-07). */

import * as Dialog from "@radix-ui/react-dialog";
import { useMemo } from "react";
import { toast } from "sonner";

import { Button } from "@/components/brand/Button";
import { MobileIcon } from "@/components/brand/MobileIcon";
import { COPY_PIECE_ACTIONS, PieceActionsProvider } from "@/components/build/pieceActions";
import { PieceView } from "@/components/build/PieceView";
import { savedSliceOf } from "@/components/build/savedSlice";
import { onPage } from "@/components/build/sessionViewer/SessionBar";
import { ALL_OPEN, READING_COLUMN, SessionScroll } from "@/components/build/sessionViewer/SessionScroll";
import { useIsPhone } from "@/components/shell/useMinWidth";
import { useResolvedTheme } from "@/contexts/ThemeContext";
import { readSessionsOf } from "@/lib/build/readSession";
import { copyText } from "@/lib/connect/copyText";
import type { PieceToCopy } from "@/lib/openbuilds/addPieceToDraft";
import { keptLine } from "@/lib/openbuilds/copyKept";
import { REPOST_COPY } from "@/lib/reposts/copy";
import { copyNames, type OwnWork } from "@/lib/reposts/ownWork";
import { useBackCloses } from "@/lib/routing/backLayers";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";
import { copyTextOf } from "@/pages/site/build/BuildSteps";
import { ReadingListContext } from "@/pages/site/compose/BuildList";
import { LAYER } from "@/pages/site/compose/layers";
import { scrimAt } from "@/pages/site/compose/modalRecipes";
import { StepsFullContext } from "@/pages/site/compose/stepFull";
import { AddToDraftMenu } from "@/pages/site/openbuilds/AddToDraft";

import { FromLine, OWN_GROUND, nameOf, pieceKeyOf } from "./OwnWork";
import { oneLine, small } from "./repostParts";

/** There is nothing behind a copy to read. */
const NO_BUILD = { id: null, slug: null };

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
  // One layer at a time: over a viewer, or its comments' sheet, Back closes the copy alone.
  useBackCloses(onClose);
  const phone = useIsPhone();
  const theme = useResolvedTheme();
  const close = useInteractive<HTMLButtonElement>();
  const { of, ref, copy } = work;
  const piece = useMemo(() => pieceKeyOf({ of, ref }), [of, ref]);
  const names = copyNames(work);
  const badge = names.number ?? "·";
  const drawn = useMemo(() => savedSliceOf(copy, piece, theme, of === "step" ? { badge } : {}), [copy, piece, theme, of, badge]);
  const name = nameOf(work);
  /** RP-07: a session is read in the same column a build's is, with the numbers its copy keeps. */
  const read = useMemo(() => {
    if (of !== "session" || !drawn) return null;
    const { slice, view } = drawn;
    const numbered = { ...view, steps: slice.steps, map: { ...view.map, groups: slice.groups, outputs: slice.outputs } };
    const session = readSessionsOf(numbered)[0];
    return session ? { view: numbered, session: { ...session, name: names.title ?? name } } : null;
  }, [of, drawn, names.title, name]);
  const kept = keptLine(copy);
  const adding = toCopy(work);

  const copyAll = () => {
    const words = (drawn?.slice.steps ?? []).map(copyTextOf).filter(Boolean).join("\n\n");
    void copyText(words).then((done) => (done ? toast(REPOST_COPY.own.copied) : toast.error(REPOST_COPY.copyFailed)));
  };

  const keptWords = kept ? (
    <p data-testid="copy-kept" style={{ ...small(t.text2), marginBottom: 16 }}>
      {kept}
    </p>
  ) : null;
  const foot = (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 16, ...onPage(theme) }}>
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
  );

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
          {/* A reply's menu (Report, Hide) belongs to its tile: the copy opened has the two buttons under it, and Copy on each step. */}
          <PieceActionsProvider value={COPY_PIECE_ACTIONS}>
            {read ? (
              <SessionScroll session={read.session} view={read.view} build={NO_BUILD} phone={phone} start={at} before={keptWords} after={foot} testId="copy-scroll" />
            ) : (
              <div data-testid="copy-scroll" style={{ flex: "1 1 auto", minHeight: 0, overflowY: "auto", overscrollBehavior: "contain", padding: phone ? "8px 12px calc(24px + env(safe-area-inset-bottom))" : "20px 40px 64px" }}>
                <div style={{ maxWidth: READING_COLUMN, margin: "0 auto", ...(of === "step" && badge.includes(".") ? OWN_GROUND : null) }}>
                  {of === "step" ? null : <h2 style={{ margin: "0 0 16px", fontFamily: FIGTREE, fontSize: 20, lineHeight: "26px", fontWeight: 600, color: t.text, overflowWrap: "anywhere" }}>{names.title ?? name}</h2>}
                  {keptWords}
                  <StepsFullContext.Provider value={ALL_OPEN}>
                    <ReadingListContext.Provider value={true}>
                      <PieceView piece={piece} build={NO_BUILD} saved={copy} prefer="saved" badge={of === "step" ? badge : undefined} name={name} phone={phone} noLink testId="copy-steps" />
                    </ReadingListContext.Provider>
                  </StepsFullContext.Provider>
                  {foot}
                </div>
              </div>
            )}
          </PieceActionsProvider>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export default CopyReader;
