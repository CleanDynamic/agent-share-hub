/* UI-P29 — the Build page's view model: the shapes `BuildView` takes, and the
   pure functions that build them from what the data layer returns.

   NOTHING HERE FETCHES. `BuildPage` loads, these map, `BuildView` draws; the dev
   compare page builds the same shapes from the sample data. */

import type { StepViewerSource } from "@/components/build/stepViewer/stepViewerSource";
import { labelOf } from "@/lib/build/customEntry";
import type { SetupItemView } from "@/lib/build/setupWindow";
import type { ReactNode } from "react";
import type { ComposedLine, ReuseSource } from "@/lib/build/composedLine";

import type { PartViewerMode } from "@/components/brand/PartViewer";
import type { PlaqueBuild } from "@/components/brand/Plaque";
import type { TimelineEvent } from "@/components/brand/Timeline";
import { collectBreakages, spanLabel, type BreakageEntry } from "@/components/build/BreakageView";
import { asPayload, eventLead, payloadNumber, payloadText } from "@/components/build/eventDisplay";
import { creatorLabel } from "@/components/build/rebuildDisplay";
import { collectRunSequence, runSequenceText } from "@/components/build/RunView";
import { buildSteps, sessionGroups } from "@/lib/build/graph";
import { decorateRun, decoratedText, hasRuntimeFacts, type RunItemOut } from "@/lib/build/runSequence";
import { runtimeNeeds } from "@/lib/build/runtimeNeeds";
import type { ResolveMedia } from "@/components/build/MediaFigure";
import type { MediaSrcMap } from "@/components/gallery/cardMedia";
import type { RowEngagement } from "@/components/social/EngagementRow";
import type { Post } from "@/lib/build/thread";
import type { PostRefsValue } from "@/components/post/RefLinks";
import type { SessionGroup } from "@/lib/build/graph";
import {
  LAYER_ATTRIBUTION,
  collectGaps,
  type Build,
  type BuildEvent,
  type BuildLayer,
  type BuildNode,
  type ChangeLine,
  type EventKind,
  type GalleryMedia,
  type NodeTree,
  type NodeType,
  type RebuildSummary,
  gapProblem,
} from "@/lib/build";
import { mapOf, partLabelsOf, sessionOrderOf, sessionsCollapsedOf, sessionsMetaOf, storedWorkstreamsOf, type Making, type MakingSession } from "@/lib/build/making";
import type { PortableCost } from "@/lib/build/portable";
import type { BuiltPiece } from "@/lib/build/placement";
import type { MakeSource } from "@/components/build/make/MakeMenu";
import type { CopyCredit } from "@/lib/build/credit";
import type { NeedGroup, ReaderBuilt, ReaderMapData, ReaderResult, ReaderStep } from "@/lib/build/readerSteps";
import { setupEntriesOf, type SetupEntry } from "@/lib/build/placement";
import type { BylineLink } from "./bylineLinks";

/* ── the tabs ── */

/** BuildTabs' six keys, kept whole: Run and Understand stay two tabs. */
export type BuildTabKey = "anatomy" | "watch" | "run" | "understand" | "broke" | "rebuilds";

/**
 * The page's sections, in BuildTabs' order and with its labels
 * (src/components/build/BuildTabs.tsx). Rebuilds is listed only when there is a
 * rebuild to show, which is BuildTabs' own rule.
 */
export const BUILD_TABS: readonly { value: BuildTabKey; label: string }[] = [
  { value: "anatomy", label: "Steps" },
  { value: "watch", label: "Watch it get built" },
  { value: "run", label: "Use it yourself" },
  { value: "understand", label: "Understand it" },
  { value: "broke", label: "Where it broke" },
  { value: "rebuilds", label: "Rebuilds" },
];

export function buildTabs(hasRebuilds: boolean): { value: BuildTabKey; label: string }[] {
  return BUILD_TABS.filter((tab) => tab.value !== "rebuilds" || hasRebuilds);
}

/**
 * UI-P73 — the page's sections when the build page draws the steps (CONCEPT §6):
 * Steps, then Watch it get built, Understand it, Where it broke and Rebuilds, each only when its panel has something
 * to show (UX-03 follow-up P14), at most five. The keys stay as they are, so `anatomy` is
 * The build and every link that set `run` still lands somewhere (`landTab`).
 */
export function stepTabs(hasRebuilds: boolean, has: StepTabFacts = {}): { value: BuildTabKey; label: string }[] {
  return [
    { value: "anatomy", label: "Steps" },
    ...(has.events ? [{ value: "watch" as const, label: "Watch it get built" }] : []),
    ...(has.understand ? [{ value: "understand" as const, label: "Understand it" }] : []),
    ...(has.broke ? [{ value: "broke" as const, label: "Where it broke" }] : []),
    ...(hasRebuilds ? [{ value: "rebuilds" as const, label: "Rebuilds" }] : []),
  ];
}

/** UX-03 follow-up P14: what the page knows about each panel. A tab is drawn only when its panel has something to show. */
export interface StepTabFacts {
  /** At least one kept (not hidden) event: Watch it get built. */
  events?: boolean;
  /** An approved understand layer: Understand it. */
  understand?: boolean;
  /** At least one recorded failure, or an open gap a reader can solve: Where it broke. */
  broke?: boolean;
}

/** Where a tab lands: with the steps drawn, Run it yourself is The build. */
export function landTab(tab: BuildTabKey, stepsOn: boolean): BuildTabKey {
  return stepsOn && tab === "run" ? "anatomy" : tab;
}

/** The layer a tab presets the Run / Understand switch to, or null for the tabs that have none. */
export function tabLayer(tab: BuildTabKey): PartViewerMode | null {
  return tab === "run" || tab === "understand" ? tab : null;
}

