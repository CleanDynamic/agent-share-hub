/* UI-P46 — /drafts in the site frame: the container.

   Loads the creator's drafts and sessions through `src/lib/build/` functions
   only, maps them to `DraftsView`'s props and runs its three writes. The old
   page (`src/pages/Drafts.tsx`, content_items and content_blocks) is not edited;
   it lives at /drafts/posts. THIS PAGE MAKES NO REQUEST TO content_items OR
   content_blocks.

   Every write invalidates the same three keys, because a session joining a
   draft changes the drafts list (its count), both session lists, and the
   header's badge.

   THE WAITING SESSIONS ARE READ AGAIN while the page is open
   (`useWaitingSessions`), because a connector adds to them from outside the
   browser. A list already on screen therefore stays when one of those reads
   fails; the error state is for a list that never loaded.

   CA-10 (CA-09 F3): EACH PANEL HAS ITS OWN STATUS. The drafts panel's comes
   from the drafts read alone and the sessions panel's from the waiting read
   alone, so drafts show the moment they arrive, whatever the sessions read is
   doing, and a failure says so in its own panel with its code. Try again asks
   again only for that panel's read. "Show N already in a build" stays
   optional: if its read fails the line is absent, and the failure is logged.
   The waiting read polls only while the Sessions panel is on screen. */

import { Suspense, lazy, useCallback, useState } from "react";
import { usePageReady } from "@/lib/routing/pageReady";
import { LIST_STALE_MS } from "@/lib/query/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";

import { SeoHead } from "@/components/SeoHead";
import { useConnectorDialog } from "@/components/connect/ConnectorDialog";
import { useAuth } from "@/contexts/AuthContext";
import { useOnScreen } from "@/hooks/useOnScreen";
import { librarySessionsKey, useLibrarySessions } from "@/hooks/useLibrarySessions";
import { listDraftFirstPrompts, listDraftTopics, listDraftsWithSessions, listEmptyDraftIds, removeEmptyDrafts, type DraftListItem } from "@/lib/build/drafts";
import { attachSession } from "@/lib/build/sessions";
import { deleteSource, listSources, type SourceSummary } from "@/lib/build/sources";
import { listPreparedPosts } from "@/lib/openbuilds/proposals";
import { disconnectTool, dismissGroup, readHub, setPermission, type HubData, type HubGroup, type HubTool, type Scope } from "@/lib/build/hub";
import { listBreakdowns } from "@/lib/breakdown/breakdowns";
import { useEverOpened } from "@/lib/routing/lazyHost";
import { PageArrival } from "@/components/shell/PageArrival";
import { shownState } from "@/components/pagestate/pageStateModel";

import { DraftsLoadingView } from "./DraftsFrame";
import { DraftsView } from "./DraftsView";
import { draftTitle, withFirstPrompts, withTopics } from "./draftsModel";

const STALE_MS = LIST_STALE_MS;

/* RE-08: loaded when a breakdown is opened, or the panel is. */
const BreakdownPage = lazy(() => import("./BreakdownPage"));
const StartFromFinished = lazy(() => import("./StartFromFinished"));

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Drafts, or with ?breakdown=<id> one breakdown on it (RE-08). */
export function DraftsPage() {
  const [params] = useSearchParams();
  const { user } = useAuth();
  const breakdown = params.get("breakdown");
  if (!breakdown || !UUID.test(breakdown)) return <DraftsList />;
  return (
    <>
      <SeoHead title="Drafts" description="A breakdown of something finished." path="/drafts" noIndex />
      <Suspense fallback={<DraftsLoadingView />}>
        <BreakdownPage key={breakdown} id={breakdown} userId={user?.id ?? null} />
      </Suspense>
    </>
  );
}

