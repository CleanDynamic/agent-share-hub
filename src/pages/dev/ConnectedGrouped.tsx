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
import { tilesOf } from "@/components/post/postCardModel";
import { LineUpTable } from "@/pages/site/openbuilds/LineUpSteps";
import { lineUpOf } from "@/pages/site/openbuilds/postModel";
import { tileView } from "@/dev/fixtures/detailsKinds";
import { GROUPED_COMMENTS, GROUPED_NAMES, GROUPED_S, groupedBuild, groupedLooseTree, groupedMaking, groupedTree } from "@/dev/fixtures/grouped";
import { changeSet, serialiseChangeSet } from "@/lib/build/rebuild";
import { deltaLine } from "@/pages/site/build/buildModel";
import { CreditBox } from "@/pages/site/rebuild/ReadinessPanel";
import { groupOutputs, sentTogetherOf, STEP_GROUP_COPY, stepGroupsOf } from "@/lib/build/stepGroups";
import { applyWrite } from "@/lib/build/moveMemory";
import { COMMENTS_KEY, PART_COUNTS_KEY } from "@/hooks/useBuildComments";
import { groupKey, groupOfStep, nestRefusal, stepTitle, type SessionGroup, type Step } from "@/lib/build/graph";
import type { Making } from "@/lib/build/making";
import { REF_KIND } from "@/lib/build/postRefs";
import { buildCounts, readerBuilt, readerMap, readerResults, readerSteps, whatYouNeed } from "@/lib/build/readerSteps";
import { builtBySession, setupEntriesOf } from "@/lib/build/placement";
import type { BuildRecord, NodeTree } from "@/lib/build/types";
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
import { FollowUpPlaces, TileLinkShot } from "./ConnectedGroupedFollowUp";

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
    // SW-05: Session 2's built agent and its Setup row.
    built: readerBuilt(tree as NodeTree[], making, new Map()),
    setup: Object.fromEntries(setupEntriesOf(tree as NodeTree[])),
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
export function ComposerList({ steps, groups, making, phone, selectedId, tree, rebuildMarks }: { steps: readonly Step[]; groups: readonly SessionGroup[]; making: Making; phone: boolean; selectedId: string | null; tree?: readonly NodeTree[]; rebuildMarks?: BuildListProps["rebuildMarks"] }) {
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
    // SW-05: Session 2's Setup row and the agent it built.
    built: tree ? Object.fromEntries(builtBySession(tree, steps)) : undefined,
    setupEntries: tree ? Object.fromEntries(setupEntriesOf(tree)) : undefined,
    parts: parts ? { parts: parts.list, withAbove: parts.withAbove } : undefined,
    rebuildMarks,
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
export function Place({ name, children, wide = false }: { name: string; children: ReactNode; wide?: boolean }) {
  return (
    <section data-testid="grouped-place" data-place={name} style={{ display: "flex", flexDirection: "column", gap: 8, minWidth: 0, gridColumn: wide ? "1 / -1" : undefined }}>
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

/** SW-03: the top-level nodes each shown step's build page List draws: the step, what it was sent with and what it made. */
const STEP_TREE_IDS: Readonly<Record<string, readonly string[]>> = { g1: ["g1", "g4", "g5"], g8: ["g6", "g7", "g8"] };

/** Every node of a tree, flat. */
const flatTree = (tree: readonly NodeTree[]): NodeTree[] => tree.flatMap((node) => [node, ...flatTree(node.children ?? [])]);
const payloadOf = (node: NodeTree) => (node.payload ?? {}) as Record<string, unknown>;

/** SW-03: the rows a feed card and Line up steps read, from a tree (`CardNode`, `LineStepRow`). */
function rowsOf(tree: readonly NodeTree[], buildId: string) {
  return flatTree(tree).map((node) => {
    const payload = payloadOf(node);
    return { id: node.id, build_id: buildId, parent_id: node.parent_id, type: node.type, title: node.title, position: node.position, is_gap: false, tested: payload.tested ?? null, setup: payload.setup ?? null, step: payload.step ?? null, text: typeof payload.text === "string" ? payload.text : null, source: typeof payload.source === "string" ? payload.source : null, session: typeof payload.session === "string" ? payload.session : null, made_by: typeof payload.made_by === "string" ? payload.made_by : null, usage: payload.usage ?? null, own_step: payload.own_step ?? null, system_prompt: typeof payload.system_prompt === "string" ? payload.system_prompt : null };
  });
}

/** SW-03: Line up steps over two replies: one rebuilt from the grouped build, one made before SW-02 (every step a group of one). */
export function lineUpOfFixture() {
  const reply = (id: string, buildId: string) => ({ id, authorId: id, author: { name: id, handle: id, avatarUrl: null }, attachments: [{ kind: "build", buildId }], replies: [], pinnedBy: null, pinnedAt: null, createdAt: "2026-12-01T00:00:00Z" });
  const thread = { ...reply("maya", "post"), replies: [reply("kit", "kit"), reply("jo", "jo")] };
  const edited = groupedTree.map((node) => (node.id === "g8" ? { ...node, children: node.children.map((child) => ({ ...child, payload: { ...payloadOf(child), source: "KeyError: 'refunds'" } as NodeTree["payload"] })) } : node));
  const facts = new Map(["kit", "jo"].map((id) => [id, { id, slug: id, title: id, status: "published", creatorId: id, parentBuildId: "post", sourceHandle: "maya" }]));
  // SW-11a: Ticket router as a step of its own (not built by a prompt), its instructions edited by Kit, so Line up steps shows "System prompt".
  const agent = (prompt: string): NodeTree => {
    const built = groupedTree.find((node) => node.id === "g10") as NodeTree;
    const { made_by: _madeBy, ...rest } = payloadOf(built);
    return { ...built, id: "g20", position: 20, payload: { ...rest, system_prompt: prompt } as NodeTree["payload"], children: [] };
  };
  const steps = new Map([
    ["post", rowsOf([...groupedTree, agent("Read each new ticket and send it to billing, delivery or product.")], "post")],
    ["kit", rowsOf([...edited, agent("Read each new ticket and send it to billing, delivery or product. Mark refunds urgent.")], "kit")],
    ["jo", rowsOf(groupedLooseTree(), "jo")],
  ]);
  return lineUpOf(thread as never, "post", { steps, facts } as never);
}

/**
 * SW-03: a step (Step 2 by default, `&step=1` for Step 1) in every place inventory table 5 lists. The List draws the whole group;
 * the map and the strip draw the instruction and count the rest; a quote made before a tile was edited and one taken out says so.
 */
export function EverywhereShot({ phone }: { phone: boolean }) {
  const { steps, groups, making, tree } = useMemo(() => groupedBuild(), []);
  const which = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("step") : null;
  const one = steps.find((step) => step.number === (which ?? "2")) ?? steps[1];
  const session = GROUPED_S[Number(one.number) - 1] ?? GROUPED_S[0];
  const oneMaking = useMemo<Making>(() => ({ ...making, session_order: [session], sessions_meta: { [session]: making.sessions_meta?.[session] } }) as Making, [making, session]);
  const oneView = useMemo(() => stepsViewOf(tree.filter((node) => (STEP_TREE_IDS[one.id] ?? [one.id]).includes(node.id)), oneMaking), [tree, oneMaking, one.id]);
  const view = useMemo(() => stepsViewOf(tree, making), [tree, making]);
  const directory = useMemo(() => buildPieceDirectory({ steps: view.steps, groups: view.groups ?? groups, making, build: GROUPED_BUILD, files: view.map.files }), [view, groups, making]);
  const outputs = useMemo(() => groupOutputs(stepGroupsOf(steps, tree)), [steps, tree]);
  const piece = directory.get({ kind: "step", id: one.id });
  const snapshot = piece?.snapshot ?? { type: "prompt", title: stepTitle(one), payload: { text: one.text } };
  const quote = row("e1", { ...person("sam", "Sam"), buildId: GROUPED_BUILD.id, nodeId: one.id, workKind: "quote", snapshot: snapshot as unknown as Record<string, unknown>, body: "" });
  /* The same quote as it was a week before: the first tile sent with it read differently, and a screenshot went with it since taken out. */
  const before = {
    ...snapshot,
    children: [
      ...(snapshot.children ?? []).map((child, i) => (i === 0 ? { ...child, payload: { ...child.payload, text: `${child.payload.text ?? ""} (first try)` } } : child)),
      { id: "gone-shot", type: "document", title: "screenshot.png", note: null, payload: {}, role: "sent", at: (snapshot.children?.length ?? 0) + 2, number: `${one.number}.${(snapshot.children?.length ?? 0) + 2}` },
    ],
  };
  const older = row("e3", { ...person("ola", "Ola"), buildId: GROUPED_BUILD.id, nodeId: one.id, workKind: "quote", snapshot: before as unknown as Record<string, unknown>, body: "" });
  const saved: LibrarySavedItem = { id: "e2", kind: "step", buildId: GROUPED_BUILD.id, ref: one.id, snapshot: { ...snapshot, source: { buildId: GROUPED_BUILD.id, buildTitle: GROUPED_BUILD.title, buildSlug: GROUPED_BUILD.slug, makerId: null, number: Number(one.number) } } as never, sourceVersion: null, note: null, savedAt: new Date(NOW - 3_600_000).toISOString(), lastUsedAt: new Date(NOW - 3_600_000).toISOString() };
  const strip = useMemo(() => tilesOf(rowsOf(tree, GROUPED_BUILD.id) as never, null).tiles, [tree]);
  const lineUp = useMemo(lineUpOfFixture, []);
  /* SW-03a: `&link=g3` is Step 1.3's address on the build page, at the window's width. */
  const link = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("link") : null;
  if (link) return <TileLinkShot phone={phone} tree={tree} making={making} id={link} />;
  return (
    <div data-testid="grouped-everywhere" style={{ display: "grid", gridTemplateColumns: phone ? "minmax(0, 1fr)" : "repeat(auto-fit, minmax(380px, 1fr))", gap: 32, alignItems: "start" }}>
      <Place name="Composer, List">
        <StepTile tile={{ step: one }} steps={steps} names={GROUPED_NAMES} variant="list" outputs={outputs} />
      </Place>
      <Place name="Build page, List">
        <StepsList view={oneView} phone={phone} announce={none} />
      </Place>
      <Place name="Map">
        <StepTile tile={{ step: one }} steps={steps} names={GROUPED_NAMES} variant="map" badge={one.number} outputs={outputs} />
      </Place>
      <Place name="Comment, quote">
        <WorkTile comment={quote} directory={directory} slug={GROUPED_BUILD.slug} phone={phone} />
      </Place>
      <Place name="Comment, quote changed since">
        <WorkTile comment={older} directory={directory} slug={GROUPED_BUILD.slug} phone={phone} />
      </Place>
      <Place name="OpenBuilds post, attachment">
        <AttachedStep
          attachment={{ kind: "step", key: `p:${one.id}`, piece: { postId: "p", position: 0, buildId: GROUPED_BUILD.id, nodeId: one.id, slug: GROUPED_BUILD.slug, builderId: null, badge: one.number, place: `Step ${one.number}`, snapshot, origin: null, suggestion: false, buildTitle: GROUPED_BUILD.title } } as never}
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
      {/* Line up steps is offered 760 wide and up (UX-06), so a phone has none. */}
      {phone ? null : (
        <Place name="Line up steps">
          <LineUpTable lineUp={lineUp} />
        </Place>
      )}
      {/* SW-03a: the six pieces SW-03 left over. */}
      <FollowUpPlaces phone={phone} tree={tree} making={making} />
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
  "part-session-sw06a",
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
  else if (key === "part-session-sw06a") {
    // SW-06a: Session 2 with the reviewer mode, whose note Claude Code gives, and the access it had.
    const shown = groups.map((group, at) => (at === 1 ? { ...group, extras: { ...group.extras, approval_mode: "reviewer" as const, access: [{ system: "code" as const, scope: "write" as const }, { system: "prod_logs" as const, scope: "read" as const }] } } : group));
    body = <PartWindow steps={steps} groups={shown} names={GROUPED_NAMES} open={`session:${groupKey(groups[1])}`} onClose={none} onGo={none} audience="reader" />;
  }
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

/**
 * SW-05a Part 3: the Δ line of a rebuild of the grouped build that changed only the agent Session 2 built, as the rebuild's
 * credit box draws it. The line names the agent by `pieceLabel` ("Ticket router · Built in Session 2"), not by its title alone.
 */
export function Sw05aDeltaShot() {
  const credit = useMemo(() => {
    const record = (id: string, tree: NodeTree[]) => ({ build: { id, making: groupedMaking, root_build_id: null } as never, tree, tray: [], events: [], nodeTypes: [] }) as unknown as BuildRecord;
    const draft = groupedTree.map((node) => (node.id === "g10" ? { ...node, payload: { ...payloadOf(node), system_prompt: "Read each new ticket and send it to billing, delivery or product. Mark refunds urgent." } as NodeTree["payload"] } : node));
    return { title: "A ticket router in three sessions", handle: "maya", delta: deltaLine(serialiseChangeSet(changeSet(record("post", groupedTree), record("kit", draft)))) };
  }, []);
  return (
    <div data-testid="sw05a-delta" style={{ background: t.module, border: `1px solid ${t.moduleBorder}`, borderRadius: 12, padding: 16 }}>
      <CreditBox credit={credit} />
    </div>
  );
}
