// The comments on a build, and on its parts (RC-P17).
//
// ONE SECTION UNDER THE TAB PANEL, id="comments". The header's Comment action
// scrolls here and focuses the box (RC-P16); a part's marker in the Anatomy
// does the same with that part attached; /b2/<slug>#comments lands here.
//
// WHAT A COMMENT IS DRAWN AS. The avatar (the existing component, 26px), the
// name linking to the maker's profile, when it was written in DM Mono 12, an
// "on part …" chip when it is about one part, the words as plain text with
// their line breaks kept — never as HTML — and then its text actions. Top-level
// comments are oldest first, 17 apart; a reply sits under its comment, 17 in,
// behind a 1px --line on its leading side, and cannot itself be answered
// ⟦law-of-continuity⟧. No comment is boxed ⟦law-of-common-region › When
// Containment Is Counterproductive⟧: a conversation is a column of voices, not
// a stack of cards.
//
// DENSER SINCE UI-P59 (the density sweep): every size here is its old value
// through design/prompts/README-density.md, the spacing on SPACE_COMPACT (32px
// avatar → 26, 24 apart → 17). Controls drawn 44 tall are 36, and keep 44 on a
// phone, the touch target.
//
// AT MOST THREE ACTIONS ON A COMMENT ⟦hicks-law › Budgets⟧: somebody else's
// comment offers Reply; your own offers Reply, Edit and, 16 further along,
// Delete — tertiary, last, and confirmed in a dialog whose primary button says
// what it does, "Delete comment" (STATES.md rows 16 and 17). All of them are
// visible at rest; none waits for a hover ⟦critique-affordance › Action
// Discoverability⟧. "Post" is secondary (row 2): the page's one filled button
// is in its header ⟦von-restorff-effect⟧.
//
// TWO REQUESTS, NEAR THE VIEWPORT ⟦neoscale-performance⟧: nothing is asked
// until the section is within 400px of the screen, or at once when the address
// ends #comments. Then the first page of comments and the parts' counts, one
// request each (useBuildComments). "Show more comments" asks for the next 50.
//
// CS-07, COMMENTS CARRY WORK. A comment can carry a quote of a piece, a suggested edit of one, or an output (CommentWork.tsx). The box
// is given the piece it was opened for (a `CommentRequest`, from the piece menu or a window's Comment on Step 4) and draws it as the
// composer's tile above the box; a posted comment draws it again, as the comment kept it, with "Changed since this comment" when the
// live piece differs. Deleting a comment that has replies keeps them under "Comment deleted". Until the database has the columns
// (`CommentPage.workAvailable`) the work controls are hidden, a piece is attached by its step as before, and Delete is the old one.
//
// RP-08, YOUR OWN WORK IN A COMMENT. Every box has Attach work (CommentOwnWork.tsx): builds, sessions and steps of the writer's own, any
// number, with words or without. A box holding a quote, a suggestion or an output carries that instead. A draft's piece is checked for keys
// by the server before anything is written (postComment.ts), and why it stopped is said under the box.
//
// A COMMENT'S WORDS NEVER REACH AN ERROR OR A LOG ⟦neoscale-error-monitoring
// › Privacy⟧: a refusal is reported by the data layer with ids and a code, and
// this section says only "Something went wrong." or "You don't have access to
// this." (row 21) — and keeps what the reader typed in its box.

