/* CS-00 — /dev/kit/pages/connected?shot=list|post|prompt|editor|part|notepad|page|menus&open=<id>&theme=noon|dusk.

   The bakery build (`src/dev/fixtures/connected.ts`) drawn with the real components, one state per `?shot=`, for the CS
   series to show its work on. Each later prompt adds its state here and screenshots it into its pull request.

   - `list`: `BuildList` read-only (the no-op handlers `StepTile.tsx` passes), with its parts, sessions and colours.
   - `post`: `PostThread` in `PostRefsProvider`, page mode.
   - `prompt`: `FullPromptWindow` in reader mode for `?open=<id>` (default b4).
   - `editor`: `FullPromptWindow` in maker mode for `?open=<id>` (default b4).
   - `part`: `PartWindow` for `?open=<to>` (default Session 4).
   - `notepad`: `Notepad` read-only with the homepage prompt's response.
   - `page` (CS-02): the build page as `BuildView` lays it out at the window's width: a title block stand-in, `StepsList` (the
     composer's List, read only, with the List | Map switch), and Details beside it from 1024 up. Add `&fluid=1` so the page takes the
     window's width, then resize (or screenshot at 1440, 1180, 900 and 390) to see each tier.

   - CS-04: `prompt` and `part` read the build page's kit (`StepWindowKitProvider`) and a seeded comment cache: the credit, the conversation,
     Comment, Suggest an edit and Rebuild from here. `&as=builder` sees Edit. `?shot=prompt&open=b4` has every optional field filled;
     `open=b5` a used suggestion; `?shot=part&open=node:b7` code, `node:b8` a check, `node:b9` a tool; `?shot=part` Session 4.

   - CS-07 `comments`: a comment of each kind (a quote, a quote the piece changed since, a suggestion, a used suggestion, outputs, a deleted comment with
     replies), the box open in a mode (`&box=quote|suggest|output|secret|offer`), and the List with each piece's conversation count.

   `?w=<px>` sets the List's or the post's width; `?select=<id>` the selected tile (default b4).

   - SW-00 `&build=grouped`: the ticket router build (`src/dev/fixtures/grouped.ts`) in place of the bakery, in every shot drawn from
     the build here (list, post, prompt, editor, part, notepad, page, menus, comments); the defaults open and select Step 1 and Session 2.
     home, library, pieces, use-this and `post&view=openbuilds` draw data of their own and stay as they are; `everywhere` draws the
     grouped build in those places. Three shots of its own, in `ConnectedGrouped.tsx`: `groups` (its List, composer and build page),
     `everywhere` (Step 1 in every place a step is drawn) and `windows&window=<key>` (each window, every optional detail filled).

   - CN-03 `&reach=1` on `page`, `menus` and `prompt`: where Step 4 travelled (`src/dev/fixtures/connectedReach.ts`), its count row
     "2 new comments · 1 suggestion · 2 posts · 3 rebuilds", the step menu with Discuss in a space and Watch (Suggestions only ticked),
     and the window's "3 rebuilds". `&rebuilds=b4` starts Step 4's rebuilds open; `&reach=counts` gives Step 4's counts alone.

   - TR-00 `&build=cli` and `&build=newsletter`: the tile rule's two example builds (`src/dev/fixtures/tileRule.ts`, from the Map
     visualiser fixture under the rule), in every shot drawn from the build here. The CLI build opens on Session 3 with Step 4 selected,
     the newsletter on Session 7 with Step 7 selected: `page` is the build page, `list` the composer's List and `editor` its window.

   - LP-00 `&build=cli&group=planner|fan-out|parallel|join|defines|loop`: the CLI build with the LP series' sample data, opened on the step each
     group is about, in `page` (the build page) and `list` (the composer's List). `&build=cli-plain` is the build without that data,
     and the same `&group=` opens it on the step the group's making flow starts from.

   - LP-03 `&bring=1` on `list`: Add a manual step after the selected step, open on "What did you bring together?".

   - LP-06 `&ask=beside|repeats|started` on `list`: the questions of a group made by hand, about Session 4, Steps 15 to 18 or Step 3. The
     menus open the same ones. `&links=none` is the build before any of them is made. Nothing is kept.
   - LP-09 `&newer=1` with `&build=cli`: a version 3 of the file the loop is set up in.
   - LP-07 `&propose=1` on `list`: the build before any of them, with what the imports of Sessions 4, 5 and 6 recorded, and the group they point to.

   DEV ONLY: registered in `KitPages.tsx`, which App.tsx mounts behind `import.meta.env.DEV`. */

