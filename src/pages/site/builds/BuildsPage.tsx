/* SV-11: /builds, the container.

   THE ADDRESS IS THE STATE. The view, the lens, the filters, the sort and the query are read from the address
   (`parseGalleryParams`) on every render and written back with `galleryHref`; nothing is copied into state. A change is
   the same page with new parameters: the old rows stay until the new arrive, and nothing fades. How a checklist is
   ordered is the panel's own, kept for the visit. BF-08: what is chosen in the Filters dialog is a draft (`draft`), counted
   while it differs from the address, and written to the address once, by Apply.

   ONE ROUND. The Table's first page, the stats, the lens counts and both facet reads start together; the first screen
   needs nothing after them. The classifications and the makers come in the list's own select (`listBuildsTable`).

   ONE LOAD FOR EVERY VIEW. The same builds are passed to the view the address names: the Table here, Maps and
   Classification as their own chunks (`buildsViews.ts`). Classification makes no read of its own: the list carries each
   build's classification, and a value links to this page, filtered in the view the reader is on, with that facet added.

   SV-23 P1: Steps and Sessions (the columns and their range filters) are drawn once the list carries the stored counts
   (`countsLive`) and their spread has answered; the median steps sits in the footer. The spread is read in the same round.

   SV-23 P2: Runs, 12 weeks are twelve weekly counts embedded in the list's select; Last confirmed and Confirmed or stale read
   `last_confirmed_at`; Reproductions, Rebuilds and Likes are ranges on their columns; Model filters `models_used`,
   its counts read beside the facets. The ranges are drawn with the stored counts.

   SV-24 P1: Saved filter sets are live for a signed-in reader. The reader's sets are one request of the first round (none signed
   out); the open set (`set=` in the address, which is only a marker: the filters are the other parameters) is read with it, and
   only when the address names one. A set is opened with the same view the reader is on. Saving, renaming, making public and
   deleting write, then the lists are read again; Library is kept in step by the data layer.

   SV-24 P2: THE LAYOUT IS THE READER'S (`buildsLayout.ts`, `useBuildsLayout`): the Table's columns (the Columns chooser, 12 of 24)
   and the footer's calculations (sum, median, most common, from the rows loaded: no request). It is kept in the open filter set when the
   reader made it, and in this browser otherwise. */

