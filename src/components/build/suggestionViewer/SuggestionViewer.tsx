// SuggestionViewer: a build's suggested edits, full screen, one at a time (VW-02). The other viewers' frames and their one panel, with
// the step's two versions on the stage and, for the builder, what to do with the suggestion.
//
// USE THIS IS THE COMPOSER'S. Nothing is written here. The button goes to the composer's own address for the suggestion with the choice
// in the history entry's state (`carryChoice`), and `useUseThis` makes it there, as one step Undo puts back. A suggestion that adds or
// takes out tiles carries no choice: the composer's panel asks for each. Keep mine writes nothing, as there: the suggestion stays open,
// and the viewer closes.
//
// THE STEP opens above it, in the step viewer. Opened from inside the step viewer, it goes back to that one in place of a second.

import * as Dialog from "@radix-ui/react-dialog";
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type SyntheticEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";

import { LINK_COPIED, LINK_FAILED } from "@/components/build/PieceMenu";
import { ReportDialog } from "@/components/moderation/ReportDialog";
import { COMMENTS_SHEET } from "@/components/post/media/ConversationSheet";
import { useIsPhone } from "@/components/shell/useMinWidth";
import { Comments } from "@/components/social/Comments";
import type { PieceDirectory } from "@/components/social/pieces";
import { useAuth } from "@/contexts/AuthContext";
import { pieceAddress, pieceHash } from "@/lib/build/addresses";
import { choiceOf, openChoices, type SuggestionItem } from "@/lib/build/suggestionViewer";
import { carryChoice, type Choice } from "@/lib/build/useThis";
import { copyText } from "@/lib/connect/copyText";
import { DONE } from "@/lib/copy/copy";
import { useViewerLayer } from "@/lib/theme/overLayer";
import { LAYER } from "@/pages/site/compose/layers";

import type { ViewerStart } from "../sessionViewer/BuildViewers";
import { StepViewerGoProvider, useStepViewerGo } from "../stepViewer/stepViewerSource";
import { DesktopSuggestionViewer } from "./DesktopSuggestionViewer";
import { PhoneSuggestionViewer } from "./PhoneSuggestionViewer";
import type { VersionPlace } from "./SuggestionVersions";
import { contextOf, placeOf, whoOf, type SuggestionActs } from "./describeSuggestion";
import { SUGGESTION_VIEWER_COPY } from "./suggestionViewerCopy";
import { SuggestionViewerGoProvider } from "./suggestionViewerGo";

const BuildViewer = lazy(() => import("../sessionViewer/BuildViewer"));

export interface SuggestionViewerBuild {
  id: string;
  slug: string;
  builderId: string | null;
}

/** What the builder can do with one suggestion; null for a reader, and where there is nothing left to choose. */
export interface SuggestionDecision {
  place: string;
  who: string;
  choices: readonly Choice[];
  keepLater: boolean;
  onKeepLater: (next: boolean) => void;
  onUse: () => void;
  onKeepMine: () => void;
}

/** What both layouts are given. */
export interface SuggestionLayoutProps {
  build: SuggestionViewerBuild;
  items: readonly SuggestionItem[];
  index: number;
  onIndex: (next: number) => void;
  onClose: () => void;
  returnTo: HTMLElement | null;
  title: string;
  place: (item: SuggestionItem) => VersionPlace;
  stepHref: (item: SuggestionItem) => string | null;
  acts: (item: SuggestionItem) => SuggestionActs;
  decision: (item: SuggestionItem) => SuggestionDecision | null;
  /** The replies with their box. */
  renderConversation: (item: SuggestionItem, how: { sheet: boolean }) => ReactNode;
}

export interface SuggestionViewerProps {
  build: SuggestionViewerBuild;
  items: readonly SuggestionItem[];
  /** What each step is called now. */
  pieces: PieceDirectory | null;
  /** The comment to open on. */
  openId: string;
  /** What was pressed: the suggested version grows from it, and focus goes back to it. */
  returnTo: HTMLElement | null;
  onClose: () => void;
}

const stop = (event: SyntheticEvent) => event.stopPropagation();
const toKeys = (viewer: HTMLElement | null) => viewer?.querySelector<HTMLElement>("[data-viewer-keys]")?.focus({ preventScroll: true });

