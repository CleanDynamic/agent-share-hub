// StepViewer: one build's steps, then its Result, full screen, one at a time (ST-02 to ST-04). The picture viewer's frame with a step
// in it: below 768 `PhoneStepViewer`, from 768 `DesktopStepViewer`. The items are `stepViewerItemsOf`'s.
//
// WHAT A NUMBER DOES. A step's number moves the viewer to it. A piece inside a step (6.2), a session, a tool or a result named in
// the card is no item: its own window opens above the viewer, and closing it comes back to the card where it was read to. An id that
// is a piece opens its step with the piece's window above.
//
// WHERE IT IS NOT THE PAGE'S. Presses, keys and focus inside it never reach what it was opened from, though that is its React parent.
// It closes when the address changes, so a link in it (a profile, "Open in the build") goes where it says.

import * as Dialog from "@radix-ui/react-dialog";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type SyntheticEvent } from "react";
import { useLocation } from "react-router-dom";
import { toast } from "sonner";

import { FullPromptWindow, windowPrompts } from "@/components/build/FullPromptWindow";
import { PartWindow, allParts } from "@/components/build/PartWindow";
import { PieceActionsProvider, usePieceActions, type PieceActions } from "@/components/build/pieceActions";
import { StepWindowKitProvider, conversationHead, useStepWindowKit, type StepWindowKit } from "@/components/build/stepWindowKit";
import { useViewerActions, type ViewerActions } from "@/components/post/media/useViewerActions";
import { COMMENTS_SHEET } from "@/components/post/media/ConversationSheet";
import { PICTURE_INK } from "@/components/post/media/shade";
import { useIsPhone } from "@/components/shell/useMinWidth";
import { Comments } from "@/components/social/Comments";
import { useEngagement } from "@/hooks/useEngagement";
import { pieceAddress, pieceHash } from "@/lib/build/addresses";
import { readSessionsOf } from "@/lib/build/readSession";
import { outputsOfFiles, groupPlaces, stepGroupsOf } from "@/lib/build/stepGroups";
import { stepViewerItemsOf, type StepViewerItem, type StepViewerLink, type StepViewerStep } from "@/lib/build/stepViewer";
import type { ReaderResult } from "@/lib/build/readerSteps";
import type { BuildComment } from "@/lib/social/types";
import { parseRefTo, refTo } from "@/lib/build/thread";
import { useViewerLayer } from "@/lib/theme/overLayer";
import { inputNamesOf } from "@/pages/site/build/BuildSteps";

import { LinksHeldProvider, useLinksOf } from "../DefinedLinks";
import { MemberCrumbProvider, useGroupTrail, useMemberCrumb } from "../groupTrail";
import { groupDefinedBy } from "@/lib/build/groupCopy";
import { copyTo, parseLinkTo } from "@/lib/build/linkGroups";
import { MakingBar, MAKING_BAR } from "@/components/build/make/MakingBar";
import { useFollow } from "@/components/build/make/followContext";
import { DesktopStepViewer } from "./DesktopStepViewer";
import { PhoneStepViewer } from "./PhoneStepViewer";
import type { StepCardContext } from "./StepCard";
import type { StepWords } from "./stepItems";
import { StepMenu } from "./StepMenu";
import { STEP_VIEWER_COPY } from "./stepViewerCopy";
import { StepViewerGoProvider, type StepViewerSource, type StepViewerView } from "./stepViewerSource";
import { useStepActions, type StepActions } from "./useStepActions";

/** What both layouts are given. */
export interface StepLayoutProps {
  source: StepViewerSource;
  items: readonly StepViewerItem[];
  index: number;
  onIndex: (next: number) => void;
  onClose: () => void;
  returnTo: HTMLElement | null;
  ctx: StepCardContext;
  result: ReaderResult | null;
  actions: StepActions;
  /** The build's own, for the Result; null on a draft, and until its counts are read. */
  buildActions: ViewerActions | null;
  canOpen: (link: StepViewerLink) => boolean;
  onGo: (link: StepViewerLink) => void;
  /** RP-08: what a step says beside its title and in its place line, the same in both layouts. */
  words: Pick<StepWords, "menu" | "session">;
  /** The step's comments with its box; on the Result, the build's. `suggestAt`: Suggest an edit was pressed, so the box opens for the edit. */
  /** RE-13: the room the making bar takes at the foot, while the build is being made; 0 otherwise. */
  foot: number;
  renderConversation: (item: StepViewerItem, how: { sheet: boolean; suggestAt: number | null }) => ReactNode;
}

