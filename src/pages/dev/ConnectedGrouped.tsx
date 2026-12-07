/* SW-00 — the ticket router build (`src/dev/fixtures/grouped.ts`) on the connected dev page, for the SW series to check against.

   - `?shot=groups`: the grouped build's List twice, as the composer draws it and as the build page draws it (read only).
     SW-02: `&together=before` draws it before Sent together (the dataset and the repository steps of their own), `after` (the
     default) as Step 1's group.
   - `?shot=everywhere`: Step 1 in every place a step is drawn (inventory table 5), side by side: the composer's List, the
     build page's List, the map's tile, a comment's quote, a post's attachment, a Library item and a post's step strip.
   - `?shot=windows&window=<key>`: one window of inventory table 1, opened, every optional detail filled. `WINDOW_KEYS` lists the keys;
     the default is the reader's prompt window on Step 1.
   - `?shot=comments&build=grouped`: the comment that quotes Step 2, over the build page's List.
   - `?shot=groups-live`: SW-02's Sent together, Undo and Send separately, working: the composer's List of the build before Sent
     together, its selection bar, the Undo notice and the prompt window, over a tree kept in memory (`moveMemory.ts`), the dev
     page's stand-in for the database. `e2e/sw/groups.spec.ts` drives it.

   Every shot works at 1440, 1180, 900 and 390 wide. Nothing is asked of a server. DEV ONLY: reached through ConnectedDemo. */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useCallback, useMemo, useState, type ReactNode } from "react";

import { FullPromptWindow } from "@/components/build/FullPromptWindow";
import { PartRegistryProvider, type PartRegistry } from "@/components/build/partNav";
import { PartWindow } from "@/components/build/PartWindow";
import { AttachedStep } from "@/components/post/AttachedStep";
import { Comments } from "@/components/social/Comments";
import { WorkTile } from "@/components/social/CommentWork";
import { StepStripTiles } from "@/components/vision/StepStripTiles";
import { tileView } from "@/dev/fixtures/detailsKinds";
import { GROUPED_COMMENTS, GROUPED_NAMES, GROUPED_S, groupedBuild, groupedLooseTree } from "@/dev/fixtures/grouped";
import { groupOutputs, sentTogetherOf, STEP_GROUP_COPY, stepGroupsOf } from "@/lib/build/stepGroups";
import { applyWrite } from "@/lib/build/moveMemory";
import { COMMENTS_KEY, PART_COUNTS_KEY } from "@/hooks/useBuildComments";
import { groupKey, groupOfStep, nestRefusal, stepTitle, type SessionGroup, type Step } from "@/lib/build/graph";
import type { Making } from "@/lib/build/making";
import { REF_KIND } from "@/lib/build/postRefs";
import { buildCounts, readerMap, readerResults, readerSteps, whatYouNeed } from "@/lib/build/readerSteps";
import type { NodeTree } from "@/lib/build/types";
import type { LibrarySavedItem } from "@/lib/library/savedItems";
import { countsOf, nestComments, type BuildComment } from "@/lib/social";
import { t } from "@/lib/theme/tokens";
import { buildPieceDirectory } from "@/pages/site/build/commentPieces";
import { StepsList } from "@/pages/site/build/BuildSteps";
import type { BuildStepsView } from "@/pages/site/build/buildModel";
import { BuildList, type BuildListProps } from "@/pages/site/compose/BuildList";
import { dividers } from "@/pages/site/compose/buildListModel";
import type { DetailsHandlers, SessionView } from "@/pages/site/compose/DetailsPanel";
import { GroupLabelsProvider } from "@/pages/site/compose/groupLabels";
import { listPartsOf } from "@/pages/site/compose/partsModel";
import { SessionDialog } from "@/pages/site/compose/SessionDialog";
import { StepTile } from "@/pages/site/compose/StepTile";
import { TileEditDialog } from "@/pages/site/compose/TileEditDialog";
import { ItemRow } from "@/pages/site/library/LibraryView";
import { ReferenceNotice } from "@/pages/site/compose/referencePieces";
import { SelectionBar } from "@/pages/site/compose/removePieces";
import { BuildSelectionContext, useBuildSelection } from "@/pages/site/compose/useBuildSelection";
import { savedItemRow } from "@/pages/site/library/libraryModel";

import { person, row } from "./ConnectedComments";