/* ── the shapes the view takes ── */

export interface BuildCreditView {
  /** The frozen fork snapshot, when this build is a rebuild. */
  rebuiltFrom: { title: string; handle: string | null } | null;
  /** "@maya", or the maker's name when they have no handle; null when unknown. */
  madeBy: string | null;
}

export interface BuildHeroView {
  title: string;
  outcome: string;
  /** The build's shape, as its tag says it: "agent". */
  shape: string;
  /** MC-15: a connected tool composed it (`composed_line`). Absent or null: no line. */
  composed?: ComposedLine | null;
  /** MC-15: the posted builds work here was copied from (`created_via.reuse`). Absent or empty: no credit. */
  copiedFrom?: readonly ReuseSource[];
  /** The picture: the resolved cover as an `<img>`, else a `CoverFallback`. Fills the hero. */
  cover: ReactNode;
  /** UX-03 P2: the build has cover media. False: the hero is its title block only, with no picture area. Absent: it has one. */
  hasCover?: boolean;
  credit: BuildCreditView;
  /** "Δ swapped model: …", or null when there is nothing worked out to say. */
  delta: string | null;
  /** CS-09: a rebuild's note from its builder (what they changed and why). Absent or null: no line. */
  note?: string | null;
  /** The maker's thread, every post open (PT-08). Null or absent: today's hero, unchanged. */
  thread?: BuildThreadView | null;
  /** Who made it: the thread's author row. */
  maker?: BuildHeroMaker;
  /** builds.made_with and builds.models_used, for the marks in the author row. */
  madeWith?: readonly string[];
  modelsUsed?: readonly string[];
  /** CA-03 P8: one line that says what kind of build it is; `BuildView` works it out from the steps when absent. */
  summary?: string;
  /** CN-02 H2, H22: the byline's links after `@builder` (`bylineLinksOf`). Absent or empty: the byline as it was. */
  links?: readonly BylineLink[];
}

export interface BuildHeroMaker {
  name: string;
  handle: string | null;
  avatarUrl: string | null;
  userId: string;
  /** SV-16: handles of the people who made tiles or sessions besides the maker, most tiles first. Absent: none. */
  contributors?: readonly string[];
}

/** What the hero needs to draw the thread at the top of the build page. */
export interface BuildThreadView {
  posts: readonly Post[];
  mediaById: ReadonlyMap<string, GalleryMedia>;
  srcByPath: MediaSrcMap;
  /** The published date as the author row says it: "6 Oct". Null for a draft. */
  published: string | null;
  /** What the engagement row reads. */
  build: { id: string; slug: string; title: string; rebuild_count: number | null };
  engagement: RowEngagement;
  /** Absent on the reader's own build. */
  follow?: { following: boolean; busy: boolean; onToggle: () => void };
  /** CA-06 P3: what the post's links point at, and what clicking one does. Absent: the words are plain. */
  refs?: PostRefsValue;
  /** PV-01: the build page shows its Map (`mapAvailable`), so the Map follows the pictures in the viewer, with this head line ("8 sessions · …"). Absent: no Map. */
  map?: { head: string | null } | null;
  /** PV-03: the reader view the page's own Map is drawn from, for the viewer's Map item. Absent: the viewer's Map place stays empty. */
  mapView?: BuildStepsView;
  /** PV-04: the build's comments section as the page draws it, for the picture viewer's panel and, below 768, its sheet. Absent: the viewer has none. */
  comments?: (how: { sheet: boolean }) => ReactNode;
}

export interface BuildActionsView {
  /** BP-02: puts the build's own words on the clipboard (`buildWords`). Resolves true when it landed. */
  onCopy: () => Promise<boolean>;
  /** BP-02: the build for an AI, `<slug>.md` (`buildFile`). Download's first row. */
  onDownload: () => void;
  /** BP-02: the build file the import page reads (`.openbuilds.json`). Download's second row. */
  onDownloadImport: () => void;
  /** CA-04 P4: the build's session setup as a folder. Absent while the build has none. */
  /** SV-28 P8: with a harness, the setup in that harness's layout ("Rebuild in"). */
  onDownloadSetup?: (harness?: string) => void;
  onRebuild: () => void;
  /** BP-01: Save and Share, the pills' own, through `useSaveAndShare`. Absent where the page has no saved build to act on (a draft). */
  saveShare?: { build: { id: string; slug: string; title: string }; saved: boolean };
  /** BP-01: the family page. Absent when the build is not a rebuild and has none: there is no family, so no Lineage. */
  lineageTo?: string;
  /** CA-13 P9: "Compare with the original", for a rebuild whose source is still here. Absent: no such link. */
  compareTo?: string;
}

export interface ProofDetailView {
  label: string;
  value: string;
}

/** Synth 08: what the side panel holds besides the steps' needs. The reproduction column, its action and its run messages are gone. */
export interface BuildProofView {
  /** Made for · Made with · Setup · Monthly · First result · Needs, in that order. */
  details: readonly ProofDetailView[];
}

export interface PartRowView {
  id: string;
  /** From 1, in record order. */
  number: number;
  title: string;
  /** The part's category key — its dot, its chip. */
  category: string;
  /** A short meta in mono ("1,240 w", "18 rules"), or null. */
  meta: string | null;
  /** Left open (`collectGaps()`): dashed breakage edge. */
  gap: boolean;
}

export interface BuildAnatomyView {
  parts: readonly PartRowView[];
  /** How many parts are left open. */
  gaps: number;
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** The whole tree, for "Show the full anatomy". */
  full: ReactNode;
}

