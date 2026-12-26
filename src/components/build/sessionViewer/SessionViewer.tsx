/* SessionViewer: one of a build's sessions, read from its first step to its last in one scroll (RP-07). The step viewer's frame with a
   session in it: the bar stays, the steps go by under it, and from 768 the one panel of every viewer says what the session is.

   Everything in the panel and at the foot of the phone is the session's, so nothing there changes as the reader scrolls. Scrolling only
   scrolls: nothing closes it or changes session but a button, a key, or Back. It has no address of its own.

   RP-08: each step has its own Comment and Repost under it. Comment puts that step's conversation where the session's is, until Back to the
   session or another session; what is typed in either is kept while the viewer is open.

   A session left by Next is where it was when the reader comes back with Previous, for as long as the viewer is open. */

import * as Dialog from "@radix-ui/react-dialog";
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type SyntheticEvent } from "react";
import { Link, useLocation } from "react-router-dom";

import { Button } from "@/components/brand/Button";
import { COMMENTS_SHEET, ConversationSheet } from "@/components/post/media/ConversationSheet";
import { Pills } from "@/components/post/media/ViewerBlock";
import type { ViewerItemDescription } from "@/components/post/media/viewerItem";
import { PANEL_RULE, ViewerPanel } from "@/components/post/media/ViewerPanel";
import { PANEL, VIEWER_DESKTOP } from "@/components/post/media/viewerRecipe";
import { By } from "@/components/reposts/repostParts";
import { useIsPhone } from "@/components/shell/useMinWidth";
import { Comments, type CommentScope } from "@/components/social/Comments";
import { KeptWordsContext, type KeptWords } from "@/components/social/keptWords";
import { useResolvedTheme } from "@/contexts/ThemeContext";
import { pieceAddress, pieceHash } from "@/lib/build/addresses";
import { stepLabel } from "@/lib/build/graph";
import type { ReaderStep } from "@/lib/build/readerSteps";
import { readSessionsOf, type ReadSession } from "@/lib/build/readSession";
import { useBackCloses } from "@/lib/routing/backLayers";
import { useViewerLayer } from "@/lib/theme/overLayer";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";
import type { ReaderBuildView } from "@/pages/site/build/readerView";

import { STEP_WINDOW_COPY } from "../stepWindowKit";
import { StepViewerGoProvider, type StepViewerSource, type StepViewerView } from "../stepViewer/stepViewerSource";
import { SessionBar, onPage } from "./SessionBar";
import { SessionScroll, type SessionPlace, type SessionScrollHandle, type SessionScrollProps } from "./SessionScroll";
import { SESSION_VIEWER_COPY, sessionLine, sessionName, stepName } from "./sessionViewerCopy";
import { StepFeetContext, StepFoot, type StepFeet } from "./StepFoot";
import { useSessionActions } from "./useSessionActions";

/** Which session, and the step in it to be at. A new one moves a viewer that is open. */
export interface SessionAt {
  key: string;
  step?: string | null;
}

export interface SessionViewerProps {
  source: StepViewerSource;
  view: StepViewerView;
  at: SessionAt;
  onClose: () => void;
  /** The page moved under it: it leaves for good. */
  onLeft: () => void;
  /** Called once it has closed, to put focus back. */
  onClosed: () => void;
  /** After the last session, where the build has a result. */
  onResult?: (from: HTMLElement) => void;
  /** RP-08: a step of it, on its own in the step viewer, over this. */
  onOpenStep?: (id: string, from: HTMLElement) => void;
}

/** The conversation's section, its heading, and its box, or the way in for a reader who is signed out. */
const CONVERSATION = "session-viewer-comments";
const CONVERSATION_HEAD = `#${CONVERSATION}-heading`;
const CONVERSATION_BOX = `#${CONVERSATION} [data-comment-words], #${CONVERSATION} [data-testid="comments-sign-in"]`;

/** One for every drawing of the session, so its steps are left alone. */
const stepFoot = (entry: ReaderStep) => <StepFoot step={entry.step} />;