const none = () => undefined;
const no = async () => false;
const handlers = new Proxy({}, { get: () => none }) as unknown as DetailsHandlers;
const NOW = Date.parse("2026-12-05T12:00:00Z");

/** The grouped build as a build page and a comment know it. */
export const GROUPED_BUILD = { id: "grouped-router", slug: "ticket-router", title: "Ticket router" } as const;

/** The build page's view of a tree: its steps, sessions, Result and Map. */
export function stepsViewOf(tree: readonly NodeTree[], making: Making): BuildStepsView {
  const reading = readerSteps(tree as NodeTree[], making, new Map());
  const map = readerMap(tree as NodeTree[], making, new Map());
  return {
    steps: reading,
    results: readerResults(tree as NodeTree[], new Map()),
    need: whatYouNeed(reading, tree as NodeTree[], making, new Map()),
    counts: buildCounts(reading),
    map,
    groups: map.groups,
    making,
    mapAvailable: true,
    onCopy: async () => true,
    resolveMedia: () => undefined,
    otherBody: () => null,
    focus: null,
  } as BuildStepsView;
}

/** The composer's List of steps, read only (the no-op handlers `StepTile.tsx` passes). */
function ComposerList({ steps, groups, making, phone, selectedId, tree }: { steps: readonly Step[]; groups: readonly SessionGroup[]; making: Making; phone: boolean; selectedId: string | null; tree?: readonly NodeTree[] }) {
  const registry = useMemo<PartRegistry>(() => new Map(), []);
  const parts = useMemo(() => listPartsOf(making, groups as SessionGroup[], "noon"), [making, groups]);
  const props = {
    phone,
    steps,
    groups,
    dividers: dividers(steps as Step[], groups as SessionGroup[], {}, {}),
    names: GROUPED_NAMES,
    suggestions: [],
    intoResult: new Set<string>(),
    results: [],
    selectedId,
    outputs: tree ? groupOutputs(stepGroupsOf(steps, tree)) : undefined,
    parts: parts ? { parts: parts.list, withAbove: parts.withAbove } : undefined,
    onSelect: none,
    onRename: none,
    onMove: none,
    onRemove: none,
    onAccept: none,
    onDismiss: none,
    onAddPrompt: no,
    onAddAgentPrompt: no,
    onAddAgentTo: none,
  } as unknown as BuildListProps;
  return (
    <PartRegistryProvider registry={registry}>
      <GroupLabelsProvider making={making}>
        <BuildList {...props} />
      </GroupLabelsProvider>
    </PartRegistryProvider>
  );
}