export interface BuildViewerView {
  tabs: readonly { value: BuildTabKey; label: string }[];
  tab: BuildTabKey;
  onTabChange: (tab: BuildTabKey) => void;
  mode: PartViewerMode;
  onModeChange: (mode: PartViewerMode) => void;
  /** The layer's line: LAYER_BLURB[mode]. */
  blurb: ReactNode;
  /** What the current tab shows for the selected part. */
  content: ReactNode;
  /** Copies the selected part's content. Resolves true when it landed. */
  onCopy: () => Promise<boolean>;
}

/**
 * UI-P73 — what the build page needs to draw the steps (`readerSteps.ts`). Absent,
 * the page is the one it always was; present, The build and What you need take
 * the place of the anatomy, the part viewer and the timeline.
 */
/** RE-13: the button and its choices, what they are part way through, and the step the viewer opens on when they make it here. */
export interface MakeOnPage {
  source: MakeSource;
  /** "You're on step 4", in place of the button. */
  now: string | null;
  /** Under the button on a phone, where What you need is far below. */
  line: string | null;
  /** Making it on the page: opens the viewer on this step each time `n` goes up. */
  open: { stepId: string; n: number } | null;
  /** The viewer has closed. */
  onClosed: () => void;
}

export interface BuildStepsView {
  /** AG-07: the build's tiles, for an agent's window. Absent: it says what its step says. */
  tree?: readonly NodeTree[];
  /** LP-10: the build and its builder, for the credit a group's Copy keeps. */
  credit?: CopyCredit | null;
  steps: readonly ReaderStep[];
  /** SV-28 P7: an agent's or team's setup prompt, assembled on the click (its module loads then); null when it has none. */
  setupPrompt?: (id: string) => Promise<string | null>;
  results: readonly ReaderResult[];
  need: readonly NeedGroup[];
  /** `buildCounts(steps)`. */
  counts: string;
  /** CA-17 P6: two or more sessions, and the maker has put the map on the build page (a build from before the map has it on). */
  mapAvailable: boolean;
  /** What the read-only Map draws besides the steps (UI-P74). */
  map: ReaderMapData;
  /** Puts a text on the clipboard. Resolves true when it landed. */
  onCopy: (text: string) => Promise<boolean>;
  resolveMedia: ResolveMedia;
  /** An "Other parts" row, opened as the page's own body for that part. */
  otherBody: (id: string) => ReactNode;
  /**
   * The part a `#node-` (or, CA-06, `#session-`) address named: a step to scroll to and ring, or a row in What you need.
   * `n` changes on every visit. CA-06 P3: a link in the post also opens the part's window (`open`, its `to`), and
   * `fromPost` has the window offer Back to the post.
   */
  focus: { id: string; n: number; open?: string; fromPost?: boolean; head?: "session" | "part"; key?: string } | null;
  /** CA-06 P3: Back to the post, from a window a link opened. */
  onBackToPost?: () => void;
  /** CA-06 P3: the build's sessions, for the session window. */
  groups?: readonly SessionGroup[];
  /** CA-17: `builds.making` as stored, for the parts, their labels and the map's settings. */
  making?: unknown;
  /** MV-02: output id to the id of the step that made it, files and code alike (`madeByOfNodes`). */
  madeBy?: Readonly<Record<string, string>>;
  /** SW-05 Part 3: what each session built, drawn below its steps, unnumbered. */
  built?: readonly ReaderBuilt[];
  /** AG-01: the agents each session changed. */
  changed?: readonly BuiltPiece[];
  /** TR-03 (Decision 1): every piece a step made, as a full step with its own number ("4.2"), drawn inside that step. */
  made?: readonly ReaderBuilt[];
  /** SW-05 Part 1: each session's Setup row, by the session's key. */
  setup?: Readonly<Record<string, readonly SetupEntry[]>>;
  /** SW-05a Part 4: each setup item's read-only window: its sections and "Session 2 setup" in its place line. */
  setupItems?: readonly SetupItemView[];
  /** RE-13: Make this with my AI, over What you need. Absent (a draft): not offered. */
  make?: MakeOnPage;
  /** ST-04: what the step viewer reads. Given, a press on a step opens the viewer; absent, its window. */
  viewer?: StepViewerSource;
}

/** builds.making is jsonb the maker can write: keep only what has the shape. */
export function asMaking(value: unknown): Making {
  const record = value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
  const sessions = Array.isArray(record.sessions)
    ? record.sessions.filter((entry): entry is MakingSession => Boolean(entry) && typeof entry === "object" && !Array.isArray(entry))
    : [];
  const excluded = Array.isArray(record.excluded_models) ? record.excluded_models.filter((entry): entry is string => typeof entry === "string") : [];
  const tools = record.session_tools && typeof record.session_tools === "object" && !Array.isArray(record.session_tools) ? Object.entries(record.session_tools) : [];
  const session_tools = Object.fromEntries(tools.filter((entry): entry is [string, string] => typeof entry[1] === "string" && entry[1].trim() !== ""));
  // CA-04 P1: the sessions made here, and what each session carries, read the same way.
  const sessions_meta = sessionsMetaOf(record);
  // CA-14 P1: the maker's order and the sessions they left folded, which a reader's build page follows.
  const session_order = sessionOrderOf(record);
  const sessions_collapsed = sessionsCollapsedOf(record);
  // CA-17: the parts, how they are labelled and the map's settings, read the same way.
  const workstreams = storedWorkstreamsOf(record);
  const map = mapOf(record);
  return {
    sessions,
    excluded_models: excluded,
    session_tools,
    ...(Object.keys(sessions_meta).length > 0 ? { sessions_meta } : null),
    ...(session_order.length > 0 ? { session_order } : null),
    ...(sessions_collapsed.length > 0 ? { sessions_collapsed } : null),
    ...(workstreams.length > 0 ? { workstreams } : null),
    ...(partLabelsOf(record) === "letters" ? { part_labels: "letters" as const } : null),
    ...(map ? { map } : null),
  };
}