import { UseThisShot } from "./ConnectedUseThis";
import { BylineLinks } from "@/pages/site/build/BylineLinks";
import { bylineLinksOf, type BylineLink } from "@/pages/site/build/bylineLinks";
import { ConnectedPostShot } from "./ConnectedPost";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { Notepad } from "@/components/brand/Notepad";
import { FullPromptWindow } from "@/components/build/FullPromptWindow";
import { PartRegistryProvider, type PartRegistry } from "@/components/build/partNav";
import { PieceMenu } from "@/components/build/PieceMenu";
import { PieceActionsProvider, type PieceActions } from "@/components/build/pieceActions";
import { StepReachProvider } from "@/components/build/StepReach";
import { PieceCountsProvider } from "@/components/social/pieceCounts";
import { connectedReach } from "@/dev/fixtures/connectedReach";
import { pieceAddress } from "@/lib/build/addresses";
import { addressedStep } from "@/pages/site/build/selectionAddress";
import type { WorkSize } from "@/lib/openbuilds/types";
import { PartWindow } from "@/components/build/PartWindow";
import { StepWindowKitProvider, type StepWindowKit } from "@/components/build/stepWindowKit";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { COMMENTS_KEY } from "@/hooks/useBuildComments";
import { nestComments, type BuildComment } from "@/lib/social";
import { MediaViewerProvider } from "@/components/post/media/MediaViewer";
import { PostThread } from "@/components/post/PostThread";
import { PostRefsProvider } from "@/components/post/RefLinks";
import { useIsPhone, useMinWidth, useWidthTier } from "@/components/shell/useMinWidth";
import { CONNECTED_COMMENTS, CONNECTED_MEDIA_BY_ID, CONNECTED_NAMES, CONNECTED_RESPONSE, CONNECTED_SRC, connectedBuild } from "@/dev/fixtures/connected";
import { useDesignTheme } from "@/dev/useDesignTheme";
import { groupKey } from "@/lib/build/graph";
import { buildCounts, readerMap, readerResults, readerSteps, whatYouNeed, readerBuilt, readerMade } from "@/lib/build/readerSteps";
import { builtBySession, madeOutputs, madePieces, sessionNumbersOf, setupEntriesOf, unplacedBySession } from "@/lib/build/placement";
import { setupItemViews } from "@/lib/build/setupWindow";
import { setupChoiceOf } from "@/lib/build/dropChoices";
import { nestNodes } from "@/lib/build/nodes";
import { buildSteps, contextRepoSteps, madeFileNamesOf, type SessionGroup, type Step } from "@/lib/build/graph";
import type { NodeTree } from "@/lib/build/types";
import type { BuildStepsView, BuildThreadView } from "@/pages/site/build/buildModel";
import { useReaderPostLinks, type ReaderFocus } from "@/pages/site/build/useReaderPostLinks";
import { PostGroup } from "@/pages/site/build/PostGroup";
import { space } from "@/lib/theme/space";
import { StepsList } from "@/pages/site/build/BuildSteps";
import { ReaderDetails } from "@/pages/site/build/ReaderDetails";
import { ReaderSelectionProvider } from "@/pages/site/build/readerSelection";
import { refGroups, refLookup } from "@/lib/build/postRefs";
import { splitThread } from "@/lib/build/thread";
import { t } from "@/lib/theme/tokens";
import { AddManualStepDialog } from "@/pages/site/compose/AddManualStepDialog";
import { BuildList, type BuildListProps } from "@/pages/site/compose/BuildList";
import { bringTogetherOptions } from "@/pages/site/compose/detailsView";
import { LinkMaking } from "@/pages/site/compose/LinkMaking";
import type { LinkAsk } from "@/lib/build/linkMaking";
import { branchNamesOf } from "@/lib/build/sessionBranches";
import { sessionsMetaOf, type Making } from "@/lib/build/making";
import { dividers, type ListResult } from "@/pages/site/compose/buildListModel";
import { BuildLinksProvider } from "@/components/build/DefinedLinks";
import { parseLinkTo, type LinkBuild } from "@/lib/build/linkGroups";
import { linkPiecesOf } from "@/lib/build/linkPieces";
import { linkProposalsOf } from "@/lib/build/linkProposals";
import { extrasOf } from "@/lib/build/sessionFacts";
import { DETAILS_GAP, DETAILS_MIN, DETAILS_PAD, THREE_PANELS_FROM } from "@/pages/site/compose/detailsLayout";
import { ModalShell } from "@/pages/site/compose/ModalFrame";
import { ProposalPanel, ProposalStrip, proposalHeading } from "@/pages/site/compose/ProposalPanel";
import { buildLinksOf } from "@/lib/build/buildLinks";
import { GroupLabelsProvider } from "@/pages/site/compose/groupLabels";
import { listPartsOf } from "@/pages/site/compose/partsModel";

import type { DesignPageProps } from "./KitPages";
import { EmbedShot } from "./ConnectedEmbed";
import { CommentsShot } from "./ConnectedComments";
import { PiecesShot } from "./ConnectedPieces";
import { HomeSitesShot, LibrarySitesShot } from "./ConnectedSites";
import { ImportsShot } from "./ConnectedImports";
import { PHONE_MARGIN } from "@/components/shell/chromeSize";
import { EverywhereShot, GroupedCommentsShot, GroupsShot, GROUPED_BUILD, LiveGroupsShot, WindowsShot } from "./ConnectedGrouped";
import { GROUPED_NAMES, groupedBuild, groupedSw05aTree, groupedTree } from "@/dev/fixtures/grouped";
import { Sw05aDeltaShot } from "./ConnectedGrouped";
import { resultFactsOf, resultHoldsWord } from "@/lib/build/graph";
import { IHT_NAMES, IHT_PICTURES, IHT_RESULTS, ihtBuild } from "@/dev/fixtures/iht";
import { MAP_VISUALISER_BUILDS } from "../../../e2e/fixtures/map-visualiser";
import { beforeProposal, withNewerSettings, withTasks } from "../../../e2e/fixtures/map-visualiser/loops";
import { isTileRuleName, loopGroupOf, TILE_RULE_BUILDS, type TileRuleBuild } from "@/dev/fixtures/tileRule";