/** SW-02: the composer's List of the build before Sent together, working, over a tree kept in memory. */
export function LiveGroupsShot({ phone }: { phone: boolean }) {
  const [tree, setTree] = useState<NodeTree[]>(() => groupedLooseTree());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ sentence: string; n: number; undo: () => void } | null>(null);
  const { steps, groups, making } = useMemo(() => groupedBuild(tree), [tree]);
  const registry = useMemo<PartRegistry>(() => new Map(), []);
  const parts = useMemo(() => listPartsOf(making, groups, "noon"), [making, groups]);
  const drawn = useMemo(() => ({ sessions: groups.map((group) => ({ key: group.implicit ? null : groupKey(group), tiles: steps.filter((step) => group.stepNumbers.includes(step.number)).map((step) => step.id) })) }), [groups, steps]);
  const selection = useBuildSelection({ drawn, onSelect: setSelectedId, phone });
  /* One change, kept as the composer's history keeps it: the tree before, so Undo puts it back. */
  const change = useCallback(
    (sentence: string, next: (before: NodeTree[]) => NodeTree[]) => {
      const before = tree;
      setTree(next(before));
      setNotice((last) => ({ sentence, n: (last?.n ?? 0) + 1, undo: () => setTree(before) }));
    },
    [tree],
  );
  const nest = (from: NodeTree[], id: string, parent: string | null, index: number) => applyWrite({ tree: from, making }, { kind: "nested", id, parent, index } as never).tree;
  const sessionOf = (step: Step) => {
    const group = groupOfStep(groups, step);
    return group ? groupKey(group) : null;
  };
  const plan = sentTogetherOf(steps, [...selection.tiles], sessionOf, (id, parent) => nestRefusal(tree, id, parent) === null);
  const sentTogether = plan
    ? () => {
        const number = steps.find((step) => step.id === plan.head)?.number ?? "";
        change(STEP_GROUP_COPY.nowSentWith(number), (before) => plan.others.reduce((at, id) => nest(at, id, plan.head, Number.MAX_SAFE_INTEGER), before));
        selection.clear();
        setSelectedId(plan.head);
      }
    : undefined;
  const sendSeparately = (id: string) => {
    const step = steps.find((entry) => entry.id === id);
    if (!step?.sentWith?.length) return;
    const after = steps.indexOf(step) + 1;
    const tiles = step.sentWith.map((tile) => tile.id);
    change(STEP_GROUP_COPY.nowSeparate, (before) => tiles.reduce((at, tile, i) => nest(at, tile, null, after + i), before));
  };
  const props = {
    phone,
    steps,
    groups,
    dividers: dividers(steps, groups, {}, {}),
    names: GROUPED_NAMES,
    suggestions: [],
    intoResult: new Set<string>(),
    results: [],
    selectedId,
    outputs: groupOutputs(stepGroupsOf(steps, tree)),
    parts: parts ? { parts: parts.list, withAbove: parts.withAbove } : undefined,
    canNest: (id: string, parent: string) => nestRefusal(tree, id, parent) === null,
    onSelect: selection.selectTile,
    onOpenPrompt: setOpen,
    onSendSeparately: sendSeparately,
    // The session heads' menus, as the composer draws them (their own changes do nothing here).
    sessionOps: { onTitle: none, onMove: none, onRemove: none },
    onRename: none,
    onMove: none,
    onRemove: none,
    onAccept: none,
    onDismiss: none,
    onAddPrompt: no,
    onAddAgentPrompt: no,
    onAddAgentTo: none,
  } as unknown as BuildListProps;
  return (
    <div data-testid="grouped-live" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <BuildSelectionContext.Provider value={selection}>
        <PartRegistryProvider registry={registry}>
          <GroupLabelsProvider making={making}>
            <BuildList {...props} />
          </GroupLabelsProvider>
        </PartRegistryProvider>
      </BuildSelectionContext.Provider>
      {selection.size >= 2 ? (
        <SelectionBar
          phone={phone}
          count={selection.size}
          holds={{ tiles: selection.tiles.size, sessions: selection.sessions.size }}
          moveTo={{ sessions: [], parts: [] }}
          onMoveToSession={none}
          onMoveToPart={none}
          onSentTogether={sentTogether}
          onRemove={none}
          onClear={selection.clear}
        />
      ) : null}
      <ReferenceNotice
        notice={notice}
        onUndo={() => {
          notice?.undo();
          setNotice(null);
        }}
        onDone={(n) => setNotice((last) => (last?.n === n ? null : last))}
        phone={phone}
      />
      {open ? <FullPromptWindow steps={steps} groups={groups} names={GROUPED_NAMES} openId={open} mode="maker" onTitle={none} onReply={none} onExtras={none} onText={none} onClose={() => setOpen(null)} onNavigate={setOpen} /> : null}
    </div>
  );
}

/** A dev label over each place, so a picture says what it shows. */
function Place({ name, children }: { name: string; children: ReactNode }) {
  return (
    <section data-testid="grouped-place" data-place={name} style={{ display: "flex", flexDirection: "column", gap: 8, minWidth: 0 }}>
      <h2 style={{ margin: 0, fontSize: 13, fontWeight: 500, color: t.text2 }}>{name}</h2>
      {children}
    </section>
  );
}

export function GroupsShot({ phone }: { phone: boolean }) {
  const before = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("together") === "before";
  const { steps, groups, making, tree } = useMemo(() => groupedBuild(before ? groupedLooseTree() : undefined), [before]);
  const view = useMemo(() => stepsViewOf(tree, making), [tree, making]);
  return (
    <div data-testid="grouped-groups" style={{ display: "flex", flexDirection: "column", gap: 32 }}>
      <Place name="Composer, List">
        <ComposerList steps={steps} groups={groups} making={making} phone={phone} selectedId="g1" tree={tree} />
      </Place>
      <Place name="Build page, List">
        <StepsList view={view} phone={phone} announce={none} />
      </Place>
    </div>
  );
}

/** Session 1 alone: Step 1, what was sent with it and what it made. */
function sessionOneTree(tree: readonly NodeTree[]): NodeTree[] {
  return tree.filter((node) => ["g1", "g4", "g5"].includes(node.id));
}