export interface BuildTimelineView {
  /** The kept events, clocked from the first. */
  events: readonly TimelineEvent[];
  /** "26 minutes", or null when there is no span to report. */
  duration: string | null;
  onPlay: () => void;
}

/* ── numbers and words ── */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

/** "27 Sep", in UTC so a server and a browser agree. Null for a missing or unreadable date. */
export function shortDate(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const at = new Date(iso);
  if (Number.isNaN(at.getTime())) return null;
  return `${at.getUTCDate()} ${MONTHS[at.getUTCMonth()]}`;
}

const plural = (n: number, one: string, many: string) => `${n.toLocaleString("en-GB")} ${n === 1 ? one : many}`;

/** "41 ran it". */
export const ranIt = (count: number): string => `${count.toLocaleString("en-GB")} ran it`;

/** "8 parts · 1 left open", or "8 parts" when nothing is open. */
export function anatomySubtitle(parts: number, gaps: number): string {
  const head = plural(parts, "part", "parts");
  return gaps > 0 ? `${head} · ${gaps.toLocaleString("en-GB")} left open` : head;
}

/** "26 minutes · 5 events kept", or the count alone when there is no span. */
export function timelineSubtitle(duration: string | null, kept: number): string {
  const count = plural(kept, "event kept", "events kept");
  return duration ? `${duration} · ${count}` : count;
}

/**
 * An amount in its own currency: "£12", "$9.50". A currency that is not a code
 * the browser knows is written after the figure; none at all leaves the figure.
 * Null for no amount.
 */