function DraftsList() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const connector = useConnectorDialog();
  const { user } = useAuth();
  const userId = user?.id ?? null;

  /* One request, started the moment the session is known: the maker comes from it, so nothing asks who they are first. */
  const draftsQuery = useQuery({
    queryKey: ["build", "listDraftsWithSessions", userId],
    queryFn: () => listDraftsWithSessions(userId),
    enabled: userId !== null,
    staleTime: STALE_MS,
  });
  /* UX-03 P7: the untitled drafts' first prompts, read beside the list, so a draft with no title is shown by its prompt. */
  const promptsQuery = useQuery({
    queryKey: ["build", "listDraftFirstPrompts", userId],
    queryFn: () => listDraftFirstPrompts(userId),
    enabled: userId !== null,
    staleTime: STALE_MS,
  });
  /* UX-09 P3: the topic each draft made in a reply was made for, read beside the list (the same round). */
  const topicsQuery = useQuery({
    queryKey: ["build", "listDraftTopics", userId],
    queryFn: () => listDraftTopics(userId),
    enabled: userId !== null,
    staleTime: STALE_MS,
  });
  /* The drafts with nothing in them, counted beside the list and never before it: "Remove empty drafts (N)" at the foot. */
  const emptyQuery = useQuery({
    queryKey: ["build", "listEmptyDraftIds", userId],
    queryFn: () => listEmptyDraftIds(userId),
    enabled: userId !== null,
    staleTime: STALE_MS,
  });
  /* MC-05: the builder's kept sources, how many and the latest few. Until the migration is applied the read says
     `live: false` and the side panel is as it was. */
  const sourcesQuery = useQuery({
    queryKey: ["build", "listSources", userId],
    queryFn: () => listSources(userId),
    enabled: userId !== null,
    staleTime: STALE_MS,
  });
  /* MC-07: the hub: connected tools, groups, every source, reads. Until its migration is applied the read says
     `live: false` and the page is as it was. */
  const hubQuery = useQuery({
    queryKey: ["build", "readHub", userId],
    queryFn: () => readHub(userId),
    enabled: userId !== null,
    staleTime: STALE_MS,
  });
  /* MC-14: the posts a connected tool prepared, waiting for review. Until the migration is applied there are none. */
  const preparedQuery = useQuery({
    queryKey: ["openbuilds", "listPreparedPosts", userId],
    queryFn: () => listPreparedPosts(),
    enabled: userId !== null,
    staleTime: STALE_MS,
  });
  /* RE-08: the breakdowns in progress. Null until their migration is applied: no button and no row. */
  const breakdownsQuery = useQuery({
    queryKey: ["breakdown", "list", userId],
    queryFn: () => listBreakdowns(userId as string),
    enabled: userId !== null,
    staleTime: STALE_MS,
  });
  const [starting, setStarting] = useState(false);
  const everStarted = useEverOpened(starting);
  const [sessionsAnchor, sessionsOnScreen] = useOnScreen<HTMLSpanElement>();
  /* CA-12: every finished session, newest first, in pages of 100. Waiting, in a draft, in several, or expired: none is
     hidden and none expires, so there is no second list of "already in a build". */
  const library = useLibrarySessions({ active: sessionsOnScreen, withUnfinished: false });

  const refresh = useCallback(
    () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: ["build", "listDraftsWithSessions"] }),
        qc.invalidateQueries({ queryKey: ["build", "listEmptyDraftIds"] }),
        qc.invalidateQueries({ queryKey: librarySessionsKey }),
        qc.invalidateQueries({ queryKey: ["build", "listBuildSessions"] }),
        qc.invalidateQueries({ queryKey: ["build", "countDraftBuilds"] }),
        qc.invalidateQueries({ queryKey: ["build", "listSources"] }),
        qc.invalidateQueries({ queryKey: ["build", "readHub"] }),
      ]),
    [qc],
  );

  const failed = (line: string) => toast.error(line);

  const addToNew = useCallback(
    async (sessionId: string) => {
      try {
        const id = await attachSession(sessionId, { kind: "new" });
        void refresh();
        toast("New build started.", { action: { label: "Open", onClick: () => navigate(`/compose/${id}`) } });
      } catch (error) {
        // eslint-disable-next-line no-console -- a deliberate, structured log that its tests assert (SV-26)
        console.error("[Drafts] attachSession (new) failed", error);
        void refresh();
        failed("Couldn't start a build from that session. Try again.");
      }
    },
    [navigate, refresh],
  );

  const addToDraft = useCallback(
    async (sessionId: string, draft: Pick<DraftListItem, "id" | "title">) => {
      try {
        await attachSession(sessionId, { kind: "existing", buildId: draft.id });
        void refresh();
        toast(`Added to ${draftTitle(draft.title)}.`);
      } catch (error) {
        // eslint-disable-next-line no-console -- a deliberate, structured log that its tests assert (SV-26)
        console.error("[Drafts] attachSession (existing) failed", error);
        void refresh();
        failed("Couldn't add that session. Try again.");
      }
    },
    [refresh],
  );

  const removeEmpty = useCallback(async () => {
    try {
      const removed = await removeEmptyDrafts(userId);
      toast(removed === 1 ? "Removed 1 empty draft." : `Removed ${removed} empty drafts.`);
    } catch (error) {
      // eslint-disable-next-line no-console -- a deliberate, structured log that its tests assert (SV-26)
      console.error("[Drafts] removeEmptyDrafts failed", error);
      failed("Couldn't remove the empty drafts. Try again.");
    } finally {
      void refresh();
    }
  }, [userId, refresh]);

  const removeSource = useCallback(
    async (source: SourceSummary) => {
      if (!userId) return;
      try {
        await deleteSource(userId, source.id);
        toast("Source deleted.");
      } catch (error) {
        // eslint-disable-next-line no-console -- a deliberate, structured log, as the page's other writes
        console.error("[Drafts] deleteSource failed", error);
        failed("Couldn't delete that source. Try again.");
      } finally {
        void refresh();
      }
    },
    [userId, refresh],
  );

  const hub = hubQuery.data?.live ? (hubQuery.data as HubData) : null;

  /** The group's sources, oldest first, that can join a draft (each through its latest import). */
  const groupImports = useCallback(
    (group: HubGroup) => group.sourceIds.map((id) => hub?.sources.find((s) => s.id === id)?.importId).filter((id): id is string => Boolean(id)),
    [hub],
  );

  /* MC-07: Compose here: a new draft from the group's sources, each materialised by the intake path (attachSession). */
  const composeGroup = useCallback(
    async (group: HubGroup) => {
      const imports = groupImports(group);
      if (imports.length === 0) {
        failed("These sources have nothing to add to a draft yet.");
        return;
      }
      try {
        const id = await attachSession(imports[0], { kind: "new" });
        for (const importId of imports.slice(1)) await attachSession(importId, { kind: "existing", buildId: id });
        void refresh();
        navigate(`/compose/${id}`);
      } catch (error) {
        // eslint-disable-next-line no-console -- a deliberate, structured log, as the page's other writes
        console.error("[Drafts] compose group failed", error);
        void refresh();
        failed("Couldn't start a draft from those sources. Try again.");
      }
    },
    [groupImports, navigate, refresh],
  );

  /* MC-07: Send raw to a draft: each source added, unchanged, to the draft the builder picked. */
  const sendGroupRaw = useCallback(
    async (group: HubGroup, draft: Pick<DraftListItem, "id" | "title">) => {
      const imports = groupImports(group);
      try {
        for (const importId of imports) await attachSession(importId, { kind: "existing", buildId: draft.id });
        void refresh();
        toast(`Added ${imports.length === 1 ? "1 source" : `${imports.length} sources`} to ${draftTitle(draft.title)}.`);
      } catch (error) {
        // eslint-disable-next-line no-console -- a deliberate, structured log, as the page's other writes
        console.error("[Drafts] send group raw failed", error);
        void refresh();
        failed("Couldn't add those sources. Try again.");
      }
    },
    [groupImports, refresh],
  );

  const notOneBuild = useCallback(
    async (group: HubGroup) => {
      try {
        await dismissGroup(group.id);
      } catch (error) {
        // eslint-disable-next-line no-console -- a deliberate, structured log, as the page's other writes
        console.error("[Drafts] dismissGroup failed", error);
        failed("Couldn't change that. Try again.");
      } finally {
        void refresh();
      }
    },
    [refresh],
  );

  const switchTool = useCallback(
    async (tool: HubTool, key: Scope, on: boolean) => {
      if (!userId) return;
      try {
        await setPermission(userId, tool.clientId, tool.permissions, key, on);
      } catch (error) {
        // eslint-disable-next-line no-console -- a deliberate, structured log, as the page's other writes
        console.error("[Drafts] setPermission failed", error);
        failed("Couldn't change that switch. Try again.");
      } finally {
        void refresh();
      }
    },
    [userId, refresh],
  );

  const disconnect = useCallback(
    async (tool: HubTool) => {
      try {
        await disconnectTool(tool.clientId);
        toast(`${tool.name} is disconnected. What it sent stays in your Sources.`);
      } catch (error) {
        // eslint-disable-next-line no-console -- a deliberate, structured log, as the page's other writes
        console.error("[Drafts] disconnectTool failed", error);
        failed(`Couldn't disconnect ${tool.name}. Try again.`);
      } finally {
        void refresh();
      }
    },
    [refresh],
  );

  /* G1: a read that never answers fails at READ_TIMEOUT_MS by itself, so the page keeps no timer of its own. */
  const draftsLoading = shownState([draftsQuery]) === "loading";
  usePageReady("drafts", !draftsLoading);

  return (
    <>
      <SeoHead title="Drafts" description="Builds in progress, and every session you have sent." path="/drafts" noIndex />
      {/* SV-04 P5: the drafts fade in over their loading state, the route's Placeholder, when they land. */}
      <PageArrival loading={draftsLoading} placeholder={<DraftsLoadingView />}>
        <DraftsView
          now={Date.now()}
          draftsRead={draftsQuery}
          sessionsRead={library}
          sessionsAnchor={sessionsAnchor}
          drafts={withTopics(withFirstPrompts(draftsQuery.data ?? [], promptsQuery.data), topicsQuery.data)}
          sessions={library.data ?? []}
          moreSessions={library.hasMore ? { loading: library.loadingMore, onMore: library.fetchMore } : undefined}
          onAddToNew={addToNew}
          onAddToDraft={addToDraft}
          onConnect={connector.open}
          sources={sourcesQuery.data}
          onDeleteSource={(source) => void removeSource(source)}
          hub={hubQuery.data}
          onComposeGroup={(group) => void composeGroup(group)}
          onSendRawGroup={(group, draft) => void sendGroupRaw(group, draft)}
          onDismissGroup={(group) => void notOneBuild(group)}
          onSwitch={(tool, key, on) => void switchTool(tool, key, on)}
          onDisconnect={(tool) => void disconnect(tool)}
          prepared={preparedQuery.data}
          breakdowns={breakdownsQuery.data}
          onStart={() => setStarting(true)}
          emptyDrafts={emptyQuery.data && emptyQuery.data.length > 0 ? { count: emptyQuery.data.length, onRemove: () => void removeEmpty() } : undefined}
        />
      </PageArrival>
      {everStarted ? (
        <Suspense fallback={null}>
          <StartFromFinished open={starting} onClose={() => setStarting(false)} tools={hub?.tools ?? []} />
        </Suspense>
      ) : null}
    </>
  );
}

export default DraftsPage;
