/* UI-P29 — `/b2/:slug` in the site frame: the container.

   Loads the build through `src/lib/` functions only, maps it to `BuildView`'s
   props and renders it. No Supabase call in this file. The legacy page
   (`src/pages/BuildPage.tsx`) is not edited: `FrameRoute` picks one by the
   `site_frame` flag.

   EVERYTHING THE OLD FIRST SCREEN DID IS HERE, in its new places:
     copying          Copy → toPortable() → buildWords(): the build's own words (BP-02)
     downloading      Download → buildFile() as <slug>.md, a file for an AI; or the
                      portable file to import, as PortableExport writes it (BP-02)
     rebuilding       Rebuild → /rebuild/:slug (which calls startRebuild()), or
                      sign in first and come back to it
     every tab        BuildTabs' six keys in the part viewer (UI-P30): the
                      anatomy's part (evidence in its result frame), the replay
                      with its scrubber and "Rebuild from here", the run sequence
                      and its words, the understand layer, the breakages and the
                      gaps still open ("Reply" opens that topic's reply box), the rebuilds as build cards
     under it         the comments and where next, each a glass panel (UI-P30);
                      where next asks for nothing until the reader nears it */

import { stepsWords } from "@/lib/build/stepAndOutputCounts";
import { saveText } from "@/lib/saveText";
import { JustCopiedProvider } from "@/components/build/justCopied";
import { StepWindowKitProvider, type StepWindowKit } from "@/components/build/stepWindowKit";
import { PieceActionsProvider, type PieceActions } from "@/components/build/pieceActions";
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { usePageReady } from "@/lib/routing/pageReady";

import { AddressGone, type GoneStepView } from "./AddressGone";
import { copiesOf, pairedCopies, readGoneStep } from "@/lib/build/goneStep";
import { useReaderPostLinks, type ReaderFocus } from "./useReaderPostLinks";
import { useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocation, useNavigate, useParams } from "react-router-dom";

import { SeoHead } from "@/components/SeoHead";
import { Button } from "@/components/brand/Button";
import { CoverFallback } from "@/components/brand/CoverFallback";
import { LiveRegion, useAnnouncer } from "@/components/brand/LiveRegion";
import type { PartViewerMode } from "@/components/brand/PartViewer";
import { AnatomyTree } from "@/components/build/AnatomyTree";
import { BuildConnectionsProvider, inCollectionsText, type BuildConnections } from "@/components/build/BuildConnections";
import { inCollectionsCount, usedInCounts } from "@/lib/build/connections";
import { useDatasetUse } from "@/hooks/useDatasetUse";
import { useNodeTypes } from "@/hooks/useNodeType";
import { useSavedPieces } from "@/hooks/useSavedPieces";
import { CreditLine } from "@/components/build/CreditLine";
import { useForkBuild } from "@/components/build/ForkControl";
import { MEDIA_WIDTH, useMediaSrc, type ResolveMedia } from "@/components/build/MediaFigure";
import { producedAt } from "@/components/build/Replay";
import { getNodeCopyText, resolveRenderer } from "@/components/build/renderers";
import { GalleryCard } from "@/components/gallery/GalleryCard";
import { CARD_THREAD_WIDTH, cardMedia, useSignedMedia, type CardMedia } from "@/components/gallery/cardMedia";
import { listHandles } from "@/lib/profile/handles";
import { ReportDialog } from "@/components/moderation/ReportDialog";
import { useIsPhone } from "@/components/shell/useMinWidth";
import { useCrumbTitle } from "@/components/shell/useBreadcrumb";
import { Comments } from "@/components/social/Comments";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { engagementFor, useEngagement } from "@/hooks/useEngagement";
import {
  LAYER_BLURB,
  changeSet,
  firstChangeLine,
  readRebuildStored,
  collectGaps,
  firstTool,
  getApprovedLayers,
  getBuild,
  getBuildBySlug,
  getMediaForBuild,
  getThreadMedia,
  getWhereNext,
  layerOf,
  listRebuildCards,
  listRebuilds,
  resolveCover,
  serialiseChangeSet,
  splitThread,
  threadOf,
  type Build,
  type BuildEvent,
  type BuildLayer,
  type BuildMedia,
  type BuildNode,
  type BuildRecord,
  type GalleryBuild,
  type GalleryMedia,
  type NodeTree,
  type NodeType,
  type RebuildSummary,
  type WhereNext,
} from "@/lib/build";
import { BUILD_PAGE_STEPS_ENABLED } from "@/lib/build/flags";
import { toPortable } from "@/lib/build/portable";
import { buildFile, buildWords } from "@/lib/build/buildWords";
import type { Post } from "@/lib/build/thread";
import { type ReaderMedia, type ReaderSetupItem } from "@/lib/build/readerSteps";
import { repositoriesFile, setupFolderFor } from "@/lib/build/setupFolder";
import { harnessEntry } from "@/lib/build/harnessMap";
import { runtimeFolder } from "@/lib/build/runtimeFolder";
import { hasRuntimeFacts } from "@/lib/build/runSequence";
import { type Step } from "@/lib/build/graph";
import { sessionContributorIds, tallyContributors } from "@/lib/build/contributors";
import { parseAddress, pieceHash, type AddressKind } from "@/lib/build/addresses";
import { finishAfterSignIn, useFinishAction } from "@/lib/auth/finishAction";
import { untitledName } from "@/lib/build/graph";
import { pieceShare } from "@/lib/build/pieceShare";
import { sessionsMetaOf, storedWorkstreamsOf } from "@/lib/build/making";
import { sharedApprovalOf } from "@/lib/build/effectiveSettings";
import { GroupLabelsProvider } from "@/pages/site/compose/groupLabels";
import { toast } from "sonner";
import { writeZip } from "@/lib/build/zip";
import { getCreatedVia, type CreatedVia } from "@/lib/build/provenance";
import { readComposedLine, type ComposedLine } from "@/lib/build/composedLine";
import { shareDescription, shareTitle } from "@/lib/build/shareMeta";
import { isBuildHidden } from "@/lib/moderation";
import { followMaker, isFollowingMaker, unfollowMaker } from "@/lib/profile/follow";
import { getMakerName } from "@/lib/profile/makerName";
import type { PieceKey } from "@/lib/social";
import { usePartCommentCounts } from "@/hooks/useBuildComments";
import { PieceCountsProvider } from "@/components/social/pieceCounts";
import { StepReachProvider, type StepReachValue } from "@/components/build/StepReach";
import { STEP_REACH_COPY, stepPostsOf } from "@/lib/build/stepReach";
import { readStepUnseen } from "@/lib/build/stepReachRead";
import { stepRebuildsOf } from "@/lib/build/stepRebuilds";
import { readRebuildsOfBuild } from "@/lib/build/stepRebuildsRead";
import { openedThread } from "@/lib/watch/threadOpened";
import type { CommentRequest } from "@/components/social/pieces";
import { buildPieceDirectory } from "./commentPieces";
import { readerViewOf } from "./readerView";
import type { ReaderStep } from "@/lib/build/readerSteps";
import { viewerMapOf } from "@/lib/post/viewerItems";
import { r } from "@/lib/theme/radius";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";

import { BreakageBody } from "./BreakageBody";
import { CommentsPanel, LowerBuildCard, LowerPanel, LowerSections, WhereNextPanels } from "./BuildLower";
import { PageEmpty, PageState } from "@/components/pagestate/PageState";
import { PageArrival } from "@/components/shell/PageArrival";
import { BuildView, BuildViewSkeleton, BuildViewState } from "./BuildView";
import { ClassificationSection } from "@/components/build/ClassificationSection";
import { DiscussedSection, discussedRowMeta } from "@/components/build/DiscussedSection";
import { useRelations } from "@/lib/relations/useRelations";
import { sourceChangesOf } from "@/lib/build/sourceChanges";
import { readStepVersions } from "@/lib/build/sourceChangesRead";
import { bylineLinksOf } from "./bylineLinks";
import { COMMENTS_SHEET } from "@/components/post/media/ConversationSheet";
import { headingOf, replyHref, topicHref } from "@/components/post/postCardModel";
import { listRebuildsMadeInReply, listTopicsAbout, stillOpenTopicsByNode, type TopicsAbout } from "@/lib/openbuilds/connections";
import { MAKE_COPY } from "@/components/build/make/makeModel";
import { carryOnSource, localVariablesOf, makeSource, nothingToInstall, type SourceOf } from "@/components/build/make/pageSource";
import { MakingProvider, useMaking, type MakingPage } from "@/components/build/make/useMaking";
import { stepsHolding } from "@/lib/making/pageSteps";
import { versionAddress } from "@/lib/making/versionWords";
import { EMPTY_DRAFT, discussDraftFor, helpDraftFor, type NewPostDraft } from "@/pages/site/openbuilds/sendPost";
import { stillOpenMarksOf } from "@/lib/openbuilds/stillOpenMarks";
import { HelpRequestsProvider } from "@/components/build/HelpRequestLine";
import { failedRunDraft } from "@/pages/site/home/runTopic";
import { PostingWindows } from "@/pages/site/openbuilds/PostingWindows";
import { getClassification } from "@/lib/classify/storage";
import {
  asMaking,
  breakageRows,
  buildTabs,
  deltaLine,
  evidenceDate,
  landTab,
  layerSteps,
  makerLabel,
  openGaps,
  partMeta,
  partsInOrder,
  proofDetails,
  replayEvents,
  replayMarkers,
  runBody,
  shortDate,
  stepTabs,
  tabLayer,
  timelineFrom,
  type BuildStepsView,
  type BuildTabKey,
  type CardView,
  type PartRowView,
  type WhereNextRowView,
} from "./buildModel";
import { RebuildsBody, REBUILD_CARD } from "./RebuildsBody";
import { DiscussedPosts, type DiscussedPostRow } from "./DiscussedPosts";
import { sharedInReplyOf } from "@/lib/openbuilds/buildReply";
import { RebuildsPanel, type RebuildCardView } from "./RebuildsPanel";
import { ReplayBody } from "./ReplayBody";
import { ResultFrame } from "./ResultFrame";
import { LayerSteps, RunBody } from "./RunBody";
import { PageBreadcrumb } from "@/components/shell/Breadcrumb";
import { FOLLOW_PERSON_FAILED, UNFOLLOW_PERSON_FAILED } from "@/lib/copy/copy";

/** CS-09: how many of the newest rebuilds read their record for a first Δ line. */
const REBUILD_DELTA_CARDS = 5;

