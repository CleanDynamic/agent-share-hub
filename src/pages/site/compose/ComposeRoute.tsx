/* UI-P47 — which composer a /compose address opens.

   SW-11a: a rebuild still opens the legacy screen. Its Post step has the rebuild's note, the gate that says nothing changed and the
   reply to the comment it answers; the current composer's Post step has none of the three yet (see the SW-11a report).

   THE NEW COMPOSER is for ordinary drafts, inside the site frame. THE LEGACY
   SCREEN (`Compose`, passed in as `legacy` and rendered exactly as before, with
   its own chrome) keeps every flow the new one does not handle: a rebuild (the
   draft has a `parent_build_id`) and anything arriving with a `from` parameter
   (`?from=rebuild`, conversions, Build File intake), and a draft arriving from
   the intake step with its proposal in router state.

   THE CHOICE IS MADE ONCE PER VISIT. /compose/new becomes /compose/{id} when the
   first change makes the draft; this component stays mounted across that, and
   must not go back and check the build it has just made (which would unmount the
   page under the creator's cursor). A rebuild is only ever opened by an address,
   never reached from /compose/new, so a visit that began on the new composer
   stays on it.

   THE CHECK IS LIGHT (SV-03 P3): `getBuildParent` reads the build's id and its
   parent and nothing else. The composer's record is not what the route waits for,
   so the composer's code (`preloadComposer`) and its first-screen reads
   (`startComposerReads`, on the keys the page's hooks use) start the moment the
   route matches, at the same time as the check, and the page finds them ready.

   ITS IMPORTS STAY NARROW. App.tsx imports this file eagerly, so it names the
   modules it needs (`getBuildParent` from builds.ts, the preloader) rather than
   `useComposeBuild` or the `@/lib/build` barrel, either of which put the whole
   build layer into every visitor's first download. The reads themselves are in
   composerOpen.ts, imported when they are started.

   SIGNED OUT goes to /login, as the old screens do.

   ONE FRAME (SV-04 P4). The route sits inside Layout, so the header, footer and dock are the site's own and stay put from
   Drafts to a draft; the frame reads `wide` and "Skip to build" from the route table. Nothing here blanks the window:
   while the session is unknown and while the rebuild check runs, the composer's skeleton stands in the page area, and the
   page's code suspends to the frame's one boundary, whose placeholder is that same skeleton. A rebuild swaps to the legacy
   workspace, which hides the frame's chrome (`useHideFrameChrome`) and draws its own, exactly as before. */

import { lazy, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Navigate, useLocation, useParams } from "react-router-dom";
import { sessionPhase, subscribeSession } from "@/lib/query/sessionSignal";

import { useHideFrameChrome } from "@/components/shell/frameChrome";
import { useAuth } from "@/contexts/AuthContext";
import { composeBuildQueryKey } from "@/hooks/composeBuildQueryKey";
import { fetchNodeTypes } from "@/hooks/useNodeType";
import { getBuild, getBuildParent } from "@/lib/build/builds";
import { SANDBOX_COMPOSER_ENABLED } from "@/lib/build/flags";

import { ComposeSkeleton } from "./ComposeSkeleton";
import { preloadComposer } from "./preload";
import { retryRead } from "@/lib/query/client";
import { pendingKey } from "@/lib/build/writeGuard";

/** Its own chunk: the composer is heavy, and nothing else should pay for it. */
const ComposePage = lazy(() => import("./ComposePage"));
/** UI-P63: the new composer, its own chunk, only fetched while the switch is on. */
const SandboxPage = lazy(() => preloadComposer() as Promise<{ default: React.ComponentType }>);

/** useLibrarySessions' key, written out: importing that hook would put the session library's code in the first download.
    ComposeRoute.test.tsx holds the two to each other. */
export const LIBRARY_SESSIONS_KEY = ["build", "listLibrarySessions"] as const;

/** Whether a query has answered (data, or an error), read from the cache without asking for it. */
function useInCache(key: readonly unknown[]): boolean {
  const queryClient = useQueryClient();
  return useSyncExternalStore(
    (onChange) => queryClient.getQueryCache().subscribe(onChange),
    () => {
      const state = queryClient.getQueryState(key);
      return Boolean(state && (state.data !== undefined || state.status === "error"));
    },
    () => false,
  );
}

/** Whether this device holds writes for the build kept from an earlier load (writeGuard's pending key). */
function hasKeptWrites(buildId: string): boolean {
  try {
    const raw = window.localStorage.getItem(pendingKey(buildId));
    return Boolean(raw && raw !== "[]");
  } catch {
    return false;
  }
}

/** True from the first time `answered` is, for as long as `key` stays the same. */
function useAnsweredOnce(key: string, answered: boolean): boolean {
  const seen = useRef<string | null>(null);
  if (answered) seen.current = key;
  return seen.current === key;
}

/** The route's own check, under its own key: it is not the composer's record any more. */
const composeParentKey = (buildId: string | undefined) => ["build", "getBuildParent", buildId] as const;