type ConnectedShot = "list" | "post" | "prompt" | "editor" | "part" | "notepad" | "page" | "menus" | "comments" | "embed" | "use-this" | "home" | "library" | "pieces" | "groups" | "groups-live" | "everywhere" | "windows" | "imports" | "delta";
const CONNECTED_SHOTS: readonly ConnectedShot[] = ["list", "post", "prompt", "editor", "part", "notepad", "page", "menus", "comments", "embed", "use-this", "home", "library", "pieces", "groups", "groups-live", "everywhere", "windows", "imports", "delta"];

const none = () => undefined;
const no = async () => false;

/** The build's one Result, as the List's foot draws it. */
const RESULTS: ListResult[] = [
  {
    id: "r1",
    title: "crumb-bakery.vercel.app",
    holds: "a link",
    facts: { link: { url: "https://crumb-bakery.vercel.app/", site: "crumb-bakery.vercel.app", path: "", host: "crumb-bakery.vercel.app" }, mediaIds: [], file: null, model: null },
    from: "9",
  } as ListResult,
];

/** SW-00: the grouped build's one Result, the hero photo Step 4 made (Step 5 before SW-05 took the built agent out of the numbers). */
const GROUPED_RESULTS: ListResult[] = groupedTree
  .filter((node) => node.type === "result")
  .map((node) => ({ id: node.id, title: "The hero photo, version 3", holds: resultHoldsWord(resultFactsOf(node)), facts: resultFactsOf(node), from: "4" }) as ListResult);

/** SW-00: what changes with `&build=grouped`. */
const BUILDS = {
  bakery: { names: CONNECTED_NAMES, results: RESULTS, media: CONNECTED_MEDIA_BY_ID, src: CONNECTED_SRC, step: "b4", session: 3, build: { id: "connected-bakery", slug: "bakery-homepage", title: "Bakery homepage" }, line: "A homepage for Crumb, built in four sessions · @maya" },
  iht: { names: IHT_NAMES, results: IHT_RESULTS, media: ihtBuild.media, src: IHT_PICTURES, step: "30000000-0000-4000-8000-000000000009", session: 3, build: ihtBuild.ref, line: ihtBuild.line },
  grouped: { names: GROUPED_NAMES, results: GROUPED_RESULTS, media: new Map(), src: new Map(), step: "g1", session: 1, build: GROUPED_BUILD, line: "A ticket router, built in three sessions · @maya" },
} as const;

/** TR-00: what changes with `&build=cli` or `&build=newsletter`. Neither build has a Result or pictures. */
const tileRuleKit = (one: TileRuleBuild) => ({ names: one.names, results: [] as ListResult[], media: one.media, src: new Map<string, string>() as ReadonlyMap<string, string>, step: one.step, session: one.session, build: one.ref, line: one.line });
const TILE_RULE_KITS = { cli: tileRuleKit(TILE_RULE_BUILDS.cli), "cli-plain": tileRuleKit(TILE_RULE_BUILDS["cli-plain"]), newsletter: tileRuleKit(TILE_RULE_BUILDS.newsletter), missing: tileRuleKit(TILE_RULE_BUILDS.missing) };

