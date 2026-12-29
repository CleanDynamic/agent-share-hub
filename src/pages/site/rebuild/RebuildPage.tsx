/* CS-09 — /rebuild/:slug: no stop page.

   THE ADDRESS NAMES THE SOURCE, as it always has: the build page's Rebuild from here (any piece) and a shared link point
   here with the slug of the build to rebuild. The page does two things and then leaves:

     1. the source, by slug (getBuildHeaderBySlug)
     2. the reader's own draft of it (getRebuildDraft); a reader in the middle of one comes back to it rather than
        forking a second copy. None yet: startRebuild(), once per visit (a visit that forked twice leaves an orphan
        draft carrying somebody's credit).

   Then it replaces itself with the composer, `/compose/<draft>?from=rebuild`. A piece in the hash (`#node-<id>`) is a
   step of the SOURCE; the copy's ids are new, so the page pairs the two with matchNodes and hands the composer the
   copy's id as `?node=`. A session or part has no id of its own in the composer's tree: the composer opens on its
   first step, and the hash stays on the address.

   Publishing a rebuild, its changes and its readiness live in the composer's Post step (PublishControl). The decision
   page this file used to draw (RebuildView) is no longer reached from here.

   No Supabase call in this file. Signed out, the intention survives as the address: sign in and come back. The legacy
   route (`src/pages/RebuildRoute.tsx`) is not edited: `FrameRoute` picks one by the `site_frame` flag. */

import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRegisterPageBar } from "@/components/shell/phoneBarRegistry";
import { Navigate, useLocation, useParams } from "react-router-dom";

import { useCrumbTitle } from "@/components/shell/useBreadcrumb";
import { useAuth } from "@/contexts/AuthContext";
import { useSessionPhase } from "@/components/pagestate/useSessionPhase";
import { getBuild, getBuildHeaderBySlug, getRebuildDraft, matchNodes, rebuildPairsOf, startRebuild, writeAnswersComment, type Build, type BuildRecord } from "@/lib/build";

import { readOf } from "@/components/pagestate/pageStateModel";
import { RebuildViewSkeleton, RebuildViewState } from "./RebuildView";
import { VersionStart } from "./VersionStart";
import { PageBreadcrumb } from "@/components/shell/Breadcrumb";

/** A source does not change while somebody is rebuilding it. */
const SOURCE_STALE = 300_000;
/** The draft is the reader's own and moves when they edit it elsewhere. */
const DRAFT_STALE = 30_000;

const headerKey = (slug: string) => ["build", "getBuildHeaderBySlug", slug] as const;
const draftKey = (sourceId: string | undefined, userId: string | undefined) => ["build", "getRebuildDraft", sourceId, userId] as const;

/** `#node-<id>` as the source's node id, or null for a session, a part or no piece. */
function sourceNodeOf(hash: string): string | null {
  const match = /^#node-(.+)$/.exec(hash);
  if (!match) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}

/** The composer's address for a draft, with the piece the reader started from. */
function composerAddress(draftId: string, options: { draftNodeId: string | null; hash: string }): string {
  const node = options.draftNodeId ? `&node=${encodeURIComponent(options.draftNodeId)}` : "";
  const hash = options.draftNodeId || !/^#(session|part)-/.test(options.hash) ? "" : options.hash;
  return `/compose/${draftId}?from=rebuild${node}${hash}`;
}

/** Page shell: this page's h1 is in its own head, not a PageHeader, so its breadcrumb is drawn before it. */
export function RebuildPage() {
  return (
    <>
      <PageBreadcrumb />
      <RebuildPageBody />
    </>
  );
}