export function formatMoney(amount: number | null | undefined, currency: string | null | undefined): string | null {
  if (typeof amount !== "number" || !Number.isFinite(amount)) return null;
  const digits = Number.isInteger(amount) ? 0 : 2;
  const code = (currency ?? "").trim().toUpperCase();
  if (/^[A-Z]{3}$/.test(code)) {
    try {
      return new Intl.NumberFormat("en-GB", {
        style: "currency",
        currency: code,
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
      }).format(amount);
    } catch {
      /* an unknown code: fall through to the figure and the code */
    }
  }
  const figure = amount.toLocaleString("en-GB", { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return code ? `${figure} ${code}` : figure;
}

/** One half of a `PortableCost`, formatted in its currency. */
export function formatCost(cost: PortableCost | null, which: "setup" | "monthly"): string | null {
  if (!cost) return null;
  return formatMoney(cost[which], cost.currency);
}

/** `time_to_first_result` (minutes) as "20 min", "2 h", "1.5 h". */
export function formatFirstResult(minutes: number | null | undefined): string | null {
  if (typeof minutes !== "number" || !Number.isFinite(minutes) || minutes < 0) return null;
  if (minutes < 60) return `${Math.round(minutes)} min`;
  const hours = Math.round((minutes / 60) * 10) / 10;
  return `${Number.isInteger(hours) ? hours : hours.toFixed(1)} h`;
}

/** What the wall label prints when a fact is missing. */
export const MISSING = "—";
/** Synth 16: an event with no time draws no time (the em dash was on screen). */
export const NO_TIME = "";

const listText = (values: readonly (string | null)[] | null | undefined): string | null => {
  const kept = (values ?? []).map((value) => (value ?? "").trim()).filter(Boolean);
  return kept.length > 0 ? kept.join(", ") : null;
};

/* ── the tree ── */

/** Every placed node, depth first: the order the record reads in, and the order the parts are numbered. */
export function partsInOrder(tree: readonly NodeTree[]): NodeTree[] {
  const out: NodeTree[] = [];
  const walk = (nodes: readonly NodeTree[]) => {
    for (const node of nodes) {
      out.push(node);
      if (node.children?.length) walk(node.children);
    }
  };
  walk(tree);
  return out;
}

/** The prerequisite type's key in the registry (node_types). */
export const PREREQUISITE_TYPE = "prerequisite";

/** What someone needs before they start: the prerequisite parts' titles, joined. Gaps are not needs met. */
export function needsLine(tree: readonly NodeTree[]): string | null {
  const titles = partsInOrder(tree)
    .filter((node) => node.type === PREREQUISITE_TYPE && !node.is_gap)
    .map((node) => (node.title ?? "").trim())
    .filter(Boolean);
  return titles.length > 0 ? titles.join(" + ") : null;
}

const asRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};

const wordCount = (text: string): number => (text.trim() ? text.trim().split(/\s+/).length : 0);

/** "Rules" → "rule" for one, "rules" for more. */
function noun(label: string, count: number): string {
  const word = label.trim().toLowerCase();
  if (count !== 1) return word;
  return word.endsWith("s") && !word.endsWith("ss") ? word.slice(0, -1) : word;
}

/**
 * The few words a part's row carries after its title, read off its payload:
 *
 *   a list it declares, counted   "18 rules", "3 tools"
 *   else its prose, in words      "1,240 w"
 *   else what kind of part it is  "screenshot"
 *
 * Null when the part has none of these. It never guesses a figure the payload
 * does not hold.
 */
export function partMeta(
  node: Pick<BuildNode, "payload" | "type">,
  nodeType?: Pick<NodeType, "schema" | "label"> | null,
): string | null {
  const payload = asRecord(node.payload);
  const fields = nodeType?.schema?.fields ?? [];

  for (const field of fields) {
    if (field.type !== "list") continue;
    const value = payload[field.key];
    if (Array.isArray(value) && value.length > 0) return `${value.length.toLocaleString("en-GB")} ${noun(field.label, value.length)}`;
  }

  const words = fields
    .filter((field) => field.type === "text")
    .reduce((sum, field) => {
      const value = payload[field.key];
      return sum + (typeof value === "string" ? wordCount(value) : 0);
    }, 0);
  if (words > 0) return `${words.toLocaleString("en-GB")} w`;

  const kind = (nodeType?.label ?? "").trim().toLowerCase();
  return kind || null;
}


/* ── the proof panel ── */

/** The header columns the details read. */
export interface DetailSource {
  made_for: string[] | null;
  made_with: string[] | null;
  cost_setup: number | null;
  cost_monthly: number | null;
  currency: string | null;
  time_to_first_result: number | null;
}

/** The cost as the portable file states it: present when either half is. */
export function portableCost(build: Pick<DetailSource, "cost_setup" | "cost_monthly" | "currency">): PortableCost | null {
  if (build.cost_setup === null && build.cost_monthly === null) return null;
  return { setup: build.cost_setup, monthly: build.cost_monthly, currency: build.currency };
}

/** The six facts, in the wall label's order. UX-03 P2: a fact the record does not state is left out, so no row reads as a dash. */
export function proofDetails(build: DetailSource, tree: readonly NodeTree[]): ProofDetailView[] {
  const cost = portableCost(build);
  const rows: ProofDetailView[] = [
    { label: "Made for", value: listText(build.made_for) ?? MISSING },
    { label: "Made with", value: listText(build.made_with) ?? MISSING },
    { label: "Setup", value: formatCost(cost, "setup") ?? MISSING },
    { label: "Monthly", value: formatCost(cost, "monthly") ?? MISSING },
    { label: "First result", value: formatFirstResult(build.time_to_first_result) ?? MISSING },
    { label: "Needs", value: needsLine(tree) ?? MISSING },
  ];
  return rows.filter((row) => row.value !== MISSING);
}

/* ── the credit ── */

/** "@maya" from a username, else the display name, else null. */
export function makerLabel(maker: { username: string | null; displayName: string | null } | null | undefined): string | null {
  const handle = (maker?.username ?? "").trim();
  if (handle) return `@${handle}`;
  const name = (maker?.displayName ?? "").trim();
  return name || null;
}

/** The longest a Δ line's first change may run before it is clipped. */
const DELTA_MAX = 56;

/**
 * The Δ line from `serialiseChangeSet()`'s lines: the first change, and how many
 * more there are. Null when nothing was worked out, or nothing differs.
 */
export function deltaLine(lines: readonly ChangeLine[] | null | undefined): string | null {
  if (!lines || lines.length === 0) return null;
  const first = lines[0].text.replace(/\s+/g, " ").trim();
  const clipped = first.length > DELTA_MAX ? `${first.slice(0, DELTA_MAX - 1).trimEnd()}…` : first;
  const lead = clipped.charAt(0).toLowerCase() + clipped.slice(1);
  const rest = lines.length - 1;
  return rest > 0 ? `Δ ${lead}, and ${rest} more` : `Δ ${lead}`;
}

/* ── the timeline ── */

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * How far into the build an event happened: "04:12" under a hundred minutes,
 * "3h 05" under two days, then "day 3".
 */
export function clockLabel(ms: number): string {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  if (seconds < 100 * 60) return `${pad(Math.floor(seconds / 60))}:${pad(seconds % 60)}`;
  if (seconds < 48 * 3600) return `${Math.floor(seconds / 3600)}h ${pad(Math.floor((seconds % 3600) / 60))}`;
  return `day ${Math.floor(seconds / 86_400) + 1}`;
}

/** How long the whole build took: "26 minutes", "3 hours", "4 days". */
export function durationLabel(ms: number): string {
  const minutes = Math.floor(Math.max(0, ms) / 60_000);
  if (minutes < 1) return "under a minute";
  if (minutes < 100) return plural(minutes, "minute", "minutes");
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return plural(hours, "hour", "hours");
  return plural(Math.floor(hours / 24), "day", "days");
}

const KINDS: ReadonlySet<string> = new Set<EventKind>(["prompt", "milestone", "breakage", "deploy", "note"]);

const time = (iso: string | null | undefined): number | null => {
  if (!iso) return null;
  const at = Date.parse(iso);
  return Number.isFinite(at) ? at : null;
};

/** The one line an event says: its lead (the replay's), else its phase, else its kind. */
export function eventText(event: BuildEvent): string {
  const lead = eventLead(event)?.text;
  if (lead) return lead.replace(/\s+/g, " ").trim();
  const phase = (event.phase_title ?? "").trim();
  if (phase) return phase;
  return event.kind.charAt(0).toUpperCase() + event.kind.slice(1);
}

/**
 * The timeline from the visible events: the KEPT ones, in ordinal order, each
 * clocked from the first visible event. The duration spans every visible event,
 * because how long a build took does not depend on which steps were kept.
 */
export function timelineFrom(events: readonly BuildEvent[]): { events: TimelineEvent[]; duration: string | null } {
  const ordered = [...events].filter((event) => event.visibility !== "hidden").sort((a, b) => a.ordinal - b.ordinal);
  const times = ordered.map((event) => time(event.occurred_at)).filter((at): at is number => at !== null);
  const start = times.length > 0 ? Math.min(...times) : null;
  const end = times.length > 0 ? Math.max(...times) : null;

  const kept = ordered
    .filter((event) => event.visibility === "kept" && KINDS.has(event.kind))
    .map((event): TimelineEvent => {
      const at = time(event.occurred_at);
      return {
        kind: event.kind as EventKind,
        at: at !== null && start !== null ? clockLabel(at - start) : NO_TIME,
        text: eventText(event),
      };
    });

  return { events: kept, duration: start !== null && end !== null && end > start ? durationLabel(end - start) : null };
}

/* ══ UI-P30 — the tab bodies and the sections under the first screen ══════════

   Each tab's body takes one of the shapes below. The page maps the record into
   them with the functions under each shape; the dev compare page builds the same
   shapes from the sample data. Every body is drawn inside the part viewer. */

/** The tabs whose body is a reading of the selected part: the viewer keeps its switch, Copy and blurb for these. */
export function tabReadsPart(tab: BuildTabKey): boolean {
  return tab === "anatomy" || tab === "run" || tab === "understand";
}

/** A card on a wall: drawn by the page (a real `GalleryCard`) or by the fixture (a `BuildCard`). */
export interface CardView {
  key: string;
  render: (variant: "desktop" | "phone") => ReactNode;
  /** UX-09 P2: a rebuild attached to a reply: the topic's author (no @) and the reply's address. */
  madeInReply?: { handle: string; to: string };
  /** Prompt 22: what a phone's rebuild Card says: the name, where it goes and its facts ("@kit · 9 steps"). */
  summary?: { title: string; to: string; meta: string };
}

/* ── Watch it get built ── */

/** One step the replay can stand on. */
export interface ReplayEventView {
  id: string;
  ordinal: number;
  kind: EventKind;
  /** How far into the build, from the first visible step: "04:12". */
  at: string;
  /** Prompt 22: when the step happened, as the phone's event line says it: "19 Oct, 14:02". Absent when no time was kept. */
  when?: string;
  /** The step's one line (`eventText`). */
  text: string;
  /** The phase run it sits in: a stable key and, when the creator named it, a title. */
  phaseKey: string;
  phaseTitle: string | null;
}

/** A step somebody rebuilt from: a dot over the scrubber at that step. */
export interface ReplayMarkerView {
  /** Index into the replay's events. */
  index: number;
  /** "@sam rebuilt from here", or "3 people rebuilt from here". */
  label: string;
  rebuilds: readonly { id: string; label: string }[];
}

export interface ReplayView {
  events: readonly ReplayEventView[];
  markers: readonly ReplayMarkerView[];
  /** Jump to this ordinal when it changes (a breakage's "watch it"). */
  focusOrdinal: number | null;
  /** What existed at this index: the part the latest producing step made, drawn. Null before anything was made. */
  produced: (index: number) => { ordinal: number; node: ReactNode } | null;
  /** Rebuild from this step. Absent, the control is not drawn. */
  onFork?: (ordinal: number) => void;
  forkPending?: boolean;
  onOpenRebuild?: (id: string) => void;
}

/**
 * The visible steps in ordinal order, each clocked from the first and placed in
 * its phase run. Hidden steps are the creator's own workings and are not part
 * of the record a reader replays, whoever is reading.
 */
export function replayEvents(events: readonly BuildEvent[]): ReplayEventView[] {
  const ordered = [...events].filter((event) => event.visibility !== "hidden").sort((a, b) => a.ordinal - b.ordinal);
  const times = ordered.map((event) => time(event.occurred_at)).filter((at): at is number => at !== null);
  const start = times.length > 0 ? Math.min(...times) : null;

  /* Contiguous runs of one phase integer, titled by the first title in the run. */
  const runs: { key: string; title: string | null; from: number; to: number }[] = [];
  ordered.forEach((event, index) => {
    const last = runs[runs.length - 1];
    if (last && ordered[last.from].phase === event.phase) {
      last.to = index;
      if (!last.title && (event.phase_title ?? "").trim()) last.title = (event.phase_title ?? "").trim();
      return;
    }
    runs.push({ key: `${event.phase ?? "none"}-${event.id}`, title: (event.phase_title ?? "").trim() || null, from: index, to: index });
  });

  return ordered.map((event, index) => {
    const run = runs.find((candidate) => index >= candidate.from && index <= candidate.to);
    const at = time(event.occurred_at);
    return {
      id: event.id,
      ordinal: event.ordinal,
      kind: (KINDS.has(event.kind) ? event.kind : "note") as EventKind,
      at: at !== null && start !== null ? clockLabel(at - start) : NO_TIME,
      ...(event.occurred_at && shortDate(event.occurred_at) ? { when: `${shortDate(event.occurred_at)}, ${new Date(event.occurred_at).toISOString().slice(11, 16)}` } : null),
      text: eventText(event),
      phaseKey: run?.key ?? "none",
      phaseTitle: run?.title ?? null,
    };
  });
}

/** "@sam rebuilt from here", or "3 people rebuilt from here" (the replay's own words). */
function markerWords(rebuilds: readonly RebuildSummary[]): string {
  if (rebuilds.length === 1) return `${creatorLabel(rebuilds[0])} rebuilt from here`;
  return `${rebuilds.length.toLocaleString("en-GB")} people rebuilt from here`;
}

/**
 * The steps somebody rebuilt from, as dots over the scrubber. A rebuild of the
 * whole build names no step and gets no dot; one naming a step the reader cannot
 * see (hidden, or since deleted) lands nowhere, which is the honest answer.
 */
export function replayMarkers(events: readonly ReplayEventView[], rebuilds: readonly RebuildSummary[]): ReplayMarkerView[] {
  const indexById = new Map(events.map((event, index) => [event.id, index]));
  const buckets = new Map<number, RebuildSummary[]>();
  for (const rebuild of rebuilds) {
    if (!rebuild.forked_from_event_id) continue;
    const index = indexById.get(rebuild.forked_from_event_id);
    if (index === undefined) continue;
    buckets.set(index, [...(buckets.get(index) ?? []), rebuild]);
  }
  return [...buckets.entries()]
    .sort(([a], [b]) => a - b)
    .map(([index, here]) => ({
      index,
      label: markerWords(here),
      rebuilds: here.map((rebuild) => ({ id: rebuild.id, label: `${creatorLabel(rebuild)} rebuilt from here` })),
    }));
}

/** "4 rebuilds started from 2 steps in this sequence". */
export function divergenceSummary(markers: readonly ReplayMarkerView[]): string {
  const total = markers.reduce((sum, marker) => sum + marker.rebuilds.length, 0);
  const steps = markers.length === 1 ? "a step" : `${markers.length.toLocaleString("en-GB")} steps`;
  return `${plural(total, "rebuild", "rebuilds")} started from ${steps} in this sequence`;
}

/* ── Run it yourself, and Understand it ── */

export interface RunStepView {
  id: string;
  title: string;
  /** The part's kind, as the registry names it: "Prompt". */
  kind: string;
  /** What "Copy" puts on the clipboard, or null when the step carries nothing to copy. */
  copyText: string | null;
  /** CA-13 P13: "4" or, under a branch, "4a". Absent: the step is numbered by its place, as it always was. */
  number?: string;
  /** CA-13 P13: a line before the step: "If team is billing:", "Then, in every case:". */
  heading?: string;
  /** CA-13 P13: what this code sets up: the decisions and agents it holds. */
  setsUp?: string[];
  /** CA-13 P13: the original's time and cost, only when the maker shows costs. Never copied. */
  quiet?: string[];
}

export interface RunPrerequisiteView {
  id: string;
  title: string;
  requirement: string | null;
}

export interface LayerStepView {
  n: number;
  title: string;
  body: string;
  /** The part this step names, when it still resolves. */
  part: { id: string; title: string } | null;
  /** Prompt 22: the named part's kind in words ("Prompt", "System prompt"), for the phone's card. Absent when no part resolves. */
  kind?: string;
}

/** A generated layer as the page reads it: whose words, then the steps. */
export interface LayerStepsView {
  attribution: string;
  steps: readonly LayerStepView[];
}

export interface RunBodyView {
  steps: readonly RunStepView[];
  prerequisites: readonly RunPrerequisiteView[];
  /** The whole sequence as plain text: "Copy all steps". */
  allText: string;
  /** The approved run layer, offered beside the sequence as "In words". */
  words: LayerStepsView | null;
}

/** An approved layer's steps, each naming its part when the part is still in the record. */
export function layerSteps(layer: Pick<BuildLayer, "content">, resolveNode: (id: string) => BuildNode | undefined): LayerStepsView {
  return {
    attribution: LAYER_ATTRIBUTION,
    steps: (layer.content?.steps ?? []).map((step) => {
      const node = step.node_ref ? resolveNode(step.node_ref) : undefined;
      return {
        n: step.n,
        title: (step.title ?? "").trim(),
        body: (step.body ?? "").trim(),
        part: node ? { id: node.id, title: (node.title ?? "").trim() } : null,
        ...(node ? { kind: node.type.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()) } : null),
      };
    }),
  };
}