/** CS-04: the build page's kit and its comments, seeded into a cache of their own, so the windows read them without asking the server. `?as=builder` sees Edit. */
/** LP-06: a build before a group was made by hand: its links, and what the sessions' facts say of each other, taken out. */
function withoutLinks<B extends { making: Making; groups: SessionGroup[] }>(build: B): B {
  const { links: _links, ...making } = build.making as Making & { links?: unknown };
  const meta = Object.fromEntries(Object.entries(sessionsMetaOf(build.making)).map(([key, { parallelWith: _beside, ...entry }]) => [key, entry]));
  return { ...build, making: { ...making, sessions_meta: meta } as Making, groups: build.groups.map((group) => (group.extras?.parallelWith ? { ...group, extras: { ...group.extras, parallelWith: undefined } } : group)) };
}
/** LP-07: the same build with what its imports recorded, so the group they point to is proposed. */
function withProposed<T extends { making: unknown; groups: readonly SessionGroup[] }>(build: T): T {
  const making = beforeProposal(build.making as Making);
  const meta = sessionsMetaOf(making);
  return { ...build, making, groups: build.groups.map((group) => ({ ...group, extras: extrasOf(meta[groupKey(group)]) })) };
}
/** LP-09: the CLI build with a version 3 of the file its loop is set up in. */
function withNewer<T extends { tree: NodeTree[]; steps: Step[] }>(build: T): T {
  const tree = nestNodes(withNewerSettings(MAP_VISUALISER_BUILDS.cli.nodes as never) as never) as NodeTree[];
  return { ...build, tree, steps: buildSteps(tree) };
}
/** LP-12: `?tasks=120`, the CLI build with that many agents started by its Step 3. */
function withAgents<T extends { tree: NodeTree[]; steps: Step[]; making: unknown }>(build: T, n: number): T {
  const more = withTasks({ making: build.making, nodes: MAP_VISUALISER_BUILDS.cli.nodes as never }, n);
  const tree = nestNodes(more.nodes as never) as NodeTree[];
  return { ...build, making: more.making, tree, steps: buildSteps(tree) };
}
/** LP-06: what `&ask=` asks about, on the CLI build. */
function demoAsk(name: string | null, steps: readonly Step[], groups: readonly SessionGroup[]): LinkAsk | null {
  const at = (number: number) => steps.find((step) => step.number === String(number))?.id ?? "";
  if (name === "beside") return { kind: "beside", session: groups.find((group) => group.number === 4)?.key ?? "" };
  if (name === "repeats") return { kind: "repeats", steps: [15, 16, 17, 18].map(at) };
  return name === "started" ? { kind: "started", step: at(3) } : null;
}
/** LP-07: the proposal where the composer puts it: beside the steps when Details stands there, else behind one line above them. */
function ProposedShot({ build, making, children }: { build: LinkBuild; making: unknown; children: React.ReactNode }) {
  const phone = useIsPhone();
  const beside = useMinWidth(THREE_PANELS_FROM);
  const [open, setOpen] = useState(false);
  const pieces = useMemo(() => linkPiecesOf(build), [build]);
  const [proposal] = useMemo(() => linkProposalsOf({ making, build, pieces }), [making, build, pieces]);
  if (!proposal) return <>{children}</>;
  const panel = (headless: boolean) => <ProposalPanel proposal={proposal} build={build} pieces={pieces} phone={phone} headless={headless} onGroup={() => setOpen(false)} onNotNow={() => setOpen(false)} />;
  if (beside) {
    return (
      <div style={{ display: "flex", alignItems: "flex-start", gap: DETAILS_GAP }}>
        <div style={{ flex: "1 1 auto", minWidth: 0 }}>{children}</div>
        <div style={{ position: "sticky", top: DETAILS_GAP, width: DETAILS_MIN, flexShrink: 0, boxSizing: "border-box", padding: DETAILS_PAD }}>{panel(false)}</div>
      </div>
    );
  }
  return (
    <>
      <ProposalStrip proposal={proposal} onShow={() => setOpen(true)} />
      {children}
      <ModalShell open={open} onOpenChange={setOpen} title={proposalHeading(proposal)} testId="proposal-dialog">
        <div style={phone ? undefined : { overflowY: "auto", padding: 24 }}>{panel(true)}</div>
      </ModalShell>
    </>
  );
}
const DEMO_BUILD = "connected-bakery";
function demoRows(): BuildComment[] {
  return CONNECTED_COMMENTS.map((entry) => ({ id: entry.id, buildId: DEMO_BUILD, nodeId: entry.nodeId, parentId: null, authorId: entry.handle, author: { id: entry.handle, username: entry.handle, displayName: entry.handle, avatarUrl: null }, body: entry.body, isHidden: false, createdAt: entry.at, editedAt: null }));
}

function WindowKitDemo({ builder, children }: { builder: boolean; children: React.ReactNode }) {
  const client = useMemo(() => {
    const made = new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnMount: false } } });
    const rows = demoRows();
    made.setQueryData([COMMENTS_KEY, DEMO_BUILD], { pages: [{ rows, comments: nestComments(rows), nextAfter: null }], pageParams: [undefined] });
    /* CN-03: the reader watches Step 4 for suggestions only, so its menu's Watch has a level ticked. */
    made.setQueryData(["watches", "bakery-homepage"], [{ address: pieceAddress("bakery-homepage", { kind: "node", id: "b4" }), level: "suggestions" }]);
    return made;
  }, []);
  const kit = useMemo<StepWindowKit>(() => ({ buildId: DEMO_BUILD, builder, onComment: none, onSuggest: none, onEdit: builder ? none : undefined, onRebuild: none }), [builder]);
  return (
    <QueryClientProvider client={client}>
      <StepWindowKitProvider kit={kit}>{children}</StepWindowKitProvider>
    </QueryClientProvider>
  );
}

export default function ConnectedDemo(props: DesignPageProps) {
  const [params] = useSearchParams();
  return (
    <WindowKitDemo builder={params.get("as") === "builder"}>
      <ConnectedShots {...props} />
    </WindowKitDemo>
  );
}

