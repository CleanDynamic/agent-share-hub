/* RP-03: holds the repost window for the whole site, and does what it asks. It stands at the root, inside the router, so the window
   outlives the row, the viewer or the reader it was opened from. The window's code is loaded on the first press. */

import { Suspense, lazy, useCallback, useMemo, useRef, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";

import { useAuth } from "@/contexts/AuthContext";
import { finishAfterSignIn, useFinishAction } from "@/lib/auth/finishAction";
import { reportError } from "@/lib/errors/report";
import { REPOST_COPY } from "@/lib/reposts/copy";
import { showRepost } from "@/lib/reposts/show";
import { targetKey } from "@/lib/reposts/types";

import { RepostsContext, type Reposts, type RepostThing } from "./repostsContext";

const loadWindow = () => import("./RepostWindow");
const RepostWindow = lazy(loadWindow);
/** What writes and what says so: apart, so a page that is only read never downloads them. */
const loadWrites = () => import("./repostWrites");

interface Opened {
  thing: RepostThing;
  /** Why the last try didn't go. */
  notice?: string;
}

const say = (words: string, action?: { label: string; onClick: () => void }): void => {
  void loadWrites().then(({ toast }) => toast(words, action && { action }), () => undefined);
};

/** The page a press was made on, as signing in comes back to it. */
const pageOf = (location: { pathname: string; search: string }) => `${location.pathname}${location.search}`;

/** After signing in, the window opens again on the page it was pressed on. On its own, so a change of page draws nothing else again. */
function BackFromSignIn({ open }: { open: (thing: RepostThing) => void }) {
  const { isLoggedIn } = useAuth();
  const here = pageOf(useLocation());
  useFinishAction("repost", here, isLoggedIn, (kept) => {
    if ((kept as RepostThing | undefined)?.target) open(kept as RepostThing);
  });
  return null;
}

export function RepostProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [opened, setOpened] = useState<Opened | null>(null);
  /** Where the press was, which has the focus back when the window closes. */
  const from = useRef<HTMLElement | null>(null);
  /** One thing's writes go one after another, so the last press is the one that stands. */
  const going = useRef(new Map<string, Promise<unknown>>());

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

  const open = useCallback((thing: RepostThing) => {
    from.current = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
    setOpened({ thing });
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

  const signIn = useCallback(
    (thing: RepostThing) => {
      const here = pageOf(window.location);
      finishAfterSignIn("repost", here, thing);
      setOpened(null);
      navigate(`/login?redirect=${encodeURIComponent(here)}`);
    },
    [navigate],
  );

  const value = useMemo<Reposts>(() => ({ open, undo }), [open, undo]);
  return (
    <RepostsContext.Provider value={value}>
      {children}
      <BackFromSignIn open={open} />
      {opened ? (
        <Suspense fallback={null}>
          <RepostWindow key={targetKey(opened.thing.target)} thing={opened.thing} notice={opened.notice} onClose={close} onRepost={repost} onSignIn={signIn} />
        </Suspense>
      ) : null}
    </RepostsContext.Provider>
  );
}