/**
 * The sequence a reader follows, read the way RunView reads it — the registry's
 * copyable parts as steps, the prerequisites as a checklist, no notes — with
 * the run layer, when one is approved, offered as "In words".
 */
export function runBody(
  build: Build,
  tree: NodeTree[],
  nodeTypes: readonly NodeType[],
  runLayer: Pick<BuildLayer, "content"> | null,
  resolveNode: (id: string) => BuildNode | undefined,
): RunBodyView {
  const typesByKey = new Map(nodeTypes.map((type) => [type.key, type]));
  const { steps, prerequisites } = collectRunSequence(tree, typesByKey);
  const base: RunStepView[] = steps.map((step) => ({
    id: step.node.id,
    title: (step.node.title ?? "").trim() || "Untitled step",
    kind: step.nodeType?.label ?? step.node.type,
    copyText: step.copyText,
  }));
  const prereqs: RunPrerequisiteView[] = prerequisites.map((item) => ({
    id: item.node.id,
    title: (item.node.title ?? "").trim() || "Untitled",
    requirement: item.requirement,
  }));

  /* CA-13 P13, P14: a build with decisions, branches, helpers or an answer shape reads its steps as the maker's code first, with
     branches numbered 4a, 4b; and What you need adds the accounts, keys and installs. Any other build is returned as it always was. */
  const graph = buildSteps(tree);
  const making = asMaking(build.making);
  const groups = sessionGroups(graph, making.sessions, making.session_tools ?? {}, sessionsMetaOf(build.making), sessionOrderOf(build.making), storedWorkstreamsOf(build.making));
  const needs = runtimeNeeds(graph, groups, [...setupEntriesOf(tree).values()].flat().filter((entry) => entry.repo).map((entry) => entry.name)).map((need, index): RunPrerequisiteView => ({ id: `need:${index}`, title: need.title, requirement: need.steps.length ? `step${need.steps.length === 1 ? "" : "s"} ${need.steps.join(", ")}` : null }));
  if (!hasRuntimeFacts(graph) && needs.length === 0) {
    return { steps: base, prerequisites: prereqs, allText: runSequenceText(build, prerequisites, steps), words: runLayer ? layerSteps(runLayer, resolveNode) : null };
  }
  const names: Record<string, string> = {};
  for (const node of tree) {
    const service = node.type === "integration" ? labelOf((node.payload as { service?: unknown } | null)?.service) : null;
    if (service) names[node.id] = service;
  }
  const decorated = hasRuntimeFacts(graph)
    ? decorateRun(base, graph, groups, names)
    : base.map((item, index): RunItemOut => ({ ...item, number: String(index + 1) }));
  const allPrereqs = [...prereqs, ...needs];
  return {
    steps: decorated.map((item) => ({ ...item })),
    prerequisites: allPrereqs,
    allText: decoratedText(build.title, allPrereqs, decorated),
    words: runLayer ? layerSteps(runLayer, resolveNode) : null,
  };
}