const stop = (event: SyntheticEvent) => event.stopPropagation();

/** What a step's tile is drawn from: the page's own view, with nothing where the page has nothing. */
export const readerOf = (view: StepViewerView): ReaderBuildView =>
  ({ tree: [], built: [], changed: [], made: [], setup: {}, setupItems: [], madeBy: {}, need: [], counts: "", mapAvailable: false, ...view }) as unknown as ReaderBuildView;

/** The steps are drawn again only when they change: not for the bar's "Step 5", nor for the row's counts. */
const Scroll = memo(SessionScroll);

function describe(session: ReadSession, build: StepViewerSource["build"]): ViewerItemDescription {
  const address = pieceAddress(build.slug, { kind: "session", id: session.key });
  const title = build.title?.trim();
  return {
    context: { words: [SESSION_VIEWER_COPY.place(session.number, session.of), session.harness].filter(Boolean).join(" · ") },
    title: session.title ?? sessionLine(session),
    meta: null,
    story: {
      text: (
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {title && address ? (
            <Link to={address} data-testid="session-build" style={{ color: t.text2, textDecoration: "none", overflowWrap: "anywhere" }}>
              {title}
            </Link>
          ) : null}
          {build.builder ? <By person={build.builder} /> : null}
        </div>
      ),
    },
  };
}

function End({ onPrevious, onNext, onResult }: { onPrevious: (() => void) | null; onNext: (() => void) | null; onResult?: (from: HTMLElement) => void }) {
  const theme = useResolvedTheme();
  return (
    <div data-testid="session-end" style={{ ...onPage(theme), display: "flex", flexDirection: "column", alignItems: "center", gap: 12, padding: "20px 0 8px" }}>
      <p style={{ margin: 0, fontFamily: FIGTREE, fontSize: 15, lineHeight: "22px", color: t.label }}>{SESSION_VIEWER_COPY.end}</p>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 8 }}>
        {onPrevious ? (
          <Button variant="secondary" onClick={onPrevious} style={{ minHeight: 44 }}>
            {SESSION_VIEWER_COPY.previous}
          </Button>
        ) : null}
        {onNext ? (
          <Button variant="secondary" onClick={onNext} style={{ minHeight: 44 }}>
            {SESSION_VIEWER_COPY.next}
          </Button>
        ) : onResult ? (
          <Button variant="secondary" onClick={(event) => onResult(event.currentTarget)} style={{ minHeight: 44 }}>
            {SESSION_VIEWER_COPY.result}
          </Button>
        ) : null}
      </div>
    </div>
  );
}

/** The session on the screen, and where it was opened at. `n`: each visit is its own scroll. */
interface Visit {
  key: string;
  start: string | SessionPlace | null;
  n: number;
}