const NO_TYPES: readonly NodeType[] = [];

/** A build record does not change while a reader is looking at it. */
const STALE_TIME = 60_000;

const BuildSuggestionViewer = lazy(() => import("@/components/build/suggestionViewer/BuildSuggestionViewer"));

const recordKey = (slug: string) => ["build", "getBuildBySlug", slug] as const;

/* ── small pure helpers over the record ── */

/** Every placed node by id: what renderers resolve references through. */
function indexTree(tree: readonly NodeTree[]): Map<string, BuildNode> {
  return new Map(partsInOrder(tree).map((node) => [node.id, node]));
}

/** The creator's own words for the picture, else the node's title, else the build's. */
/** A step's number in the reader's steps ("4", "4.2"), or null. */
function placeOf(steps: readonly ReaderStep[], id: string): string | null {
  for (const entry of steps) {
    if (entry.step.id === id) return String(entry.step.number);
    const inner = placeOf(entry.children, id);
    if (inner) return inner;
  }
  return null;
}

function coverAlt(build: Build, media: BuildMedia | null, nodes: Map<string, BuildNode>): string {
  const node = media?.node_id ? nodes.get(media.node_id) : undefined;
  const payload = node?.payload && typeof node.payload === "object" && !Array.isArray(node.payload) ? (node.payload as Record<string, unknown>) : null;
  const caption = typeof payload?.caption === "string" ? payload.caption.trim() : "";
  return caption || (node?.title ?? "").trim() || (build.title ?? "").trim() || "Build cover";
}

/** BP-02: the build for an AI, `<slug>.md`: what this file is, the post, then the whole build. */
function downloadBuildFile(record: BuildRecord, posts: readonly Post[]) {
  saveText(buildFile(toPortable(record), posts), `${record.build.slug}.md`, "text/markdown");
}

/** The portable file, written the way PortableExport writes it: what the import page reads (`parseBuildFile`). */
function downloadPortable(record: BuildRecord) {
  saveText(`${JSON.stringify(toPortable(record), null, 2)}\n`, `${record.build.slug}.openbuilds.json`, "application/json");
}

/** CA-04 P4: every session's setup, as the folder its tool expects, in one ZIP. A file that cannot be fetched is left out and said. */
async function downloadSetup(slug: string, items: readonly ReaderSetupItem[], steps: readonly Step[] = [], harness?: string, making?: unknown, repos: readonly string[] = []) {
  const load = async (url: string) => {
    const response = await fetch(url);
    return response.ok ? new Uint8Array(await response.arrayBuffer()) : null;
  };
  // SV-28 P8: "Rebuild in" another harness writes its layout, with NOT-CARRIED.md for what has no equivalent there.
  // SW-01 P5: the sessions' approvals, in the harness's own setting where its documentation names one.
  const { entries: setupEntries, missing } = await setupFolderFor(items, load, harnessEntry(harness), sharedApprovalOf(making));
  // SW-05: the repositories placed as setup by their Usage, listed once.
  const repoFile = repositoriesFile(repos);
  const withRepos = repoFile ? [...setupEntries, repoFile] : setupEntries;
  const taken = new Set(withRepos.map((entry) => entry.path));
  const entries = [...withRepos, ...runtimeFolder(steps).entries.filter((entry) => !taken.has(entry.path))];
  const zip = writeZip(entries);
  const blob = new Blob([zip as unknown as BlobPart], { type: "application/zip" });
  const objectUrl = typeof URL.createObjectURL === "function" ? URL.createObjectURL(blob) : null;
  if (!objectUrl) return;
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = `${slug}-setup.zip`;
  anchor.rel = "noopener";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(objectUrl);
  if (missing.length > 0) toast(`Left out ${missing.join(", ")}: ${missing.length === 1 ? "it" : "they"} couldn't be fetched.`);
}

async function copyText(text: string | null | undefined): Promise<boolean> {
  if (!text) return false;
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // A denied clipboard is not worth a toast on a read surface.
    return false;
  }
}

/* ── the anatomy tab's body: one part, read one of two ways ── */

/** A part drawn by its own renderer: the anatomy's reading of it, and the replay's "what existed". */
function NodeBody({
  node,
  nodeType,
  build,
  resolveNode,
  resolveMedia,
}: {
  node: BuildNode;
  nodeType: NodeType | undefined;
  build: Build;
  resolveNode: (id: string) => BuildNode | undefined;
  resolveMedia: ResolveMedia;
}) {
  const Renderer = resolveRenderer(nodeType?.renderer);
  return <Renderer node={node} nodeType={nodeType} build={build} resolveNode={resolveNode} resolveMedia={resolveMedia} />;
}

function PartContent({
  node,
  nodeType,
  build,
  events,
  mode,
  understand,
  resolveNode,
  resolveMedia,
}: {
  node: BuildNode;
  nodeType: NodeType | undefined;
  build: Build;
  events: readonly BuildEvent[];
  mode: PartViewerMode;
  understand: BuildLayer | null;
  resolveNode: (id: string) => BuildNode | undefined;
  resolveMedia: ResolveMedia;
}) {
  if (mode === "understand") {
    const steps = (understand?.content.steps ?? []).filter((step) => step.node_ref === node.id && step.body.trim());
    const words = steps.length > 0 ? steps.map((step) => step.body.trim()) : (node.note ?? "").trim() ? [(node.note ?? "").trim()] : [];
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
        {words.length > 0 ? (
          words.map((text, index) => (
            <p key={index} style={{ margin: 0, whiteSpace: "pre-wrap" }}>
              {text}
            </p>
          ))
        ) : (
          <p style={{ margin: 0, color: t.text2 }}>There is no plain-language reading of this part yet.</p>
        )}
      </div>
    );
  }

  const body = <NodeBody node={node} nodeType={nodeType} build={build} resolveNode={resolveNode} resolveMedia={resolveMedia} />;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 7, minWidth: 0 }} data-node-id={node.id}>
      {/* A result says what it is and when before it shows itself (UI-P30). */}
      {nodeType?.category === "evidence" ? <ResultFrame date={evidenceDate(node, events)}>{body}</ResultFrame> : body}
    </div>
  );
}

/**
 * True once the element is within `margin` of the viewport, and from then on.
 * A callback ref, so the element can arrive after the record does.
 */
function useNear(margin = "400px"): [(element: HTMLElement | null) => void, boolean] {
  const [near, setNear] = useState(false);
  const observer = useRef<IntersectionObserver | null>(null);

  const ref = useCallback(
    (element: HTMLElement | null) => {
      observer.current?.disconnect();
      observer.current = null;
      if (!element || near) return;
      /* No observer to ask: a browser without one gets the section, as one with one does once the reader comes near. */
      if (typeof IntersectionObserver === "undefined") {
        setNear(true);
        return;
      }
      const watch = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            setNear(true);
            watch.disconnect();
          }
        },
        { rootMargin: `${margin} 0px` },
      );
      watch.observe(element);
      observer.current = watch;
    },
    [near, margin],
  );

  useEffect(() => () => observer.current?.disconnect(), []);
  return [ref, near];
}

/** Where-next answers change slowly: one answer serves a visit, as the old foot of the page had it. */
const WHERE_NEXT_STALE = 5 * STALE_TIME;

const loginBack = (to: string) => `/login?redirect=${encodeURIComponent(to)}`;

/* ── the page ── */

/** Page shell: this page's h1 is in its own head, not a PageHeader, so its breadcrumb is drawn before it. */
export function BuildPage() {
  return (
    <>
      <PageBreadcrumb />
      <BuildPageBody />
    </>
  );
}