/* ── Where it broke ── */

export interface BreakageRowView {
  key: string;
  /** The part's name, or "Breakage at step 11" for one recorded only in the sequence. */
  name: string;
  /** What happened: the symptom, else the step's own line. */
  happened: string | null;
  /** The fix, when one was written down. */
  fix: string | null;
  /** "step 11", "steps 6–9", or null when no step was recorded. */
  span: string | null;
  /** The ordinal the replay opens at. */
  start: number | null;
  /** "6 attempts", when they were counted. */
  attempts: string | null;
}

export interface OpenGapView {
  /** The gap part's id. */
  id: string;
  title: string;
  /** What is missing, in the creator's words. */
  problem: string | null;
  /** UX-09 P1: the still-open topic about this gap, when there is one: Reply opens its reply box. */
  topicId: string | null;
}

export interface BreakageBodyView {
  rows: readonly BreakageRowView[];
  gaps: readonly OpenGapView[];
  onOpenReplay?: (ordinal: number) => void;
  /** UX-09 P1: Reply on a gap with a still-open topic: that topic's id. */
  onReply?: (topicId: string) => void;
  /** UX-09 P1: Start a topic on a breakage row. */
  onStartTopic?: (row: BreakageRowView) => void;
}

/** One breakage as a row: the written-up part's symptom and resolution, else the step's own line. */
export function breakageRow(entry: BreakageEntry, span: string | null): BreakageRowView {
  const payload = entry.node ? asPayload(entry.node.payload) : asPayload(entry.event?.payload);
  const attempts = payloadNumber(payload, "attempts");
  const lead = entry.event ? eventLead(entry.event)?.text ?? null : null;
  return {
    key: entry.key,
    name: (entry.title ?? "").trim() || "Untitled breakage",
    happened: payloadText(payload, "symptom") ?? (entry.node ? null : lead),
    fix: payloadText(payload, "resolution"),
    span,
    start: entry.start,
    attempts: typeof attempts === "number" && attempts > 0 ? plural(attempts, "attempt", "attempts") : null,
  };
}