export function EverywhereShot({ phone }: { phone: boolean }) {
  const { steps, groups, making, tree } = useMemo(() => groupedBuild(), []);
  const one = steps[0];
  const oneMaking = useMemo<Making>(() => ({ ...making, session_order: [GROUPED_S[0]], sessions_meta: { [GROUPED_S[0]]: making.sessions_meta?.[GROUPED_S[0]] } }) as Making, [making]);
  const oneView = useMemo(() => stepsViewOf(sessionOneTree(tree), oneMaking), [tree, oneMaking]);
  const view = useMemo(() => stepsViewOf(tree, making), [tree, making]);
  const directory = useMemo(() => buildPieceDirectory({ steps: view.steps, groups: view.groups ?? groups, making, build: GROUPED_BUILD, files: view.map.files }), [view, groups, making]);
  const piece = directory.get({ kind: "step", id: one.id });
  const snapshot = piece?.snapshot ?? { type: "prompt", title: stepTitle(one), payload: { text: one.text } };
  const quote = row("e1", { ...person("sam", "Sam"), buildId: GROUPED_BUILD.id, nodeId: one.id, workKind: "quote", snapshot: snapshot as unknown as Record<string, unknown>, body: "" });
  const saved: LibrarySavedItem = { id: "e2", kind: "step", buildId: GROUPED_BUILD.id, ref: one.id, snapshot: { ...snapshot, source: { buildId: GROUPED_BUILD.id, buildTitle: GROUPED_BUILD.title, buildSlug: GROUPED_BUILD.slug, makerId: null, number: 1 } } as never, sourceVersion: null, note: null, savedAt: new Date(NOW - 3_600_000).toISOString(), lastUsedAt: new Date(NOW - 3_600_000).toISOString() };
  const strip = steps.map((step) => ({ id: step.id, number: step.number, kind: REF_KIND[step.kind] ?? "Prompt", title: stepTitle(step), open: false }));
  return (
    <div data-testid="grouped-everywhere" style={{ display: "grid", gridTemplateColumns: phone ? "minmax(0, 1fr)" : "repeat(auto-fit, minmax(380px, 1fr))", gap: 32, alignItems: "start" }}>
      <Place name="Composer, List">
        <StepTile tile={{ step: one }} steps={steps} names={GROUPED_NAMES} variant="list" />
      </Place>
      <Place name="Build page, List">
        <StepsList view={oneView} phone={phone} announce={none} />
      </Place>
      <Place name="Map">
        <StepTile tile={{ step: one }} steps={steps} names={GROUPED_NAMES} variant="map" show={["text", "files"]} badge="1" />
      </Place>
      <Place name="Comment, quote">
        <WorkTile comment={quote} directory={directory} slug={GROUPED_BUILD.slug} phone={phone} />
      </Place>
      <Place name="OpenBuilds post, attachment">
        <AttachedStep
          attachment={{ kind: "step", key: `p:${one.id}`, piece: { postId: "p", position: 0, buildId: GROUPED_BUILD.id, nodeId: one.id, slug: GROUPED_BUILD.slug, builderId: null, badge: "1", place: "Step 1", snapshot, origin: null, suggestion: false, buildTitle: GROUPED_BUILD.title } } as never}
          phone={phone}
        />
      </Place>
      <Place name="Library">
        <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
          <ItemRow row={savedItemRow(saved, new Map(), NOW)} selected={false} usedIn onSelect={none} />
        </ul>
      </Place>
      <Place name="OpenBuilds post, step strip">
        <StepStripTiles tiles={strip} margin="0" />
      </Place>
    </div>
  );
}

/** The windows of inventory table 1, by key. `edit-<kind>` is the composer's window on a tile of that kind, filled (`tileView`). */
export const WINDOW_KEYS = [
  "prompt-reader",
  "prompt-maker",
  /** SW-01: Step 2, in Session 2 (Claude Code, Sonnet 5.5, high effort): "From Session 2" in the maker's window. */
  "prompt-maker-s2",
  "session",
  "edit-tool",
  "edit-agent",
  "edit-team",
  "edit-check",
  "edit-code",
  "edit-dataset",
  "edit-decision",
  "edit-manual",
  "edit-repo",
  "edit-result",
  "edit-retrieval",
  "edit-system_prompt",
  "part-dataset",
  "part-repo",
  "part-code",
  "part-agent",
  "part-check",
  "part-session",
] as const;
type WindowKey = (typeof WINDOW_KEYS)[number];