function BuildPageBody() {
  const { slug = "" } = useParams<{ slug: string }>();
  const { user, isLoggedIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();

  /* ── the record and what hangs off it ── */

  const recordQuery = useQuery<BuildRecord | null>({
    queryKey: recordKey(slug),
    queryFn: () => getBuildBySlug(slug),
    enabled: Boolean(slug),
    staleTime: STALE_TIME,
    refetchOnWindowFocus: false,
  });
  /* RP-10: a record read for a card has no registry of step types: the page fills it in, so everything below has it. */
  const read = recordQuery.data ?? null;
  const registry = useNodeTypes(read?.nodeTypes ?? NO_TYPES);
  const record = useMemo(() => (read && read.nodeTypes.length === 0 ? { ...read, nodeTypes: [...registry] } : read), [read, registry]);
  const build = record?.build;
  const buildId = build?.id;
  const tree = useMemo(() => record?.tree ?? [], [record?.tree]);
  const nodeTypes = useMemo(() => record?.nodeTypes ?? [], [record?.nodeTypes]);

  /* The current crumb: the title, a skeleton while it loads, and words for the two dead ends. */
  useCrumbTitle(build ? build.title : recordQuery.isPending ? null : recordQuery.isError ? "Build" : "Not found");
  usePageReady("build", !recordQuery.isPending);

  const media = useQuery<BuildMedia[]>({
    queryKey: ["build", "getMediaForBuild", buildId],
    queryFn: () => getMediaForBuild(buildId as string),
    enabled: Boolean(buildId),
    staleTime: STALE_TIME,
    refetchOnWindowFocus: false,
  });
  /* PT-08 — the maker's thread: its pictures in thread order, read once with the build. */
  const threadMedia = useQuery<BuildMedia[]>({
    queryKey: ["build", "getThreadMedia", buildId],
    queryFn: () => getThreadMedia(buildId as string),
    enabled: Boolean(buildId),
    staleTime: STALE_TIME,
    refetchOnWindowFocus: false,
  });
  const layers = useQuery<BuildLayer[]>({
    queryKey: ["build", "getApprovedLayers", buildId],
    queryFn: () => getApprovedLayers(buildId as string),
    enabled: Boolean(buildId),
    staleTime: STALE_TIME,
    refetchOnWindowFocus: false,
  });
  const rebuilds = useQuery<RebuildSummary[]>({
    queryKey: ["build", "listRebuilds", buildId],
    queryFn: () => listRebuilds(buildId as string),
    enabled: Boolean(buildId),
    staleTime: STALE_TIME,
    refetchOnWindowFocus: false,
  });
  const createdVia = useQuery<CreatedVia | null>({
    queryKey: ["build", "getCreatedVia", buildId],
    queryFn: () => getCreatedVia(buildId as string),
    enabled: Boolean(buildId),
    staleTime: STALE_TIME,
    refetchOnWindowFocus: false,
  });
  /* MC-15: the line for a build a connected tool composed; none before 20270103120000_mc15_composed_line.sql. */
  const composedLine = useQuery<ComposedLine | null>({
    queryKey: ["build", "readComposedLine", buildId],
    queryFn: () => readComposedLine(buildId as string),
    enabled: Boolean(buildId),
    staleTime: STALE_TIME,
    refetchOnWindowFocus: false,
  });
  /* A rebuild's Δ needs its source's whole record: read once, only for a rebuild. */
  const sourceId = build?.source_title_at_fork ? build.parent_build_id : null;
  const source = useQuery<BuildRecord | null>({
    queryKey: ["build", "getBuild", sourceId],
    queryFn: () => getBuild(sourceId as string),
    enabled: Boolean(sourceId),
    staleTime: 5 * STALE_TIME,
    refetchOnWindowFocus: false,
  });

  /* CS-09 P5: each rebuild's first Δ line is computed from its record against this one. The newest few only: a record is
     several reads, and the rest show their note without it. */
  const deltaTargets = useMemo(() => (rebuilds.data ?? []).slice(0, REBUILD_DELTA_CARDS), [rebuilds.data]);
  const rebuildDeltas = useQueries({
    queries: deltaTargets.map((rebuild) => ({
      queryKey: ["build", "getBuild", rebuild.id],
      queryFn: () => getBuild(rebuild.id),
      enabled: Boolean(record) && build?.status !== "draft",
      staleTime: 5 * STALE_TIME,
      refetchOnWindowFocus: false,
    })),
  });
  /* CS-09b: the stored first change of this build (when it is a rebuild) and of its rebuilds, in one read. Empty until the
     migration is applied: the cards then keep the line CS-09 worked out. */
  const storedIds = useMemo(
    () => [...(build?.parent_build_id ? [build.id] : []), ...(rebuilds.data ?? []).map((rebuild) => rebuild.id)],
    [build?.id, build?.parent_build_id, rebuilds.data],
  );
  const stored = useQuery({
    queryKey: ["build", "rebuildStoredMany", storedIds.join(",")],
    queryFn: () => readRebuildStored(storedIds),
    enabled: storedIds.length > 0 && build?.status !== "draft",
    staleTime: 5 * STALE_TIME,
    refetchOnWindowFocus: false,
    retry: false,
  });
  const rebuildCardViews = useMemo<RebuildCardView[]>(
    () =>
      (rebuilds.data ?? []).map((rebuild) => {
        const theirs = rebuildDeltas[deltaTargets.findIndex((target) => target.id === rebuild.id)]?.data ?? null;
        return {
          id: rebuild.id,
          slug: rebuild.slug,
          title: rebuild.title,
          handle: rebuild.creator?.username ?? null,
          note: rebuild.rebuild_note?.trim() || null,
          delta: firstChangeLine(stored.data?.get(rebuild.id)?.first ?? null, theirs?.tree ?? []) ?? (record && theirs ? deltaLine(serialiseChangeSet(changeSet(record, theirs))) : null),
        };
      }),
    [rebuilds.data, rebuildDeltas, deltaTargets, record, stored.data],
  );

  /* SV-16: who else made tiles or sessions. The ids ride in the record; only their handles are looked up. */
  const contributorIds = useMemo(() => {
    const maker = build?.creator_id ?? "";
    const byTiles = tallyContributors(partsInOrder(tree), maker).map((entry) => entry.id);
    const fromSessions = sessionContributorIds(sessionsMetaOf(build?.making), maker);
    return [...new Set([...byTiles, ...fromSessions])];
  }, [tree, build?.creator_id, build?.making]);
  const contributorHandles = useQuery<Map<string, string | null>>({
    queryKey: ["profile", "listHandles", contributorIds.join(",")],
    queryFn: () => listHandles(contributorIds),
    enabled: contributorIds.length > 0,
    staleTime: STALE_TIME,
    refetchOnWindowFocus: false,
  });
  const viewerIsCreator = Boolean(user && build && user.id === build.creator_id);
  /* CN-02 H2: the byline's links, from the one read of every link (CN-00). */
  const relations = useRelations(buildId, build ? `/b2/${build.slug}` : null, { inside: true });
  /* CN-02 H22: on the builder's own posted rebuild, the steps its source changed after the rebuild. Read only for them. */
  const hearsSource = viewerIsCreator && Boolean(build?.parent_build_id && build.source_title_at_fork && build.status !== "draft");
  const sourceStamps = useQuery({
    queryKey: ["build", "sourceChanges", sourceId],
    queryFn: () => readStepVersions(sourceId as string),
    enabled: hearsSource && Boolean(sourceId),
    staleTime: STALE_TIME,
    refetchOnWindowFocus: false,
  });
  const sourceChanges = useMemo(
    () => (hearsSource && record && source.data && sourceStamps.data ? sourceChangesOf({ source: source.data, rebuild: record, stamps: sourceStamps.data, rebuiltAt: record.build.created_at }) : []),
    [hearsSource, record, source.data, sourceStamps.data],
  );
  /* CA-16 P7: the classification, read apart from the record (the columns may not exist yet: then there is nothing to show). */
  const classification = useQuery({
    queryKey: ["build", "getClassification", buildId],
    queryFn: () => getClassification(buildId as string),
    enabled: Boolean(buildId),
    staleTime: STALE_TIME,
    refetchOnWindowFocus: false,
  });

  const hidden = useQuery<boolean>({
    queryKey: ["moderation", "isBuildHidden", buildId],
    queryFn: () => isBuildHidden(buildId as string),
    enabled: Boolean(buildId) && viewerIsCreator,
    staleTime: STALE_TIME,
    refetchOnWindowFocus: false,
  });
  const threadPosts = useMemo(() => {
    const doc = build ? threadOf(build, threadMedia.data ?? []) : null;
    return doc ? splitThread(doc) : [];
  }, [build, threadMedia.data]);
  const threaded = threadPosts.length > 0;
  const threadRows = useMemo(() => (threadMedia.data ?? []) as unknown as GalleryMedia[], [threadMedia.data]);
  const threadById = useMemo(() => new Map(threadRows.map((row) => [row.id, row])), [threadRows]);

  /* Follow: not on your own build, and nothing to ask unless someone is signed in. */
  const viewerId = user?.id ?? null;
  const makerId = build?.creator_id ?? null;
  const canFollow = threaded && !viewerIsCreator && Boolean(makerId);
  const followKey = ["profile", "isFollowingMaker", viewerId, makerId] as const;
  const following = useQuery<boolean>({
    queryKey: followKey,
    queryFn: () => isFollowingMaker(viewerId as string, makerId as string),
    enabled: canFollow && Boolean(viewerId),
    staleTime: STALE_TIME,
    refetchOnWindowFocus: false,
  });
  const [followBusy, setFollowBusy] = useState(false);
  const { toast } = useToast();
  const needsMakerName = Boolean(build) && !(build?.outcome ?? "").trim();
  const makerName = useQuery<string | null>({
    queryKey: ["profile", "getMakerName", build?.creator_id],
    queryFn: () => getMakerName(build?.creator_id as string),
    enabled: needsMakerName && Boolean(build?.creator_id),
    staleTime: STALE_TIME,
    refetchOnWindowFocus: false,
  });

  /* ── connections (SV-25): started with the page's first reads, none of them waits on another ── */

  const published = Boolean(buildId) && build?.status !== "draft";
  const usedIn = useQuery<Map<string, number>>({
    queryKey: ["build", "usedInCounts", buildId],
    queryFn: () => usedInCounts(buildId as string, [...indexTree(tree).keys()]),
    enabled: published && tree.length > 0,
    staleTime: 60_000,
  });
  /* CN-07: the other builds that hold each of its datasets. A build with no dataset asks for nothing. */
  const datasetIn = useDatasetUse(buildId, tree, published);
  const inCollections = useQuery<number>({
    queryKey: ["build", "inCollectionsCount", buildId],
    queryFn: () => inCollectionsCount(buildId as string),
    enabled: published,
    staleTime: 60_000,
  });
  const savedPieces = useSavedPieces(buildId, published);
  /* UX-07 P2: where the build is discussed in OpenBuilds, read with the build's other reads (no round of its own). */
  const discussed = useQuery<TopicsAbout>({
    queryKey: ["openbuilds", "listTopicsAbout", buildId],
    queryFn: () => listTopicsAbout(buildId as string),
    enabled: published,
    staleTime: 60_000,
  });
  /* The New post window's content while it is open: the build attached (Start a topic about this build), or a breakage's words
     too (UX-09 P1, Where it broke). */
  const [startingTopic, setStartingTopic] = useState<NewPostDraft | null>(null);

  /* CM-06 Part 4: the reply its maker shared it in (Build a reply), for "Shared in reply to '<post title>'". */
  const sharedIn = useQuery({
    queryKey: ["openbuilds", "sharedInReplyOf", buildId, build?.creator_id],
    queryFn: () => sharedInReplyOf(buildId as string, build?.creator_id as string),
    enabled: published && Boolean(build?.creator_id),
    staleTime: 60_000,
  });

  /* CS-10: the posts that attach or link this build, once each, newest first, for "Discussions about this build" under the rebuilds. */
  const discussedPosts = useMemo<DiscussedPostRow[]>(
    () => (discussed.data?.topics ?? []).map((post) => ({ id: post.id, heading: headingOf(post), to: topicHref(post.id), handle: post.author?.handle ?? null })),
    [discussed.data],
  );

  const connections = useMemo<BuildConnections>(
    () => ({
      usedIn: new Map([...(usedIn.data ?? [])].filter(([, n]) => n > 0)),
      stepReplies: new Map([...(discussed.data?.stepReplies ?? [])].map(([step, entry]) => [step, { count: entry.count, to: `${topicHref(entry.rootId)}?step=${encodeURIComponent(step)}` }])),
      save: savedPieces,
      datasetIn,
    }),
    [usedIn.data, savedPieces, discussed.data, datasetIn],
  );

  /* ── lookups ── */

  const nodesById = useMemo(() => indexTree(tree), [tree]);
  const resolveNode = useCallback((id: string) => nodesById.get(id), [nodesById]);
  const typesByKey = useMemo(() => new Map(nodeTypes.map((type) => [type.key, type])), [nodeTypes]);
  const mediaById = useMemo(() => new Map((media.data ?? []).map((row) => [row.id, row])), [media.data]);
  const resolveMedia = useMemo<ResolveMedia>(
    () => (id) => {
      if (!id) return null;
      return mediaById.get(id) ?? (media.isPending ? undefined : null);
    },
    [mediaById, media.isPending],
  );
  const gaps = useMemo(() => new Set(collectGaps(tree).map((node) => node.id)), [tree]);
  /* UX-09 P1: the still-open topic about each gap, from the Discussed read the page already makes (no request of its own). */
  const stillOpenTopics = stillOpenTopicsByNode(discussed.data?.topics ?? []);

  const understandLayer = layerOf(layers.data ?? [], "understand");
  const runLayer = layerOf(layers.data ?? [], "run");

  /* ── the cover ── */

  const cover = useMemo(() => (build ? resolveCover(build, tree, media.data ?? []) : null), [build, tree, media.data]);
  const coverStill =
    cover?.kind === "image"
      ? cover
      : cover?.poster_path
        ? { bucket: cover.bucket, path: cover.poster_path, kind: "image" as const }
        : null;
  const coverSrc = useMediaSrc(coverStill, MEDIA_WIDTH.hero);

  /* ── what the reader is looking at ── */

  const [tab, setTab] = useState<BuildTabKey>("anatomy");
  const [mode, setMode] = useState<PartViewerMode>("run");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [jumpTo, setJumpTo] = useState<number | null>(null);
  const [reporting, setReporting] = useState<{ type: "build"; id: string } | null>(null);

  /* The replay's jump is one-shot: cleared on the commit after it was read. */
  useEffect(() => {
    if (jumpTo !== null) setJumpTo(null);
  }, [jumpTo]);

  /* UI-P73 — the steps a reader repeats, when the switch is on and the build has any (DATA §1).
     With either missing the page is the one it always was. */
  const reader = useMemo(() => {
    if (!BUILD_PAGE_STEPS_ENABLED || !build) return null;
    const files = new Map<string, ReaderMedia>((media.data ?? []).map((row) => [row.id, row]));
    return readerViewOf(build, tree, files);
  }, [build, tree, media.data]);
  const stepsOn = reader !== null;
  /* CL-07: each step by its id, for the steps an answer in the classification window came from. */
  const stepLinks = useMemo(() => {
    const out = new Map<string, { label: string; to: string }>();
    const add = (entries: readonly ReaderStep[]) => {
      for (const entry of entries) {
        out.set(entry.step.id, { label: `Step ${entry.step.number} · ${entry.title}`, to: `/b2/${build?.slug}${pieceHash({ kind: "node", id: entry.step.id })}` });
        add(entry.children);
      }
    };
    add(reader?.steps ?? []);
    return out;
  }, [reader, build?.slug]);
  const hasRuntime = hasRuntimeFacts((reader?.steps ?? []).map((entry) => entry.step));
  /* CA-04 P4: every session's setup, from the chats that start them. */
  const setupItems = useMemo(
    () => (reader?.steps ?? []).flatMap((entry) => (entry.chat?.kind === "new" ? entry.chat.setup : [])),
    [reader],
  );
  /* SW-05: the repositories placed as setup by their Usage, for the setup folder's REPOSITORIES.md. */
  const setupRepos = useMemo(() => Object.values(reader?.setup ?? {}).flat().filter((entry) => entry.repo).map((entry) => entry.name), [reader]);
  const [focus, setFocus] = useState<ReaderFocus | null>(null);

  /* CA-06 P3 — the post's links: what each points at, and what clicking one does. */
  const postMaking = useMemo(() => (build ? asMaking(build.making) : null), [build]);
  const postLinks = useReaderPostLinks({
    tree,
    making: postMaking,
    enabled: reader !== null,
    onFocus: useCallback((next: (current: ReaderFocus | null) => ReaderFocus) => {
      setTab("anatomy");
      setFocus(next);
    }, []),
  });

  /* CS-06: the address names a piece (`parseAddress`, src/lib/build/addresses.ts): a step is selected and scrolled to, a session
     or a part is opened with its head focused, a comment is the comments' (they read `address` below). A piece that is no longer
     in the build opens the page at the top with one line. */
  const { hash } = location;
  const address = useMemo(() => parseAddress(hash), [hash]);
  /* `postLinks` is a new object every render; its `firstStep` changes only with the build, so the effect below reads that. */
  const firstStep = postLinks?.firstStep;
  const [gone, setGone] = useState<AddressKind | null>(null);
  const goneStepId = gone === "node" && address?.kind === "node" ? address.id : null;
  // A new address starts clear; a comment is found (or not) by the comments, which say so through `commentGone`.
  useEffect(() => setGone(null), [hash]);
  useEffect(() => {
    if (!record || address?.kind === "comment") return;
    if (!address || address.kind === "comments") {
      setGone(null);
      return;
    }
    const found = (): boolean => {
      if (address.kind === "session") {
        if (!reader) return true;
        const id = firstStep?.(address.id);
        if (!id) return false;
        setTab("anatomy");
        setFocus((current) => ({ id, n: (current?.n ?? 0) + 1, head: "session", key: address.id }));
        return true;
      }
      if (address.kind === "part") {
        if (!reader) return true;
        const key = address.id;
        if (!storedWorkstreamsOf(postMaking).some((part) => part.key === key)) return false;
        setTab("anatomy");
        setFocus((current) => ({ id: key, n: (current?.n ?? 0) + 1, head: "part" }));
        return true;
      }
      const id = address.id;
      if (reader) {
        // SW-03 P3: a tile inside a step (Step 2.3) is found in its group, which `StepsList` scrolls to.
        const inSteps = (list: readonly { step: { id: string }; children: readonly unknown[]; sentWith?: readonly unknown[] }[]): boolean =>
          list.some((entry) => entry.step.id === id || inSteps(entry.children as typeof list) || inSteps((entry.sentWith ?? []) as typeof list));
        const inNeed = reader.need.some((group) => group.rows.some((row) => (row.id ?? row.pieceId) === id));
        // TR-03: a piece a step brought back is found in that step.
        const made = Object.values(reader.map.outputs ?? {}).some((pieces) => pieces.some((piece) => piece.id === id));
        if (inSteps(reader.steps) || inNeed || made) {
          setTab("anatomy");
          setFocus((current) => ({ id, n: (current?.n ?? 0) + 1 }));
          return true;
        }
      }
      if (nodesById.has(id)) {
        setSelectedId(id);
        setTab("anatomy");
        return true;
      }
      return false;
    };
    const ok = found();
    setGone(ok ? null : address.kind);
    if (!ok) window.scrollTo?.(0, 0);
  }, [record, address, nodesById, reader, firstStep, postMaking]);
  const commentGone = useCallback(() => {
    setGone("comment");
    window.scrollTo?.(0, 0);
  }, []);

  const ordered = useMemo(() => partsInOrder(tree), [tree]);
  const selected = (selectedId ? nodesById.get(selectedId) : undefined) ?? ordered[0] ?? null;

  const selectPart = useCallback((id: string) => {
    setSelectedId(id);
    setTab("anatomy");
  }, []);

  /* CS-04 P2: the windows' Comment on this step, Suggest an edit, Edit and Rebuild from here. CS-07: a press opens the comment box for the piece:
     Comment quotes it, Suggest an edit opens it editable. */
  const [commentRequest, setCommentRequest] = useState<CommentRequest | null>(null);
  const ask = useCallback((piece: PieceKey, mode: CommentRequest["mode"], firstStep?: string | null) => setCommentRequest({ at: Date.now(), piece, mode, firstStep }), []);
  const windowKit = useMemo<StepWindowKit | null>(() => {
    if (!build) return null;
    return {
      buildId: build.id,
      builder: viewerIsCreator,
      onComment: (target) => ask(target.kind === "step" ? { kind: "step", id: target.id } : { kind: "session", key: target.key }, "quote", target.kind === "session" ? target.firstStep : null),
      onSuggest: (id) => ask({ kind: "step", id }, "suggest"),
      onShareOutput: published ? (id) => ask({ kind: "step", id }, "output") : undefined,
      onEdit: viewerIsCreator ? (id) => navigate(`/compose/${build.id}?step=${encodeURIComponent(id)}`) : undefined,
      onRebuild: (key) => navigate(`/rebuild/${build.slug}${key ? pieceHash({ kind: "session", id: key }) : ""}`),
    };
  }, [build, viewerIsCreator, navigate, ask]);

  /* CS-07: what each step, session and part is called and looks like now, for the comment box; and every piece's conversation count,
     for the tiles' feet and the heads. The counts are one request, started with the page (the comments themselves wait until the
     section is near). */
  const pieceDirectory = useMemo(
    () => (build && reader ? buildPieceDirectory({ steps: reader.steps, groups: reader.map.groups ?? [], making: reader.making, build: { id: build.id, title: build.title, slug: build.slug }, files: reader.map.files, outputs: reader.map.outputs, made: reader.made, built: reader.built, setup: reader.setup }) : null),
    [build, reader],
  );
  /* CN-04: a piece's own address shares as that piece: its name, its words and its picture, else the build's cover. */
  const addressed = useMemo(() => {
    if (!address || address.kind === "comments" || address.kind === "comment" || !build) return null;
    const piece = pieceDirectory?.get(address.kind === "node" ? { kind: "step", id: address.id } : { kind: address.kind, key: address.id });
    if (!piece) return null;
    const step = reader?.steps.find((entry) => entry.step.id === (piece.key.kind === "step" ? piece.key.id : null))?.step;
    return {
      ...pieceShare({ name: step ? untitledName(step) : piece.name, title: step ? null : (piece.title ?? piece.snapshot.title), text: piece.snapshot.payload.text, inside: (piece.snapshot.steps ?? []).map((one) => one.title) }, build.title),
      picture: (media.data ?? []).find((row) => row.kind === "image" && row.id === step?.mediaId) ?? null,
    };
  }, [address, build, pieceDirectory, reader, media.data]);
  const addressedSrc = useMediaSrc(addressed?.picture ?? null, MEDIA_WIDTH.hero);
  const pieceCounts = usePartCommentCounts(build?.id, published);

  /* CN-03 H8, H15, H26: what each step knows of where it travelled, for its count row and its window. New comments need a signed-in
     reader and CN-00's read points; posts are the step's links (CN-00), else the posts the page read; rebuilds are the page's rebuilds
     that changed the step, their steps read in one request. */
  const unseenKey = ["build", "readStepUnseen", buildId] as const;
  const stepUnseen = useQuery({
    queryKey: unseenKey,
    queryFn: () => readStepUnseen(buildId as string, build?.slug ?? ""),
    enabled: published && isLoggedIn && Boolean(build?.slug),
    staleTime: 60_000,
    refetchOnWindowFocus: false,
    retry: false,
  });
  const rebuildSteps = useQuery({
    queryKey: ["build", "readRebuildsOfBuild", buildId, (rebuilds.data ?? []).map((rebuild) => rebuild.id).join(",")],
    queryFn: () => readRebuildsOfBuild(rebuilds.data ?? []),
    enabled: published && (rebuilds.data?.length ?? 0) > 0,
    staleTime: 5 * STALE_TIME,
    refetchOnWindowFocus: false,
    retry: false,
  });
  const stepRebuilds = useMemo(() => (record && rebuildSteps.data ? stepRebuildsOf(record, rebuildSteps.data) : undefined), [record, rebuildSteps.data]);
  /* CN-12: what is left of a removed step: the copies posted builds hold, and the step nearest to where it was. */
  const goneStep = useQuery({
    queryKey: ["build", "readGoneStep", buildId, goneStepId],
    queryFn: () => readGoneStep(buildId as string, goneStepId as string, new Set(nodesById.keys())),
    enabled: Boolean(buildId && goneStepId && published),
    staleTime: STALE_TIME,
    refetchOnWindowFocus: false,
    retry: false,
  });
  const goneView = useMemo<GoneStepView | null>(() => {
    if (!goneStepId || !build) return null;
    const near = goneStep.data?.nearest ?? null;
    const number = near && reader ? placeOf(reader.steps, near) : null;
    return {
      nearest: near && number ? { place: `Step ${number}`, to: `/b2/${build.slug}${pieceHash({ kind: "node", id: near })}` } : null,
      copies: copiesOf(pairedCopies(goneStepId, rebuildSteps.data ?? []), goneStep.data?.copies ?? []),
    };
  }, [goneStepId, build, goneStep.data, reader, rebuildSteps.data]);
  const stepPosts = useMemo(
    () => (build && relations.relations.length > 0 ? stepPostsOf(relations.relations, build.slug) : new Map([...(discussed.data?.stepPosts ?? [])].map(([node, roots]) => [node, roots.map((root) => topicHref(root))]))),
    [build, relations.relations, discussed.data],
  );
  /* CN-12: with no comments, the posts and rebuilds about the piece being commented on (a step), or about the build, whose own panels
     are under the comments. */
  const askedStep = commentRequest?.piece.kind === "step" ? commentRequest.piece.id : null;
  const elsewhere = useMemo(() => {
    const posts = askedStep ? (stepPosts.get(askedStep) ?? []) : discussedPosts.map((post) => post.to);
    const about = askedStep ? (stepRebuilds?.get(askedStep) ?? []) : [];
    const n = askedStep ? about.length : (rebuilds.data ?? []).length;
    const newest = about[about.length - 1];
    return [
      ...(posts.length > 0 ? [{ words: STEP_REACH_COPY.posts(posts.length), to: askedStep || posts.length === 1 ? posts[0] : "#build-discussed-posts-heading" }] : []),
      ...(n > 0 ? [{ words: STEP_REACH_COPY.rebuilds(n), to: newest ? `/b2/${newest.slug}${pieceHash({ kind: "node", id: newest.nodeId })}` : "#build-rebuilds-heading" }] : []),
    ];
  }, [askedStep, stepPosts, discussedPosts, stepRebuilds, rebuilds.data]);
  /* Opening a step's thread moves its read point (CN-00): from the step's count row, or from an address naming one of its comments. */
  const openThread = useCallback((address: string) => void openedThread(queryClient, address).catch(() => undefined), [queryClient]);
  const openStepThread = useCallback(
    (nodeId: string) => {
      if (build) openThread(`/b2/${build.slug}${pieceHash({ kind: "node", id: nodeId })}`);
    },
    [build, openThread],
  );
  /* VW-02: a step's "1 suggestion" pressed: the suggestion viewer opens over the page. */
  const [suggestions, setSuggestions] = useState<{ steps: readonly string[]; from: HTMLElement } | null>(null);
  const closeSuggestions = useCallback(() => setSuggestions(null), []);
  const stepReach = useMemo<StepReachValue | null>(() => {
    if (!build || !published) return null;
    return {
      slug: build.slug,
      unseen: stepUnseen.data ?? undefined,
      posts: stepPosts,
      rebuilds: stepRebuilds,
      onOpenThread: openStepThread,
      onOpenSuggestions: (steps, from) => setSuggestions({ steps, from }),
      actionsFor: (rebuild) => ({
        build: { id: rebuild.buildId, slug: rebuild.slug, title: rebuild.title },
        viewerIsBuilder: false,
        draft: (size, piece) => (size === "step" && piece.id ? { kind: "published", buildId: rebuild.buildId, nodeId: piece.id } : null),
        rebuild: (size, piece) => {
          const to = `/rebuild/${rebuild.slug}${size === "step" && piece.id ? pieceHash({ kind: "node", id: piece.id }) : ""}`;
          navigate(isLoggedIn ? to : loginBack(to));
        },
      }),
    };
  }, [build, published, stepUnseen.data, stepPosts, stepRebuilds, openStepThread, navigate, isLoggedIn]);

  /* RE-13: making it, with their AI or on this page. What they typed is never the page's, so only what is kept is given to Copy. */
  const makingPage = useMemo<MakingPage>(() => ({ build: build ? { id: build.id, slug: build.slug } : null, tree, making: build?.making, userId: viewerId, ready: Boolean(published) && stepsOn }), [build, tree, viewerId, published, stepsOn]);
  const making = useMaking(makingPage);
  const startMakingHere = making.start;
  const makeOf = useMemo<SourceOf | null>(() => (build && published && stepsOn ? { build, builder: (record?.maker?.username ?? "").trim() || null, tree, making: build.making, start: startMakingHere } : null), [build, published, stepsOn, record?.maker?.username, tree, startMakingHere]);
  const makeNow = making.now;
  const makeButton = useMemo(() => (makeOf ? ((makeNow ? carryOnSource({ ...makeOf, variables: localVariablesOf(build?.id, makeNow) }, makeNow) : null) ?? makeSource(makeOf)) : null), [makeOf, makeNow, build?.id]);
  const inSteps = useMemo(() => (makeOf ? stepsHolding(tree) : null), [makeOf, tree]);

  /* CS-05: the piece menu's actions on this page. Comment, Suggest an edit, Edit and Rebuild are the windows' (the kit); Save is the
     page's own Save (`connections.save`); Add to a draft reads the published build. Copy is the List's (`StepsList`). */
  const pieceActions = useMemo<PieceActions | null>(() => {
    if (!build) return null;
    const pieceKeyFor = (size: string, piece: { id?: string; key?: string }): PieceKey | null =>
      size === "step" ? (piece.id ? { kind: "step", id: piece.id } : null) : piece.key && (size === "session" || size === "part") ? { kind: size, key: piece.key } : null;
    return {
      build: { id: build.id, slug: build.slug, title: build.title },
      viewerIsBuilder: viewerIsCreator,
      comment: (size, piece) => {
        const key = pieceKeyFor(size, piece);
        if (key) ask(key, "quote", piece.firstStep);
      },
      suggest: (size, piece) => {
        const key = pieceKeyFor(size, piece);
        if (key) ask(key, "suggest", piece.firstStep);
      },
      edit: viewerIsCreator ? (size, piece) => navigate(`/compose/${build.id}${size === "step" && piece.id ? `?step=${encodeURIComponent(piece.id)}` : ""}`) : undefined,
      /* CM-04: the builder asks for help with a piece: Start a post with it attached, its still-open words (if any) as the first answer. */
      askHelp: viewerIsCreator
        ? (size, piece) => {
            const helpPiece = size === "step" && piece.id ? { size: "step" as const, nodeId: piece.id } : size === "session" && piece.key ? { size: "session" as const, sessionKey: piece.key } : size === "part" && piece.key ? { size: "part" as const, partKey: piece.key } : null;
            if (!helpPiece) return;
            const mark = stillOpenMarksOf(build.making, tree).find((one) => one.size === size && one.key === (size === "step" ? piece.id : piece.key));
            setStartingTopic(helpDraftFor({ buildId: build.id, piece: helpPiece, problem: mark?.problem }));
          }
        : undefined,
      /* RE-13: a piece in no step (a setup item, an agent a session built) can't be made on its own. */
      makeUse: makeOf
        ? (size, piece) => {
            const key = size === "step" ? piece.id : piece.key;
            if (size === "build" || !key || (size === "step" && !inSteps?.has(key))) return null;
            return () => makeSource(makeOf, size, key);
          }
        : undefined,
      /* CN-03 H11: Discuss in a space: Start a post of the kind Discuss with the step attached. Signed out, sign in first. */
      discuss: published
        ? (size, piece) => {
            if (size !== "step" || !piece.id) return;
            if (!isLoggedIn) {
              finishAfterSignIn("discuss", build.id, piece.id);
              navigate(loginBack(`/b2/${build.slug}${pieceHash({ kind: "node", id: piece.id })}`));
              return;
            }
            setStartingTopic(discussDraftFor({ buildId: build.id, piece: { size: "step", nodeId: piece.id } }));
          }
        : undefined,
      rebuild: (size, piece, answers) => {
        const to = `/rebuild/${build.slug}${answers ? `?answers=${encodeURIComponent(answers)}` : ""}${size === "step" && piece.id ? pieceHash({ kind: "node", id: piece.id }) : (size === "session" || size === "part") && piece.key ? pieceHash({ kind: size, id: piece.key }) : ""}`;
        navigate(isLoggedIn ? to : loginBack(to));
      },
      save:
        published && connections.save
          ? { isSaved: (size, piece) => (size === "step" || size === "session") && connections.save!.isSaved(size, (size === "step" ? piece.id : piece.key) ?? ""), toggle: (size, piece) => (size === "step" || size === "session") && connections.save!.toggle(size, (size === "step" ? piece.id : piece.key) ?? "") }
          : null,
      // CN-12: Save on a piece, signed out: back to the piece, saved.
      signIn: isLoggedIn
        ? undefined
        : (size, piece) => {
            const ref = size === "step" ? piece?.id : piece?.key;
            if (ref && (size === "step" || size === "session")) finishAfterSignIn("savePiece", build.id, { kind: size, ref });
            navigate(loginBack(`/b2/${build.slug}${ref ? pieceHash({ kind: size === "step" ? "node" : "session", id: ref }) : ""}`));
          },
      /* CN-02 H29: a signed-in reader watches a build from its menu (a rebuild's in a comment, here). H24's Edits waits on EDIT_LOG_ENABLED. */
      watch: isLoggedIn,
      draft: (size, piece) => {
        if (!published) return null;
        if (size === "step") return piece.id ? { kind: "published", buildId: build.id, nodeId: piece.id } : null;
        if (size === "session") return piece.key ? { kind: "session", buildId: build.id, sessionKey: piece.key } : null;
        if (size === "part") return piece.keys?.length ? { kind: "part", buildId: build.id, sessionKeys: piece.keys } : null;
        return null;
      },
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [build, viewerIsCreator, ask, connections, published, isLoggedIn, navigate, tree, makeOf, inSteps]);

  const onTabChange = useCallback(
    (asked: BuildTabKey) => {
      const next = landTab(asked, stepsOn);
      setTab(next);
      const layer = tabLayer(next);
      if (layer) setMode(layer);
    },
    [stepsOn],
  );

  /* On the anatomy the switch reads the part two ways; anywhere else it is the
     Run / Understand pair of tabs, so moving it moves the tab with it. */
  const onModeChange = useCallback(
    (next: PartViewerMode) => {
      setMode(next);
      if (tab !== "anatomy") setTab(next);
    },
    [tab],
  );

  const openReplayAt = useCallback((ordinal: number) => {
    setJumpTo(ordinal);
    setTab("watch");
  }, []);

  const forkState = useForkBuild(build);

  /* ── UI-P30: the tab bodies' own reads, and what sits under the first screen ── */

  const phone = useIsPhone();
  /* The rebuilds as cards, asked for once the tab is opened. */
  const rebuildCards = useQuery<GalleryBuild[]>({
    queryKey: ["build", "listRebuildCards", buildId],
    queryFn: () => listRebuildCards(buildId as string),
    enabled: Boolean(buildId) && tab === "rebuilds",
    staleTime: STALE_TIME,
    refetchOnWindowFocus: false,
  });
  /* UX-09 P2: which of them were made in reply. Read by this build, so it starts with the cards (no round of its own). */
  const madeInReply = useQuery({
    queryKey: ["openbuilds", "listRebuildsMadeInReply", buildId],
    queryFn: () => listRebuildsMadeInReply(buildId as string),
    enabled: Boolean(buildId) && tab === "rebuilds",
    staleTime: STALE_TIME,
    refetchOnWindowFocus: false,
  });

  /* TR-02: each rebuild's steps, as stored by the one count: a card's nodes are not its steps. */
  const rebuildIds = useMemo(() => (rebuildCards.data ?? []).map((card) => card.id), [rebuildCards.data]);
  const rebuildStepCounts = useQuery({
    queryKey: ["build", "readStepCounts", rebuildIds.join(",")],
    queryFn: async () => (await import("@/lib/build/buildCountsWrite")).readStepCounts(rebuildIds),
    enabled: rebuildIds.length > 0,
    staleTime: STALE_TIME,
    refetchOnWindowFocus: false,
  });

  /* Prompt 22: on a phone a rebuild's Card names its maker: their handles, read once the cards are in. */
  const rebuildMakerIds = useMemo(() => [...new Set((rebuildCards.data ?? []).map((card) => card.creator_id))], [rebuildCards.data]);
  const rebuildMakers = useQuery<Map<string, string | null>>({
    queryKey: ["profile", "listHandles", rebuildMakerIds.join(",")],
    queryFn: () => listHandles(rebuildMakerIds),
    enabled: phone && rebuildMakerIds.length > 0,
    staleTime: STALE_TIME,
    refetchOnWindowFocus: false,
  });

  /* Where next asks for nothing until the reader comes within 400px of the page's foot. */
  const [footRef, nearFoot] = useNear();
  const creatorId = build?.creator_id;
  const madeWith = build?.made_with;
  const whereNext = useQuery<WhereNext>({
    queryKey: ["build", "getWhereNext", buildId, creatorId, firstTool(madeWith)],
    queryFn: () => getWhereNext({ buildId: buildId as string, creatorId: creatorId as string, madeWith }),
    enabled: nearFoot && Boolean(buildId) && Boolean(creatorId),
    staleTime: WHERE_NEXT_STALE,
    refetchOnWindowFocus: false,
  });

  /* Build on it, use the same tool, follow the same hands — a row with nothing in it is left out. */
  const nextRows = useMemo(() => {
    const data = whereNext.data;
    if (!data) return [];
    const rows: { key: string; heading: string; builds: GalleryBuild[] }[] = [
      { key: "rebuilds", heading: "Rebuilds of this", builds: data.rebuilds },
      { key: "maker", heading: `More from ${data.makerName ?? "this maker"}`, builds: data.fromMaker },
    ];
    return rows
      .map((row) => ({ ...row, builds: row.builds.filter((card) => card.id !== buildId) }))
      .filter((row) => row.builds.length > 0);
  }, [whereNext.data, buildId]);

  /* Every card picture on the page, signed in one pass and never per card: the gallery's rule. */
  const cardRows = useMemo(
    () => [
      ...[...nextRows.flatMap((row) => row.builds), ...(rebuildCards.data ?? [])].flatMap(cardMedia),
      ...threadRows.map((row): CardMedia => ({ ...row, slotWidth: CARD_THREAD_WIDTH })),
    ],
    [nextRows, rebuildCards.data, threadRows],
  );
  const srcByPath = useSignedMedia(cardRows);
  /* One engagement call for where next's cards, as the old foot of the page made. */
  const nextIds = useMemo(
    () => [...(buildId ? [buildId] : []), ...nextRows.flatMap((row) => row.builds.map((card) => card.id))],
    [buildId, nextRows],
  );
  const engagement = useEngagement(nextIds);

  /* ── writes ── */

  const [announcement] = useAnnouncer();

  /* OPTIMISTIC, as the profile page's Follow is: the button changes on the press, the write follows, and a refusal puts
     it back and says so. Nobody signed in goes to sign in and back. */
  const writeFollow = useCallback(
    async (next: boolean) => {
      if (!viewerId || !makerId) {
        if (makerId) finishAfterSignIn("follow", makerId);
        navigate(`/login?redirect=${encodeURIComponent(`${location.pathname}${location.search}${window.location.hash}`)}`);
        return;
      }
      setFollowBusy(true);
      queryClient.setQueryData<boolean>(followKey, next);
      try {
        await (next ? followMaker(viewerId, makerId) : unfollowMaker(viewerId, makerId));
      } catch {
        void queryClient.invalidateQueries({ queryKey: followKey });
        toast({ title: next ? FOLLOW_PERSON_FAILED : UNFOLLOW_PERSON_FAILED, variant: "destructive" });
      } finally {
        setFollowBusy(false);
      }
    },
    // followKey is rebuilt from viewerId and makerId each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [viewerId, makerId, navigate, location.pathname, queryClient, toast],
  );

  /* CN-12: what a reader pressed before signing in is finished here, on the piece they came back to. */
  useFinishAction("follow", makerId, Boolean(viewerId) && viewerId !== makerId, () => void writeFollow(true));
  useFinishAction("savePiece", build?.id, Boolean(published && connections.save), (what) => {
    const { kind, ref } = (what ?? {}) as { kind?: "step" | "session"; ref?: string };
    if ((kind === "step" || kind === "session") && typeof ref === "string" && !connections.save?.isSaved(kind, ref)) connections.save?.toggle(kind, ref);
  });
  useFinishAction("discuss", build?.id, isLoggedIn && published, (nodeId) => {
    if (build && typeof nodeId === "string") setStartingTopic(discussDraftFor({ buildId: build.id, piece: { size: "step", nodeId } }));
  });
  useFinishAction("askHelp", build?.id, isLoggedIn && published, (nodeId) => {
    if (build && typeof nodeId === "string") setStartingTopic(helpDraftFor({ buildId: build.id, piece: { size: "step", nodeId } }));
  });
  useFinishAction("comment", build?.id, isLoggedIn, (request) => {
    if (request && typeof request === "object") setCommentRequest({ ...(request as CommentRequest), at: Date.now() });
  });

  /* RE-13: from the bar. Each leaves the viewer first: the post window and sign in are the page's. */
  const closeMaking = making.close;
  const askMakingHelp = useCallback((nodeId: string) => {
    if (!build) return;
    closeMaking();
    if (isLoggedIn) return setStartingTopic(helpDraftFor({ buildId: build.id, piece: { size: "step", nodeId } }));
    finishAfterSignIn("askHelp", build.id, nodeId);
    navigate(loginBack(`/b2/${build.slug}`));
  }, [build, closeMaking, isLoggedIn, navigate]);
  const signInFromMaking = useCallback(() => build && navigate(loginBack(`/b2/${build.slug}`)), [build, navigate]);
  const postMade = useCallback((id: string | null) => {
    if (!build) return;
    const to = versionAddress(build.slug, id);
    navigate(isLoggedIn ? to : loginBack(to));
  }, [build, isLoggedIn, navigate]);
  /* The viewer opens from the steps, so making it here goes to them. */
  useEffect(() => {
    if (making.open) onTabChange("anatomy");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [making.open?.n]);
  /* Library's Carry on: `?follow=` names one of theirs. It is taken out of the address first, because the viewer closes when that moves. */
  const resumeMaking = making.resume;
  const followed = useRef<string | null>(null);
  useEffect(() => {
    const asked = new URLSearchParams(location.search).get("follow");
    if (asked) {
      followed.current = asked;
      const rest = new URLSearchParams(location.search);
      rest.delete("follow");
      navigate({ pathname: location.pathname, search: rest.toString(), hash: location.hash }, { replace: true });
    } else if (followed.current && viewerId && stepsOn) {
      const id = followed.current;
      followed.current = null;
      void resumeMaking(id);
    }
  }, [location, navigate, viewerId, stepsOn, resumeMaking]);

  /* ── the states ── */

  /* SV-04 P5: every state below goes through one arrival, so the build fades in over its skeleton when the record lands. */
  const arrive = (node: ReactNode) => (
    <PageArrival loading={recordQuery.isPending && Boolean(slug)} placeholder={<BuildViewSkeleton />}>
      {node}
    </PageArrival>
  );

  if (recordQuery.isPending && Boolean(slug)) return arrive(<BuildViewSkeleton />);

  /* G4, G7: failed, or not found only when the server answered that there is no such build. */
  if (recordQuery.isError || !record || !build) return arrive(<BuildViewState read={recordQuery} />);

  /* ── mapped for the view ── */

  const parts: PartRowView[] = ordered.map((node, index) => {
    const nodeType = typesByKey.get(node.type);
    return {
      id: node.id,
      number: index + 1,
      title: (node.title ?? "").trim() || "Untitled part",
      category: nodeType?.category ?? node.type,
      meta: partMeta(node, nodeType),
      gap: gaps.has(node.id),
    };
  });

  const delta = firstChangeLine(stored.data?.get(build.id)?.first ?? null, tree) ?? (source.data ? deltaLine(serialiseChangeSet(changeSet(source.data, record))) : null);
  const timeline = timelineFrom(record.events);
  const hasRebuilds = (rebuilds.data ?? []).length > 0;
  /* UX-03 follow-up P14: a tab is drawn only when its panel has something to show. */
  const stepTabsDrawn = stepTabs(hasRebuilds, {
    events: record.events.some((event) => event.visibility !== "hidden"),
    understand: Boolean(understandLayer?.approved),
    broke: breakageRows(tree, record.events, nodeTypes).length > 0 || openGaps(tree).length > 0,
  });

  /** A card on one of the page's walls: the gallery's own card, its picture signed with the rest. */
  const cardOf = (card: GalleryBuild, size: "rebuild" | "wall", maker?: string | null): CardView => ({
    key: card.id,
    render: () =>
      size === "rebuild" ? (
        <GalleryCard build={card} srcByPath={srcByPath} coverHeight={REBUILD_CARD.coverHeight} titleSize={REBUILD_CARD.titleSize} />
      ) : (
        /* Synth 08: the lower rows' cards are on Card with the name and the maker, nothing else. */
        <LowerBuildCard href={`/b2/${card.slug}`} title={card.title} maker={maker} />
      ),
  });

  const content: ReactNode = (() => {
    switch (tab) {
      case "watch": {
        /* The visible steps in ordinal order: the list the scrubber walks and the one producedAt reads. */
        const steps = [...record.events].filter((event) => event.visibility !== "hidden").sort((a, b) => a.ordinal - b.ordinal);
        const replay = replayEvents(steps);
        return (
          <ReplayBody
            phone={phone}
            replay={{
              events: replay,
              markers: replayMarkers(replay, rebuilds.data ?? []),
              focusOrdinal: jumpTo,
              produced: (index) => {
                const made = producedAt(steps, index, resolveNode);
                return made
                  ? {
                      ordinal: made.event.ordinal,
                      node: (
                        <NodeBody
                          node={made.node}
                          nodeType={typesByKey.get(made.node.type)}
                          build={build}
                          resolveNode={resolveNode}
                          resolveMedia={resolveMedia}
                        />
                      ),
                    }
                  : null;
              },
              onFork: forkState.fork,
              forkPending: forkState.pending,
              onOpenRebuild: (id) => {
                const rebuild = (rebuilds.data ?? []).find((candidate) => candidate.id === id);
                if (rebuild) navigate(`/b2/${rebuild.slug}`);
              },
            }}
          />
        );
      }
      case "run":
        return (
          <RunBody
            phone={phone}
            run={runBody(build, tree, nodeTypes, runLayer, resolveNode)}
            onCopy={copyText}
            onOpenPart={selectPart}
          />
        );
      case "understand":
        return understandLayer ? (
          <LayerSteps layer={layerSteps(understandLayer, resolveNode)} phone={phone} onOpenPart={selectPart} />
        ) : (
          <PageEmpty line="There is no plain-language reading of this build yet." />
        );
      case "broke":
        return (
          <BreakageBody
            phone={phone}
            breakage={{
              rows: breakageRows(tree, record.events, nodeTypes),
              gaps: openGaps(tree, stillOpenTopics),
              onOpenReplay: openReplayAt,
              // UX-09 P1: Reply goes to the topic's reply box; Start a topic opens the window with the breakage's step in the words.
              onReply: (topicId) => navigate(`${topicHref(topicId)}#reply-box`),
              onStartTopic: published
                ? (row) =>
                    isLoggedIn
                      ? setStartingTopic(failedRunDraft({ buildId: build.id, model: null, step: row.start !== null ? { number: String(row.start), nodeId: null } : null }))
                      : navigate(loginBack(location.pathname))
                : undefined,
            }}
          />
        );
      case "rebuilds":
        return (
          <RebuildsBody
            phone={phone}
            rebuilds={{
              cards: (rebuildCards.data ?? []).map((card) => {
                const made = madeInReply.data?.get(card.id);
                const handle = (rebuildMakers.data?.get(card.creator_id) ?? "").trim();
                const steps = rebuildStepCounts.data?.get(card.id) ?? 0;
                return {
                  ...cardOf(card, "rebuild"),
                  madeInReply: made ? { handle: made.handle, to: replyHref(made.rootId, made.replyId) } : undefined,
                  summary: {
                    title: (card.title ?? "").trim() || "Untitled build",
                    to: `/b2/${card.slug}`,
                    meta: [handle ? `@${handle}` : null, steps > 0 ? stepsWords(steps) : null].filter(Boolean).join(" · "),
                  },
                };
              }),
              loading: rebuildCards.isPending,
              lineageTo: `/b2/${build.slug}/lineage`,
              // CA-13 P9: each rebuild can be set beside this one.
              compareLinks: (rebuildCards.data ?? []).map((card) => ({ to: `/b2/${build.slug}/compare/${card.slug}`, label: `Compare with ${((card.title ?? "").trim() || "that rebuild")}` })),
            }}
          />
        );
      case "anatomy":
      default:
        return selected ? (
          <PartContent
            node={selected}
            nodeType={typesByKey.get(selected.type)}
            build={build}
            events={record.events}
            mode={mode}
            understand={understandLayer}
            resolveNode={resolveNode}
            resolveMedia={resolveMedia}
          />
        ) : (
          <PageEmpty line="This build has no parts yet." />
        );
    }
  })();

  const stepsView: BuildStepsView | undefined = reader
    ? {
        ...reader,
        onCopy: copyText,
        // SV-28 P7: Copy setup prompt, from the build's tiles, with no model call; the assembler loads on the click.
        setupPrompt: async (id) => {
          const { setupPromptOf, setupPromptRefusal } = await import("@/lib/build/setupPrompt");
          const { showsCost } = await import("@/lib/build/costView");
          // SV-29 P8: costs in the Results to beat are written only when the maker ticked Show readers.
          return setupPromptRefusal(id, record) ? null : setupPromptOf(id, { ...record, showCost: showsCost(reader.map.groups ?? []) }).text || null;
        },
        resolveMedia,
        otherBody: (id) => {
          const node = nodesById.get(id);
          return node ? (
            <NodeBody node={node} nodeType={typesByKey.get(node.type)} build={build} resolveNode={resolveNode} resolveMedia={resolveMedia} />
          ) : null;
        },
        focus,
        credit: { build: build.title ?? "", by: record.maker?.username ?? "" },
        onBackToPost: postLinks?.onBackToPost,
        groups: postLinks?.groups,
        make: makeButton
          ? {
              source: makeButton,
              now: makeNow ? (makeNow.what === "build" ? MAKE_COPY.onStep(makeNow.number) : MAKE_COPY.onStepIn(makeNow.number, makeNow.name ?? makeNow.what)) : null,
              line: nothingToInstall(reader.need),
              open: making.open,
              onClosed: making.close,
            }
          : undefined,
        viewer: {
          build: { id: build.id, slug: build.slug, title: build.title, builderId: build.creator_id ?? null, published, rebuildCount: rebuilds.data?.length ?? 0, by: record.maker?.username ?? null, builder: build.creator_id ? { id: build.creator_id, handle: record.maker?.username ?? null, name: record.maker?.displayName ?? null, avatarUrl: record.maker?.avatarUrl ?? null } : null },
          tree,
          making: postMaking,
          pieces: pieceDirectory,
          engagement: published ? engagementFor(engagement, build.id) : null,
        },
      }
    : undefined;

  const nextPanels: WhereNextRowView[] = nextRows.map((row) => ({
    key: row.key,
    heading: row.heading,
    cards: row.builds.map((card) => cardOf(card, "wall", row.key === "maker" ? ((record.maker?.username ?? "").trim() || null) : null)),
  }));

  const coverNode = coverSrc ? (
    <img
      src={coverSrc}
      alt={coverAlt(build, cover, nodesById)}
      decoding="async"
      style={{ display: "block", width: "100%", height: "100%", objectFit: "cover" }}
    />
  ) : coverStill || media.isPending ? (
    // A picture is on its way: hold the ground rather than flash a landscape first.
    <div aria-hidden="true" style={{ width: "100%", height: "100%", background: t.recess }} />
  ) : (
    <CoverFallback seed={build.id} radius={0} />
  );

  return arrive(
    <BuildConnectionsProvider value={connections}>
    <GroupLabelsProvider making={build.making}>
      <SeoHead
        title={addressed ? shareTitle(addressed.title) : shareTitle(build.title)}
        description={addressed?.description ?? shareDescription({
          outcome: build.outcome,
          makerName: makerName.data ?? null,
        })}
        path={`/b2/${build.slug}`}
        ogType="article"
        image={addressedSrc ?? coverSrc ?? undefined}
        noIndex={build.status === "draft"}
      />
      {gone ? <AddressGone kind={gone} step={goneView} phone={phone} /> : null}
      {hidden.data ? (
        <div
          role="status"
          data-testid="build-hidden-banner"
          style={{ background: t.recess, color: t.text, borderRadius: r.panel, padding: "12px 17px", marginBottom: 9, fontFamily: FIGTREE }}
        >
          An admin has hidden this build.
        </div>
      ) : null}
      <LiveRegion message={announcement} />
      {startingTopic ? (
        <PostingWindows
          window={{ kind: "post", draft: startingTopic }}
          onClose={() => {
            setStartingTopic(null);
            void queryClient.invalidateQueries({ queryKey: ["openbuilds", "listTopicsAbout", build.id] });
          }}
          onReopen={(win) => setStartingTopic(win.kind === "post" ? (win.draft ?? startingTopic) : startingTopic)}
        />
      ) : null}
      <StepWindowKitProvider kit={windowKit}>
      <JustCopiedProvider>
      <PieceCountsProvider counts={pieceCounts.data}>
      <StepReachProvider value={stepReach}>
      <HelpRequestsProvider requests={discussed.data?.helpRequests}>
      <PieceActionsProvider value={pieceActions ?? {}}>
      <MakingProvider page={makingPage} open={making.open} onHelp={askMakingHelp} onSignIn={signInFromMaking} onPost={postMade}>
      <BuildView
        fit="content"
        discussed={
          discussed.data ? (
            <DiscussedSection
              counts={{ topics: discussed.data.aboutCount, replies: discussed.data.replyCount, started: discussed.data.startedCount }}
              rows={discussed.data.topics.map((topic) => ({
                id: topic.id,
                heading: headingOf(topic),
                to: topicHref(topic.id),
                meta: discussedRowMeta(topic.author?.handle ?? null, topic.spaces.map((space) => space.name), topic.replyCount),
              }))}
              isMaker={viewerIsCreator}
              onStart={viewerIsCreator || discussed.data.allowsTopics ? () => (isLoggedIn ? setStartingTopic({ ...EMPTY_DRAFT, attachments: [{ key: `build:${build.id}`, input: { kind: "build", buildId: build.id } }] }) : navigate(loginBack(`/b2/${build.slug}`))) : undefined}
            />
          ) : undefined
        }
        classification={
          <ClassificationSection
            classification={classification.data?.live ? classification.data.classification : null}
            // UX-03 P4: on their own build the maker sees what is Not recorded, and the way to fill it in.
            maker={viewerIsCreator ? { editHref: `/compose/${build.id}` } : undefined}
            window={{ title: build.title, slug: build.slug, handle: (record.maker?.username ?? "").trim() || null, stepOf: (id) => stepLinks.get(id) ?? null }}
          />
        }
        bar={{
          editHref: viewerIsCreator ? `/compose/${build.id}` : undefined,
          onReport: viewerIsCreator ? undefined : () => setReporting({ type: "build", id: build.id }),
        }}
        hero={{
          title: build.title,
          outcome: (build.outcome ?? "").trim(),
          shape: build.shape,
          composed: composedLine.data ?? null,
          copiedFrom: createdVia.data?.reuse ?? [],
          cover: coverNode,
          // UX-03 P2: no cover media, no picture area. While the media is on its way, a build that names a cover keeps its ground.
          hasCover: Boolean(coverStill) || (media.isPending && Boolean(build.cover_media_id || build.hero_node_id)),
          credit: {
            rebuiltFrom: build.source_title_at_fork?.trim()
              ? { title: build.source_title_at_fork.trim(), handle: build.source_handle_at_fork?.trim() || null }
              : null,
            madeBy: makerLabel(record.maker),
          },
          delta,
          note: build.source_title_at_fork?.trim() ? build.rebuild_note?.trim() || null : null,
          links: bylineLinksOf({
            slug: build.slug,
            relations: relations.relations,
            credit: build.source_title_at_fork?.trim() ? { title: build.source_title_at_fork.trim(), handle: build.source_handle_at_fork?.trim() || null } : null,
            sourceSlug: source.data?.build.slug ?? null,
            rebuildCount: rebuilds.data?.length ?? 0,
            posts: discussedPosts,
            sourceChanged: sourceChanges.length > 0
              ? {
                  steps: sourceChanges.map((change) => change.number),
                  source: build.source_title_at_fork?.trim() ?? "",
                  to: `/compose/${build.id}?step=${encodeURIComponent(sourceChanges[0].nodeId)}&source=${encodeURIComponent(sourceChanges[0].nodeId)}&from=${encodeURIComponent(sourceChanges[0].sourceNodeId)}`,
                }
              : null,
          }),
          thread: threaded
            ? {
                posts: threadPosts,
                mediaById: threadById,
                srcByPath,
                published: shortDate(build.published_at),
                build: { id: build.id, slug: build.slug, title: build.title, rebuild_count: build.rebuild_count },
                engagement: engagementFor(engagement, build.id),
                map: viewerMapOf(reader),
                mapView: stepsView,
                /* PV-04: the same comments, in the picture viewer; a Comment press on the page stays with the page's copy. */
                ...(build.status !== "draft"
                  ? {
                      comments: ({ sheet }) => (
                        <PieceActionsProvider value={pieceActions ?? {}}>
                          <Comments id="viewer-comments" build={{ id: build.id, slug: build.slug }} builderId={build.creator_id} pieces={pieceDirectory} request={null} inViewer sheet={sheet ? COMMENTS_SHEET : undefined} />
                        </PieceActionsProvider>
                      ),
                    }
                  : null),
                ...(postLinks ? { refs: { lookup: postLinks.lookup, onGo: postLinks.onGo } } : null),
                follow: canFollow
                  ? {
                      following: following.data ?? false,
                      busy: followBusy,
                      onToggle: () => void writeFollow(!(following.data ?? false)),
                    }
                  : undefined,
              }
            : null,
          maker: {
            name: (record.maker?.displayName ?? "").trim() || (record.maker?.username ?? "").trim() || (makerName.data ?? "").trim() || "Builder",
            handle: (record.maker?.username ?? "").trim() || null,
            avatarUrl: record.maker?.avatarUrl ?? null,
            userId: build.creator_id,
            contributors: contributorIds.flatMap((id) => {
              const handle = (contributorHandles.data?.get(id) ?? "").trim();
              return handle ? [handle] : [];
            }),
          },
          madeWith: build.made_with ?? [],
          modelsUsed: build.models_used ?? [],
        }}
        actions={{
          // BP-02: Copy is the build's own words; Download is the Markdown file for an AI, or the file to import.
          onCopy: () => copyText(buildWords(toPortable(record), threadPosts)),
          onDownload: () => downloadBuildFile(record, threadPosts),
          onDownloadImport: () => downloadPortable(record),
          ...(setupItems.length > 0 || hasRuntime || setupRepos.length > 0 ? { onDownloadSetup: (harness?: string) => void downloadSetup(build.slug, setupItems, (reader?.steps ?? []).map((entry) => entry.step), harness, build.making, setupRepos) } : null),
          onRebuild: () => navigate(isLoggedIn ? `/rebuild/${build.slug}` : loginBack(`/rebuild/${build.slug}`)),
          // BP-01: Save and Share are pills of the head, doing what the engagement row's do.
          ...(build.status !== "draft" ? { saveShare: { build: { id: build.id, slug: build.slug, title: build.title }, saved: engagementFor(engagement, build.id).saved } } : null),
          // BP-01: Lineage only when there is a family: the build is a rebuild, or has at least one rebuild.
          ...(build.parent_build_id || (rebuilds.data?.length ?? 0) > 0 ? { lineageTo: `/b2/${build.slug}/lineage` } : null),
          // CA-13 P9: a rebuild whose source is still here can be set beside it.
          ...(source.data?.build.slug ? { compareTo: `/b2/${build.slug}/compare/${source.data.build.slug}` } : null),
        }}
        proof={{
          details: [...proofDetails(build, tree), ...((inCollections.data ?? 0) > 0 ? [{ label: "Collections", value: inCollectionsText(inCollections.data as number) }] : [])],
        }}
        anatomy={{
          parts,
          gaps: gaps.size,
          selectedId: selected?.id ?? null,
          onSelect: selectPart,
          full: (
            <AnatomyTree
              tree={tree}
              nodeTypes={nodeTypes}
              build={build}
              resolveNode={resolveNode}
              resolveMedia={resolveMedia}
            />
          ),
        }}
        viewer={{
          tabs: reader ? stepTabsDrawn : buildTabs(hasRebuilds),
          tab: reader && !stepTabsDrawn.some((entry) => entry.value === landTab(tab, stepsOn)) ? "anatomy" : landTab(tab, stepsOn),
          onTabChange,
          mode,
          onModeChange,
          blurb: tab === "anatomy" || tabLayer(tab) ? LAYER_BLURB[mode] : null,
          content,
          onCopy: () =>
            copyText(
              selected
                ? (getNodeCopyText(selected, typesByKey.get(selected.type)) ?? (selected.note ?? "").trim()) || selected.title
                : null,
            ),
        }}
        timeline={{ ...timeline, onPlay: () => setTab("watch") }}
        steps={stepsView}
      />
      </MakingProvider>
      </PieceActionsProvider>
      </HelpRequestsProvider>
      </StepReachProvider>
      </PieceCountsProvider>
      </JustCopiedProvider>
      </StepWindowKitProvider>

      {/* UI-P30 — under the first screen, in the order they always came: the
          report control, the comments, where next. Each section a glass panel,
          12 apart. */}
      <LowerSections>
        {/* Prompt 22: on a phone Report is in the top bar's More sheet. */}
        {isLoggedIn && !viewerIsCreator && !phone ? (
          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <CreditLine maker={null} onReport={() => setReporting({ type: "build", id: build.id })} />
          </div>
        ) : null}
        {build.status !== "draft" ? (
          <CommentsPanel>
            <PieceActionsProvider value={pieceActions ?? {}}>
              <Comments build={{ id: build.id, slug: build.slug }} builderId={build.creator_id} pieces={pieceDirectory} request={commentRequest} onCommentGone={commentGone} onThreadOpened={openThread} elsewhere={elsewhere} />
            </PieceActionsProvider>
          </CommentsPanel>
        ) : null}
        {build.status !== "draft" && rebuildCardViews.length > 0 ? (
          <LowerPanel testId="build-rebuilds-panel">
            <RebuildsPanel rebuilds={rebuildCardViews} sourceSlug={build.slug} />
          </LowerPanel>
        ) : null}
        {build.status !== "draft" && (discussedPosts.length > 0 || sharedIn.data) ? (
          <LowerPanel testId="build-discussed-panel">
            <DiscussedPosts posts={discussedPosts} sharedIn={sharedIn.data ? { title: sharedIn.data.title, to: replyHref(sharedIn.data.rootId, sharedIn.data.replyId) } : null} />
          </LowerPanel>
        ) : null}
        {whereNext.isError && whereNext.data === undefined ? (
          <PageState read={whereNext} thing="builds" region="Where next" skeleton={null} style={{ marginTop: 16 }}>
            {() => null}
          </PageState>
        ) : (
          <WhereNextPanels rows={nextPanels} phone={phone} />
        )}
        {/* The foot of the page: where next is asked for once the reader comes near it. */}
        <div ref={footRef} data-testid="where-next-sentinel" aria-hidden="true" style={{ height: 1, marginTop: -12 }} />
      </LowerSections>
      <ReportDialog target={reporting} onClose={() => setReporting(null)} />
      {suggestions ? (
        <Suspense fallback={null}>
          <BuildSuggestionViewer slug={build.slug} target={suggestions} returnTo={suggestions.from} onClose={closeSuggestions} />
        </Suspense>
      ) : null}
    </GroupLabelsProvider>
    </BuildConnectionsProvider>
  );
}

export default BuildPage;