function ConnectedShots(_: DesignPageProps) {
  const [params] = useSearchParams();
  const asked = params.get("shot") as ConnectedShot | null;
  const shot: ConnectedShot = asked && CONNECTED_SHOTS.includes(asked) ? asked : "list";
  const open = params.get("open");
  const width = params.get("w") ? Number(params.get("w")) : null;
  const theme = useDesignTheme();
  const phone = useIsPhone();

  const grouped = params.get("build") === "grouped";
  /* BP-00: \`&build=iht\`, the inheritance tax desk calculator the BP series films. */
  const iht = params.get("build") === "iht";
  /* TR-00: `&build=cli`, `&build=newsletter`, the tile rule's example builds. */
  const named = params.get("build");
  const rule = isTileRuleName(named) ? TILE_RULE_BUILDS[named] : null;
  /* LP-00: `&group=`, the step a group is about. */
  const askedGroup = params.get("group");
  const at = useMemo(() => loopGroupOf(named, askedGroup), [named, askedGroup]);
  const kit = useMemo(() => (isTileRuleName(named) ? { ...TILE_RULE_KITS[named], ...at } : iht ? BUILDS.iht : grouped ? BUILDS.grouped : BUILDS.bakery), [named, at, iht, grouped]);
  // SW-05a: \`&extra=sw05a\` adds a model-context repository not yet answered and a step started by an event.
  const extra = params.get("extra") === "sw05a";
  const bare = params.get("links") === "none";
  const newer = params.get("newer") !== null;
  const agents = Number(params.get("tasks")) || 0;
  const whole = useMemo(() => (rule ? (newer ? withNewer(rule.read) : agents > 0 ? withAgents(rule.read, agents) : rule.read) : iht ? ihtBuild.read : grouped ? groupedBuild(extra ? groupedSw05aTree() : undefined) : connectedBuild()), [rule, newer, agents, iht, grouped, extra]);
  const proposing = params.get("propose") !== null;
  const build = useMemo(() => (proposing ? withProposed(whole) : bare ? withoutLinks(whole) : whole), [proposing, bare, whole]);
  const { steps, groups, making, post } = build;
  const [ask, setAsk] = useState<LinkAsk | null>(() => demoAsk(params.get("ask"), steps, groups));
  const registry = useMemo<PartRegistry>(() => new Map(), []);
  const parts = useMemo(() => listPartsOf(making, groups, theme), [making, groups, theme]);
  const refs = useMemo(() => ({ lookup: refLookup(refGroups({ steps, groups, making })), onGo: none }), [steps, groups, making]);
  const posts = useMemo(() => splitThread(post), [post]);
  const tier = useWidthTier();
  /** CS-03: the post's links go to their piece as they do on the build page: the page scrolls to it, selects it and opens its window. */
  const [focus, setFocus] = useState<ReaderFocus | null>(null);
  const links = useReaderPostLinks({ tree: build.tree, making, enabled: true, onFocus: setFocus });
  /** CN-11: an address that names a step opens at it, as `BuildPage` opens. */
  useEffect(() => {
    const id = addressedStep() ?? at?.step;
    if (id) setFocus((current) => ({ id, n: (current?.n ?? 0) + 1 }));
  }, [at]);
  /** CS-03: the bakery's post as the build page reads it, for the post group. */
  const pageThread = useMemo<BuildThreadView>(
    () => ({
      posts,
      mediaById: kit.media,
      srcByPath: kit.src,
      published: null,
      build: { ...kit.build, rebuild_count: 0 },
      engagement: { counts: { likes: 0, comments: 0 }, liked: false, saved: false },
      refs: links ? { lookup: links.lookup, onGo: links.onGo } : refs,
      // PV-01: the viewer's Map follows the post's pictures, with the head line the page's steps draw.
      map: { head: buildCounts(readerSteps(build.tree, making, new Map())) || null },
    }),
    [posts, refs, links, kit, build.tree, making],
  );
  /** The bakery as the build page reads it: the steps, the sessions, the parts, the Result and the Map's data. */
  const pageView = useMemo<BuildStepsView>(() => {
    const reading = readerSteps(build.tree, making, new Map());
    const map = readerMap(build.tree, making, new Map());
    return {
      credit: { build: kit.build.title, by: "maya" },
      steps: reading,
      // SW-05: what each session built, and each session's Setup row.
      built: readerBuilt(build.tree, making, new Map()),
      // TR-05: the pieces inside each step, so a command's tile opens its window as it does on the build page.
      made: readerMade(build.tree, making, new Map()),
      ...(rule ? { tree: build.tree } : null),
      setup: Object.fromEntries(setupEntriesOf(build.tree)),
      // SW-05a Part 4: what a setup name opens.
      setupItems: setupItemViews(build.tree, sessionNumbersOf(build.tree, making)),
      results: readerResults(build.tree, new Map()),
      need: whatYouNeed(reading, build.tree, making, new Map()),
      counts: buildCounts(reading),
      map,
      groups: map.groups,
      making,
      mapAvailable: true,
      onCopy: async () => true,
      resolveMedia: () => undefined,
      otherBody: () => null,
      focus,
      ...(links ? { onBackToPost: links.onBackToPost, groups: links.groups } : null),
    };
  }, [build, making, focus, links, kit.build.title]);

  /* LP-05: the build its links are about, and the group whose window the list shot has open. */
  const [groupOpen, setGroupOpen] = useState<string | null>(null);
  const linkBuild = useMemo(() => ({ steps, groups, names: { ...branchNamesOf(groups), ...kit.names, ...Object.fromEntries(madeFileNamesOf(build.tree)) }, outputs: madeOutputs(build.tree, steps), built: [...[...builtBySession(build.tree, steps).values()].flat(), ...madePieces(build.tree, steps)], tree: build.tree, credit: { build: kit.build.title, by: "maya" } }), [steps, groups, kit.names, build.tree, kit.build.title]);

  /* CN-03: `&reach=1`, where Step 4 travelled, with the counts and the menu's items the build page gives. */
  const reaching = params.get("reach") === "1" && !grouped && !iht;
  /* `&reach=counts`: Step 4's counts only, today's row, for the fit check to set the merged row against. */
  const countsOnly = params.get("reach") === "counts" && !grouped && !iht;
  const rebuildsOpen = params.get("rebuilds");
  const reachValue = useMemo(() => (reaching ? connectedReach(build.tree, rebuildsOpen) : null), [reaching, build.tree, rebuildsOpen]);
  const reach = (children: React.ReactNode) =>
    reachValue ? (
      <PieceCountsProvider counts={REACH_COUNTS}>
        <StepReachProvider value={reachValue}>
          <PieceActionsProvider value={REACH_ACTIONS}>{children}</PieceActionsProvider>
        </StepReachProvider>
      </PieceCountsProvider>
    ) : countsOnly ? (
      <PieceCountsProvider counts={REACH_COUNTS}>{children}</PieceCountsProvider>
    ) : (
      children
    );

  const page = (children: React.ReactNode) => (
    <div data-testid="connected-shot" data-shot={shot} style={{ background: t.surface, minHeight: "100vh", padding: phone ? `16px ${PHONE_MARGIN}px` : "32px 24px", boxSizing: "border-box" }}>
      <div id="shot" style={{ width: width ?? (phone ? "100%" : 876), maxWidth: "100%", margin: "0 auto", boxSizing: "border-box" }}>
        {children}
      </div>
    </div>
  );

  if (shot === "page") {
    return reach(<ConnectedPage view={pageView} phone={phone} tier={tier} thread={pageThread} fold={params.get("post") === "fold"} line={kit.line} byline={bylineShot(params.get("links"))} />);
  }

  if (shot === "delta") return page(<Sw05aDeltaShot />);
  if (shot === "groups") return page(<GroupsShot phone={phone} />);
  if (shot === "groups-live") return page(<LiveGroupsShot phone={phone} />);
  /* The review stands in /compose/start's own margins: its pinned button reaches them on a phone. */
  if (shot === "imports" && params.get("import") === "review")
    return (
      <div data-testid="connected-shot" data-shot={shot} style={{ background: t.bg, minHeight: "100vh", padding: phone ? `16px ${PHONE_MARGIN}px 0` : "32px 24px", boxSizing: "border-box" }}>
        <div id="shot" style={{ width: phone ? "100%" : 720, maxWidth: "100%", margin: "0 auto" }}>
          <ImportsShot phone={phone} state="review" />
        </div>
      </div>
    );
  if (shot === "imports") return page(<ImportsShot phone={phone} state={params.get("import")} />);
  if (shot === "everywhere") return page(<EverywhereShot phone={phone} />);
  if (shot === "windows") return <WindowsShot which={params.get("window")} />;

  if (shot === "comments" && grouped) return page(<GroupedCommentsShot view={pageView} phone={phone} />);

  if (shot === "comments") {
    return page(<CommentsShot view={pageView} phone={phone} box={params.get("box")} builder={params.get("as") === "builder"} refs={params.get("refs") === "1"} arrive={params.get("arrive") === "1"} />);
  }

  /* CN-04: the embed on its own, as another site's frame draws it. */
  if (shot === "embed") return <EmbedShot />;

  if (shot === "home") return page(<HomeSitesShot as={params.get("as")} />);
  if (shot === "library") return page(<LibrarySitesShot />);
  if (shot === "pieces") return page(<PiecesShot place={params.get("place")} collapsed={params.get("collapsed") === "1"} phone={phone} />);

  if (shot === "use-this") {
    return page(<UseThisShot versions={params.get("versions") === "2" ? 2 : 3} merge={params.get("merge") !== "0"} phone={phone} source={params.get("from") === "source"} />);
  }

  if (shot === "menus") {
    return page(reach(<MenusShot view={pageView} phone={phone} open={params.get("open")} builder={params.get("as") === "builder"} />));
  }

  if (shot === "post" && params.get("view") === "openbuilds") {
    return page(<ConnectedPostShot builder={params.get("as") === "builder"} answered={params.get("answered") === "1"} refs={params.get("refs")} bare={params.get("bare") === "1"} changed={params.get("changed") === "1"} />);
  }

  if (shot === "post") {
    return page(
      <MediaViewerProvider>
        <PostRefsProvider value={refs}>
          <PostThread posts={posts} mediaById={kit.media} srcByPath={kit.src} mode="page" phone={phone} />
        </PostRefsProvider>
      </MediaViewerProvider>,
    );
  }

  if (shot === "list") {
    const props: BuildListProps = {
      phone,
      steps,
      groups,
      dividers: dividers(steps, groups, {}, {}),
      names: { ...kit.names, ...Object.fromEntries(madeFileNamesOf(build.tree)) },
      suggestions: [],
      intoResult: new Set<string>(),
      results: kit.results,
      // TR-02: what each step brought back, inside it.
      outputs: madeOutputs(build.tree, steps),
      // TR-09: what no recorded step brought back, at the end of its session, with the steps it can move into.
      makerUnknown: unplacedBySession(madePieces(build.tree, steps)),
      onPlaceInStep: none,
      // SW-05: Session 2's Setup row and the agent it built.
      built: Object.fromEntries(builtBySession(build.tree, steps)),
      setupEntries: Object.fromEntries([...setupEntriesOf(build.tree)].map(([key, entries]) => [key, entries.filter((entry) => !entry.context)])),
      // SW-05a: a model-context repository not yet answered waits under "Not sent with a step"; a drop on a step asks first.
      unsent: contextRepoSteps(build.tree).reduce<Record<string, Step[]>>((out, one) => (one.session ? { ...out, [one.session]: [...(out[one.session] ?? []), one] } : out), {}),
      onDropChoice: none,
      onSendUnplaced: none,
      onLeaveUnplaced: none,
      setupChoiceOf: (id: string) => {
        const one = steps.find((step) => step.id === id);
        const node = flatNodes(build.tree).find((each) => each.id === id);
        return one ? setupChoiceOf(one, node?.payload) : null;
      },
      canNest: () => true,
      onNest: no,
      selectedId: params.get("select") ?? kit.step,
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
      onGoTo: (to: string) => setGroupOpen(parseLinkTo(to) ? to : null),
      // LP-06: a session's menu, whose first row asks what ran beside it.
      ...(bare ? { sessionOps: { onTitle: none, onMove: none, onRemove: none, onMergeUp: none, onMoveToPart: none, onWithAbove: none } } : null),
    } as BuildListProps;
    return page(
      <PartRegistryProvider registry={registry}>
        <BuildLinksProvider making={making} build={linkBuild} edits={{ save: none, remove: none, ask: setAsk }}>
          <GroupLabelsProvider making={making}>
            {proposing ? <ProposedShot build={linkBuild} making={making}><BuildList {...props} /></ProposedShot> : <BuildList {...props} />}
            {/* LP-05: a group's window as the composer opens it. */}
            <PartWindow steps={steps} groups={groups} names={props.names} outputs={props.outputs} open={groupOpen} onClose={() => setGroupOpen(null)} onGo={(to) => setGroupOpen(parseLinkTo(to) ? to : null)} audience="maker" />
            <LinkMaking ask={ask} onSave={() => setAsk(null)} onClose={() => setAsk(null)} adds={{ file: none, setup: none }} />
            {params.get("bring") ? <AddManualStepDialog open onOpenChange={none} available onAdd={none} after={null} start="bring" bring={bringTogetherOptions({ steps, groups, tree: build.tree }, kit.step, { links: buildLinksOf(making) })} /> : null}
          </GroupLabelsProvider>
        </BuildLinksProvider>
      </PartRegistryProvider>,
    );
  }

  if (shot === "notepad") {
    if (grouped) return <Notepad open onClose={none} field="Response" title="Response" value={steps[0].reply ?? ""} context={`Prompt · ${steps[0].title ?? ""}`} />;
    return <Notepad open onClose={none} field="Response" title="What it built" value={CONNECTED_RESPONSE} context="Prompt · Build the homepage" />;
  }

  if (shot === "editor") {
    return <FullPromptWindow steps={steps} groups={groups} names={kit.names} outputs={madeOutputs(build.tree, steps)} openId={open ?? kit.step} mode="maker" onTitle={none} onReply={none} onExtras={none} onText={none} onClose={none} onNavigate={none} />;
  }

  if (shot === "prompt") {
    return reach(<BuildLinksProvider making={making} build={linkBuild}><FullPromptWindow steps={steps} groups={groups} names={kit.names} outputs={madeOutputs(build.tree, steps)} openId={open ?? kit.step} mode="reader" onClose={none} onNavigate={none} onGo={none} /></BuildLinksProvider>);
  }

  return (
    <PartRegistryProvider registry={registry}>
      <BuildLinksProvider making={making} build={linkBuild}>
        <PartWindow steps={steps} groups={groups} names={kit.names} open={open ?? `session:${groupKey(groups[kit.session])}`} onClose={none} onGo={none} audience="reader" />
      </BuildLinksProvider>
    </PartRegistryProvider>
  );
}