function RebuildPageBody() {
  const { slug = "" } = useParams<{ slug: string }>();
  const { user, isLoggedIn, loading: authLoading } = useAuth();
  /* G16 (page states): a session the server ended keeps this page in place under the sign-in dialog, as its skeleton. */
  const sessionEnded = useSessionPhase() === "ended";
  const location = useLocation();
  const queryClient = useQueryClient();
  const signedIn = !authLoading && isLoggedIn;

  /* ── 1. the source ── */

  const sourceHeader = useQuery<Build | null>({
    queryKey: headerKey(slug),
    queryFn: () => getBuildHeaderBySlug(slug),
    enabled: Boolean(slug) && signedIn,
    staleTime: SOURCE_STALE,
    refetchOnWindowFocus: false,
  });
  const source = sourceHeader.data ?? null;
  useCrumbTitle(source ? source.title : sourceHeader.isPending ? null : sourceHeader.isError ? "Build" : "Not found");
  // Prompt 19: the phone's top bar says where Back goes, and its More sheet opens the source.
  useRegisterPageBar({
    backLabel: source ? `Back to ${source.title}` : undefined,
    backTo: `/b2/${slug}`,
    more: source ? [{ label: "Open the source build", to: `/b2/${source.slug}` }] : [],
  });

  /* ── 2. the reader's draft of it, and a new one when there is none ── */

  const draftHeader = useQuery<Build | null>({
    queryKey: draftKey(source?.id, user?.id),
    queryFn: () => getRebuildDraft({ sourceBuildId: (source as Build).id, creatorId: (user as { id: string }).id }),
    enabled: Boolean(source && user),
    staleTime: DRAFT_STALE,
    refetchOnWindowFocus: false,
  });

  const answersComment = new URLSearchParams(location.search).get("answers");
  /* RE-15: from a finished making. No draft is made until they say so (VersionStart). */
  const making = new URLSearchParams(location.search).get("making");
  const started = useRef(false);
  const [startError, setStartError] = useState<Error | null>(null);
  useEffect(() => {
    if (!source || !user || making || started.current) return;
    if (draftHeader.isPending || draftHeader.isError || draftHeader.data) return;
    started.current = true;
    startRebuild({ sourceBuildId: source.id, answersCommentId: answersComment ?? undefined })
      .then((draft) => queryClient.setQueryData(draftKey(source.id, user.id), draft))
      .catch((cause: unknown) => setStartError(cause instanceof Error ? cause : new Error(String(cause))));
  }, [source, user, draftHeader.isPending, draftHeader.isError, draftHeader.data, queryClient, making]);

  const draft = draftHeader.data ?? null;

  /* CS-09b: a draft the reader already had answers the comment they came from now (a new fork was told at the start). */
  const answeredOnce = useRef(false);
  const draftId = draft?.id ?? null;
  useEffect(() => {
    if (!draftId || !answersComment || answeredOnce.current) return;
    answeredOnce.current = true;
    writeAnswersComment(draftId, answersComment).catch(() => undefined);
  }, [draftId, answersComment]);

  /* ── 3. the copy's id for the step the reader started from (only for a step; both records, once) ── */

  const sourceNodeId = sourceNodeOf(location.hash);
  const records = useQuery<{ source: BuildRecord | null; draft: BuildRecord | null }>({
    queryKey: ["build", "rebuildStart", source?.id, draft?.id],
    queryFn: async () => ({ source: await getBuild((source as Build).id), draft: await getBuild((draft as Build).id) }),
    enabled: Boolean(source && draft && sourceNodeId),
    staleTime: DRAFT_STALE,
    refetchOnWindowFocus: false,
  });

  /* ── the states ── */

  if (authLoading) return <RebuildViewSkeleton title="Rebuild" label="Checking your session" />;

  if (!isLoggedIn && sessionEnded) {
    return <RebuildViewSkeleton title="Rebuild" label="Checking your session" />;
  }

  // The intention survives as an address, so signing in comes back to it.
  if (!isLoggedIn) {
    const back = `${location.pathname}${location.search}${location.hash}`;
    return <Navigate to={`/login?redirect=${encodeURIComponent(back)}`} replace />;
  }

  /* G4, G7: the build being rebuilt failed, or is not at this address (only when the server answered so). */
  if (sourceHeader.isError || (!sourceHeader.isPending && !source)) {
    return <RebuildViewState title="Rebuild" read={sourceHeader} thing="this build" region="The rebuild" missing={([row]) => row === null} />;
  }

  /* Your draft of it: read, or (the first time) started. A start that failed is drawn as the read it stands in for, and
     Try again starts it again. */
  if (startError || draftHeader.isError) {
    const retryDraft = () => {
      started.current = false;
      setStartError(null);
      void draftHeader.refetch();
    };
    return <RebuildViewState title="Rebuild" read={startError ? readOf("error", undefined, retryDraft, startError) : draftHeader} thing="this build" region="Your draft" />;
  }

  if (making && source && user && !draftHeader.isPending) {
    return <VersionStart key={making} asked={making} source={source} draft={draft} onMade={(made) => queryClient.setQueryData(draftKey(source.id, user.id), made)} />;
  }

  /* A step that could not be paired (the records failed to read) opens the composer on its first step instead. */
  const waitingForPair = Boolean(sourceNodeId) && records.isPending;
  if (!source || !draft || waitingForPair) {
    return <RebuildViewSkeleton title="Rebuild" label={source ? `Setting up your rebuild of ${source.title}` : "Loading the rebuild"} />;
  }

  const pair = sourceNodeId && records.data?.source && records.data.draft ? matchNodes(records.data.source.tree, records.data.draft.tree, rebuildPairsOf((records.data.draft.build as { making?: unknown }).making)) : null;
  const draftNodeId = sourceNodeId && pair ? (pair.draftBySource.get(sourceNodeId) ?? null) : null;
  return <Navigate to={composerAddress(draft.id, { draftNodeId, hash: location.hash })} replace />;
}

export default RebuildPage;