export function SessionViewer({ source, view, at, onClose, onLeft, onClosed, onResult, onOpenStep }: SessionViewerProps) {
  const phone = useIsPhone();
  const layer = useViewerLayer();
  const location = useLocation();
  const { build } = source;
  const sessions = useMemo(() => readSessionsOf(view), [view]);
  const reader = useMemo(() => readerOf(view), [view]);
  const [visit, setVisit] = useState<Visit>(() => ({ key: at.key, start: at.step ?? null, n: 0 }));
  const index = sessions.findIndex((session) => session.key === visit.key);
  const session = sessions[index] as ReadSession | undefined;
  const [reading, setReading] = useState(0);
  const scroll = useRef<SessionScrollHandle | null>(null);
  const content = useRef<HTMLDivElement | null>(null);
  const actions = useSessionActions(build, session);
  /** RP-08: the step whose comments are on the screen; null for the session's own. */
  const [about, setAbout] = useState<string | null>(null);

  /* ── Moving about ── */

  const places = useRef(new Map<string, SessionPlace>());
  const to = useCallback((key: string, start: Visit["start"]) => {
    setVisit((was) => {
      const place = scroll.current?.place();
      if (place) places.current.set(was.key, place);
      return { key, start, n: was.n + 1 };
    });
    setAbout(null);
  }, []);
  const before = sessions[index - 1]?.key;
  const after = sessions[index + 1]?.key;
  const onPrevious = useMemo(() => (index > 0 && before ? () => to(before, places.current.get(before) ?? null) : null), [index, before, to]);
  const onNext = useMemo(() => (after ? () => to(after, null) : null), [after, to]);
  const onStep = useCallback((id: string) => scroll.current?.go(id), []);

  /* Asked to be somewhere else while it is open: from a step opened over it. */
  const asked = useRef(at);
  useEffect(() => {
    if (asked.current === at) return;
    asked.current = at;
    if (at.key !== visit.key) to(at.key, at.step ?? null);
    else if (at.step) scroll.current?.go(at.step);
  }, [at, visit.key, to]);

  /* The button that was pressed may have gone with its session: the scroll has the focus, so the keys move it. */
  useLayoutEffect(() => {
    const now = document.activeElement as HTMLElement | null;
    if (visit.n > 0 && (!now || now === document.body || !content.current?.contains(now) || now === content.current || now.style.visibility === "hidden")) scroll.current?.focus();
  }, [visit.n]);

  /* RP-08: a step pressed in its comments opens over it, as its number does. */
  const goInside = useCallback(
    (slug: string, id: string) => {
      if (slug !== build.slug || !onOpenStep) return false;
      onOpenStep(id, document.activeElement as HTMLElement);
      return true;
    },
    [build.slug, onOpenStep],
  );

  /* A link followed from inside it: the page moves, so the viewer is done. */
  const here = useRef(location.key);
  useEffect(() => {
    if (here.current !== location.key) onLeft();
  }, [location.key, onLeft]);

  /* ── The conversation: the session's, or one of its steps' ── */

  const [sheet, setSheet] = useState<HTMLElement | null>(null);
  const closeSheet = useCallback(() => {
    setSheet(null);
    setAbout(null);
  }, []);
  useBackCloses(closeSheet, sheet !== null);
  const [typed] = useState<KeptWords>(() => new Map());
  /** Where the focus goes, once the conversation asked for is drawn. */
  const [focusOn, setFocusOn] = useState<{ at: string } | null>(null);
  useLayoutEffect(() => {
    if (focusOn) document.querySelector<HTMLElement>(focusOn.at)?.focus();
  }, [focusOn]);
  const onComment = useCallback(
    (id: string, from: HTMLElement) => {
      setAbout(id);
      // The sheet focuses its own box.
      if (phone) setSheet(from);
      else setFocusOn({ at: CONVERSATION_BOX });
    },
    [phone],
  );
  const onBack = useCallback(() => {
    setAbout(null);
    setFocusOn({ at: CONVERSATION_HEAD });
  }, []);
  const feet = useMemo<StepFeet | null>(() => (actions.steps ? { ...actions.steps, onComment, phone } : null), [actions.steps, onComment, phone]);
  const asStep = session?.steps.find((entry) => entry.step.id === about);
  const conversation = (of: ReadSession, inSheet: boolean): ReactNode => {
    const step = asStep?.step;
    const name = step && stepLabel(step.number);
    const scope: CommentScope =
      step && name
        ? { nodeId: step.id, box: STEP_WINDOW_COPY.commentOn(name), head: (comments, suggestions) => SESSION_VIEWER_COPY.conversation(comments, suggestions, name), back: pieceHash({ kind: "node", id: step.id }), beside: { words: SESSION_VIEWER_COPY.back, onPress: onBack } }
        : { nodeId: null, session: { key: of.key, firstStep: of.steps[0]?.step.id ?? null }, box: SESSION_VIEWER_COPY.comment(of.number), head: SESSION_VIEWER_COPY.conversation, back: pieceHash({ kind: "session", id: of.key }) };
    return (
      <KeptWordsContext.Provider value={{ store: typed, of: step?.id ?? of.key }}>
        <Comments key={step?.id ?? of.key} id={CONVERSATION} build={build} builderId={build.builderId} pieces={source.pieces} request={null} inViewer scope={scope} sheet={inSheet ? COMMENTS_SHEET : undefined} />
      </KeptWordsContext.Provider>
    );
  };

  const drawn = useMemo<SessionScrollProps["session"] | null>(() => (session ? { ...session, name: session.title ?? sessionLine(session) } : null), [session]);
  const end = useMemo(() => <End onPrevious={onPrevious} onNext={onNext} onResult={onResult} />, [onPrevious, onNext, onResult]);
  const gone = !session;
  useEffect(() => {
    if (gone) onClose();
  }, [gone, onClose]);
  if (!session || !drawn) return null;

  const column = (
    <div style={{ flex: "1 1 auto", minWidth: 0, display: "flex", flexDirection: "column", minHeight: 0 }}>
      <SessionBar key={session.key} session={session} at={reading} phone={phone} onPrevious={onPrevious} onNext={onNext} onStep={onStep} />
      <StepFeetContext.Provider value={feet}>
        <Scroll key={visit.n} ref={scroll} session={drawn} view={reader} build={build} phone={phone} start={visit.start} onReading={setReading} onOpenStep={onOpenStep} under={stepFoot} after={end} testId="session-scroll" />
      </StepFeetContext.Provider>
      {phone ? (
        <div data-testid="session-foot" style={{ flex: "none", background: t.module, borderTop: PANEL_RULE, padding: "10px 16px calc(12px + env(safe-area-inset-bottom))", display: "flex", flexDirection: "column", gap: 10 }}>
          <p style={{ margin: 0, fontFamily: FIGTREE, fontSize: 13, lineHeight: "18px", color: t.label, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{sessionLine(session)}</p>
          <Pills pills={actions.pills(setSheet)} />
        </div>
      ) : null}
    </div>
  );

  return (
    <div style={{ display: "contents" }} onClick={(event) => event.stopPropagation()} onDoubleClick={stop} onKeyDown={stop} onPointerDown={stop} onPointerUp={stop} onMouseOver={stop} onFocus={stop}>
      <StepViewerGoProvider value={goInside}>
        <Dialog.Root open onOpenChange={(open) => (open ? undefined : onClose())}>
          <Dialog.Portal>
            <Dialog.Content
              ref={content}
              aria-describedby={undefined}
              data-testid="session-viewer"
              data-viewer-shape={phone ? "phone" : "desktop"}
              data-session-key={session.key}
              onOpenAutoFocus={(event) => {
                event.preventDefault();
                scroll.current?.focus();
              }}
              onCloseAutoFocus={(event) => {
                event.preventDefault();
                onClosed();
              }}
              style={{ position: "fixed", inset: 0, zIndex: layer, background: t.bg, color: t.text, fontFamily: FIGTREE, display: "flex", outline: "none", paddingTop: "env(safe-area-inset-top)" }}
            >
              <Dialog.Title style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clipPath: "inset(50%)", margin: 0 }}>{sessionName(session)}</Dialog.Title>
              {column}
              {phone ? null : (
                <aside aria-label={SESSION_VIEWER_COPY.panel} data-viewer-panel="" style={{ flex: "none", width: VIEWER_DESKTOP.panelWidth, boxSizing: "border-box", padding: PANEL.side, background: t.module, borderLeft: PANEL_RULE, overflowY: "auto", overscrollBehavior: "contain" }}>
                  <ViewerPanel index={index} count={sessions.length} describe={(which) => describe(sessions[which], build)} actions={actions.panel} conversation={build.published ? conversation(session, false) : null} />
                </aside>
              )}
              {sheet ? (
                <ConversationSheet title={asStep ? stepName(asStep.step.number, asStep.title) : sessionName(session)} focusBox onClose={closeSheet} returnTo={sheet}>
                  {conversation(session, true)}
                </ConversationSheet>
              ) : null}
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </StepViewerGoProvider>
    </div>
  );
}

export default SessionViewer;