export function SuggestionViewer({ build, items, pieces, openId, returnTo, onClose }: SuggestionViewerProps) {
  const phone = useIsPhone();
  const layer = useViewerLayer();
  const { user, isLoggedIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const builder = Boolean(user?.id && user.id === build.builderId);

  /* Held by its id: a suggestion that arrives, or goes, while this is open does not move the one on screen. */
  const [id, setId] = useState(openId);
  const last = useRef(0);
  const found = items.findIndex((item) => item.id === id);
  const index = found >= 0 ? found : Math.max(0, Math.min(items.length - 1, last.current));
  last.current = index;
  const now = items[index];

  /* A link followed from inside it, or Use this: the page moves, so the viewer is done. */
  const here = useRef(location.key);
  useEffect(() => {
    if (here.current !== location.key) onClose();
  }, [location.key, onClose]);

  const [keep, setKeep] = useState<Readonly<Record<string, boolean>>>({});
  const [reporting, setReporting] = useState<{ type: "comment"; id: string } | null>(null);
  const [step, setStep] = useState<{ start: ViewerStart; from: HTMLElement | null } | null>(null);
  const closeStep = useCallback(() => setStep(null), []);
  const outer = useStepViewerGo();
  const openStep = useCallback(
    (node: string, from: HTMLElement | null) => {
      if (outer?.(build.slug, node)) onClose();
      else setStep({ start: { kind: "step", id: node }, from });
    },
    [outer, build.slug, onClose],
  );
  const goStep = useCallback(
    (slug: string, node: string) => {
      if (slug !== build.slug) return false;
      openStep(node, document.activeElement as HTMLElement | null);
      return true;
    },
    [build.slug, openStep],
  );
  const goSuggestion = useCallback(
    (slug: string, comment: string) => {
      if (slug !== build.slug || !items.some((item) => item.id === comment)) return false;
      setStep(null);
      setId(comment);
      return true;
    },
    [build.slug, items],
  );

  const place = useCallback((item: SuggestionItem) => placeOf(item, pieces), [pieces]);
  const layout: SuggestionLayoutProps = {
    build,
    items,
    index,
    onIndex: (next) => setId(items[next]?.id ?? id),
    onClose,
    returnTo,
    title: now ? SUGGESTION_VIEWER_COPY.title(contextOf(now, place(now)), whoOf(now).name) : "",
    place,
    stepHref: (item) => (item.step ? pieceAddress(build.slug, { kind: "node", id: item.step.id }) : null),
    acts: (item) => ({
      onOpenStep: item.step ? (from) => openStep(item.step?.id ?? "", from) : undefined,
      onCopy: () => void copyText(item.snapshot.payload.text ?? "").then((done) => done && toast(DONE.copied)),
      onCopyLink: () => void copyText(`${window.location.origin}${pieceAddress(build.slug, { kind: "comment", id: item.id })}`).then((done) => (done ? toast(LINK_COPIED) : toast.error(LINK_FAILED))),
      onReport: isLoggedIn && item.comment.authorId !== user?.id && !item.comment.isHidden ? () => setReporting({ type: "comment", id: item.id }) : undefined,
    }),
    decision: (item) => {
      const all = builder ? openChoices(item) : [];
      if (all.length === 0) return null;
      // Its tiles are taken or left one by one in the composer's panel, which merges the words itself.
      const choices = item.tiles.length > 0 ? all.filter((choice) => choice !== "both") : all;
      const keepLater = keep[item.id] ?? true;
      return {
        place: place(item).name,
        who: whoOf(item).handle,
        choices,
        keepLater,
        onKeepLater: (next) => setKeep((was) => ({ ...was, [item.id]: next })),
        onUse: () => navigate(`/compose/${build.id}?use=${encodeURIComponent(item.id)}`, item.tiles.length > 0 ? undefined : { state: carryChoice(item.id, choiceOf(choices, keepLater)) }),
        onKeepMine: onClose,
      };
    },
    renderConversation: (item, { sheet }) => (
      <Comments
        key={item.id}
        id="suggestion-viewer-replies"
        build={build}
        builderId={build.builderId}
        pieces={pieces}
        request={null}
        inViewer
        scope={{ nodeId: null, thread: item.id, box: SUGGESTION_VIEWER_COPY.replyTo(whoOf(item).at), head: SUGGESTION_VIEWER_COPY.replyCount, back: pieceHash({ kind: "comment", id: item.id }) }}
        sheet={sheet ? COMMENTS_SHEET : undefined}
      />
    ),
  };

  const fade = useRef<(() => void) | null>(null);
  const registerClose = useCallback((close: (() => void) | null) => {
    fade.current = close;
  }, []);

  if (!now) return null;
  return (
    <div style={{ display: "contents" }} onClick={(event) => event.stopPropagation()} onDoubleClick={stop} onKeyDown={stop} onPointerDown={stop} onPointerUp={stop} onMouseOver={stop} onFocus={stop}>
      <StepViewerGoProvider value={goStep}>
        <Dialog.Root open onOpenChange={(open) => (open ? undefined : onClose())}>
          <Dialog.Portal>
            <Dialog.Content
              aria-describedby={undefined}
              data-testid="suggestion-viewer"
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
                returnTo?.focus({ preventScroll: true });
              }}
              tabIndex={-1}
              style={{ position: "fixed", inset: 0, zIndex: layer, background: "transparent", outline: "none" }}
            >
              {phone ? <PhoneSuggestionViewer {...layout} /> : <DesktopSuggestionViewer {...layout} registerClose={registerClose} />}
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
        <ReportDialog target={reporting} onClose={() => setReporting(null)} layer={LAYER.confirm} />
      </StepViewerGoProvider>
      {step ? (
        <SuggestionViewerGoProvider value={goSuggestion}>
          <Suspense fallback={null}>
            <BuildViewer slug={build.slug} start={step.start} returnTo={step.from} onClose={closeStep} />
          </Suspense>
        </SuggestionViewerGoProvider>
      ) : null}
    </div>
  );
}

export default SuggestionViewer;