/** CN-03: Step 4's conversation, as the build page counts it, for `&reach=1`. */
const REACH_COUNTS = { node: { b4: { comments: 3, suggestions: 1 } }, session: {}, part: {} };
/** CN-03: the menu's items as the build page gives them to a signed-in reader, Discuss in a space and Watch among them. */
const REACH_ACTIONS: PieceActions = {
  build: { id: DEMO_BUILD, slug: "bakery-homepage", title: "Bakery homepage" },
  viewerIsBuilder: false,
  copy: none,
  comment: none,
  suggest: none,
  discuss: none,
  rebuild: none,
  watch: true,
  save: { isSaved: () => false, toggle: none },
  draft: () => ({ kind: "copy", snapshot: {} }) as never,
};

/** CS-05: the piece menu at each size, then in the places it appears: the List (tiles, session heads, part heads) and the map. `?open=step|session|part|build` draws that size's menu open. `&as=builder` sees Edit. */
const MENU_SIZES: readonly { size: WorkSize; piece: { id?: string; key?: string; name: string; keys?: readonly string[] } }[] = [
  { size: "build", piece: { name: "Bakery homepage" } },
  { size: "part", piece: { key: "a", name: "Part A", keys: ["s1"] } },
  { size: "session", piece: { key: "s1", name: "Session 1" } },
  { size: "step", piece: { id: "b4", name: "Step 4" } },
];