import { PageState } from "@/components/pagestate/PageState";
import { shownState, type ReadLike } from "@/components/pagestate/pageStateModel";
import { Suspense, useEffect, useState, type ReactNode } from "react";
import { keepPreviousData, useInfiniteQuery, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";

import { SeoHead } from "@/components/SeoHead";
import { PageArrival } from "@/components/shell/PageArrival";
import type { TextTab } from "@/components/vision/TextTabs";
import { useAuth } from "@/contexts/AuthContext";
import { reportError } from "@/lib/errors/report";
import { isEmptyLayout, withCalculation, withColumns, withFilterColumns, type BuildsLayout } from "@/lib/build/buildsLayout";
import { createFilterSet, deleteFilterSet, getFilterSet, joinFilterSet, leaveFilterSet, listMyFilterSets, renameFilterSet, saveFilterSetLayout, setFilterSetPublic, type FilterSet, type FilterSetDetail } from "@/lib/build/filterSets";
import { BUILDS_TABLE_PAGE_SIZE, GALLERY_LENSES, countBuildsTable, countGalleryLenses, getClassificationFacets, getCountSpread, getDatasetTitle, getGalleryFacets, getModelCounts, getGalleryStats, listBuildsTable, type BuildsTableOptions, type GalleryFeedSort, type GalleryLens } from "@/lib/build/gallery";
import { RANGE_KEYS, type RangeKey } from "@/lib/build/galleryRanges";
import { galleryHref, parseGalleryParams, type GalleryParams, type GalleryViewMode } from "@/lib/build/galleryParams";
import { topicPath } from "@/lib/build/topics";
import { LIST_STALE_MS, SLOW_STALE_MS } from "@/lib/query/client";
import { usePageReady } from "@/lib/routing/pageReady";
import { t } from "@/lib/theme/tokens";

import { BuildsControl, BuildsLoadingView, ClassificationLoadingView, MapsLoadingView, TopicHeadContext, text } from "./BuildsFrame";
import type { BuildsFiltersViewProps, SavedSetsProps } from "./BuildsFiltersView";
import { BuildsView } from "./BuildsView";
import {
  LENS_LABEL,
  MAPS_PAGE,
  SERVER_SORT,
  SORT_COLUMN,
  activeChips,
  activeCount,
  calculationOptions,
  clearedFilters,
  chosenColumns,
  columnsLabel,
  columnsMenu,
  COLUMN_GROUP,
  drawnColumns,
  filteredColumns,
  footerCalculations,
  lensCountParams,
  listParamsOf,
  movedColumn,
  conditionsMet,
  matchChoices,
  matchOf,
  requiredOnly,
  nextSort,
  placedColumn,
  nextTableOffset,
  panelSections,
  sortRows,
  sortedBy,
  tableFooter,
  tableRow,
  toggled,
  toggledKeys,
  toggledColumns,
  withRange,
  withRole,
  withoutChip,
} from "./buildsModel";
import { BuildsClassificationView, BuildsMapsPane, prefetchView } from "./buildsViews";
import { EXTRA_COLUMNS, type ColumnId, type ExtraColumnId } from "./BuildsTableView";
import { useBuildsLayout } from "./useBuildsLayout";
import type { LabelId } from "@/lib/classify/labels";
import { cardOf, readLabelChoice, writeLabelChoice } from "./classificationModel";
import type { MapsDirection } from "./BuildsMapsView";
import { FOLLOW_FAILED, UNFOLLOW_FAILED } from "@/lib/copy/copy";

/** BF-14: Load all reads the candidates' pages up to this many builds; past it a match is not offered. */
const LOAD_ALL_MAX = 200;

/** G4: the list's failed state, in place of the view's rows: one sentence and Try again, through PageState. */
function ListFailed({ read }: { read: ReadLike }) {
  return (
    <PageState read={read} thing="builds" region="Builds" skeleton={null} style={{ paddingBlock: 16 }}>
      {() => null}
    </PageState>
  );
}

/** BF-02 (X2), G6: one line and one action when the list is empty, through PageState. With a filter on, Clear all; with none,
    on a lens other than All, Show all builds; on All with nothing at all, the line alone. */
function NoMatches({ read, filtered, onClear, onShowAll }: { read: ReadLike; filtered: boolean; onClear: () => void; onShowAll?: () => void }) {
  return (
    <PageState
      read={read}
      thing="builds"
      region="Builds"
      skeleton={null}
      empty={{
        when: () => true,
        line: filtered ? "No builds match these filters." : "No builds here yet.",
        action: filtered ? { label: "Clear all", onClick: onClear } : onShowAll ? { label: "Show all builds", onClick: onShowAll } : undefined,
        testId: "builds-empty",
      }}
    >
      {() => null}
    </PageState>
  );
}

/** CN-08 H27: what a topic's page adds to Builds: its name, the facts every read is held to, its tabs in the lenses' place, and what the
    open tab draws in the Table's place. */
export interface BuildsTopic {
  slug: string;
  name: string;
  facts: readonly string[];
  /** Whether the topic has enough builds is still being asked. */
  pending: boolean;
  action: ReactNode;
  tabs: readonly TextTab[];
  tab: string;
  onTab: (tab: string) => void;
  /** The Steps or Posts tab; null on All. */
  panel: ReactNode;
}

export default function BuildsPage({ topic }: { topic?: BuildsTopic }) {
  const [search] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const address = parseGalleryParams(search);
  /* CN-08: a topic has its own tabs and keeps no saved sets, so a lens or a set in its address is not read. */
  const params: GalleryParams = topic ? { ...address, lens: "all", set: undefined } : address;
  const view: GalleryViewMode = params.view ?? "table";
  /* BF-14 (B6): with a match applied, the list is asked for the lens and the required filters only: the candidates, every one of
     which the browser checks against the countable filters once all are loaded. */
  const applied = matchOf(params);
  const readOf = (of: GalleryParams): BuildsTableOptions => (topic ? { ...listParamsOf(of), within: topic.facts } : listParamsOf(of));
  const listParams = readOf(applied !== null ? requiredOnly(params) : params);
  const sort = (listParams.sort ?? "newest") as GalleryFeedSort;
  /* CN-08: on a topic's page every filter, view and sort stays on the topic. */
  const hrefOf = (next: GalleryParams) => galleryHref(next, topic ? topicPath(topic.slug) : undefined);
  const go = (next: GalleryParams) => navigate(hrefOf(next), { preventScrollReset: true });
  const hrefFor = (next: GalleryViewMode) => hrefOf({ ...params, view: next === "table" ? undefined : next });

  /* BF-08 (A2): the dialog's choices, a draft until Apply; null while nothing is chosen. The panel draws `shown`. */
  const [draft, setDraft] = useState<GalleryParams | null>(null);
  const shown = draft ?? params;
  /* Maps: which way the Map is drawn, kept for the visit. */
  const [direction, setDirection] = useState<MapsDirection>("horizontal");
  /* Maps: how many of the loaded builds are drawn; each 24 are one read. */
  const [mapsShown, setMapsShown] = useState(MAPS_PAGE);
  /* Classification: which labels the cards show, kept for the viewer. */
  const [shownLabels, setShownLabels] = useState(readLabelChoice);

  /* ── one round: the list, the stats, the lens counts and the facets start together ── */

  const list = useInfiniteQuery({
    queryKey: ["build", "listBuildsTable", listParams],
    initialPageParam: 0,
    queryFn: ({ pageParam }) => listBuildsTable({ ...listParams, offset: pageParam }),
    getNextPageParam: nextTableOffset,
    placeholderData: keepPreviousData,
    staleTime: LIST_STALE_MS,
  });
  /* BF-14: while the candidates are more than one page, every filter stays ANDed on the server, as if no match were set. */
  const andedParams = readOf(params);
  const anded = useInfiniteQuery({
    queryKey: ["build", "listBuildsTable", andedParams],
    initialPageParam: 0,
    queryFn: ({ pageParam }) => listBuildsTable({ ...andedParams, offset: pageParam }),
    getNextPageParam: nextTableOffset,
    placeholderData: keepPreviousData,
    staleTime: LIST_STALE_MS,
    enabled: applied !== null && list.hasNextPage,
  });
  const shownList = applied !== null && list.hasNextPage ? anded : list;
  const stats = useQuery({ queryKey: ["build", "getGalleryStats"], queryFn: getGalleryStats, staleTime: SLOW_STALE_MS });
  /* BF-08 (C1): the lens counts follow the filters (exact while one is on, so a tab's number is the list's); the old numbers stay
     until the new arrive. */
  const lensFilters = lensCountParams(params);
  const lensCounts = useQuery({ queryKey: ["build", "countGalleryLenses", lensFilters], queryFn: () => countGalleryLenses(lensFilters), placeholderData: keepPreviousData, staleTime: SLOW_STALE_MS, enabled: !topic });
  const classification = useQuery({ queryKey: ["build", "getClassificationFacets"], queryFn: getClassificationFacets, staleTime: SLOW_STALE_MS });
  const facets = useQuery({ queryKey: ["build", "getGalleryFacets"], queryFn: getGalleryFacets, staleTime: SLOW_STALE_MS });
  const spread = useQuery({ queryKey: ["build", "getCountSpread"], queryFn: getCountSpread, staleTime: SLOW_STALE_MS });
  const worksOn = useQuery({ queryKey: ["build", "getModelCounts"], queryFn: getModelCounts, staleTime: SLOW_STALE_MS });
  /* SV-24 P1: the reader's filter sets, and the one the address names. Neither waits for another read; signed out, neither is a request. */
  const mySets = useQuery({ queryKey: ["build", "listMyFilterSets", userId], queryFn: () => listMyFilterSets(), enabled: userId !== null && !topic, staleTime: SLOW_STALE_MS });
  /* CN-07: the Dataset chip's name, asked only when the address holds one. */
  const datasetName = useQuery({ queryKey: ["build", "getDatasetTitle", params.dataset], queryFn: () => getDatasetTitle(params.dataset as string), enabled: Boolean(params.dataset), staleTime: SLOW_STALE_MS });
  const openSet = useQuery({ queryKey: ["build", "getFilterSet", params.set], queryFn: () => getFilterSet(params.set as string), enabled: Boolean(params.set), staleTime: SLOW_STALE_MS });

  /* SV-24 P2: the layout, in the open set when the reader made it and in this browser otherwise. */
  const openDetail = openSet.data ?? null;
  const { layout, update } = useBuildsLayout(
    openDetail?.mine ? { id: openDetail.id, search: openDetail.search, layout: openDetail.layout } : null,
    async (set, next: BuildsLayout) => {
      try {
        await saveFilterSetLayout(set.id, set.search, next);
        queryClient.setQueryData<FilterSetDetail | null>(["build", "getFilterSet", set.id], (current) => (current ? { ...current, layout: next } : current));
      } catch (error) {
        reportError(error, { source: "query", context: "saveFilterSetLayout" });
        toast.error("Couldn't keep the layout in the filter set. Try again.");
      }
    },
  );

  /* A failed read is reported once, by the query client's global report (lib/errors/wire.ts). */

  const now = Date.now();
  const countsLive = shownList.data?.pages[0]?.countsLive === true;
  const loadedBuilds = shownList.data?.pages.flatMap((page) => page.builds) ?? [];
  /* BF-14: the match applies only when every candidate is loaded; then the head, the rows and the lens tab count what it leaves. */
  const matchLive = applied !== null && shownList === list && list.data !== undefined && !list.hasNextPage;
  const builds = matchLive ? loadedBuilds.filter((build) => conditionsMet(build, params, now, countsLive) >= applied) : loadedBuilds;
  const loadedCandidates = list.data?.pages.reduce((sum, page) => sum + page.builds.length, 0) ?? 0;
  const candidateTotal = list.data?.pages[0]?.total ?? null;
  /** Load all: the candidates' remaining pages, at most to LOAD_ALL_MAX builds. */
  const onLoadAll = async () => {
    let more = list.hasNextPage;
    let loaded = loadedCandidates;
    while (more && loaded < LOAD_ALL_MAX) {
      const next = await list.fetchNextPage();
      more = next.hasNextPage;
      loaded = next.data?.pages.reduce((sum, page) => sum + page.builds.length, 0) ?? LOAD_ALL_MAX;
    }
  };

  /* MAPS: one read for each 24 builds drawn, started the moment the list has answered (the ids come from it). The data
     layer is a chunk of its own, brought on pointing at the Maps segment or here. */
  const mapBuilds = view === "maps" ? builds.slice(0, mapsShown) : [];
  const mapChunks = Array.from({ length: Math.ceil(mapBuilds.length / MAPS_PAGE) }, (_, at) => mapBuilds.slice(at * MAPS_PAGE, (at + 1) * MAPS_PAGE).map((build) => build.id));
  const maps = useQueries({
    queries: mapChunks.map((ids) => ({
      queryKey: ["build", "listBuildMaps", ids],
      queryFn: async () => (await import("@/lib/build/buildsMaps")).listBuildMaps(ids),
      staleTime: SLOW_STALE_MS,
    })),
  });
  const mapsFailed = maps.some((entry) => entry.isError);
  const mapsSettled = maps.every((entry) => !entry.isPending);

  const total = matchLive ? builds.length : (shownList.data?.pages[0]?.total ?? null);
  /* BF-11 (B1): the reader's columns, then each column a filter in the address holds a value for. Worked out on every render, so a
     Classification link, an opened set and Back draw them too; the reader's own list is never written by a filter. */
  const chosen = chosenColumns(layout.columns, countsLive);
  const filterColumns = filteredColumns(params);
  /* BF-12: the column of a sort the reader chose is drawn too (Published, while the sort is Newest). */
  const columns = drawnColumns(chosen, filterColumns, layout.filterColumns, countsLive, params.sort ? (SORT_COLUMN[params.sort] ?? null) : null);
  const extras = columns.filter((id): id is ExtraColumnId => (EXTRA_COLUMNS as readonly string[]).includes(id));
  /* BF-12 (B3): a head sorts only where its answer is true for the whole list. With every matching build loaded, any drawn
     column sorts here, with no request; with more pages, only the columns the database sorts. */
  const allLoaded = !shownList.hasNextPage && !shownList.isPlaceholderData;
  const sortable = new Set(allLoaded ? columns : columns.filter((id) => SERVER_SORT[id]));
  const byColumn = params.by as ColumnId | undefined;
  const browserSort = allLoaded && byColumn !== undefined && columns.includes(byColumn) ? byColumn : null;
  const by2Column = browserSort && params.by2 && columns.includes(params.by2 as ColumnId) ? (params.by2 as ColumnId) : undefined;
  const loadedRows = builds.map((build) => tableRow(build, now, extras));
  const rows = browserSort ? sortRows(loadedRows, browserSort, params.dir === "asc", by2Column, params.dir2 === "asc") : loadedRows;
  const calculationChoices = calculationOptions(layout.calculations, columns);
  const loading = shownList.isLoading || topic?.pending === true;
  /* BF-02 (C2): the rows on screen are the last address's until the new page lands. They stay, and say so. */
  const updating = shownList.isPlaceholderData;
  usePageReady("builds", !loading && (view !== "maps" || mapsSettled));

  const classified = classification.data?.live === true;
  const patternsLive = facets.data?.patternsLive === true;
  const counts = classified ? (classification.data?.counts ?? {}) : null;
  const sections = panelSections({
    facets: shown.facets ?? [],
    toolsAll: shown.toolsAll,
    shapes: shown.shapes ?? [],
    pattern: shown.pattern,
    open: shown.open === true,
    counts,
    patterns: patternsLive ? (facets.data?.patterns ?? []) : null,
    ranges: shown.ranges,
    spread: countsLive ? (spread.data ?? null) : null,
    model: shown.model,
    worksOn: worksOn.data ?? null,
  });
  const count = total ?? builds.length;
  /* BF-01 P2: with a filter on, the head says how many of the published builds match; the meta line then drops "Of n published". */
  const filtered = activeCount(params) > 0 && Boolean(stats.data);
  /* G8, G25: the title is always "Builds". The count is the line under it, and it and the statistics are drawn only once the
     list has answered with builds: never "0 builds" while it loads, after it failed, or when nothing matched. */
  const counted = shownState([shownList]) === "ready" && builds.length > 0;
  const buildsLabel: string | null = !counted
    ? null
    : filtered && stats.data
      ? `${count} of ${stats.data.inGallery} ${stats.data.inGallery === 1 ? "build" : "builds"}`
      : `${count} ${count === 1 ? "build" : "builds"}`;

  /* ── saved filter sets (SV-24 P1) ── */

  /** The filters as the address writes them: not the view (a set holds filters) and not the marker of the open set. */
  const currentSearch = galleryHref({ ...params, view: undefined, set: undefined }).split("?")[1] ?? "";
  /** A set's address on the view the reader is on. */
  const setHref = (set: Pick<FilterSet, "id" | "search">) => galleryHref({ ...parseGalleryParams(new URLSearchParams(set.search)), view: params.view, set: set.id });
  const refreshSets = (id?: string) => {
    void queryClient.invalidateQueries({ queryKey: ["build", "listMyFilterSets"] });
    void queryClient.invalidateQueries({ queryKey: ["build", "getFilterSet", id ?? params.set] });
    void queryClient.invalidateQueries({ queryKey: ["build", "listGroups"] });
  };
  /** A write: when it fails the reason is reported and the reader is told once, in a sentence. */
  const attempt = async (context: string, failure: string, write: () => Promise<void>, rethrow = false) => {
    try {
      await write();
    } catch (error) {
      reportError(error, { source: "query", context });
      toast.error(failure);
      if (rethrow) throw error;
    }
  };

  /* BF-08 (A2): the draft is dirty when its filters are not the applied ones. */
  const filtersOf = (of: GalleryParams) => galleryHref({ ...of, view: undefined, set: undefined });
  const dirty = draft !== null && filtersOf(draft) !== filtersOf(params);
  /* BF-09 (F1): Save current saves the applied address and the layout, so there must be one of them to save, and no draft
     waiting to be applied. */
  const somethingToSave = activeCount(params) > 0 || params.query !== null || !isEmptyLayout(layout);
  const canSave = !dirty && somethingToSave;
  const saveHint = dirty ? "Apply your changes first." : somethingToSave ? undefined : "Choose a filter or change the columns first.";

  const savedSets: SavedSetsProps | undefined =
    userId === null || topic
      ? undefined
      : {
          rows: (mySets.data ?? []).map((set) => ({ id: set.id, name: set.name, href: setHref(set), isPublic: set.isPublic, note: set.isPublic ? "Public" : undefined, current: params.set === set.id })),
          canSave,
          saveHint,
          onSaveCurrent: (name, isPublic) =>
            attempt("createFilterSet", "Couldn't save the filter set. Try again.", async () => {
              const set = await createFilterSet({ name, search: currentSearch, isPublic });
              refreshSets(set.id);
              navigate(setHref(set), { preventScrollReset: true });
            }, true),
          onRename: (id, name) =>
            attempt("renameFilterSet", "Couldn't rename the filter set. Try again.", async () => {
              await renameFilterSet(id, name);
              refreshSets(id);
            }, true),
          onTogglePublic: (id, isPublic) =>
            void attempt("setFilterSetPublic", "Couldn't change who can open the filter set. Try again.", async () => {
              await setFilterSetPublic(id, isPublic);
              refreshSets(id);
            }),
          onDelete: (id) =>
            attempt("deleteFilterSet", "Couldn't delete the filter set. Try again.", async () => {
              await deleteFilterSet(id);
              refreshSets(id);
              if (params.set === id) navigate(galleryHref({ ...params, set: undefined }), { preventScrollReset: true, replace: true });
            }, true),
          open: openDetail
            ? {
                id: openDetail.id,
                name: openDetail.name,
                mine: openDetail.mine,
                isPublic: openDetail.isPublic,
                members: openDetail.members,
                member: openDetail.member,
                onJoin: () =>
                  void attempt("joinFilterSet", FOLLOW_FAILED, async () => {
                    await joinFilterSet(openDetail.id);
                    refreshSets(openDetail.id);
                  }),
                onLeave: () =>
                  void attempt("leaveFilterSet", UNFOLLOW_FAILED, async () => {
                    await leaveFilterSet(openDetail.id);
                    refreshSets(openDetail.id);
                  }),
              }
            : undefined,
        };

  /* BF-08 (A2): only while the draft is dirty is the count asked, so the first screen is as it was; with nothing changed the
     dialog says the page's own total. */
  /* BF-14: a draft with a match is counted from its candidates, read once while the dialog shows it, and only when they are one
     page; the count request, which ANDs every filter, is not asked for it. */
  const draftMatch = dirty && draft ? matchOf(draft) : null;
  const draftCandidatesParams = { ...readOf(requiredOnly(draft ?? params)), offset: 0 };
  const draftCandidates = useQuery({
    queryKey: ["build", "listBuildsTable", draftCandidatesParams],
    queryFn: () => listBuildsTable(draftCandidatesParams),
    enabled: draftMatch !== null,
    staleTime: LIST_STALE_MS,
  });
  const draftMatchCount =
    draftMatch !== null && draft && draftCandidates.data && draftCandidates.data.builds.length < BUILDS_TABLE_PAGE_SIZE
      ? draftCandidates.data.builds.filter((build) => conditionsMet(build, draft, now, draftCandidates.data!.countsLive) >= draftMatch).length
      : null;
  const draftCount = useQuery({
    queryKey: ["build", "countBuildsTable", readOf(draft ?? params)],
    queryFn: () => countBuildsTable(readOf(draft as GalleryParams)),
    enabled: dirty && draftMatch === null,
    placeholderData: keepPreviousData,
    staleTime: LIST_STALE_MS,
  });
  const choices = matchChoices(shown);
  const matchWaits = applied !== null && list.hasNextPage;

  const filters: BuildsFiltersViewProps = {
      activeCount: activeCount(shown),
      ...(topic || !stats.data ? null : { total: stats.data.inGallery }),
      counts,
      chosen: shown.facets ?? [],
      savedSets,
      sections,
      onRange: (sectionId, value) => {
        if ((RANGE_KEYS as readonly string[]).includes(sectionId)) setDraft(withRange(shown, sectionId as RangeKey, value));
      },
      onToggleOption: (sectionId, key) => setDraft(toggled(shown, sectionId, key)),
      onToggleKeys: (keys) => setDraft(toggledKeys(shown, keys)),
      onToolsAll: (all) => setDraft({ ...shown, toolsAll: all ? true : undefined }),
      onRole: (role) => setDraft(withRole(shown, role)),
      dirty,
      matchCount: dirty ? (draftMatch !== null ? draftMatchCount : (draftCount.data ?? null)) : total,
      match:
        choices.length > 0
          ? {
              choices,
              value: matchOf(shown) ?? undefined,
              onChange: (value) => setDraft({ ...shown, match: value }),
              ...(matchWaits
                ? {
                    disabled: true,
                    line:
                      candidateTotal !== null && candidateTotal > LOAD_ALL_MAX
                        ? `Available when every build is loaded: these filters leave more than ${LOAD_ALL_MAX}.`
                        : `Available when every build is loaded: ${loadedCandidates} of ${candidateTotal ?? loadedCandidates} so far.`,
                    onLoadAll: candidateTotal !== null && candidateTotal <= LOAD_ALL_MAX ? () => void onLoadAll() : undefined,
                  }
                : null),
            }
          : undefined,
      onOpen: () => setDraft(null),
      onCancel: () => setDraft(null),
      onClear: () => setDraft(clearedFilters(shown)),
      /* One navigation for every choice. The open set's marker goes: the filters are no longer that set's. */
      onApply: () => {
        if (draft) go({ ...draft, view: params.view, sort: params.sort, set: undefined });
        setDraft(null);
      },
      addColumns: layout.filterColumns,
      onAddColumns: (on) => update((current) => withFilterColumns(current, on)),
  };

  const onMoreMaps = () => {
    const next = mapsShown + MAPS_PAGE;
    setMapsShown(next);
    if (next > builds.length && shownList.hasNextPage) void shownList.fetchNextPage();
  };

  const onLabels = (next: readonly LabelId[]) => {
    setShownLabels([...next]);
    writeLabelChoice(next);
  };

  /* BF-02 (X2): one empty state for the three views. Clear all clears the filters only; with none on, a lens with nothing in it
     offers the way back to every build. */
  const noMatches = (
    <NoMatches
      read={shownList}
      filtered={activeCount(params) > 0 || params.query !== null}
      onClear={() => go(clearedFilters(params))}
      onShowAll={params.lens === "all" ? undefined : () => go({ ...clearedFilters(params), lens: "all" })}
    />
  );

  /* A value's link: the page as it is (the view the reader is on) with the value's facet key added to the filters. */
  const valueHref = (key: string) => hrefOf({ ...params, facets: [...new Set([...(params.facets ?? []), key])] });

  const page = (
    <BuildsView
      figure="Builds"
      parts={
        buildsLabel ? [{ text: buildsLabel }] : [{ text: "\u00a0" }]
      }
      view={view}
      hrefFor={hrefFor}
      onViewIntent={prefetchView}
      filters={filters}
      table={
        view === "table" && !topic?.panel && !(shownList.error && !shownList.data)
          ? {
              /* BF-14: with a match applied, the lens on screen counts the rows the match leaves; the other lenses' builds are not loaded. */
              lenses: topic ? topic.tabs : GALLERY_LENSES.map((lens) => ({ value: lens, label: LENS_LABEL[lens], count: lens === "all" ? undefined : matchLive && lens === params.lens ? builds.length : lensCounts.data?.[lens] })),
              lens: topic ? topic.tab : params.lens,
              setName: openDetail?.name,
              onLens: topic ? topic.onTab : (lens) => go({ ...params, lens: lens as GalleryLens }),
              chips: activeChips(params, datasetName.data ?? null),
              onRemoveChip: (key) => go(withoutChip(params, key)),
              onClearAll: () => go(clearedFilters(params)),
              columns,
              columnsLabel: columnsLabel(chosen, countsLive),
              columnsMenu: {
                ...columnsMenu(
                  chosen,
                  countsLive,
                  (id) => update((current) => withColumns(current, toggledColumns(chosenColumns(current.columns, countsLive), id))),
                  layout.columns === null ? undefined : () => update((current) => withColumns(current, null)),
                  layout.filterColumns ? filterColumns : [],
                ),
                onMove: (id, direction) => update((current) => withColumns(current, movedColumn(chosenColumns(current.columns, countsLive), id, direction))),
                groups: COLUMN_GROUP,
              },
              /* BF-13 (C6): the reader's own columns, Build aside, can be dragged; a filter's or a sort's column is not theirs to place. */
              draggable: new Set(chosen.filter((id) => id !== "build")),
              onDropColumn: (id, index) => update((current) => withColumns(current, placedColumn(chosenColumns(current.columns, countsLive), id, index))),
              rows,
              sortColumn: browserSort ? { id: browserSort, ascending: params.dir === "asc" } : SORT_COLUMN[sort] ? { id: SORT_COLUMN[sort]!, ascending: listParams.ascending === true } : null,
              sortable,
              sortColumn2: by2Column ? { id: by2Column, ascending: params.dir2 === "asc" } : null,
              onSortColumn: (id, second, fresh) => go(fresh ? sortedBy(params, id, allLoaded) : nextSort(params, id, allLoaded, second)),
              filtered: new Set(filterColumns),
              footer: {
                ...tableFooter(total, rows),
                calculations: footerCalculations(layout.calculations, columns, rows, (calculation) => update((current) => withCalculation(current, calculation, false))),
                calculate:
                  calculationChoices.length > 0
                    ? {
                        options: calculationChoices,
                        onToggle: (column, kind) => update((current) => withCalculation(current, { column, kind }, !current.calculations.some((entry) => entry.column === column && entry.kind === kind))),
                      }
                    : undefined,
              },
              onMore: shownList.hasNextPage ? () => void shownList.fetchNextPage() : undefined,
              loadingMore: shownList.isFetchingNextPage,
              empty: noMatches,
            }
          : null
      }
      other={view === "table" && topic?.panel ? topic.panel : shownList.error && !shownList.data ? <ListFailed read={shownList} /> : null}
      updating={updating}
    />
  );

  const mapsPage =
    view === "maps" ? (
      shownList.error && !shownList.data ? (
        /* G8: the failure keeps the page's frame and its title: the one head, the view switch, the failure in the rows' place. */
        page
      ) : (
        <Suspense fallback={<MapsLoadingView hrefFor={hrefFor} />}>
          <BuildsMapsPane
            view={view}
            hrefFor={hrefFor}
            onViewIntent={prefetchView}
            activeCount={activeCount(params)}
            chips={activeChips(params, datasetName.data ?? null)}
            onRemoveChip={(key) => go(withoutChip(params, key))}
            onClearAll={() => go(clearedFilters(params))}
            filters={filters}
            setName={openDetail?.name}
            direction={direction}
            onDirection={setDirection}
            buildsLabel={buildsLabel}
            builds={mapBuilds}
            maps={maps.flatMap((entry) => entry.data ?? [])}
            failed={mapsFailed}
            notice={
              mapsFailed ? (
                <PageState read={maps} thing="the maps" region="Maps" skeleton={null}>
                  {() => null}
                </PageState>
              ) : undefined
            }
            now={now}
            empty={noMatches}
            onMore={mapsShown < builds.length || shownList.hasNextPage ? onMoreMaps : undefined}
            loadingMore={shownList.isFetchingNextPage}
            updating={updating}
          />
        </Suspense>
      )
    ) : null;

  const classificationPage =
    view === "classification" ? (
      shownList.error && !shownList.data ? (
        /* G8: the failure keeps the page's frame and its title: the one head, the view switch, the failure in the rows' place. */
        page
      ) : (
        <Suspense fallback={<ClassificationLoadingView hrefFor={hrefFor} />}>
          <BuildsClassificationView
            view={view}
            hrefFor={hrefFor}
            onViewIntent={prefetchView}
            buildsLabel={buildsLabel}
            activeCount={activeCount(params)}
            chips={activeChips(params, datasetName.data ?? null)}
            onRemoveChip={(key) => go(withoutChip(params, key))}
            onClearAll={() => go(clearedFilters(params))}
            filters={filters}
            setName={openDetail?.name}
            labels={shownLabels}
            onLabels={onLabels}
            cards={builds.map((build) => cardOf(build, shownLabels, valueHref))}
            empty={noMatches}
            onMore={shownList.hasNextPage ? () => void shownList.fetchNextPage() : undefined}
            loadingMore={shownList.isFetchingNextPage}
            updating={updating}
          />
        </Suspense>
      )
    ) : null;


  return (
    <TopicHeadContext.Provider value={topic ? { name: topic.name, action: topic.action } : null}>
      <SeoHead title={topic?.name ?? "Builds"} description="Things people built with AI, and the exact model versions other people got them working on." path={topic ? topicPath(topic.slug) : "/builds"} />
      {/* While the first screen loads the page is its loading state, the route's Placeholder; the page fades in over it. */}
      <PageArrival loading={loading} placeholder={<BuildsLoadingView />} region="Builds" onRetry={() => void shownList.refetch()}>
        {loading ? <BuildsLoadingView /> : view === "maps" ? mapsPage : view === "classification" ? classificationPage : page}
      </PageArrival>
    </TopicHeadContext.Provider>
  );
}