import { Fragment, useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { updateEngagement } from "@/hooks/useEngagement";
import { useLiveComments } from "@/hooks/useLiveComments";
import { NewPill } from "@/components/shell/NewPill";
import { commentWatchAddress } from "@/lib/watch/watches";
import { ReportDialog } from "@/components/moderation/ReportDialog";
import {
  COMMENTS_KEY,
  appendComment,
  bumpPartCount,
  markCommentDeleted,
  removeComment,
  replaceComment,
  useCommentPages,
  usePartCommentCounts,
} from "@/hooks/useBuildComments";
import { isPermissionError } from "@/lib/errors/permission";
import {
  WORK_COPY,
  commentTime,
  deleteComment,
  editComment,
  isDeleted,
  nestComments,
  pieceKeyOf,
  placeLabel,
  type AddCommentInput,
  type BuildComment,
  type CommentThread,
  type PieceKey,
} from "@/lib/social";
import { postComment } from "@/lib/social/postComment";
import { uploadEntryMedia } from "@/lib/openbuilds/media";
import type { OwnPiece } from "@/lib/reposts/ownWork";
import { buttonStyle, chipStyle, ring, skeletonStyle } from "@/lib/theme/controls";
import { PANEL } from "@/components/post/media/viewerRecipe";
import { UnfoldedPiece } from "@/components/post/UnfoldedPiece";
import { ReferenceText } from "@/components/references/ReferenceText";
import { unfold } from "@/lib/references/references";
import { useInteractive } from "@/lib/theme/interactive";
import { scrollBehavior } from "@/lib/theme/motion";
import { OverLayerContext } from "@/lib/theme/overLayer";
import { r } from "@/lib/theme/radius";
import { useIsPhone } from "@/components/shell/useMinWidth";
import { SPACE_COMPACT as SPACE } from "@/lib/theme/space";
import { t } from "@/lib/theme/tokens";
import { body, data as dataText, measure, FIGTREE, textStep } from "@/lib/theme/type";
import { signInButton } from "@/lib/copy/copy";
import { finishAfterSignIn } from "@/lib/auth/finishAction";
import { parseAddress, pieceAddress } from "@/lib/build/addresses";

import { USE_THIS_COPY } from "@/lib/build/useThis";
import { LAYER } from "@/pages/site/compose/layers";
import { AttachToComment, ChosenForComment, CommentOwnWork } from "./CommentOwnWork";
import { IconAction, ReferenceBox, TextAction, secondary, target } from "./commentControls";
import {
  OutputActions,
  OutputView,
  SecretLines,
  commentSecrets,
  WorkBox,
  RebuildReplyCard,
  WorkTile,
  draftFor,
  emptyOutput,
  outputFile,
  pickedOutput,
  suggestionIsChange,
  suggestionSnapshot,
  mediaKindOf,
  type WorkDraft,
} from "./CommentWork";
import { GrowingCommentBox } from "./GrowingCommentBox";
import { useKept, useKeptState } from "./keptWords";
import { placeOf, type CommentRequest, type PieceDirectory } from "./pieces";
import { useOwnWorkInBox } from "./useOwnWorkInBox";

/** How far below the screen the section starts asking for its comments. */
const NEAR_MARGIN = "400px 0px";

/**
 * ST-02: one step's comments, as the step viewer shows them: the box, which says which step it is and posts to it, then that step's
 * rows with their replies. The rows do not say "on Step 6" again, and an output is not offered (it is the build's comments').
 */
export interface CommentScope {
  /** The step, for its comments; null for a thread's replies, and for a session's. */
  nodeId: string | null;
  /** RP-07: one session's comments in place of a step's. `firstStep` holds them until comments on a session have a column of their own. */
  session?: { key: string; firstStep: string | null };
  /** VW-02: one comment's replies in place of a step's comments: the box answers it, and its replies are the rows. */
  thread?: string;
  /** The box's words: "Comment on Step 6". */
  box: string;
  /** The heading's fact, from the rows: "3 comments · 1 suggestion". */
  head: (comments: number, suggestions: number) => string;
  /** The address signing in returns to: "#node-<id>", "#session-<key>", "#comment-<id>". */
  back: string;
  /** RP-08: at the right of the heading, the way to the conversation this one took the place of. */
  beside?: { words: string; onPress: () => void };
}

export interface CommentsProps {
  build: { id: string; slug: string };
  /** CS-08: the builder's user id. Only the builder is shown Use this on an open suggestion. */
  builderId?: string | null;
  /** CS-07: what each step, session and part is called and looks like now. Absent: a comment about a piece says "on a piece" and its tile is not compared. */
  pieces?: PieceDirectory | null;
  /** A press of Comment or Suggest an edit (the piece menu, a window): the box opens for that piece. `at` makes a repeat press new. */
  request: CommentRequest | null;
  /** CS-06: `#comment-<id>` named a comment that is not in this build's comments (any more). */
  onCommentGone?: () => void;
  /** CN-05 H4, CN-09 H15: the address opened a thread (`#comment-<id>` in it, or `#comments`), so its read point moves. Called with the thread's address. */
  onThreadOpened?: (address: string) => void;
  /** CN-12: the posts and rebuilds about the piece ("2 posts", "3 rebuilds"), offered while there are no comments. */
  elsewhere?: readonly { words: string; to: string }[];
  /** PV-04: the section's id, and its heading's with "-heading". A second copy (the picture viewer's panel) takes its own. */
  id?: string;
  /** ST-02: one step's comments in place of the build's. */
  scope?: CommentScope;
  /** VW-06: the box's name, for a build whose comments are not the page's own ("Comment on the rebuild"). A scope names its own. */
  box?: string;
  /** ST-02: inside a full screen viewer: the page's address is not its business, and its dialogs open over the viewer. */
  inViewer?: boolean;
  /** VW-01: in the phone's sheet: the heading stays, and the box and the rows scroll under it. */
  sheet?: { side: number; topFade: number; bottom: number };
}

const HEAD = PANEL.conversation;

/** CS-06: how long the comment a link named keeps the selection ring. */
const RING_MS = 1200;

export function Comments({ build, builderId = null, pieces = null, request, onCommentGone, onThreadOpened, elsewhere, id = "comments", scope, box: boxName, inViewer = false, sheet }: CommentsProps) {
  const { user, isLoggedIn } = useAuth();
  const phone = useIsPhone();
  const viewerId = user?.id ?? null;
  const location = useLocation();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const sectionRef = useRef<HTMLElement | null>(null);
  const composerRef = useRef<HTMLTextAreaElement | null>(null);
  const signInRef = useRef<HTMLAnchorElement | null>(null);

  /* ── When to ask ─────────────────────────────────────────────────────────── */

  const address = inViewer ? null : parseAddress(location.hash);
  const wantsComments = address?.kind === "comments";
  const wantedComment = address?.kind === "comment" ? address.id : null;
  const [near, setNear] = useState(wantsComments || wantedComment !== null || inViewer);

  useEffect(() => {
    if (near) return;
    const element = sectionRef.current;
    if (!element || typeof IntersectionObserver === "undefined") {
      setNear(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setNear(true);
          observer.disconnect();
        }
      },
      { rootMargin: NEAR_MARGIN },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [near]);

  const pages = useCommentPages(build.id, near);
  // The second request, issued with the first: every part's count.
  usePartCommentCounts(build.id, near);

  /* ── Arriving here on purpose ─────────────────────────────────────────────── */

  /** A step the comment is about, before the database can hold work: the old chip. */
  const [attached, setAttached] = useState<string | null>(null);
  /** What the comment will carry. */
  const [work, setWork] = useState<WorkDraft | null>(null);

  const bringIntoView = () => {
    const element = sectionRef.current;
    if (element && typeof element.scrollIntoView === "function") {
      element.scrollIntoView({ behavior: scrollBehavior(), block: "start" });
    }
    const target: HTMLElement | null = composerRef.current ?? signInRef.current;
    target?.focus({ preventScroll: true });
  };

  // /b2/<slug>#comments: into view, and the box focused.
  useEffect(() => {
    if (!wantsComments) return;
    setNear(true);
    const thread = commentWatchAddress(build.slug, {});
    if (thread) onThreadOpened?.(thread);
    const frame = window.requestAnimationFrame(bringIntoView);
    return () => window.cancelAnimationFrame(frame);
    // bringIntoView reads refs only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wantsComments]);

  /* Does the database carry work? Known once the first page is read. */
  const workOn = pages.data?.pages[0]?.workAvailable === true;

  // Comment on this piece, or Suggest an edit: the box opens for it. The first page is waited for, because it says whether the database
  // can carry the piece (a quote or a suggestion) or only the step it is on (the old chip).
  const handled = useRef<number | null>(null);
  useEffect(() => {
    if (!request || handled.current === request.at) return;
    setNear(true);
    if (!isLoggedIn) {
      handled.current = request.at;
      const frame = window.requestAnimationFrame(bringIntoView);
      return () => window.cancelAnimationFrame(frame);
    }
    if (pages.isPending && !pages.isError) return;
    handled.current = request.at;
    const view = workOn ? pieces?.get(request.piece) ?? null : null;
    if (view) setWork(request.mode === "output" ? { ...emptyOutput("text"), from: request.piece.kind === "step" ? request.piece.id : "" } : draftFor(request.mode, view));
    else setAttached(request.piece.kind === "step" ? request.piece.id : request.firstStep ?? null);
    const frame = window.requestAnimationFrame(bringIntoView);
    return () => window.cancelAnimationFrame(frame);
    // bringIntoView reads refs only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request, isLoggedIn, pages.isPending, pages.isError, workOn, pieces]);

  /* ── The list ─────────────────────────────────────────────────────────────── */

  const rows = useMemo(() => pages.data?.pages.flatMap((page) => page.rows) ?? [], [pages.data]);
  const session = scope?.session ?? null;
  const sessionKey = session && workOn ? session.key : null;
  const scopeId = scope?.nodeId ?? (session && !workOn ? session.firstStep : null);
  const threadId = scope?.thread ?? null;
  const scoped = scopeId !== null || threadId !== null || session !== null;
  const threads = useMemo<CommentThread[]>(() => {
    const all = nestComments(rows);
    if (threadId !== null) return (all.find((thread) => thread.id === threadId)?.replies ?? []).map((reply) => ({ ...reply, replies: [] }));
    return all.filter((thread) => (sessionKey !== null ? thread.sessionKey === sessionKey : scopeId === null || thread.nodeId === scopeId));
  }, [rows, scopeId, sessionKey, threadId]);
  /* ST-02: a step's comments may be on any page, so all of them are read. */
  const { hasNextPage, isFetchingNextPage, isError, fetchNextPage } = pages;
  useEffect(() => {
    if (scoped && hasNextPage && !isFetchingNextPage && !isError) void fetchNextPage();
  }, [scoped, hasNextPage, isFetchingNextPage, isError, fetchNextPage]);
  /** The heading counts the comments that are there: one deleted but kept for its replies is not one. */
  const shown = useMemo(() => rows.filter((row) => !isDeleted(row)).length, [rows]);

  /* CS-06: `#comment-<id>`: the comment is scrolled to and marked with the selection ring for a moment. Pages are read until it is
     found; if the last page does not hold it, it is gone. */
  const [rung, setRung] = useState<string | null>(null);
  const landed = useRef<string | null>(null);
  const ringTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(ringTimer.current), []);
  useEffect(() => {
    if (!wantedComment) return;
    const at = `${location.key}:${wantedComment}`;
    if (landed.current === at || pages.isPending) return;
    const found = rows.find((row) => row.id === wantedComment);
    if (found) {
      landed.current = at;
      // A reply is in its comment's thread.
      const thread = commentWatchAddress(build.slug, rows.find((row) => row.id === found.parentId) ?? found);
      if (thread) onThreadOpened?.(thread);
      const frame = window.requestAnimationFrame(() => {
        const row = sectionRef.current?.querySelector<HTMLElement>(`[data-comment-id="${CSS.escape(wantedComment)}"]`);
        row?.scrollIntoView?.({ behavior: scrollBehavior(), block: "center" });
        clearTimeout(ringTimer.current);
        setRung(wantedComment);
        ringTimer.current = setTimeout(() => setRung(null), RING_MS);
      });
      return () => window.cancelAnimationFrame(frame);
    }
    if (pages.hasNextPage) {
      if (!pages.isFetchingNextPage) void pages.fetchNextPage();
    } else if (!pages.isError) {
      landed.current = at;
      onCommentGone?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wantedComment, location.key, rows, pages.isPending, pages.hasNextPage, pages.isFetchingNextPage, pages.isError]);

  /* ── Writing ──────────────────────────────────────────────────────────────── */

  const refused = (error: unknown) =>
    toast(isPermissionError(error) ? "You don't have access to this." : "Something went wrong.");

  const posted = (comment: BuildComment | null) => {
    // RP-08: it is in, and could not be read back: the conversation is read again.
    if (!comment) return void queryClient.invalidateQueries({ queryKey: [COMMENTS_KEY, build.id] });
    appendComment(queryClient, build.id, comment);
    if (!comment.isHidden) updateEngagement(queryClient, build.id, { comments: 1 });
    bumpPartCount(queryClient, build.id, comment, 1);
  };

  /* CN-09 H30: a comment by someone else appears in place ("just now"). While the reader is writing here it waits, and the pill says how
     many; pressing it, or posting, brings them in. With older pages still to read, the end of the list is not on the page: it comes
     with Show more comments. */
  const [waiting, setWaiting] = useState<readonly BuildComment[]>([]);
  const bringIn = () => {
    waiting.forEach(posted);
    setWaiting([]);
  };
  /* RP-08: another conversation can take this one's place at a press, so those still waiting go in as it leaves. */
  const leaving = useRef(bringIn);
  leaving.current = bringIn;
  useEffect(() => () => leaving.current(), []);
  useLiveComments(build.id, viewerId, near && pages.data !== undefined, (comment) => {
    if (pages.hasNextPage || rows.some((row) => row.id === comment.id)) return;
    const writing = [...(sectionRef.current?.querySelectorAll("textarea") ?? [])].some((box) => box.value.trim().length > 0);
    // ST-02: in one step's comments, only that step's wait here.
    const here = threadId !== null ? comment.parentId === threadId : (sessionKey !== null ? comment.sessionKey === sessionKey : scopeId === null || comment.nodeId === scopeId) || threads.some((thread) => thread.id === comment.parentId);
    if (writing && here) setWaiting((was) => [...was, comment]);
    else posted(comment);
  });

  const removed = (gone: BuildComment[]) => {
    const visible = gone.filter((row) => !row.isHidden && !isDeleted(row)).length;
    if (visible > 0) updateEngagement(queryClient, build.id, { comments: -visible });
    for (const row of gone) bumpPartCount(queryClient, build.id, row, -1);
  };

  const [confirming, setConfirming] = useState<CommentThread | BuildComment | null>(null);
  const [deleting, setDeleting] = useState(false);
  // RC-P17b: somebody else's comment, being reported.
  const [reporting, setReporting] = useState<{ type: "comment"; id: string } | null>(null);

  const confirmDelete = async () => {
    if (!confirming) return;
    setDeleting(true);
    try {
      const result = await deleteComment(confirming.id);
      if (result === "kept") {
        // CS-07: it has replies, so it stays as "Comment deleted"; only its own words and work are gone.
        const before = markCommentDeleted(queryClient, build.id, confirming.id, new Date().toISOString());
        if (before) removed([before]);
      } else {
        removed(removeComment(queryClient, build.id, confirming.id));
      }
      setConfirming(null);
    } catch (error) {
      refused(error);
    } finally {
      setDeleting(false);
    }
  };

  const signInHref = `/login?redirect=${encodeURIComponent(scope ? `/b2/${build.slug}${scope.back}` : `${location.pathname}${location.search}#comments`)}`;
  const layer = inViewer ? LAYER.confirm : undefined;
  /* ST-02: a step's fact, from its own rows. */
  const own = scope ? threads.flatMap((thread) => [thread, ...thread.replies]).filter((row) => !isDeleted(row) && !row.isHidden) : [];
  const suggested = own.filter((row) => row.workKind === "suggestion").length;

  /* RP-08: in a viewer's panel, whose ground is a tile's. */
  const raised = inViewer && !phone;

  const composer = isLoggedIn ? (
    <Composer
      label={scope?.box ?? boxName}
      outputs={!scope}
      raised={raised}
      boxRef={composerRef}
      attached={attached && attached !== scopeId ? { id: attached, name: placeOf(pieces?.get({ kind: "step", id: attached })) } : null}
      onDetach={() => setAttached(null)}
      work={work}
      onWork={setWork}
      workOn={workOn}
      directory={pieces}
      build={build}
      onSubmit={async (input, own) => {
        const comment = await postComment(threadId !== null ? { buildId: build.id, parentId: threadId, body: input.body } : { buildId: build.id, nodeId: attached ?? scopeId, ...(sessionKey !== null ? { sessionKey } : null), ...input }, inputsOf(own));
        bringIn();
        posted(comment);
        setAttached(null);
        setWork(null);
      }}
      onRefused={refused}
    />
  ) : (
    <Link
      ref={signInRef}
      to={signInHref}
      // CN-12: a comment or a suggestion begun on a piece opens on that piece after signing in.
      onClick={() => request && finishAfterSignIn("comment", build.id, request)}
      data-testid="comments-sign-in"
      style={{ ...buttonStyle("link"), ...body, alignSelf: "flex-start", display: "inline-flex", alignItems: "center", minHeight: target(phone) }}
    >
      {signInButton("comment")}
    </Link>
  );
  const fact = scope ? (pages.data ? scope.head(own.length - suggested, suggested) : "Comments") : pages.data ? (shown === 0 ? (inViewer ? "No comments" : "No comments yet") : WORK_COPY.comments(shown)) : "Comments";
  const list = (
    <>
      <NewPill count={waiting.length} onShow={bringIn} />

      <CommentList
        loading={!near || pages.isLoading}
        error={pages.isError ? pages.error : null}
        onRetry={() => void pages.refetch()}
        threads={threads}
        directory={pieces}
        slug={build.slug}
        viewerId={viewerId}
        onUseThis={viewerId !== null && viewerId === builderId ? (comment) => navigate(`/compose/${build.id}?use=${comment.id}`) : undefined}
        canWrite={isLoggedIn}
        onReply={async (parent, text, own) => {
          const reply = await postComment({ buildId: build.id, parentId: parent.id, body: text }, inputsOf(own));
          bringIn();
          posted(reply);
        }}
        onEdit={async (comment, text) => replaceComment(queryClient, build.id, await editComment(comment.id, text, carriesOwn(comment)))}
        onDelete={(comment) => setConfirming(comment)}
        onReport={(comment) => setReporting({ type: "comment", id: comment.id })}
        onRefused={refused}
        ringedId={rung}
        aboutStep={scopeId ?? undefined}
        raised={raised}
      />

      {pages.hasNextPage && !scope ? (
        <Button
          type="button"
          variant="outline"
          data-testid="comments-show-more"
          disabled={pages.isFetchingNextPage}
          onClick={() => void pages.fetchNextPage()}
          style={{ ...secondary(phone), alignSelf: "flex-start" }}
        >
          Show more comments
        </Button>
      ) : null}
    </>
  );

  const section = (
    <section
      id={id}
      ref={sectionRef}
      aria-labelledby={`${id}-heading`}
      data-testid="comments"
      data-step-conversation={scope ? "" : undefined}
      style={{ display: "flex", flexDirection: "column", gap: sheet ? 0 : inViewer ? HEAD.boxBelow : SPACE.md, scrollMarginTop: SPACE.md, ...(sheet ? { flex: 1, minHeight: 0 } : null) }}
    >
      {/* Synth 08: the heading is the fact ("4 comments"), 20/600; nothing before the first read says a number. VW-01: in a viewer, the panel's. */}
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", columnGap: SPACE.sm, ...(sheet ? { padding: `0 ${sheet.side}px`, flexShrink: 0 } : null) }}>
        <h2
          id={`${id}-heading`}
          tabIndex={-1}
          style={{ fontFamily: FIGTREE, ...(inViewer ? { fontSize: HEAD.headingSize, fontWeight: HEAD.headingWeight, lineHeight: `${HEAD.headingLine}px` } : { fontSize: 20, fontWeight: 600, lineHeight: "24px" }), color: t.text, margin: 0, flex: "1 1 auto", outline: "none" }}
        >
          {fact}
        </h2>
        {scope?.beside ? <Beside {...scope.beside} /> : null}
      </div>

      {/* CN-12: with no comments, where the piece is talked about and rebuilt instead, then the box. */}
      {pages.data && shown === 0 && elsewhere && elsewhere.length > 0 ? (
        <p data-testid="comments-elsewhere" style={{ ...body, fontSize: textStep.meta, color: t.text2, margin: 0 }}>
          {elsewhere.map((way, at) => (
            <Fragment key={way.to}>
              {at > 0 ? " · " : null}
              <Link to={way.to} style={{ color: "inherit", textDecoration: "underline", textUnderlineOffset: 3 }}>{way.words}</Link>
            </Fragment>
          ))}
        </p>
      ) : null}

      {sheet ? (
        <div
          data-conversation-rows=""
          tabIndex={0}
          role="region"
          aria-label={fact}
          style={{ flex: 1, minHeight: 0, overflowY: "auto", overscrollBehavior: "contain", display: "flex", flexDirection: "column", gap: HEAD.commentsBelow, padding: `${sheet.topFade}px ${sheet.side}px ${sheet.bottom}px`, maskImage: `linear-gradient(to bottom, transparent, black ${sheet.topFade}px)`, WebkitMaskImage: `linear-gradient(to bottom, transparent, black ${sheet.topFade}px)`, outlineOffset: -2 }}
        >
          {composer}
          {list}
        </div>
      ) : (
        <>
          {composer}
          {list}
        </>
      )}

      <ReportDialog target={reporting} onClose={() => setReporting(null)} layer={layer} />

      <Dialog open={confirming !== null} onOpenChange={(open) => (!open && !deleting ? setConfirming(null) : undefined)}>
        <DialogContent style={{ maxWidth: 440, zIndex: layer }}>
          <DialogTitle style={{ ...body, fontWeight: 600, fontSize: 15 }}>Delete this comment?</DialogTitle>
          <DialogDescription style={{ ...body, color: t.text2 }}>
            {confirming && "replies" in confirming && confirming.replies.length > 0
              ? workOn
                ? "Your words go. Its replies stay."
                : "Its replies go with it. This cannot be undone."
              : "This cannot be undone."}
          </DialogDescription>
          <div style={{ display: "flex", justifyContent: "flex-end", flexWrap: "wrap", gap: SPACE.xs }}>
            <Button type="button" variant="ghost" onClick={() => setConfirming(null)} disabled={deleting} style={{ minHeight: target(phone) }}>
              Cancel
            </Button>
            <Button type="button" variant="default" onClick={() => void confirmDelete()} disabled={deleting} style={{ minHeight: target(phone) }}>
              Delete comment
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
  // RP-08: what a comment's work opens stands over the viewer, and over its phone's sheet.
  return inViewer ? <OverLayerContext.Provider value={LAYER.promptWindow}>{section}</OverLayerContext.Provider> : section;
}

/** RP-08: a quiet link at the right of the heading. */
function Beside({ words, onPress }: { words: string; onPress: () => void }) {
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  return (
    <button type="button" data-hit="" data-testid="comments-beside" onClick={onPress} {...handlers} style={{ appearance: "none", border: 0, background: "none", margin: 0, padding: 0, fontFamily: FIGTREE, fontSize: 13, lineHeight: `${HEAD.headingLine}px`, color: state.hovered ? t.text : t.text2, textDecoration: "underline", textUnderlineOffset: 3, cursor: "pointer", borderRadius: r.chip, ...ring(state.focusVisible) }}>
      {words}
    </button>
  );
}

/* ────────────────────────────────────────────────────────────────────────────
   The composer
   ──────────────────────────────────────────────────────────────────────────── */

/** The text actions under a box, their words in line with it. */
const ACTIONS: CSSProperties = { display: "flex", alignItems: "center", flexWrap: "wrap", marginInlineStart: -SPACE.xs };

const inputsOf = (own: readonly OwnPiece[]) => own.map((piece) => piece.input);
const carriesOwn = (comment: BuildComment) => (comment.ownWork?.length ?? 0) > 0;

/** What the comment box sends to be posted: the words, the piece it is about, and what it carries. */
type ComposerPost = Pick<AddCommentInput, "body" | "sessionKey" | "partKey" | "work"> & { nodeId?: string | null };

function Composer({
  boxRef,
  attached,
  onDetach,
  work,
  onWork,
  workOn,
  directory,
  build,
  label = "Add a comment",
  outputs = true,
  raised,
  onSubmit,
  onRefused,
}: {
  /** ST-02: the box's words, where it is one step's. */
  label?: string;
  /** Whether an output can be attached here. */
  outputs?: boolean;
  /** RP-08: a tile stands one step up. */
  raised: boolean;
  boxRef: React.MutableRefObject<HTMLTextAreaElement | null>;
  /** The old chip: the step the comment is about, when the database cannot hold a quote or a suggestion. */
  attached: { id: string; name: string | null } | null;
  onDetach: () => void;
  work: WorkDraft | null;
  onWork: (draft: WorkDraft | null) => void;
  /** The database has the work columns: the work controls are drawn. */
  workOn: boolean;
  directory: PieceDirectory | null;
  build: { id: string; slug: string };
  onSubmit: (input: ComposerPost, own: readonly OwnPiece[]) => Promise<void>;
  onRefused: (error: unknown) => void;
}) {
  const [text, setText] = useKeptState("box", "");
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const picker = useRef<HTMLInputElement | null>(null);
  const phone = useIsPhone();
  const own = useOwnWorkInBox("box", !work || work.kind === "offer");
  const words = text.trim().length > 0;

  const live = work && work.kind !== "output" ? directory?.get(work.piece) ?? null : null;
  const secrets = commentSecrets(text, work);
  const ready =
    secrets.length > 0
      ? false
      : !work || work.kind === "quote" || work.kind === "offer"
      ? words || own.pieces.length > 0
      : work.kind === "suggestion"
        ? live !== null && suggestionIsChange(live.snapshot, work)
        : outputFile(work) !== null;

  const offersOutput = outputs && workOn && (work === null || work.kind === "offer") && own.pieces.length === 0;
  const attach = (how: "image" | "file" | "text") => {
    setProblem(null);
    if (how === "text") {
      onWork(emptyOutput("text"));
      return;
    }
    if (!picker.current) return;
    picker.current.accept = how === "image" ? "image/*,video/*" : "";
    picker.current.click();
  };

  const chosen = async (file: File | undefined) => {
    if (!file) return;
    const picked = await pickedOutput(file, work?.kind === "output" ? work.from : "");
    if ("problem" in picked) setProblem(picked.problem);
    else {
      setProblem(null);
      onWork(picked.draft);
    }
  };

  /** The piece the comment is about, as the columns say it. */
  const aboutPiece = (key: PieceKey) => ({ nodeId: key.kind === "step" ? key.id : null, sessionKey: key.kind === "session" ? key.key : null, partKey: key.kind === "part" ? key.key : null });

  const toPost = async (): Promise<ComposerPost> => {
    if (!work) return { body: text };
    if (work.kind === "output") {
      const file = outputFile(work) as File;
      try {
        const uploaded = await uploadEntryMedia(file);
        return { body: text, nodeId: work.from || null, work: { workKind: "output", mediaPath: uploaded.path, mediaKind: uploaded.mediaKind ?? mediaKindOf(file.type) } };
      } catch {
        toast(WORK_COPY.uploadFailed);
        throw new Error("upload");
      }
    }
    const about = aboutPiece(work.piece);
    if (work.kind === "offer") return { body: text, ...about };
    const view = directory?.get(work.piece) as NonNullable<typeof live>;
    return { body: text, ...about, work: { workKind: work.kind, snapshot: (work.kind === "quote" ? view.snapshot : suggestionSnapshot(view.snapshot, work)) as unknown as Record<string, unknown> } };
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!ready || sending) return;
    setSending(true);
    own.say(null);
    try {
      await onSubmit(await toPost(), own.pieces);
      setText("");
      if (own.offered) own.clear();
    } catch (error) {
      // An upload that did not go has told the reader already; what they typed stays in the box.
      if (!own.refused(error) && !(error instanceof Error && error.message === "upload")) onRefused(error);
    } finally {
      setSending(false);
    }
  };

  return (
    <form
      onSubmit={submit}
      data-testid="comments-composer"
      style={{ display: "flex", flexDirection: "column", gap: SPACE.xs }}
    >
      {attached ? (
        <span style={{ display: "inline-flex", alignItems: "center", alignSelf: "flex-start", gap: 0 }}>
          <span data-testid="comments-attached-part" style={{ ...chipStyle("outline"), padding: "2px 6px" }}>
            {placeLabel(attached.name)}
          </span>
          <IconAction label="Remove the part" onPress={onDetach} phone={phone}>
            <X size={14} strokeWidth={1.5} aria-hidden />
          </IconAction>
        </span>
      ) : null}
      {work ? <WorkBox draft={work} directory={directory} build={build} onChange={onWork} phone={phone} /> : null}
      <input
        ref={picker}
        type="file"
        hidden
        data-testid="work-file-input"
        onChange={(event) => {
          void chosen(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
      <GrowingCommentBox boxRef={boxRef} buildSlug={build.slug} label={label} value={text} onChange={setText} placeholder={work?.kind === "suggestion" ? "Add a note" : label} ready={ready} sending={sending} />
      <SecretLines secrets={secrets} />
      {/* Attach work is first, so it keeps its place, and its menu's, when what is attached puts the others away. */}
      {offersOutput || own.offered ? (
        <div style={ACTIONS}>
          <AttachToComment box={own} phone={phone} />
          {offersOutput ? <OutputActions onPick={attach} phone={phone} /> : null}
        </div>
      ) : null}
      <ChosenForComment box={own} phone={phone} raised={raised} />
      {problem ? (
        <p role="alert" data-testid="work-problem" style={{ ...body, color: t.text, margin: 0 }}>
          {problem}
        </p>
      ) : null}
    </form>
  );
}

/* ────────────────────────────────────────────────────────────────────────────
   The list
   ──────────────────────────────────────────────────────────────────────────── */

interface ListProps {
  loading: boolean;
  error: unknown;
  onRetry: () => void;
  threads: CommentThread[];
  /** CS-07: what each piece is called and looks like now. */
  directory: PieceDirectory | null;
  slug: string;
  viewerId: string | null;
  /** CS-08: the builder's Use this on an open suggestion; absent for everyone else. */
  onUseThis?: (comment: BuildComment) => void;
  canWrite: boolean;
  onReply: (parent: CommentThread, text: string, own: readonly OwnPiece[]) => Promise<void>;
  onEdit: (comment: BuildComment, text: string) => Promise<void>;
  onDelete: (comment: CommentThread | BuildComment) => void;
  /** RC-P17b: report somebody else's comment. */
  onReport: (comment: BuildComment) => void;
  onRefused: (error: unknown) => void;
  /** CS-06: the comment a link named, ringed for a moment. */
  ringedId?: string | null;
  /** ST-02: the rows are all about one step, which the heading above has said: none says "on Step 6", and none is no line. */
  aboutStep?: string;
  /** RP-08: a tile stands one step up. */
  raised: boolean;
}

function CommentList(props: ListProps) {
  const { loading, error, onRetry, threads } = props;
  const phone = useIsPhone();

  if (error) {
    // STATES.md row 21: one sentence and one way back.
    return (
      <div data-testid="comments-error" style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: SPACE.xs }}>
        <p style={{ ...body, color: t.text, margin: 0 }}>
          {isPermissionError(error) ? "You don't have access to this." : "Something went wrong."}
        </p>
        <Button type="button" variant="outline" onClick={onRetry} style={secondary(phone)}>
          Try again
        </Button>
      </div>
    );
  }

  if (loading) {
    // STATES.md row 20: the rows' shape before the rows.
    return (
      <div data-testid="comments-loading" aria-hidden style={{ display: "flex", flexDirection: "column", gap: SPACE.md }}>
        {[0, 1].map((index) => (
          <div key={index} style={{ display: "flex", gap: SPACE.xs }}>
            <div style={{ ...skeletonStyle(), width: 26, height: 26, borderRadius: r.full, flexShrink: 0 }} />
            <div style={{ display: "flex", flexDirection: "column", gap: SPACE.xs, flex: 1 }}>
              <div style={{ ...skeletonStyle(), height: 16, width: "40%" }} />
              <div style={{ ...skeletonStyle(), height: 16, width: "80%" }} />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (threads.length === 0) {
    // STATES.md row 19: the composer above is the one action, and the heading has said there are none (CN-12: said once).
    return null;
  }

  return (
    <ol
      data-testid="comments-list"
      style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: SPACE.md }}
    >
      {threads.map((thread) => (
        <li key={thread.id}>
          <Thread thread={thread} {...props} />
        </li>
      ))}
    </ol>
  );
}

function Thread({ thread, ...props }: { thread: CommentThread } & ListProps) {
  const replyKey = `reply ${thread.id}`;
  const kept = useKept<string>(replyKey);
  const keptWork = useKept<readonly OwnPiece[]>(`${replyKey} work`);
  const [replying, setReplying] = useState(() => kept.read() !== undefined || keptWork.read() !== undefined);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: SPACE.sm }}>
      <CommentItem
        comment={thread}
        {...props}
        onReplyPress={props.canWrite ? () => setReplying(true) : undefined}
        onDelete={() => props.onDelete(thread)}
      />
      {thread.replies.length > 0 || replying ? (
        <ol
          data-testid="comment-replies"
          style={{
            listStyle: "none",
            margin: 0,
            // 24 in: the 1px hairline and 23 of padding.
            paddingInlineStart: SPACE.md - 1,
            borderInlineStart: `1px solid ${t.line}`,
            display: "flex",
            flexDirection: "column",
            gap: SPACE.sm,
          }}
        >
          {thread.replies.map((reply) => (
            <li key={reply.id}>
              <CommentItem comment={reply} {...props} onDelete={() => props.onDelete(reply)} />
            </li>
          ))}
          {replying ? (
            <li>
              <InlineBox
                keep={replyKey}
                slug={props.slug}
                label={`Reply to ${nameOf(thread)}`}
                submitLabel="Post reply"
                attach
                raised={props.raised}
                onCancel={() => setReplying(false)}
                onSubmit={async (text, own) => {
                  await props.onReply(thread, text, own);
                  setReplying(false);
                }}
                onRefused={props.onRefused}
              />
            </li>
          ) : null}
        </ol>
      ) : null}
    </div>
  );
}

function nameOf(comment: BuildComment): string {
  return comment.author?.displayName?.trim() || (comment.author?.username ? `@${comment.author.username}` : "Someone");
}

function CommentItem({
  comment,
  directory,
  slug,
  viewerId,
  canWrite,
  onEdit,
  onDelete,
  onReport,
  onRefused,
  onReplyPress,
  onUseThis,
  ringedId,
  aboutStep,
  raised,
}: {
  comment: BuildComment;
  onReplyPress?: () => void;
  onDelete: () => void;
} & Pick<ListProps, "directory" | "slug" | "viewerId" | "canWrite" | "onEdit" | "onReport" | "onRefused" | "ringedId" | "onUseThis" | "aboutStep" | "raised">) {
  const editKey = `edit ${comment.id}`;
  const kept = useKept<string>(editKey);
  const [editing, setEditing] = useState(() => kept.read() !== undefined);
  const phone = useIsPhone();
  const own = viewerId !== null && viewerId === comment.authorId;
  // RC-P17b: a signed-in reader may report somebody else's comment, unless an
  // admin has already hidden it.
  const canReport = canWrite && !own && !comment.isHidden;
  /* CS-08: Use this, to the builder only, on a suggestion not yet used. */
  const canUse = Boolean(onUseThis) && comment.workKind === "suggestion" && !comment.usedAt && !comment.isHidden;
  const name = nameOf(comment);
  const username = comment.author?.username ?? null;
  /* CS-07: the piece it is about: "on Step 4", "on Session 2", "on Part 1 · Design". */
  const piece = pieceKeyOf(comment);
  const view = piece && directory ? directory.get(piece) : null;
  const words = useMemo(() => unfold(comment.body ?? ""), [comment.body]);
  const pieceTo = piece ? pieceAddress(slug, piece.kind === "step" ? { kind: "node", id: piece.id } : { kind: piece.kind, id: piece.key }) : null;

  // CS-07: the author deleted it and it has replies: its words and work are gone, and the replies stand under this line.
  if (isDeleted(comment)) {
    return (
      <article data-testid="comment" data-comment-id={comment.id} data-deleted="" aria-label={WORK_COPY.deleted} style={{ display: "flex", ...(ringedId === comment.id ? ring(true) : null) }}>
        <p data-testid="comment-deleted" style={{ ...body, color: t.text2, margin: 0 }}>
          {WORK_COPY.deleted}
        </p>
      </article>
    );
  }

  return (
    <article
      data-testid="comment"
      data-comment-id={comment.id}
      aria-label={`Comment by ${name}`}
      data-lit={ringedId === comment.id || undefined}
      style={{ display: "flex", gap: SPACE.xs, alignItems: "flex-start", ...(ringedId === comment.id ? ring(true) : null) }}
    >
      <Avatar style={{ width: 26, height: 26, flexShrink: 0 }}>
        {comment.author?.avatarUrl ? <AvatarImage src={comment.author.avatarUrl} alt="" /> : null}
        <AvatarFallback style={{ background: t.recess, color: t.text2, ...dataText }}>
          {name.replace(/^@/, "").slice(0, 1).toUpperCase()}
        </AvatarFallback>
      </Avatar>

      <div style={{ display: "flex", flexDirection: "column", gap: SPACE.xs, flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "baseline", flexWrap: "wrap", columnGap: SPACE.xs }}>
          {username ? (
            <NameLink to={`/profile/${encodeURIComponent(username)}`}>{name}</NameLink>
          ) : (
            <span style={{ ...body, fontWeight: 600, color: t.text }}>{name}</span>
          )}
          <time
            dateTime={comment.createdAt}
            style={{ fontFamily: FIGTREE, fontSize: 12, fontWeight: 400, lineHeight: 1.3, color: t.text2 }}
          >
            {commentTime(comment.createdAt)}
            {comment.editedAt ? " · edited" : ""}
            {/* RC-P17b: only its author and admins still read a hidden comment. */}
            {comment.isHidden ? " · hidden by an admin" : ""}
          </time>
        </div>

        {piece && !(aboutStep && piece.kind === "step" && piece.id === aboutStep) ? (
          pieceTo ? (
            <Link
              to={pieceTo}
              data-testid="comment-part"
              style={{ alignSelf: "flex-start", display: "inline-flex", alignItems: "center", minHeight: target(phone), textDecoration: "none" }}
            >
              <span style={{ ...chipStyle("outline"), padding: "2px 6px" }}>{placeLabel(placeOf(view))}</span>
            </Link>
          ) : (
            <span data-testid="comment-part" style={{ ...chipStyle("outline"), alignSelf: "flex-start", padding: "2px 6px" }}>
              {placeLabel(placeOf(view))}
            </span>
          )
        ) : null}

        {editing ? (
          <InlineBox
            keep={editKey}
            slug={slug}
            label="Edit your comment"
            submitLabel="Save"
            initial={comment.body}
            mayBeEmpty={carriesOwn(comment)}
            onCancel={() => setEditing(false)}
            onSubmit={async (text) => {
              await onEdit(comment, text);
              setEditing(false);
            }}
            onRefused={onRefused}
          />
        ) : (
          <>
            {/* CS-07: a quote or a suggestion shows the piece as the tile; an output shows under the words. */}
            {comment.workKind === "quote" || comment.workKind === "suggestion" ? <WorkTile comment={comment} directory={directory} slug={slug} phone={phone} /> : null}
            {comment.workKind === "rebuild" ? <RebuildReplyCard comment={comment} phone={phone} /> : null}
            {words.text && comment.workKind !== "rebuild" ? (
              // Plain text, line breaks kept. Never HTML.
              <p
                data-testid="comment-body"
                style={{ ...body, ...measure, color: t.text, margin: 0, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}
              >
                <ReferenceText text={words.text} />
              </p>
            ) : null}
            {/* CN-04: a pasted link to a build or a piece of one, as its card. */}
            {words.cards.length > 0 && comment.workKind !== "rebuild" ? (
              <div style={{ display: "flex", flexDirection: "column", gap: SPACE.xs, minWidth: 0 }}>
                {words.cards.map((to) => (
                  <UnfoldedPiece key={to} to={to} />
                ))}
              </div>
            ) : null}
            {comment.workKind === "output" ? <OutputView comment={comment} directory={directory} slug={slug} /> : null}
          </>
        )}
        {/* RP-08: the writer's own work. An edit changes the words and not this. */}
        <CommentOwnWork comment={comment} phone={phone} raised={raised} />

        {!editing && (onReplyPress || own || canReport || canUse) ? (
          <div
            data-testid="comment-actions"
            style={{ display: "flex", alignItems: "center", flexWrap: "wrap", marginInlineStart: -SPACE.xs }}
          >
            {onReplyPress && comment.parentId === null ? <TextAction label="Reply" onPress={onReplyPress} phone={phone} /> : null}
            {canUse ? <TextAction label={USE_THIS_COPY.button} onPress={() => onUseThis?.(comment)} phone={phone} /> : null}
            {/* RC-P17b: somebody else's comment can be reported, after Reply. */}
            {canReport ? <TextAction label="Report" onPress={() => onReport(comment)} phone={phone} /> : null}
            {own ? <TextAction label="Edit" onPress={() => setEditing(true)} phone={phone} /> : null}
            {own ? (
              // Destructive, last, and 16 further along (STATES.md row 16).
              <span style={{ marginInlineStart: SPACE.sm }}>
                <TextAction label="Delete" onPress={onDelete} phone={phone} />
              </span>
            ) : null}
          </div>
        ) : null}
      </div>
    </article>
  );
}

/** A reply or an edit, in place: a box, a secondary submit, a tertiary Cancel. */
function InlineBox({
  keep,
  slug,
  label,
  submitLabel,
  initial = "",
  attach = false,
  raised = false,
  mayBeEmpty = false,
  onCancel,
  onSubmit,
  onRefused,
}: {
  /** The name its words are kept under. */
  keep: string;
  slug: string;
  label: string;
  submitLabel: string;
  initial?: string;
  /** RP-08: work can go with it: a reply's, and not an edit's. */
  attach?: boolean;
  raised?: boolean;
  /** RP-08: there is work with it, so it needs no words. */
  mayBeEmpty?: boolean;
  onCancel: () => void;
  onSubmit: (text: string, own: readonly OwnPiece[]) => Promise<void>;
  onRefused: (error: unknown) => void;
}) {
  const [text, setText, drop] = useKeptState(keep, initial);
  const [sending, setSending] = useState(false);
  const phone = useIsPhone();
  const boxRef = useRef<HTMLTextAreaElement | null>(null);
  const secrets = commentSecrets(text, null);
  const own = useOwnWorkInBox(keep, attach);
  const empty = (text.trim().length === 0 && own.pieces.length === 0 && !mayBeEmpty) || secrets.length > 0;

  useEffect(() => {
    boxRef.current?.focus();
  }, []);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (empty || sending) return;
    setSending(true);
    own.say(null);
    try {
      await onSubmit(text, own.pieces);
      drop();
      own.clear();
    } catch (error) {
      if (!own.refused(error)) onRefused(error);
    } finally {
      setSending(false);
    }
  };

  return (
    <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: SPACE.xs }}>
      <ReferenceBox boxRef={boxRef} label={label} value={text} onChange={setText} buildSlug={slug} />
      <SecretLines secrets={secrets} />
      {own.offered ? (
        <div style={ACTIONS}>
          <AttachToComment box={own} phone={phone} />
        </div>
      ) : null}
      <ChosenForComment box={own} phone={phone} raised={raised} />
      <div style={{ display: "flex", alignItems: "center", gap: SPACE.xs }}>
        <Button type="submit" variant="outline" disabled={empty || sending} style={secondary(phone)}>
          {submitLabel}
        </Button>
        <Button type="button" variant="ghost" onClick={() => (drop(), own.clear(), onCancel())} style={{ minHeight: target(phone) }}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

/** The author's name, to their profile, with the theme's one focus ring. */
function NameLink({ to, children }: { to: string; children: ReactNode }) {
  const { state, handlers } = useInteractive<HTMLAnchorElement>();
  return (
    <Link
      to={to}
      {...handlers}
      style={{
        ...body,
        fontWeight: 600,
        color: t.text,
        textDecoration: "none",
        borderRadius: r.chip,
        ...ring(state.focusVisible),
      }}
    >
      {children}
    </Link>
  );
}

export default Comments;