function MenusShot({ view, phone, open, builder }: { view: BuildStepsView; phone: boolean; open: string | null; builder: boolean }) {
  const actions = useMemo<PieceActions>(
    () => ({
      build: { id: DEMO_BUILD, slug: "bakery-homepage", title: "Bakery homepage" },
      viewerIsBuilder: builder,
      copy: none,
      comment: none,
      suggest: none,
      edit: builder ? none : undefined,
      rebuild: none,
      save: { isSaved: () => false, toggle: none },
      draft: () => ({ kind: "copy", snapshot: {} }),
    }),
    [builder],
  );
  return (
    <PieceActionsProvider value={actions}>
      <div data-testid="menus-sizes" style={{ display: "flex", flexWrap: "wrap", gap: 24, alignItems: "center", marginBottom: 24 }}>
        {MENU_SIZES.map(({ size, piece }) => (
          <div key={size} style={{ display: "flex", alignItems: "center", gap: 8, color: t.text, fontSize: 14 }}>
            <span>{size}</span>
            <PieceMenu size={size} piece={piece} phone={phone} defaultOpen={open === size} />
          </div>
        ))}
      </div>
      <StepsList view={view} phone={phone} announce={none} />
    </PieceActionsProvider>
  );
}

/**
 * CN-02: `?links=` draws the byline's links as `BuildPage` gives them (`bylineLinksOf`), after the line's `@maya` as the reference
 * has them: `top` a rebuild with rebuilds and posts of its own; `rebuild` the builder's rebuild whose source changed Step 4; `taken`
 * the same after Take it. Absent: no links, the page as it was (F5).
 */
