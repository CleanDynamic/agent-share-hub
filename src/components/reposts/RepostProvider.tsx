/* RP-03: holds the repost window for the whole site, and does what it asks. It stands at the root, inside the router, so the window
   outlives the row, the viewer or the reader it was opened from. The window's code is loaded on the first press.

   RP-04: with words it makes a post. The window closes at once and the writer's own card says Checking; a refusal opens the window again
   with every word in it and why. */

import { Suspense, lazy, useCallback, useMemo, useRef, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";

import { useAuth } from "@/contexts/AuthContext";
import { finishAfterSignIn, useFinishAction } from "@/lib/auth/finishAction";
import { reportError } from "@/lib/errors/report";
import type { Stored } from "@/lib/reposts/chain";
import { REPOST_COPY } from "@/lib/reposts/copy";
import { dropDraft, hasSome, keepDraft, newWritten, type Written } from "@/lib/reposts/draft";
import { SENDING_KEY, dropSending, finishSending, removeFromFeeds, startSending } from "@/lib/reposts/sending";
import { countRepost, showRepost } from "@/lib/reposts/show";
import { targetKey, type RepostCard } from "@/lib/reposts/types";
import { useBackCloses } from "@/lib/routing/backLayers";
import { OverLayerContext } from "@/lib/theme/overLayer";
import { LAYER } from "@/pages/site/compose/layers";
import type { PostingWindow } from "@/pages/site/openbuilds/PostingWindows";
import type { NewPostDraft } from "@/pages/site/openbuilds/sendPost";

import { RepostsContext, type OwnPost, type Reposts, type RepostThing, type WorkInPost } from "./repostsContext";

const loadWindow = () => import("./RepostWindow");
const RepostWindow = lazy(loadWindow);
const AskOnce = lazy(() => import("./AskOnce"));
const PostingWindows = lazy(() => import("@/pages/site/openbuilds/PostingWindows"));
/** What writes and what says so: apart, so a page that is only read never downloads them. */
const loadWrites = () => import("./repostWrites");

const THREAD = REPOST_COPY.thread;

/** What draws posts that were already read: read again once one of them has changed. */
const READS = [["openbuilds", "readFeedTopics"], ["posts", "getPost"], ["posts", "readPostExtras"], ["reposts", "pressed"], ["profile", "getProfileFeed"]] as const;

interface Opened {
  thing: RepostThing;
  /** Why the last try didn't go. */
  notice?: string;
  /** RP-04: what was being written, back in the window. */
  written?: Written;
}

/** RP-04: what the window knows of what it posts, for the card its writer sees meanwhile. */
export interface Posting {
  /** The first post's words, as they are sent. */
  words: string;
  /** What is under the words, and the writer's own work with it (RP-05). */
  under: RepostCard;
  stored: Stored;
  /** A session's step count as the window showed it. */
  seenSteps: number | null;
}

/** Start a post stands over the page, or over the viewer it was asked for from. Back closes it. */
function OverAll({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  useBackCloses(onClose);
  return <OverLayerContext.Provider value={LAYER.promptWindow}>{children}</OverLayerContext.Provider>;
}

const say = (words: string, action?: { label: string; onClick: () => void }): void => {
  void loadWrites().then(({ toast }) => toast(words, action && { action }), () => undefined);
};

/** The page a press was made on, as signing in comes back to it. */
const pageOf = (location: { pathname: string; search: string }) => `${location.pathname}${location.search}`;

/** What is kept while the reader signs in: the thing, and the words they had written on it. */
interface Kept extends RepostThing {
  written?: Written;
}

/** After signing in, the window opens again on the page it was pressed on. On its own, so a change of page draws nothing else again. */
function BackFromSignIn({ open }: { open: (thing: RepostThing, written?: Written) => void }) {
  const { isLoggedIn } = useAuth();
  const here = pageOf(useLocation());
  useFinishAction("repost", here, isLoggedIn, (kept) => {
    const { written, ...thing } = (kept ?? {}) as Partial<Kept>;
    if (thing.target) open(thing as RepostThing, written);
  });
  return null;
}

export function RepostProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const [opened, setOpened] = useState<Opened | null>(null);
  /** RP-04: Start a post, opened from Who with the words and the piece in it. */
  const [posting, setPosting] = useState<{ window: PostingWindow; onSent: () => void } | null>(null);
  /** RP-06: the post being asked about. */
  const [deleting, setDeleting] = useState<OwnPost | null>(null);
  /** RP-09: the reader's work in a post, being asked about. */
  const [taking, setTaking] = useState<WorkInPost | null>(null);
  /** Where the press was, which has the focus back when the window closes. */
  const from = useRef<HTMLElement | null>(null);
  /** One thing's writes go one after another, so the last press is the one that stands. */
  const going = useRef(new Map<string, Promise<unknown>>());
  const me = useMemo(() => (user ? { id: user.id, handle: profile?.username ?? null, name: profile?.display_name ?? null, avatarUrl: profile?.avatar_url ?? null } : null), [user, profile]);
  const reader = useRef(me);
  reader.current = me;

  const send = useCallback(
    async (thing: RepostThing, on: boolean): Promise<void> => {
      const key = targetKey(thing.target);
      const putBack = showRepost(queryClient, key, on);
      const before = going.current.get(key) ?? Promise.resolve();
      const write = before.catch(() => undefined).then(loadWrites).then(({ toggleRepost }) => toggleRepost(thing.target, on));
      going.current.set(key, write);
      try {
        await write;
        // The next look at a profile asks again. The one on the screen stays as it is, as the feed does: nothing moves under a reader.
        void queryClient.invalidateQueries({ queryKey: ["profile", "getProfileFeed"], refetchType: "none" });
      } catch (error) {
        putBack();
        throw error;
      } finally {
        if (going.current.get(key) === write) going.current.delete(key);
      }
    },
    [queryClient],
  );

  const open = useCallback((thing: RepostThing, written?: Written) => {
    from.current = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
    setOpened({ thing, written });
  }, []);

  const undo = useCallback(
    (thing: RepostThing) => {
      void send(thing, false).then(
        () => say(REPOST_COPY.undone),
        (error: unknown) => {
          reportError(error, { source: "query", context: "toggleRepost" });
          say(REPOST_COPY.undoFailed);
        },
      );
    },
    [send],
  );

  const close = useCallback(() => {
    setOpened(null);
    const button = from.current;
    // Once the window has let go of the focus.
    window.setTimeout(() => button?.isConnected && button.focus({ preventScroll: true }), 0);
  }, []);

  const repost = useCallback(
    (thing: RepostThing) => {
      close();
      void send(thing, true).then(
        () => say(REPOST_COPY.done, { label: REPOST_COPY.doneUndo, onClick: () => undo(thing) }),
        async (error: unknown) => {
          reportError(error, { source: "query", context: "toggleRepost" });
          const words = await loadWrites().then(({ sayOf }) => sayOf(error), () => null);
          setOpened({ thing, notice: words ?? REPOST_COPY.failedPlain });
        },
      );
    },
    [close, send, undo],
  );

  /* RP-04: "Posted" is undone by deleting the post. The words come back under a new `clientId`: the old one is the deleted post's. */
  const unpost = useCallback(
    async (thing: RepostThing, written: Written, id: string, count: string) => {
      try {
        const { deleteOwnPost } = await loadWrites();
        await deleteOwnPost(id);
      } catch (error) {
        reportError(error, { source: "query", context: "deleteOwnPost" });
        say(REPOST_COPY.undoFailed);
        return;
      }
      dropSending(queryClient, written.clientId);
      removeFromFeeds(queryClient, id);
      countRepost(queryClient, count, -1);
      void queryClient.invalidateQueries({ queryKey: ["profile", "getProfileFeed"], refetchType: "none" });
      open(thing, { ...written, clientId: newWritten(written.target).clientId });
    },
    [open, queryClient],
  );

  const post = useCallback(
    (thing: RepostThing, written: Written, { words, under, stored, seenSteps }: Posting) => {
      const author = reader.current;
      if (!author) return;
      close();
      const count = targetKey(stored.original);
      // On this device until it is in: a page closed half way loses nothing, and sending it again answers the same post.
      keepDraft(author.id, thing.target, written);
      startSending(queryClient, { clientId: written.clientId, words, author, under });
      countRepost(queryClient, count, 1);
      void loadWrites()
        .then(({ postWords }) => postWords(written, seenSteps))
        .then(
          (id) => {
            dropDraft(author.id, thing.target);
            finishSending(queryClient, written.clientId, id);
            void queryClient.invalidateQueries({ queryKey: ["profile", "getProfileFeed"], refetchType: "none" });
            void queryClient.invalidateQueries({ queryKey: ["openbuilds", "listTopicsAbout"] });
            say(REPOST_COPY.posted, { label: REPOST_COPY.doneUndo, onClick: () => void unpost(thing, written, id, count) });
          },
          async (error: unknown) => {
            dropSending(queryClient, written.clientId);
            countRepost(queryClient, count, -1);
            const notice = await loadWrites().then(({ whyNot }) => whyNot(error), () => REPOST_COPY.failed);
            setOpened({ thing, written, notice });
          },
        );
    },
    [close, queryClient, unpost],
  );

  const signIn = useCallback(
    (thing: RepostThing, written?: Written) => {
      const here = pageOf(window.location);
      finishAfterSignIn("repost", here, { ...thing, ...(written ? { written } : null) } satisfies Kept);
      setOpened(null);
      navigate(`/login?redirect=${encodeURIComponent(here)}`);
    },
    [navigate],
  );

  /* RP-04: a space was chosen. Nothing is posted until Start a post posts it, so what was written stays on this device until then. */
  const toSpace = useCallback(
    (thing: RepostThing, written: Written, draft: NewPostDraft) => {
      const id = reader.current?.id ?? null;
      if (hasSome(written)) keepDraft(id, thing.target, written);
      setOpened(null);
      setPosting({ window: { kind: "post", draft }, onSent: () => dropDraft(id, thing.target) });
    },
    [],
  );

  const startPost = useCallback(
    (draft: NewPostDraft) => setPosting({ window: { kind: "post", draft }, onSent: () => void queryClient.invalidateQueries({ queryKey: ["openbuilds", "listTopicsAbout"] }) }),
    [queryClient],
  );

  /* RP-06: what is deleted goes from the feeds and from its page. A post other people have answered keeps its place there, with no words. */
  const deletePost = useCallback(
    async ({ id, thread, about }: OwnPost) => {
      setDeleting(null);
      const at = queryClient.getQueryData<readonly { id: string; clientId: string }[]>(SENDING_KEY)?.find((one) => one.id === id);
      try {
        const how = await loadWrites().then(({ deleteOwnPost }) => deleteOwnPost(id));
        if (at) dropSending(queryClient, at.clientId);
        removeFromFeeds(queryClient, id);
        if (about) countRepost(queryClient, targetKey(about), -1);
        for (const queryKey of READS) void queryClient.invalidateQueries({ queryKey });
        // Its own page has nothing left to show.
        if (how === "deleted" && window.location.pathname === `/openbuilds/topics/${id}`) navigate("/?tab=following", { replace: true });
        say(REPOST_COPY.thread.deleted[thread ? "thread" : "post"]);
      } catch (error) {
        reportError(error, { source: "query", context: "deleteOwnPost" });
        say(REPOST_COPY.thread.deleteFailed);
      }
    },
    [navigate, queryClient],
  );

  /* RP-09: every place that draws the post reads it again: the database has let go of the work, and says so in its place. */
  const takeOut = useCallback(
    async ({ id, positions }: WorkInPost) => {
      setTaking(null);
      let done = true;
      try {
        const { removeMyWork } = await loadWrites();
        for (const position of positions) await removeMyWork(id, position);
      } catch (error) {
        done = false;
        reportError(error, { source: "query", context: "removeMyWork" });
      }
      for (const queryKey of [...READS, ["posts", "listPostCards"], ["openbuilds", "listTopicsAbout"]]) void queryClient.invalidateQueries({ queryKey });
      say(done ? REPOST_COPY.removeWork.done : REPOST_COPY.removeWork.failed);
    },
    [queryClient],
  );

  const id = me?.id ?? null;
  const value = useMemo<Reposts>(() => ({ me: id, open, undo, remove: setDeleting, removeWork: setTaking, startPost }), [id, open, undo, startPost]);
  return (
    <RepostsContext.Provider value={value}>
      {children}
      <BackFromSignIn open={open} />
      {opened ? (
        <Suspense fallback={null}>
          <RepostWindow
            key={`${targetKey(opened.thing.target)} ${opened.written?.clientId ?? ""}`}
            thing={opened.thing}
            notice={opened.notice}
            written={opened.written}
            onClose={close}
            onRepost={repost}
            onPost={post}
            onSignIn={signIn}
            onStartPost={toSpace}
          />
        </Suspense>
      ) : null}
      {deleting ? (
        <Suspense fallback={null}>
          <AskOnce ask={deleting.thread ? THREAD.askThread : THREAD.askPost} line={THREAD.askLine} button={THREAD.delete} testId="delete-post" onClose={() => setDeleting(null)} onYes={() => void deletePost(deleting)} />
        </Suspense>
      ) : null}
      {taking ? (
        <Suspense fallback={null}>
          <AskOnce ask={REPOST_COPY.removeWork.ask} line={REPOST_COPY.removeWork.line} button={REPOST_COPY.removeWork.remove} testId="remove-my-work" onClose={() => setTaking(null)} onYes={() => void takeOut(taking)} />
        </Suspense>
      ) : null}
      {posting ? (
        <OverAll onClose={() => setPosting(null)}>
          <Suspense fallback={null}>
            <PostingWindows window={posting.window} onClose={() => setPosting(null)} onSent={posting.onSent} onReopen={(next) => setPosting({ ...posting, window: next })} />
          </Suspense>
        </OverAll>
      ) : null}
    </RepostsContext.Provider>
  );
}