/** Every recorded breakage, merged and in event order (collectBreakages), as rows. */
export function breakageRows(tree: NodeTree[], events: BuildEvent[], nodeTypes: NodeType[]): BreakageRowView[] {
  return collectBreakages(tree, events, nodeTypes).map((entry) => breakageRow(entry, spanLabel(entry)));
}

/** What a part left open says is missing, in the maker's words: the `gap_problem` key, else the part type's own `problem` field. */
function gapStatement(node: BuildNode): string {
  const flagged = gapProblem(node.payload).trim();
  if (flagged) return flagged;
  const payload = node.payload && typeof node.payload === "object" && !Array.isArray(node.payload) ? (node.payload as Record<string, unknown>) : {};
  const typed = payload.problem;
  return typeof typed === "string" ? typed.trim() : "";
}

/**
 * Every gap still open, in record order. A gap with no topic is still a hole worth naming.
 * UX-09 P1: `topicByNode` is the still-open topic about each gap (its id), when
 * there is one.
 */
export function openGaps(tree: readonly NodeTree[], topicByNode: ReadonlyMap<string, string> = new Map()): OpenGapView[] {
  return collectGaps(tree).map((node) => {
    return {
      id: node.id,
      title: (node.title ?? "").trim() || "Untitled part",
      problem: gapStatement(node) || null,
      topicId: topicByNode.get(node.id) ?? null,
    };
  });
}

/* ── Result ── */

/**
 * The date a piece of evidence carries: when the run was made (`run_at`), else
 * the step it was recorded at, else when the part was placed. "29 Sep".
 */
export function evidenceDate(node: Pick<BuildNode, "payload" | "event_id" | "created_at">, events: readonly BuildEvent[]): string | null {
  const ranAt = payloadText(node.payload, "run_at");
  if (ranAt && shortDate(ranAt)) return shortDate(ranAt);
  const linked = node.event_id ? events.find((event) => event.id === node.event_id) : undefined;
  return shortDate(linked?.occurred_at) ?? shortDate(node.created_at);
}

/* ── Rebuilds ── */

export interface RebuildsBodyView {
  cards: readonly CardView[];
  /** The cards are still being read. */
  loading: boolean;
  /** The family tree: `/b2/:slug/lineage`. */
  /** BP-01: Save and Share, the pills' own, through `useSaveAndShare`. Absent where the page has no saved build to act on (a draft). */
  saveShare?: { build: { id: string; slug: string; title: string }; saved: boolean };
  /** BP-01: the family page. Absent when the build is not a rebuild and has none: there is no family, so no Lineage. */
  lineageTo?: string;
  /** CA-13 P9: "Compare with …" for each rebuild of this build. Absent or empty: none. */
  compareLinks?: readonly { to: string; label: string }[];
}

/* ── Under the first screen ── */

/** One row of where next, as a panel of cards. */
export interface WhereNextRowView {
  key: string;
  heading: string;
  cards: readonly CardView[];
}