const PART_OPEN: Record<string, string> = { "part-dataset": "node:g2", "part-repo": "node:g3", "part-code": "node:g9", "part-agent": "node:g10", "part-check": "node:g11" };

export function WindowsShot({ which }: { which: string | null }) {
  const key: WindowKey = which && (WINDOW_KEYS as readonly string[]).includes(which) ? (which as WindowKey) : "prompt-reader";
  const { steps, groups } = useMemo(() => groupedBuild(), []);
  const registry = useMemo<PartRegistry>(() => new Map(), []);
  let body: ReactNode;
  if (key === "prompt-reader") body = <FullPromptWindow steps={steps} groups={groups} names={GROUPED_NAMES} openId="g1" mode="reader" onClose={none} onNavigate={none} />;
  else if (key === "prompt-maker") body = <FullPromptWindow steps={steps} groups={groups} names={GROUPED_NAMES} openId="g1" mode="maker" onTitle={none} onReply={none} onExtras={none} onText={none} onClose={none} onNavigate={none} />;
  else if (key === "prompt-maker-s2") body = <FullPromptWindow steps={steps} groups={groups} names={GROUPED_NAMES} openId="g8" mode="maker" onTitle={none} onReply={none} onExtras={none} onText={none} onClose={none} onNavigate={none} />;
  else if (key === "session") {
    // SW-01: the session's approvals, with Claude Code's own name for the mode.
    const view = tileView("session", "full") as SessionView;
    body = <SessionDialog view={{ ...view, tool: "Claude Code", extras: { ...view.extras, approval_mode: "risky" } }} handlers={handlers} inBuild={[]} onClose={none} />;
  }
  else if (key.startsWith("edit-")) body = <TileEditDialog view={tileView(key.slice(5) as Parameters<typeof tileView>[0], "full")} handlers={handlers} inBuild={[]} onClose={none} />;
  else {
    const open = key === "part-session" ? `session:${groupKey(groups[1])}` : PART_OPEN[key];
    body = <PartWindow steps={steps} groups={groups} names={GROUPED_NAMES} open={open} onClose={none} onGo={none} audience="reader" />;
  }
  return (
    <div data-testid="grouped-window" data-window={key} style={{ minHeight: "100dvh" }}>
      <PartRegistryProvider registry={registry}>{body}</PartRegistryProvider>
    </div>
  );
}

/** The comment that quotes Step 2, over the build page's List with each piece's count. */
export function GroupedCommentsShot({ view, phone }: { view: BuildStepsView; phone: boolean }) {
  const directory = useMemo(() => buildPieceDirectory({ steps: view.steps, groups: view.groups ?? view.map.groups ?? [], making: view.making, build: GROUPED_BUILD, files: view.map.files }), [view]);
  const rows = useMemo<BuildComment[]>(
    () =>
      GROUPED_COMMENTS.map((entry) =>
        row(entry.id, { ...person(entry.handle, entry.handle), buildId: GROUPED_BUILD.id, nodeId: entry.nodeId, workKind: entry.workKind, snapshot: directory.get({ kind: "step", id: entry.nodeId })?.snapshot as unknown as Record<string, unknown>, body: entry.body, createdAt: entry.at }),
      ),
    [directory],
  );
  const client = useMemo(() => {
    const made = new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnMount: false, staleTime: Infinity } } });
    made.setQueryData([COMMENTS_KEY, GROUPED_BUILD.id], { pages: [{ rows, comments: nestComments(rows), nextAfter: null, workAvailable: true }], pageParams: [undefined] });
    made.setQueryData([PART_COUNTS_KEY, GROUPED_BUILD.id], countsOf(rows));
    return made;
  }, [rows]);
  return (
    <QueryClientProvider client={client}>
      <div data-testid="comments-shot" data-build="grouped" style={{ display: "flex", flexDirection: "column", gap: 32, color: t.text }}>
        <Comments build={{ id: GROUPED_BUILD.id, slug: GROUPED_BUILD.slug }} pieces={directory} request={null} />
        <StepsList view={view} phone={phone} announce={none} />
      </div>
    </QueryClientProvider>
  );
}