export interface StepViewerProps {
  source: StepViewerSource;
  view: StepViewerView;
  /** The step or piece to open on. RP-07: null, the Result. */
  openId: string | null;
  /** What was pressed: the card grows from it. */
  returnTo: HTMLElement | null;
  onClose: () => void;
  /** LP-12: the page moved under it, or its comment box was asked for: it leaves for good. Absent: `onClose`. */
  onLeft?: () => void;
  /** RP-08: opens a step's session, at that step. Absent: its place line is plain words. */
  onSession?: (key: string, step: string, from: HTMLElement) => void;
  /** VW-08: opens a piece that has a viewer of its own, over this one. False: it has none. */
  onPiece?: (id: string, from: HTMLElement | null) => boolean;
  /** Called once it has closed, to put focus back. Absent: `returnTo` takes it. */
  onClosed?: () => void;
}

const stop = (event: SyntheticEvent) => event.stopPropagation();
const NO_COMMENTS: readonly BuildComment[] = [];

/** Focus on the part of the viewer that hears the arrow keys. */
const toKeys = (viewer: HTMLElement | null) => viewer?.querySelector<HTMLElement>("[data-viewer-keys]")?.focus({ preventScroll: true });

export function StepViewer({ source, view, openId, returnTo, onClose, onLeft = onClose, onClosed, onSession, onPiece }: StepViewerProps) {
  const { build, tree, making } = source;
  const phone = useIsPhone();
  const layer = useViewerLayer();
  const location = useLocation();
  const items = useMemo(() => stepViewerItemsOf(tree, { title: build.title, making }, NO_COMMENTS), [tree, build.title, making]);
  const steps = useMemo(() => view.steps.map((entry) => entry.step), [view.steps]);
  const groups = useMemo(() => view.map.groups ?? [], [view.map.groups]);
  const names = useMemo(() => inputNamesOf(view.steps, groups, view.map.outputs), [view.steps, groups, view.map.outputs]);
  const outputs = useMemo(() => view.map.outputs ?? outputsOfFiles(steps, view.map.files), [steps, view.map]);
  const built = useMemo(() => [...(view.built ?? []), ...(view.made ?? [])].map((piece) => ({ step: piece.entry.step, madeBy: piece.madeBy, session: piece.session })), [view.built, view.made]);
  const whole = useMemo(() => ({ steps, groups, names, outputs, built, tree, credit: { build: build.title ?? "", by: build.by ?? "" } }), [steps, groups, names, outputs, built, tree, build.title, build.by]);
  /* The view's: a page gives the viewer the parts of `making` its steps are read from, which leaves the links out. */
  const held = useLinksOf({ making: view.making ?? making, build: whole });
  const indexOf = useCallback((id: string) => items.findIndex((item) => item.id === id), [items]);

  /* ── Where it is ── */

  const [start] = useState(() => {
    const at = openId === null ? items.length - 1 : indexOf(openId);
    if (at >= 0) return { index: at, piece: null };
    // A piece inside a step: its step, with the piece's window above.
    const holder = groupPlaces(stepGroupsOf(steps, tree)).get(openId ?? "")?.group.id;
    return { index: Math.max(0, holder ? indexOf(holder) : 0), piece: openId };
  });
  const [index, setIndex] = useState(start.index);
  /* RE-13: the bar moves the viewer, and moving the viewer moves the bar. */
  const follow = useFollow();
  const { moves, look } = follow ?? {};
  const toStep = follow?.step.stepId;
  const looked = useRef(start.index);
  useEffect(() => {
    if (!moves || !toStep) return;
    const at = indexOf(toStep);
    if (at < 0) return;
    looked.current = at;
    setIndex(at);
    // Once for each move the bar makes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moves]);
  useEffect(() => {
    if (looked.current === index) return;
    looked.current = index;
    look?.(items[index]?.kind === "step" ? items[index].id : null);
  }, [index, items, look]);
  /** The window above: a prompt's, or any other piece's, as a link's `to`. */
  const [prompt, setPrompt] = useState<string | null>(() => (start.piece && windowPrompts(steps).some((step) => step.id === start.piece) ? start.piece : null));
  const [part, setPart] = useState<string | null>(() => (start.piece && !prompt ? refTo({ kind: "node", id: start.piece }) : null));

  const trail = useGroupTrail((to, was) => {
    setPrompt(null);
    setPart(to);
    if (was !== undefined) setIndex(was);
  });
  const { leave } = trail;
  const at = useRef({ part, index });
  at.current = { part, index };
  const outer = useMemberCrumb();
  /** A window above closed: the group it was opened from is back, or the step is. */
  const closeWindow = () => {
    if (trail.back()) return;
    setPrompt(null);
    setPart(null);
  };

  const goTo = useCallback(
    (to: string) => {
      // LP-12: a piece opened from a group's window goes back to it. One opened from anywhere else forgets that way.
      const { part: open, index: was } = at.current;
      // LP-05: a group's window, over the step it was opened from.
      if (parseLinkTo(to)) return (leave(open, to, was), setPrompt(null), setPart(to));
      const target = parseRefTo(to);
      if (!target) return;
      // What was pressed has the focus. Whatever is open stays under it.
      if (target.kind === "node" && onPiece?.(target.id, document.activeElement as HTMLElement | null)) return;
      leave(open, to, was);
      const step = target.kind === "node" ? indexOf(target.id) : -1;
      setPrompt(null);
      setPart(null);
      if (step >= 0) setIndex(step);
      else if (target.kind === "node" && windowPrompts(steps).some((step) => step.id === target.id)) setPrompt(target.id);
      else setPart(to);
    },
    [indexOf, steps, leave, onPiece],
  );
  const goLink = useCallback((link: StepViewerLink) => goTo(refTo({ kind: link.session === undefined ? "node" : "session", id: link.id })), [goTo]);
  const openable = useMemo(() => new Set([...allParts(steps), ...built.map((piece) => piece.step)].map((step) => step.id)), [steps, built]);
  const canOpen = useCallback((link: StepViewerLink) => link.item !== null || link.session !== undefined || openable.has(link.id), [openable]);
  const goInside = useCallback(
    (slug: string, id: string) => {
      if (slug !== build.slug) return false;
      goTo(refTo({ kind: "node", id }));
      return true;
    },
    [build.slug, goTo],
  );

  /* A link followed from inside it: the page moves, so the viewer is done. */
  const here = useRef(location.key);
  useEffect(() => {
    if (here.current !== location.key) onLeft();
  }, [location.key, onLeft]);

  /* ── What it does ── */

  const stepIds = useMemo(() => items.flatMap((item) => (item.kind === "step" ? [item.id] : [])), [items]);
  const stepActions = useStepActions(build, stepIds);
  /* LP-10: a step that a group is set up in copies as that, in the group's Copy window. */
  const actions = useMemo(
    () => ({
      ...stepActions,
      onCopy: (item: StepViewerStep) => {
        const group = groupDefinedBy(item.entry.step, held.groups);
        if (group) goTo(copyTo(group.id));
        else stepActions.onCopy(item);
      },
    }),
    [stepActions, held.groups, goTo],
  );
  const own = useEngagement(source.engagement || !build.published ? [] : [build.id]);
  const engagement = source.engagement ?? (own.loaded ? { counts: own.counts[build.id], liked: own.liked.has(build.id), saved: own.saved.has(build.id) } : null);
  const request = { build: { id: build.id, slug: build.slug, title: build.title ?? "" }, items: [], index: 0, srcByPath: new Map(), returnTo };
  const buildActions = useViewerActions(request, build.published && engagement ? { build: request.build, items: [], srcByPath: request.srcByPath, engagement, rebuildCount: build.rebuildCount } : null);

  /* A window's Comment, or a menu's, is the page's comment box: the viewer leaves first, with whatever it stands over. */
  const pageKit = useStepWindowKit();
  const kit = useMemo<StepWindowKit | null>(
    () =>
      pageKit && {
        ...pageKit,
        onComment: (target) => (onLeft(), pageKit.onComment(target)),
        onSuggest: (id) => (onLeft(), pageKit.onSuggest(id)),
        onShareOutput: pageKit.onShareOutput && ((id) => (onLeft(), pageKit.onShareOutput?.(id))),
      },
    [pageKit, onLeft],
  );
  const pageActions = usePieceActions();
  const menu = useMemo<PieceActions>(
    () => ({
      ...(pageActions?.comment ? { comment: (size, piece) => (onLeft(), pageActions.comment?.(size, piece)) } : null),
      ...(pageActions?.suggest ? { suggest: (size, piece) => (onLeft(), pageActions.suggest?.(size, piece)) } : null),
    }),
    [pageActions, onLeft],
  );

  const say = useCallback((words: string) => void toast(words), []);
  const ctx = useMemo<StepCardContext>(() => ({ phone, parts: { steps, groups, names, outputs, tree }, onGo: goTo, say }), [phone, tree, steps, groups, names, outputs, goTo, say]);
  const sessions = useMemo(() => new Set(onSession ? readSessionsOf(view).map((session) => session.key) : []), [onSession, view]);
  const words = useMemo<StepLayoutProps["words"]>(
    () => ({
      menu: ({ id, number }) => (actions.menu ? <StepMenu id={id} number={number} actions={actions.menu} phone={phone} style={phone ? { color: PICTURE_INK, marginRight: -12 } : undefined} /> : null),
      session: ({ id, place }) => {
        const key = place.sessionKey;
        const href = key && sessions.has(key) ? pieceAddress(build.slug, { kind: "session", id: key }) : null;
        return key && href && onSession ? { href, onGo: (from) => onSession(key, id, from) } : undefined;
      },
    }),
    [actions.menu, phone, sessions, build.slug, onSession],
  );
  const onPage = useCallback((id: string) => indexOf(id) >= 0, [indexOf]);
  const last = items[items.length - 1];
  const layout: StepLayoutProps = {
    source,
    items,
    index,
    onIndex: setIndex,
    onClose,
    returnTo,
    ctx,
    result: view.results.find((one) => one.id === last.id) ?? null,
    actions,
    buildActions,
    canOpen,
    onGo: goLink,
    words,
    foot: follow ? (phone ? MAKING_BAR.phone + (follow.asks.length > 0 ? MAKING_BAR.phoneChange : 0) : MAKING_BAR.desktop) : 0,
    renderConversation: (item, { sheet, suggestAt }) => (
      <Comments
        key={item.kind === "step" ? item.id : "result"}
        id="step-viewer-comments"
        build={build}
        builderId={build.builderId}
        pieces={source.pieces}
        request={suggestAt === null || item.kind !== "step" ? null : { at: suggestAt, piece: { kind: "step", id: item.id }, mode: "suggest" }}
        inViewer
        scope={item.kind !== "step" ? undefined : {
          nodeId: item.id,
          box: STEP_VIEWER_COPY.commentOn(item.number),
          head: (comments, suggestions) => conversationHead(comments, item.entry.step.credit, suggestions),
          back: pieceHash({ kind: "node", id: item.id }),
        }}
        sheet={sheet ? COMMENTS_SHEET : undefined}
      />
    ),
  };

  const fade = useRef<(() => void) | null>(null);
  const registerClose = useCallback((close: (() => void) | null) => {
    fade.current = close;
  }, []);
  /** Focus goes back to the number or row that opened a window above. */
  const opener = useRef<HTMLElement | null>(null);
  if (!prompt && !part && typeof document !== "undefined") opener.current = document.activeElement as HTMLElement | null;
  const backToCard = (event: Event) => {
    event.preventDefault();
    if (trail.moved()) return;
    const at = opener.current;
    if (at?.isConnected && at !== document.body) at.focus({ preventScroll: true });
    else toKeys(document.querySelector<HTMLElement>('[data-testid="step-viewer"]'));
  };

  return (
    <LinksHeldProvider value={held}>
    <MemberCrumbProvider value={trail.crumb ?? outer}>
    <div style={{ display: "contents" }} onClick={(event) => event.stopPropagation()} onDoubleClick={stop} onKeyDown={stop} onPointerDown={stop} onPointerUp={stop} onMouseOver={stop} onFocus={stop}>
      <StepViewerGoProvider value={goInside}>
        <PieceActionsProvider value={menu}>
          <Dialog.Root open onOpenChange={(open) => (open ? undefined : onClose())}>
            <Dialog.Portal>
              <Dialog.Content
                aria-describedby={undefined}
                data-testid="step-viewer"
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
                  // A button that went with its item (a number, Next at the end) leaves focus on the dialog, which hears no arrows.
                  if (event.target === event.currentTarget) toKeys(event.currentTarget);
                }}
                onCloseAutoFocus={(event) => {
                  event.preventDefault();
                  if (onClosed) onClosed();
                  else returnTo?.focus({ preventScroll: true });
                }}
                tabIndex={-1}
                style={{ position: "fixed", inset: 0, zIndex: layer, background: "transparent", outline: "none" }}
              >
                {phone ? <PhoneStepViewer {...layout} /> : <DesktopStepViewer {...layout} registerClose={registerClose} />}
                {follow ? <MakingBar phone={phone} onPage={onPage} /> : null}
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
          <StepWindowKitProvider kit={kit}>
            <FullPromptWindow steps={steps} groups={groups} openId={prompt} mode="reader" names={names} outputs={outputs} onClose={closeWindow} onGo={goTo} onCloseAutoFocus={backToCard} />
            <PartWindow tree={tree} steps={steps} groups={groups} names={names} outputs={outputs} open={part} place={trail.place} onClose={closeWindow} onGo={goTo} setupItems={view.setupItems} built={built} results={view.results} onCloseAutoFocus={backToCard} />
          </StepWindowKitProvider>
        </PieceActionsProvider>
      </StepViewerGoProvider>
    </div>
    </MemberCrumbProvider>
    </LinksHeldProvider>
  );
}

export default StepViewer;