export function ComposeRoute({ legacy }: { legacy: ReactNode }) {
  const { buildId } = useParams<{ buildId: string }>();
  const location = useLocation();
  const { isLoggedIn, loading } = useAuth();
  /* G16 (page states): a session the server ended keeps the editor on screen, with the member's work; it does not
     navigate by itself. Nothing is read while signed out (`reads` and the library still ask for isLoggedIn). */
  const ended = useSyncExternalStore(subscribeSession, sessionPhase, sessionPhase) === "ended";
  const member = isLoggedIn || ended;

  /* An arrival from intake (a transcript, a repo or a Build File, which carry
     `state.intake`) opens the legacy workspace: its tray and proposal review are
     where those drafts are finished, and this wave does not draw them. */
  const fromIntake = Boolean((location.state as { intake?: unknown } | null)?.intake);
  const hasFrom = new URLSearchParams(location.search).has("from") || fromIntake;
  const [startedNew] = useState(() => !buildId);

  const queryClient = useQueryClient();
  const libraryIn = useInCache(LIBRARY_SESSIONS_KEY);
  const reads = Boolean(buildId) && isLoggedIn && !hasFrom && !startedNew;
  /* G22: writes kept on this device from an earlier load of this build (signed out, or offline, before they went). The route
     does not read the record, or start the page's other reads, ahead of the page: the write guard goes on as the page mounts
     and sends those writes first, and the page's own reads wait behind them, so it opens on what was typed. */
  const [kept] = useState(() => Boolean(buildId) && hasKeptWrites(buildId as string));
  const readsAhead = reads && !kept;
  /* Its data starts first, once the session says who is asking: the small module that holds the reads is asked for before
     the composer's page, so the page's download (the heavy one) does not queue in front of it. The keys are the page's. */
  useEffect(() => {
    if (!readsAhead || !buildId) return;
    void import("./composerOpen").then(({ startComposerReads }) => startComposerReads(queryClient, buildId));
  }, [readsAhead, buildId, queryClient]);
  /* SV-04 P4: a new build's first screen waits on Sources' session library alone, so that starts now too. */
  const newBuild = isLoggedIn && !hasFrom && !buildId;
  useEffect(() => {
    if (!newBuild) return;
    void import("./composerOpen").then(({ startLibraryRead }) => startLibraryRead(queryClient));
  }, [newBuild, queryClient]);
  /* The composer's code starts now, whoever is signed in: it is the same file for everybody. */
  useEffect(() => {
    void preloadComposer();
  }, []);

  const check = useQuery({
    queryKey: composeParentKey(buildId),
    queryFn: () => getBuildParent(buildId as string),
    enabled: reads,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    // D3: one retry, never after the time limit cut the read, never for a refused session (lib/query/client.ts).
    retry: retryRead,
  });

  /* THE PAGE MOUNTS WHEN ITS RECORD IS IN. The composer is a heavy first render; mounted while the record is still being read it
     holds the main thread, and the reads that follow the record's header (nodes, tray, events) wait behind it. So the route
     stands the skeleton in its place until the record has arrived (the page's own query is this one: same key, same function). */
  const record = useQuery({
    queryKey: composeBuildQueryKey(buildId),
    queryFn: () => getBuild(buildId as string, { nodeTypes: () => fetchNodeTypes(queryClient) }),
    enabled: readsAhead,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    // D3: one retry, never after the time limit cut the read, never for a refused session (lib/query/client.ts).
    retry: retryRead,
  });
  /* G20: the route waits for the record and the library until each has answered once, failure or not. Read again later (a
     Try again, the page's own read on mount), a query with nothing in it goes back to pending: waiting again then would take
     the page down to the skeleton and up again, and the page's read on mount would do it for ever. */
  const recordAnswered = useAnsweredOnce(buildId ?? "", record.data !== undefined || record.isError);
  const waitingForRecord = readsAhead && !recordAnswered && record.isPending && record.fetchStatus !== "idle";
  /* SV-04 P4: and when Sources' session library is in (startLibraryRead started it with the rest), so the page is never
     drawn with blocks in its Sources corner alone. A new build has nothing else to wait for. A read that failed does not
     hold the page: Sources says so itself. */
  const libraryAnswered = useAnsweredOnce("library", libraryIn);
  const waitingForLibrary = isLoggedIn && !hasFrom && !libraryAnswered;
  const checking = Boolean(buildId) && !startedNew && check.isPending && check.fetchStatus !== "idle";
  const rebuild = Boolean(buildId) && !startedNew && Boolean(check.data?.parent_build_id);
  const showLegacy = !loading && member && (hasFrom || rebuild);
  useHideFrameChrome(showLegacy);

  if (loading) return <ComposeSkeleton />;
  if (!member) {
    return <Navigate to={`/login?redirect=${encodeURIComponent(`${location.pathname}${location.search}`)}`} replace />;
  }
  if (showLegacy) return <>{legacy}</>;
  if (checking) return <ComposeSkeleton />;

  /* No RouteBoundary: it is keyed by pathname, and the first change replaces /compose/new with /compose/{id}, which would
     remount the page under the creator's cursor. */
  return waitingForRecord || waitingForLibrary ? <ComposeSkeleton /> : SANDBOX_COMPOSER_ENABLED ? <SandboxPage /> : <ComposePage />;
}

export default ComposeRoute;
