/* SV-09: /library and /library/:handle, the container.

   Loads through `src/lib/social` and `src/lib/library` only, maps the results to `LibraryView`'s props, and runs the
   collection writes. The reader's own Library is their saved builds (build_saves, one request with the count) and their
   collections, both started at once; a collection, open or previewed, is its builds (`listCollectionBuilds`). Another
   reader's library is their public collections only, read only: their saves are theirs alone.

   WHERE THE READER IS lives in the address (`libraryModel.readAddress`): the kind, the tab, the selected item and the open
   collection. Choosing any of them changes the address; the old content stays until the new arrives, with no fade.

   SV-17: the Parts, Sessions, Steps, Requests and Filter sets kinds are live (saved_items), with Used in, notes and the
   saved-by count on a public collection. All saved lists the builds and the kept items together, newest first.

   SV-18: Start a build from this collection is live. SV-19: Edited and Removed on kept steps, parts and sessions, the saved and
   current versions of an edited step or part, and the two kinds in the changes list. NOT LIVE YET (drawn on the dev page only):
   Use in a build; the Changed and Removed tabs;
   In collections (SV-25); the Filters and Sort controls (SV-24). */

import { buildPath, pieceAddress, pieceHash } from "@/lib/build/addresses";
import { useEffect, useState } from "react";
import { keepPreviousData, useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { toast } from "sonner";

import { SeoHead } from "@/components/SeoHead";
import { DeleteCollectionDialog, NameCollectionDialog, refusalText } from "@/components/library/CollectionDialogs";
import {
  LIBRARY_COLLECTIONS_KEY,
  LIBRARY_COLLECTION_BUILDS_KEY,
  LIBRARY_COLLECTION_KEY,
  LIBRARY_SAVED_KEY,
  requestAddToCollection,
} from "@/components/library/addToCollection";
import { Button } from "@/components/brand/Button";
import { MakeMenu } from "@/components/build/make/MakeMenu";
import { followAddress } from "@/components/build/make/makeModel";
import { PageArrival } from "@/components/shell/PageArrival";
import { PageFailed, PageState } from "@/components/pagestate/PageState";
import { useSessionPhase } from "@/components/pagestate/useSessionPhase";
import { allFailed, shownState, type ReadLike, type Shown as RegionState } from "@/components/pagestate/pageStateModel";
import { WAY_OUT, COPY_LINK_FAILED } from "@/lib/copy/copy";
import { useAuth } from "@/contexts/AuthContext";
import { copyToClipboard } from "@/lib/deepLink";
import { reportError } from "@/lib/errors/report";
import {
  deleteBuildCollection,
  getCollection,
  getLibraryOwner,
  listCollectionBuilds,
  listCollections,
  removeBuildFromCollection,
  updateCollection,
  type BuildCollection,
} from "@/lib/library";
import { localMakings } from "@/lib/making/local";
import { MAKINGS_KEY, listMakings, readMaking, readStepCopies, setMaking, type MakingRow } from "@/lib/making/makings";
import { moveLocalMakings } from "@/lib/making/moveLocal";
import { versionAddress } from "@/lib/making/versionWords";
import { usePageReady } from "@/lib/routing/pageReady";
import {
  collectionSavedBy,
  countSavedItems,
  listSavedItems,
  saveItem,
  savedItemsUses,
  usesTotal,
  unsaveItem,
  updateSavedItemNote,
  type LibrarySavedItem,
} from "@/lib/library/savedItems";
import type { GalleryBuild } from "@/lib/build/gallery";
import { listMySavedBuilds } from "@/lib/social";
import { currentLines, currentLinesOf, diffLines, listBuildEdits, listSourceStates, savedLines } from "@/lib/library/sourceVersions";
import { listActivityFor } from "@/lib/feed/activity";
import { toCardData, topicHref } from "@/components/post/postCardModel";
import { readTopicCards } from "@/lib/openbuilds/feedTopics";

import { LibraryColumns, LibraryHead, LibraryLoadingView, useLibraryLayout } from "./LibraryFrame";
import { LibraryView, type LibraryPreviewProps, type LibrarySelected, type LibraryTopic } from "./LibraryView";
import { MAKING_COPY, makingLine, makingPanel, type MakingLine } from "./makingModel";
import {
  CHANGES_COPY,
  CHANGES_WINDOW_DAYS,
  STATE_WORD,
  LIBRARY_KINDS,
  LIVE_KINDS,
  addressSearch,
  ageWords,
  changesFigure,
  countWords,
  usedInWords,
  itemCopyText,
  itemDetail,
  itemTitle,
  itemType,
  kindTabs,
  libraryChanges,
  linesChanged,
  privacyWord,
  readAddress,
  readsSavedItems,
  savedBuildRow,
  savedByWords,
  savedOn,
  savedItemRow,
  savedKindOf,
  type LibraryAddress,
  type LibraryKind,
} from "./libraryModel";

/** One line of the table: a saved build, or a kept item. */
interface Shown {
  id: string;
  /** When it was saved (a build) or last used (an item): the newest first. */
  at: string;
  build?: GalleryBuild;
  item?: LibrarySavedItem;
}

const ITEM_COLUMN: Record<LibraryKind, string> = { all: "Item", builds: "Build", parts: "Part", sessions: "Session", steps: "Step", "filter-sets": "Filter set", topics: "Post" };
const COUNTED_KINDS = new Set(["part", "step", "session"]);

/** A query that is switched off (waiting on another, or not this page's) sits at pending and idle for ever: it is not out. */
const enabledOnly = (reads: readonly ReadLike[]): ReadLike[] => reads.filter((read) => !(read.status === "pending" && read.fetchStatus === "idle"));

/** G4: a region's state, from the reads it needs that are switched on. */
const regionOf = (reads: readonly ReadLike[], isMissing?: (data: unknown[]) => boolean): RegionState => shownState(enabledOnly(reads), { isMissing });




/** CS-06: a saved step, part or session opens its build at that piece, never at the top of the page. */
const savedPieceAddress = (item: LibrarySavedItem, slug: string): string | null =>
  item.ref && (item.kind === "step" || item.kind === "part" || item.kind === "session") ? pieceAddress(slug, { kind: item.kind === "session" ? "session" : "node", id: item.ref }) : null;

export default function LibraryPage() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { handle } = useParams<{ handle?: string }>();
  const [params, setParams] = useSearchParams();
  const { user, profile } = useAuth();
  const now = Date.now();

  const address = readAddress(params);
  const layout = useLibraryLayout();
  const viewerId = user?.id ?? null;
  const ownHandle = (profile as { username?: string | null } | null)?.username ?? null;
  const visiting = Boolean(handle) && handle !== ownHandle;
  const base = visiting ? `/library/${handle}` : "/library";
  const hrefFor = (next: Partial<LibraryAddress>) => {
    const search = addressSearch(params, next).toString();
    return search ? `${base}?${search}` : base;
  };
  const move = (next: Partial<LibraryAddress>, replace = false) => setParams(addressSearch(params, next), { replace });

  /* ── reads: the saves and the collections start together ── */

  const owner = useQuery({
    queryKey: ["library-owner", handle],
    queryFn: () => getLibraryOwner(handle as string),
    enabled: visiting,
    refetchOnWindowFocus: false,
  });
  const ownerId = visiting ? owner.data?.id : undefined;

  const saved = useInfiniteQuery({
    queryKey: [LIBRARY_SAVED_KEY],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => listMySavedBuilds({ before: pageParam }),
    getNextPageParam: (last) => last.nextBefore ?? undefined,
    enabled: !visiting && viewerId !== null,
    refetchOnWindowFocus: false,
  });
  const collections = useQuery({
    queryKey: [LIBRARY_COLLECTIONS_KEY, visiting ? ownerId : "mine"],
    queryFn: () => listCollections({ ownerId }),
    enabled: visiting ? Boolean(ownerId) : viewerId !== null,
    refetchOnWindowFocus: false,
  });
  const list = collections.data ?? [];

  /* The kept items (SV-17): their counts, the kind's list and Used in, all independent of the saves, so they start with them. */
  const kind = address.kind;
  const itemKind = savedKindOf(kind);
  const mine = !visiting && viewerId !== null;
  const wantsItems = mine && readsSavedItems(kind) && address.collection === null;
  const counts = useQuery({
    queryKey: ["library", "countSavedItems", viewerId],
    queryFn: countSavedItems,
    enabled: mine,
    refetchOnWindowFocus: false,
  });
  const kept = useInfiniteQuery({
    queryKey: ["library", "listSavedItems", itemKind ?? "all"],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => listSavedItems({ kind: itemKind ?? undefined, after: pageParam }),
    getNextPageParam: (last) => last.next ?? undefined,
    enabled: wantsItems,
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: false,
  });
  const usedIn = useQuery({
    // UX-09 P4: builds and topics in the one request. The key keeps the composer's prefix, so its invalidation reaches this too.
    queryKey: ["library", "savedItemsUsedIn", viewerId, "uses"],
    queryFn: savedItemsUses,
    enabled: wantsItems && (itemKind === null || COUNTED_KINDS.has(itemKind)),
    refetchOnWindowFocus: false,
  });

  /* RE-12: the builds they are making, above what is saved, on the page as it opens. Theirs alone, so never on someone else's library. */
  const showsMaking = mine && kind === "all" && address.collection === null;
  const makings = useQuery({
    queryKey: [MAKINGS_KEY, viewerId],
    queryFn: listMakings,
    enabled: showsMaking,
    refetchOnWindowFocus: false,
  });
  /* RE-13: what was made signed out, on this browser, comes here with them. */
  useEffect(() => {
    if (!mine || !viewerId || localMakings().length === 0) return;
    void moveLocalMakings().then((moved) => void (moved > 0 && qc.invalidateQueries({ queryKey: [MAKINGS_KEY] })));
  }, [mine, viewerId, qc]);
  const makingRows = showsMaking ? (makings.data ?? []) : [];
  /* The one whose panel is open: the address's, or on a desktop the first, until something saved is chosen. */
  const makingId = makingRows.find((row) => row.id === address.making)?.id ?? (layout === "one" || address.item ? null : (makingRows[0]?.id ?? null));
  const makingRow = makingRows.find((row) => row.id === makingId) ?? null;
  const makingState = useQuery({
    queryKey: [MAKINGS_KEY, viewerId, makingId],
    queryFn: () => readMaking(makingId as string),
    enabled: makingId !== null,
    refetchOnWindowFocus: false,
  });

  /* The open collection: the address's, or a visitor's first. One the list doesn't hold (a shared link) is read alone. */
  const openId = address.collection ?? (visiting ? (list[0]?.id ?? null) : null);
  const listed = list.find((item) => item.id === openId) ?? null;
  const alone = useQuery({
    queryKey: [LIBRARY_COLLECTION_KEY, openId],
    queryFn: () => getCollection(openId as string),
    enabled: openId !== null && !listed && !collections.isLoading,
    refetchOnWindowFocus: false,
  });
  const open: BuildCollection | null = listed ?? alone.data ?? null;
  const own = open !== null && viewerId !== null && open.ownerId === viewerId;

  /* Saved by n: for the public collections shown, once the list is in (it needs their ids). */
  const publicIds = [...list.filter((item) => !item.isPrivate).map((item) => item.id), ...(open && !open.isPrivate ? [open.id] : [])];
  const savedBy = useQuery({
    queryKey: ["library", "collectionSavedBy", [...new Set(publicIds)].sort()],
    queryFn: () => collectionSavedBy(publicIds),
    enabled: publicIds.length > 0,
    refetchOnWindowFocus: false,
  });
  /* Whether the reader has kept the open collection of somebody else's. */
  const keptCollections = useQuery({
    queryKey: ["library", "listSavedItems", "collection"],
    queryFn: () => listSavedItems({ kind: "collection", limit: 100 }),
    enabled: viewerId !== null && open !== null && !own && !open.isPrivate,
    refetchOnWindowFocus: false,
  });
  const keptCollection = keptCollections.data?.items.find((item) => item.ref === open?.id) ?? null;

  /* A collection's builds: the open one's in the table, or the first one's in the preview. */
  const shownId = openId ?? list[0]?.id ?? null;
  const collectionBuilds = useInfiniteQuery({
    queryKey: [LIBRARY_COLLECTION_BUILDS_KEY, shownId],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => listCollectionBuilds(shownId as string, { before: pageParam }),
    getNextPageParam: (last) => last.nextBefore ?? undefined,
    enabled: shownId !== null,
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: false,
  });

  /* G1: a read that never answers fails at READ_TIMEOUT_MS by itself, so the page keeps no timer of its own.

     G33: someone's library is not found only when the server answered that nobody has that handle (the owner row is
     absent); a failed, refused or timed-out read of the owner is a failed page, never "not found". */
  const ownerState: RegionState = visiting ? regionOf([owner], ([row]) => row === null) : "ready";
  const collectionsState = regionOf([collections]);
  const collectionBuildsState = regionOf([collectionBuilds]);
  const savedState = regionOf([saved]);
  const keptState = regionOf([kept]);
  /* A collection the list does not hold (a shared link) is read alone: not found only when that read answers that it is absent. */
  const aloneState: RegionState = openId !== null && !listed ? regionOf([alone], ([row]) => row === null) : "ready";

  const loading = visiting ? ownerState === "loading" || (ownerState === "ready" && collectionsState === "loading") : openId ? collectionBuildsState === "loading" : savedState === "loading" || regionOf([makings]) === "loading";
  const firstScreen = !loading && !collections.isLoading;

  /* CN-09 H12: what happened to the saved pieces: edited, removed or no longer readable. Started once the first screen is up:
     its three hops would otherwise sit inside the page's one round and over SV-03's request budget. */
  const sinceMs = Math.floor((now - CHANGES_WINDOW_DAYS * 86_400_000) / 3_600_000) * 3_600_000;
  const activity = useQuery({
    queryKey: ["feed", "listActivityFor", viewerId, sinceMs, "saved"],
    queryFn: () => listActivityFor({ userId: viewerId as string, since: sinceMs, limit: 50, savedOnly: true }),
    enabled: !visiting && viewerId !== null && firstScreen,
    refetchOnWindowFocus: false,
  });
  /* How many lines each edited piece's source changed by: its text now against the saved copy, one request for all of them. */
  const editedPieces = (activity.data ?? []).flatMap((event) => (event.kind === "edited" ? [event.item] : []));
  const changedLines = useQuery({
    queryKey: ["library", "currentLinesOf", viewerId, (activity.data ?? []).flatMap((event) => (event.kind === "edited" ? [`${event.item.id}:${event.at}`] : [])).join(",")],
    queryFn: async () => {
      const current = await currentLinesOf(editedPieces);
      return new Map(editedPieces.flatMap((item) => (current.has(item.id) ? [[item.id, linesChanged(diffLines(savedLines(item), current.get(item.id) as string[]))] as [string, number]] : [])));
    },
    enabled: editedPieces.length > 0,
    refetchOnWindowFocus: false,
  });
  const changeRows = libraryChanges(activity.data ?? [], now, changedLines.data).slice(0, 6);


  /* ── what the table shows ── */

  const keptItems = (kept.data?.pages.flatMap((page) => page.items) ?? []).filter((item) => item.kind !== "collection");
  const buildShown: Shown[] = openId
    ? (collectionBuilds.data?.pages.flatMap((page) => page.items.map((item) => ({ id: item.build.id, at: item.addedAt, build: item.build }))) ?? [])
    : (saved.data?.pages.flatMap((page) => page.items.map((item) => ({ id: item.build.id, at: item.savedAt, build: item.build }))) ?? []);
  /* Whether each kept step, part and session's source was edited or is gone: one request for all of them, once they are listed. */
  const keptKey = keptItems.map((item) => `${item.id}:${item.sourceVersion ?? ""}`).join(",");
  const sources = useQuery({
    queryKey: ["library", "listSourceStates", viewerId, keptKey],
    queryFn: () => listSourceStates(keptItems),
    enabled: !visiting && viewerId !== null && keptItems.length > 0 && firstScreen,
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: false,
  });
  /* CS-13: whether each listed build was edited after it was saved: the newest of its steps against the save's time, one request. */
  const buildSaves = buildShown.map((entry) => ({ buildId: entry.id, savedAt: entry.at }));
  const buildsKey = buildSaves.map((save) => `${save.buildId}:${save.savedAt}`).join(",");
  const buildEdits = useQuery({
    queryKey: ["library", "listBuildEdits", viewerId, buildsKey],
    queryFn: () => listBuildEdits(buildSaves),
    enabled: !visiting && viewerId !== null && !openId && buildSaves.length > 0 && firstScreen,
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: false,
  });
  const itemShown: Shown[] = keptItems.map((item) => ({ id: item.id, at: item.lastUsedAt, item }));
  /* An open collection and Builds list builds; a kept kind lists its items; All saved lists both, newest first. */
  const shown: Shown[] =
    openId || kind === "builds" ? buildShown : itemKind ? itemShown : [...buildShown, ...itemShown].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  const rows = shown.map((entry) =>
    entry.item ? savedItemRow(entry.item, usesTotal(usedIn.data ?? new Map()), now, sources.data) : savedBuildRow({ savedAt: entry.at, build: entry.build as GalleryBuild }, now, buildEdits.data?.has(entry.id) === true),
  );

  /* UX-07 P4: the Topics kind draws its kept topics as their cards: the topics read by id once the list is in. */
  const topicRefs = kind === "topics" ? keptItems.flatMap((item) => (item.kind === "post" && item.ref ? [item.ref] : [])) : [];
  const topicCards = useQuery({
    queryKey: ["openbuilds", "readTopicCards", topicRefs.join(",")],
    queryFn: () => readTopicCards(topicRefs),
    enabled: topicRefs.length > 0,
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: false,
  });
  const unsaveTopic = async (savedItemId: string) => {
    try {
      await unsaveItem(savedItemId);
    } catch (error) {
      reportError(error, { source: "query", context: "unsaveItem" });
      toast.error("Could not remove it from your Library");
    } finally {
      void qc.invalidateQueries({ queryKey: ["library", "listSavedItems"] });
      void qc.invalidateQueries({ queryKey: ["library", "countSavedItems"] });
      void qc.invalidateQueries({ queryKey: ["library", "savedPostIds"] });
    }
  };
  const libraryTopics: LibraryTopic[] | undefined =
    kind === "topics" && !openId
      ? keptItems.flatMap((item) => {
          if (item.kind !== "post" || !item.ref) return [];
          const post = topicCards.data?.posts.get(item.ref);
          const extras = topicCards.data?.extras;
          return [
            {
              id: item.id,
              card: post && extras ? toCardData(post, { work: extras.work, signed: extras.signed, digests: extras.digests, labelled: extras.labelled, reposts: extras.reposts, threads: extras.threads, now, hrefOf: (entry) => topicHref(entry.id), strip: false }) : null,
              title: itemTitle(item),
              onUnsave: () => void unsaveTopic(item.id),
            },
          ];
        })
      : undefined;

  /* All saved shows the builds even when the kept items fail to load (reported by their own context). */
  /* G4: the table's reads. PageState retries those that failed. */
  const tableReads: ReadLike[] = enabledOnly(
    visiting && !openId ? [collections] : openId && !open && aloneState === "failed" ? [alone] : openId ? [collectionBuilds] : kind === "builds" || !itemKind ? [saved] : [kept],
  );
  /* G9: every region of the page failed (the collections and the table; a visitor's page is its collections alone). */
  // G18: drawn again when the session's phase moves, so allFailed below is read again (it holds while checking).
  useSessionPhase();
  const pageFailed = allFailed(enabledOnly(visiting ? [collections] : [collections, ...tableReads]));
  const hasMore = openId ? collectionBuilds : kind === "builds" ? saved : itemKind ? kept : null;
  const moreAvailable = hasMore ? hasMore.hasNextPage : Boolean(saved.hasNextPage || (wantsItems && kept.hasNextPage));
  const moreLoading = hasMore ? hasMore.isFetchingNextPage : saved.isFetchingNextPage || kept.isFetchingNextPage;
  const loadMore = () => {
    if (hasMore) return void hasMore.fetchNextPage();
    if (saved.hasNextPage) void saved.fetchNextPage();
    if (wantsItems && kept.hasNextPage) void kept.fetchNextPage();
  };

  const selectedId = address.item && rows.some((row) => row.id === address.item) ? address.item : (rows[0]?.id ?? null);
  const chosen = shown.find((entry) => entry.id === selectedId) ?? null;

  /* ── writes ── */

  const [naming, setNaming] = useState<"new" | "rename" | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);
  /* A note being typed, by saved item; saved when the reader leaves the field. */
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  /* The version shown for the chosen step or part whose source was edited (SV-19): the saved snapshot until the reader switches.
     The current content is read only when it is asked for, one request, and the switch changes the content at once. */
  const [versionChoice, setVersionChoice] = useState<{ id: string; value: "saved" | "current" } | null>(null);
  const editedItem = chosen?.item && (chosen.item.kind === "step" || chosen.item.kind === "part") && sources.data?.get(chosen.item.id)?.state === "edited" ? chosen.item : null;
  const currentContent = useQuery({
    queryKey: ["library", "currentLines", editedItem?.id, sources.data?.get(editedItem?.id ?? "")?.version],
    queryFn: () => currentLines(editedItem as LibrarySavedItem),
    enabled: editedItem !== null,
    refetchOnWindowFocus: false,
  });

  const refreshKept = () => {
    void qc.invalidateQueries({ queryKey: ["library", "listSavedItems"] });
    void qc.invalidateQueries({ queryKey: ["library", "countSavedItems"] });
    void qc.invalidateQueries({ queryKey: ["library", "savedItemsUsedIn"] });
    void qc.invalidateQueries({ queryKey: ["library", "collectionSavedBy"] });
  };

  const refreshCollections = () => {
    void qc.invalidateQueries({ queryKey: [LIBRARY_COLLECTIONS_KEY] });
    void qc.invalidateQueries({ queryKey: [LIBRARY_COLLECTION_KEY] });
    void qc.invalidateQueries({ queryKey: [LIBRARY_COLLECTION_BUILDS_KEY] });
  };

  const run = async (write: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try {
      await write();
    } catch (error) {
      toast(refusalText(error));
    } finally {
      setBusy(false);
    }
  };

  const togglePrivacy = () =>
    run(async () => {
      if (!open) return;
      await updateCollection(open.id, { isPrivate: !open.isPrivate });
      refreshCollections();
    });

  const confirmDelete = () =>
    run(async () => {
      if (!open) return;
      await deleteBuildCollection(open.id);
      setDeleting(false);
      refreshCollections();
      move({ collection: null });
    });

  const commitNote = (item: LibrarySavedItem) =>
    run(async () => {
      const draft = drafts[item.id];
      if (draft === undefined || draft.trim() === (item.note ?? "")) return;
      await updateSavedItemNote(item.id, draft);
      refreshKept();
      setDrafts(({ [item.id]: _saved, ...rest }) => rest);
    });

  const removeItem = (item: LibrarySavedItem) =>
    run(async () => {
      await unsaveItem(item.id);
      refreshKept();
      toast("Removed from your Library.");
    });

  const toggleCollectionSave = () =>
    run(async () => {
      if (!open) return;
      if (keptCollection) await unsaveItem(keptCollection.id);
      else await saveItem({ kind: "collection", ref: open.id, snapshot: { name: open.name } });
      void keptCollections.refetch();
      refreshKept();
    });

  const copyLink = async (slug: string) => {
    const ok = await copyToClipboard(`${window.location.origin}/b2/${slug}`);
    toast(ok ? "Link copied." : COPY_LINK_FAILED);
  };

  /* ── the page's first screen ── */

  usePageReady("library", firstScreen);

  const total = saved.data?.pages[0]?.total ?? buildShown.length;
  const itemCounts = counts.data;
  const keptTotal = itemCounts ? itemCounts.part + itemCounts.session + itemCounts.step + itemCounts.filter_set + (itemCounts.post ?? 0) : 0;
  const countFor = (value: LibraryKind): number => {
    if (value === "builds") return total;
    if (value === "all") return total + keptTotal;
    const savedKind = savedKindOf(value);
    return savedKind && itemCounts ? (itemCounts[savedKind] ?? 0) : 0;
  };
  const savedByOf = (id: string | undefined) => savedByWords(id ? savedBy.data?.get(id) : undefined);
  const ownerName = owner.data?.displayName?.trim() || (owner.data?.username ? `@${owner.data.username}` : (handle ?? ""));

  const selectedItem = (item: LibrarySavedItem): LibrarySelected => {
    const source = (item.snapshot.source ?? {}) as { buildTitle?: string | null; buildSlug?: string | null };
    const used = usedIn.data?.get(item.id);
    const status = sources.data?.get(item.id);
    const lines = status?.state === "edited" && currentContent.data ? diffLines(savedLines(item), currentContent.data) : null;
    const value = versionChoice?.id === item.id ? versionChoice.value : "saved";
    return {
      kind: "step",
      id: item.id,
      chip: itemType(item).toUpperCase(),
      state:
        status?.state === "edited"
          ? { text: `Edited ${ageWords(status.version ?? "", now)}`, tone: "lit" }
          : status?.state === "removed"
            ? { text: STATE_WORD.removed, tone: "breakage" }
            : { text: `Saved ${ageWords(item.savedAt, now)}` },
      versions: lines
        ? {
            value,
            onChange: (next) => setVersionChoice({ id: item.id, value: next }),
            saved: lines.saved,
            current: lines.current,
            changed: CHANGES_COPY.sinceSaved(linesChanged(lines), savedOn(item.savedAt, now)),
          }
        : undefined,
      title: itemTitle(item),
      source: itemDetail(item),
      rows: [
        ...(COUNTED_KINDS.has(item.kind) ? [{ label: "Used in", value: usedInWords(used) }] : []),
        ...(source.buildTitle ? [{ label: "Source build", value: source.buildTitle }] : []),
        ...(typeof item.snapshot.model === "string" && item.snapshot.model ? [{ label: "Model", value: item.snapshot.model }] : []),
      ],
      note: { value: drafts[item.id] ?? item.note ?? "", onChange: (value) => setDrafts((current) => ({ ...current, [item.id]: value })), onCommit: () => void commitNote(item) },
      onCopy: () =>
        void copyToClipboard(itemCopyText(item)).then((ok) => toast(ok ? "Copied." : "Couldn't copy that. Try again.")),
      openHref: source.buildSlug ? (savedPieceAddress(item, source.buildSlug) ?? `/b2/${source.buildSlug}`) : undefined,
      onRemove: () => void removeItem(item),
      piece: pieceOf(item, source.buildSlug ?? null),
    };
  };

  /* CS-05: a saved step, part or session carries the piece menu of the published piece it came from. Save is not offered (it is in the
     Library already; Remove from Library is its undo). A saved part is a group of steps with one node id, so it is addressed as a step. */
  const pieceOf = (item: LibrarySavedItem, slug: string | null): LibrarySelected["piece"] => {
    if (!item.buildId || !item.ref || (item.kind !== "step" && item.kind !== "part" && item.kind !== "session")) return undefined;
    const size = item.kind === "session" ? "session" : "step";
    const buildId = item.buildId;
    const ref = item.ref;
    const to = pieceAddress(slug, { kind: size === "session" ? "session" : "node", id: ref });
    return {
      size,
      ref: size === "session" ? { key: ref, name: itemTitle(item) } : { id: ref, name: itemTitle(item) },
      build: { id: buildId, slug },
      actions: {
        copy: () => void copyToClipboard(itemCopyText(item)).then((ok) => toast(ok ? "Copied." : "Couldn't copy that. Try again.")),
        comment: to ? () => navigate(to) : undefined,
        suggest: to ? () => navigate(to) : undefined,
        rebuild: slug ? () => navigate(`/rebuild/${slug}${pieceHash({ kind: size === "session" ? "session" : "node", id: ref })}`) : undefined,
        draft: () => (size === "session" ? { kind: "session", buildId, sessionKey: ref } : { kind: "published", buildId, nodeId: ref }),
      },
    };
  };

  const chosenBuild = chosen?.build ?? null;
  // UX-07 P4: a saved topic is its own card in the list; it has no selected panel.
  const chosenItem = chosen?.item && chosen.item.kind !== "post" ? chosen.item : null;
  /* ── RE-12: the builds they are making ── */

  const putAway = async (row: MakingRow) => {
    if (busy) return;
    setBusy(true);
    try {
      await setMaking(row.id, { state: "put_away" });
      if (address.making) move({ making: null }, true);
      void qc.invalidateQueries({ queryKey: [MAKINGS_KEY] });
      toast(MAKING_COPY.putAwayDone, {
        action: {
          label: MAKING_COPY.putAwayUndo,
          onClick: () =>
            void setMaking(row.id, { state: row.state })
              .then(() => qc.invalidateQueries({ queryKey: [MAKINGS_KEY] }))
              .catch(() => toast.error(MAKING_COPY.failed)),
        },
      });
    } catch (error) {
      reportError(error, { source: "action", context: "library-put-away" });
      toast.error(MAKING_COPY.failed);
    } finally {
      setBusy(false);
    }
  };
  const copyMakingStep = async (id: string, at: number) => {
    try {
      const [copies, { stepText }] = await Promise.all([readStepCopies(id, [at]), import("../../../../supabase/functions/_shared/making/text.ts")]);
      if (!copies[0] || !(await copyToClipboard(stepText(copies[0], makingRow?.variables ?? {})))) throw new Error("copy failed");
      toast(MAKING_COPY.copied);
    } catch {
      toast.error(MAKING_COPY.copyFailed);
    }
  };
  /* Carry on opens the same choices as the build's own button, at the step they are on. A finished one is posted as a rebuild. */
  const makingAction = (line: MakingLine, primary: boolean) => {
    const row = makingRows.find((one) => one.id === line.id);
    const size = layout === "one" ? 44 : 32;
    // RE-15: their own version is theirs, whatever became of the build.
    if (row?.version) {
      const { id, slug, posted } = row.version;
      return (
        <Button variant="secondary" size={size} href={posted ? buildPath(slug) : `/compose/${id}`} aria-label={posted ? MAKING_COPY.seeYoursOf(line.title) : MAKING_COPY.openDraftOf(line.title)}>
          {posted ? MAKING_COPY.seeYours : MAKING_COPY.openDraft}
        </Button>
      );
    }
    if (!row?.slug || !line.served) return null;
    if (line.finished)
      return (
        <Button variant="secondary" size={size} href={versionAddress(row.slug, row.id)} aria-label={MAKING_COPY.postYoursOf(line.title)}>
          {MAKING_COPY.postYours}
        </Button>
      );
    return (
      <MakeMenu
        phone={layout === "one"}
        source={{
          what: { slug: row.slug, size: row.what, key: row.what_key ?? undefined, carryOn: { at: row.on_step } },
          follow: followAddress(row.slug, row.id),
          text: () => import("@/lib/making/makingText").then(({ makingText }) => makingText(row.id)),
        }}
        trigger={
          <Button variant={primary ? "primary" : "secondary"} size={size} aria-label={MAKING_COPY.carryOnWith(line.title)}>
            {MAKING_COPY.carryOn}
          </Button>
        }
      />
    );
  };
  const makingLines = makingRows.map((row) => makingLine(row, now));
  const makingPanelProps =
    makingRow && makingState.data
      ? {
          facts: makingPanel(makingState.data),
          buildHref: makingRow.slug ? buildPath(makingRow.slug) : null,
          onPutAway: () => void putAway(makingRow),
          onCopyStep: (at: number) => void copyMakingStep(makingRow.id, at),
          busy,
          ...(layout === "one"
            ? { onBack: () => move({ making: null }), action: makingAction(makingLine(makingRow, now), true) }
            : makingRow.state === "finished" ? { action: makingAction(makingLine(makingRow, now), true) } : null),
        }
      : undefined;

  const selected: LibrarySelected | null = chosenBuild
    ? {
        kind: "build",
        id: chosenBuild.id,
        chip: chosenBuild.shape ?? "other",
        state: buildEdits.data?.has(chosenBuild.id)
          ? { text: `Edited ${ageWords(buildEdits.data.get(chosenBuild.id) ?? "", now)}`, tone: "lit" }
          : { text: `${openId ? "Added" : "Saved"} ${ageWords(chosen?.at ?? "", now)}` },
        title: chosenBuild.title?.trim() || "Untitled build",
        source: chosenBuild.outcome?.trim() || null,
        rows: [],
        openHref: `/b2/${chosenBuild.slug}`,
        onCopy: () => void copyLink(chosenBuild.slug),
        copyLabel: "Copy link",
        piece: { size: "build", ref: { name: chosenBuild.title?.trim() || "Untitled build" }, build: { id: chosenBuild.id, slug: chosenBuild.slug }, actions: { comment: () => navigate(pieceAddress(chosenBuild.slug, { kind: "comments" }) ?? `/b2/${chosenBuild.slug}`), rebuild: () => navigate(`/rebuild/${chosenBuild.slug}`), watch: viewerId !== null } },
        onAddToCollection: viewerId ? () => requestAddToCollection(chosenBuild.id) : undefined,
        onRemoveFromCollection:
          own && open
            ? {
                name: open.name,
                onRemove: () =>
                  void run(async () => {
                    await removeBuildFromCollection(open.id, chosenBuild.id);
                    refreshCollections();
                    toast(`Removed from ${open.name}.`);
                  }),
              }
            : undefined,
      }
    : chosenItem
      ? selectedItem(chosenItem)
      : null;

  /* SV-18: a draft made from the collection's saved steps and sessions, in order; the composer opens on it. */
  const startFromCollection = async (collectionId: string, name: string) => {
    if (busy) return;
    setBusy(true);
    try {
      const [{ collectionSavedItemIds, savedItemsByIds }, { startBuildFromItems, START_COPY }] = await Promise.all([import("@/lib/library/savedItems"), import("@/lib/build/startFromCollection")]);
      const ids = (await collectionSavedItemIds([collectionId])).get(collectionId) ?? [];
      const id = await startBuildFromItems(await savedItemsByIds(ids), name);
      if (id) navigate(`/compose/${id}`);
      else toast(START_COPY.nothing);
    } catch (error) {
      reportError(error, { source: "action", context: "library-start-build" });
      toast("Couldn't start a build from this collection. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const previewEntry = !openId ? (list[0] ?? null) : null;
  const preview: LibraryPreviewProps | undefined = previewEntry
    ? {
        name: previewEntry.name,
        meta: [`${privacyWord(previewEntry.isPrivate)} · ${countWords(previewEntry.itemCount, "item")}`, savedByOf(previewEntry.isPrivate ? undefined : previewEntry.id)].filter(Boolean).join(" · "),
        to: hrefFor({ collection: previewEntry.id }),
        read: collectionBuilds,
        onStart: () => void startFromCollection(previewEntry.id, previewEntry.name),
        rows: (collectionBuilds.data?.pages[0]?.items ?? []).slice(0, 3).map((item) => ({
          id: item.build.id,
          title: item.build.title?.trim() || "Untitled build",
          type: savedBuildRow({ savedAt: item.addedAt, build: item.build }, now).type,
        })),
      }
    : undefined;

  const tabs = openId ? [{ value: "all", label: "Builds" }] : kindTabs(kind).slice(0, 1);

  /* G33, G8: someone's library whose owner is absent or did not load keeps the page's frame and its kind as the title. */
  const ownerMissingOrFailed = ownerState === "notfound" || ownerState === "failed";
  /* G33: a shared collection the server says is absent is not found; one that failed is failed (the table says so). */
  const collectionMissing = openId !== null && !listed && aloneState === "notfound";
  const page =
    ownerMissingOrFailed || collectionMissing || pageFailed ? (
      <LibraryColumns
        layout={layout}
        testId="library-state"
        head={<LibraryHead title={visiting && owner.data ? `${ownerName}'s library` : "Library"} meta={" "} />}
        main={
          ownerState === "failed" ? (
            <PageFailed reads={[owner]} region="Library" logs={["[Library] owner read failed"]} />
          ) : pageFailed && !collectionMissing ? (
            <PageFailed reads={enabledOnly(visiting ? [collections] : [collections, ...tableReads])} region="Library" />
          ) : (
            <PageState
              read={collectionMissing ? alone : owner}
              thing={collectionMissing ? "this collection" : "your library"}
              region="Library"
              skeleton={null}
              notFound={{ when: ([row]) => row === null, kind: collectionMissing ? "collection" : "profile", way: WAY_OUT.browseBuilds }}
            >
              {() => null}
            </PageState>
          )
        }
        side={null}
      />
    ) : (
      <LibraryView
        head={
          visiting
            ? { title: `${ownerName}'s library`, meta: countWords(list.length, "public collection") }
            : { title: "Library", meta: `${total + keptTotal} saved · ${countWords(list.length, "collection")}` }
        }
        kinds={
          visiting
            ? undefined
            : {
                items: LIBRARY_KINDS.filter((item) => LIVE_KINDS.includes(item.value)).map((item) => ({ ...item, count: countFor(item.value), href: hrefFor({ kind: item.value }) })),
                value: openId ? null : kind,
                onChange: (next) => move({ kind: next }),
              }
        }
        changes={!visiting && changeRows.length > 0 ? { ...changesFigure(changeRows), rows: changeRows } : undefined}
        collections={{
          read: enabledOnly([collections]),
          items: list.map((item) => ({ id: item.id, name: item.name, meta: privacyWord(item.isPrivate), count: item.itemCount })),
          current: openId,
          hrefFor: (id) => hrefFor({ collection: id }),
          onNew: visiting ? undefined : () => setNaming("new"),
          emptyLine: visiting ? "No public collections yet." : "No collections yet.",
        }}
        items={{
          heading: open
            ? {
                name: open.name,
                meta: [`${privacyWord(open.isPrivate)} · ${countWords(open.itemCount, "build")}`, savedByOf(open.isPrivate ? undefined : open.id)].filter(Boolean).join(" · "),
                actions: own
                  ? [
                      { label: "Rename", onClick: () => setNaming("rename"), disabled: busy },
                      { label: open.isPrivate ? "Make public" : "Make private", onClick: () => void togglePrivacy(), disabled: busy },
                      { label: "Delete", onClick: () => setDeleting(true), disabled: busy },
                    ]
                  : viewerId !== null && !open.isPrivate && !keptCollections.isLoading
                    ? [{ label: keptCollection ? "Remove from saved" : "Save collection", onClick: () => void toggleCollectionSave(), disabled: busy }]
                    : undefined,
              }
            : undefined,
          tabs,
          tab: tabs.some((item) => item.value === address.tab) ? address.tab : "all",
          onTab: (next) => move({ tab: next }),
          read: tableReads,
          thing: openId ? "this collection" : "your library",
          empty: {
            line:
              visiting && !openId
                ? "No public collections yet."
                : openId
                  ? "Nothing in this collection yet."
                  : itemKind
                    ? "Nothing kept here yet."
                    : "Save a build, a session or a step and it waits for you here.",
            /* Only the reader's own empty Library has a page of its own: a head, the line, and two actions. */
            title: !visiting && !openId && !itemKind ? "Nothing saved yet" : undefined,
            action: { label: "Browse builds", href: "/builds" },
          },
          itemColumn: openId ? "Build" : ITEM_COLUMN[kind],
          rows,
          topics: libraryTopics,
          selected: makingRow ? null : selectedId,
          onSelect: (id) => move({ item: id }, true),
          more: moreAvailable ? { loading: moreLoading, onMore: loadMore } : undefined,
        }}
        selected={makingRow ? null : selected}
        preview={preview}
        making={makingLines.length > 0 || makings.isError ? { read: enabledOnly([makings]), rows: makingLines, selected: makingId, onSelect: (id) => move({ making: id }, layout !== "one"), action: makingAction } : undefined}
        makingPanel={makingPanelProps}
      />
    );

  return (
    <>
      <SeoHead
        title={visiting ? `${ownerName}'s library` : "Library"}
        description="Builds kept for later, and the collections they are kept in."
        path={base}
        noIndex
      />
      {/* While the first screen loads the page is its loading state, the route's Placeholder; the page fades in over it. */}
      <PageArrival loading={loading} placeholder={<LibraryLoadingView />}>
        {loading ? <LibraryLoadingView /> : page}
      </PageArrival>
      {naming === "new" ? (
        <NameCollectionDialog
          mode="new"
          onClose={() => setNaming(null)}
          onNamed={(made) => {
            setNaming(null);
            if (made) move({ collection: made.id });
          }}
        />
      ) : null}
      {naming === "rename" && open ? (
        <NameCollectionDialog
          mode="rename"
          collection={open}
          onClose={() => setNaming(null)}
          onNamed={() => {
            setNaming(null);
            refreshCollections();
          }}
        />
      ) : null}
      <DeleteCollectionDialog open={deleting} busy={busy} onCancel={() => setDeleting(false)} onConfirm={() => void confirmDelete()} />
    </>
  );
}