function bylineShot(state: string | null): readonly BylineLink[] | null {
  const rebuilt = { slug: "bakery-homepage", relations: [], credit: { title: "Corner café", handle: "kofi" }, sourceSlug: "corner-cafe" };
  if (state === "top") return bylineLinksOf({ ...rebuilt, rebuildCount: 3, posts: [{ to: "/openbuilds/topics/t1" }, { to: "/openbuilds/topics/t0" }] });
  if (state === "rebuild") return bylineLinksOf({ ...rebuilt, sourceChanged: { steps: ["4"], to: "/compose/bakery?step=n4&source=n4&from=c4", source: "Corner café" } });
  if (state === "taken") return bylineLinksOf(rebuilt);
  return null;
}

/** CN-02: the title block's line with its links: in the line on desktop (`BuildView`'s byline row), its second line on a phone (`PhoneBuild`). */
function ShotLine({ line, links, phone }: { line: string; links: readonly BylineLink[] | null; phone: boolean }) {
  const type = { margin: 0, fontSize: 14, color: t.text2 } as const;
  if (!links) return <p style={type}>{line}</p>;
  if (phone)
    return (
      <div style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
        <p style={type}>{line}</p>
        <BylineLinks links={links} phone style={type} />
      </div>
    );
  return (
    <p style={{ ...type, display: "flex", minWidth: 0, whiteSpace: "nowrap" }}>
      <span style={{ flex: "none" }}>{line}</span>
      <BylineLinks links={links} phone={false} lead style={{ flex: "0 1 auto" }} />
    </p>
  );
}

/** CS-02: the build page's own layout, from `BuildView`: the title block, then the List with Details beside it from 1024 up. */
function ConnectedPage({ view, phone, tier, thread, fold, line, byline }: { view: BuildStepsView; phone: boolean; tier: "full" | "split" | "stacked"; thread: BuildThreadView; /** `?post=fold`: the post hidden, as the page draws it. */ fold: boolean; /** SW-00: the line under the title. */ line: string; /** CN-02: the byline with its links, or null. */ byline: readonly BylineLink[] | null }) {
  const side = !phone && tier !== "stacked";
  return (
    <div data-testid="connected-shot" data-shot="page" data-tier={phone ? "phone" : tier} style={{ background: t.surface, minHeight: "100vh", width: "100%", padding: phone ? `16px ${PHONE_MARGIN}px` : "24px", boxSizing: "border-box" }}>
      <ReaderSelectionProvider postHidden={fold}>
        <div style={{ display: "grid", gridTemplateColumns: side ? `minmax(0, 1fr) ${tier === "full" ? 340 : 300}px` : "minmax(0, 1fr)", gap: 16, alignItems: "start", maxWidth: 1232, margin: "0 auto" }}>
          <div style={{ background: t.surface, display: "flex", flexDirection: "column", gap: 24, minWidth: 0 }}>
            <header data-testid="page-title-block" style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <h1 style={{ margin: 0, fontSize: phone ? 24 : 32, lineHeight: 1.15, fontWeight: 600, color: t.text }}>{thread.build.title}</h1>
              <ShotLine line={line} links={byline} phone={phone} />
            </header>
            <div style={{ display: "flex", flexDirection: "column", gap: space[6], minWidth: 0 }}>
              <PostGroup thread={thread} phone={phone} />
              <StepsList view={view} phone={phone} announce={none} />
            </div>
          </div>
          {side ? (
            <aside aria-label="Details" style={{ background: t.surface, borderRadius: 12, padding: 20, minWidth: 0, position: "sticky", top: 24 }}>
              <ReaderDetails steps={view} />
            </aside>
          ) : null}
        </div>
      </ReaderSelectionProvider>
    </div>
  );
}

/** Every node of a tree, nested ones too. */
function flatNodes(tree: readonly NodeTree[]): NodeTree[] {
  return tree.flatMap((node) => [node, ...flatNodes(node.children ?? [])]);
}
