/* UI-P93 — the Build panel's List in the refined look, as `design/reference/refined/{dusk,noon}/composer-list.html`
   draws it.

   UI-P99: THIS WAS THE REFINED FORK. The current view it forked is deleted and this took its name; what follows was written when both existed, so "the current look" below means the look that has been retired. `BuildList` stays the current look; this takes its props (imported, not copied) and draws the
   same steps in the same order with the same accessible names, menus, keys and intentions: the hint, each step under
   its session's head, the result, then the field that adds a prompt.

   THE LOOK. A session's head is the tool's real mark at 20, the name 13/500, the meta 12 `--label` and a hairline
   filling the rest. A prompt is a module (padding 16, radius 8; the selection is the selected recipe): the number in
   a 24 control tile, the title 14/500 (`--text2` when it is the default), a ghost 26 `more`; the text 13.5/22 clamped
   to two lines and indented 36; then, indented 36, "Uses" with its 22-high reference chips, a suggestion as a dashed
   28-high chip with Accept (a 20-high control) and Dismiss (text), and on the right Show full prompt and the words.
   An agent is a module with "Agent ·" and its model's mark at 14, its run rule as a tag, and inside, on a
   `--hairline-module` edge, its instructions as a tile and "Add a prompt to this agent" dashed and text only. The
   add field is a module: a two-row well, the tool and model menu buttons and the boxed 28 `up`.

   CA-03 P3: how a step ran is one quiet line under it, led by a 7px `--label` dot ("On a schedule · Weekdays 07:30");
   "When I asked" is the normal case and shows nothing.

   CA-03 P4, AG-08: where a team says who led, that agent's row is "Lead agent", and under a lead that comes first the
   others sit under "Handed work to", each "Agent · {name}". With no lead said, every row is "Agent · {name}".

   CA-03 P6: what an agent remembers is one quiet line under it, led by a 7px `--label` dot: "Remembers {memory}".

   CA-03 P7: an agent that can use a tool reading content it doesn't control has the warning module under it. */

import { countsOfSteps } from "@/lib/build/stepAndOutputCounts";
import * as Menu from "@radix-ui/react-dropdown-menu";
import * as Popover from "@radix-ui/react-popover";
import { Link as JoinIcon, Unlink as SplitIcon } from "lucide-react";
import {
  Fragment,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent,
  type KeyboardEvent,
  type MutableRefObject,
  type ReactNode,
  type Ref,
  type RefObject,
  useLayoutEffect,
type MouseEvent as ReactMouseEvent } from "react";

import { Button } from "@/components/brand/Button";
import { useResolvedTheme } from "@/contexts/ThemeContext";
import type { ThemeKey } from "@/lib/theme/resolve";
import { edgeTarget, EDGES_COPY, mentionableOutputs, outputUseOf, pieceOf, stepEdgesOf, usersOf, type EdgeContext } from "@/lib/build/stepEdges";
import { OutputProse } from "@/components/build/OutputProse";
import { fileInk } from "./canvasRecipes";
import { StepInputs, StepInputsContext } from "./StepInputs";
import { FoldedTurns, LinkGroupTile, OpenGroup, RunFold, ShowTasks, StartedTile, useFold } from "./LinkGroupTiles";
import { foldedIn, foldedTurns, LINK_GROUP_COPY, type BesideGroup, type DelegatedGroup, type LinkGroup, type LoopGroup, type StartedGroup } from "@/lib/build/linkGroups";
import { drawBranches } from "@/components/build/BranchRows";
import { manyTasks } from "@/lib/build/groupTasks";
import { useDefinesMark, useLinksHeld } from "@/components/build/DefinedLinks";
import { LinkLines } from "@/components/build/LinkLines";
import { ShapeChip } from "@/components/build/RuntimeChips";
import { CostStrip, TileCostLines } from "@/components/build/CostLines";
import { callsOf } from "@/lib/build/decisionCopy";
import { definesOf } from "@/lib/build/agentCode";
import { DATASET_USE_LABEL, datasetSampleShown } from "@/lib/build/sourceTiles";
import { DatasetTileBody, FileTileBody, ManualTileBody, OpenOnGitHub, ReplyBlock, RepoTileBody, ResultTileBody, SystemPromptTileBody, TILE_COPY, TileFooter, DecisionTileBody, RetrievalTileBody, ToolTileBody, triggerLine } from "@/components/build/tileBodies";
import { VISUALLY_HIDDEN } from "@/components/brand/VisuallyHidden";
import { SUMMARY_COPY } from "@/lib/build/summaryTurn";
import { childBadge } from "@/lib/build/mapStart";
import { ASKS_FOR_LABEL, originLine } from "@/lib/build/promptOrigin";
import { useAnnounce } from "./BuildAnnouncer";
import { UnsentContext, useUnsentBox } from "./useUnsentPrompts";
import { PREVIEW, WHOLE, wholeIf } from "@/lib/theme/truncate";
import { ShowAll, TileFullScope, useTileFull } from "./stepFull";
import { DatasetSample } from "./datasetParts";
import { LongLines, STEP_READING_COPY, useStepReading } from "./stepReading";
import { SessionTiles, WINDOW_FROM, WindowedTile } from "./largeBuild";
import { saidByStep, saidBySession, SAID_SINCE } from "@/lib/build/saidSources";
import { repeats, SaidAboveProvider, saidProps, useSaidAbove, type SaidAbove } from "@/lib/build/saidAbove";
import { FOUND_RING, FindHit, FindProvider, NO_FIND, type FindView } from "@/components/build/FindHit";
import { useItemRing, useRovingList } from "./buildFocus";
import { CodeLines } from "@/components/code/CodeLines";
import { CodeMonoLine, CodePartLine } from "./CodePartLine";
import { bothRefs, usePartRef } from "@/components/build/partNav";
import { REF_COPY } from "@/components/post/RefLinks";
import { ColourButton } from "@/components/brand/ColourButton";
import { MemberLabel } from "./groupLabels";
import { REF_KIND, refKindOf } from "@/lib/build/postRefs";
import { attachmentNumberOf, cameBackOf, groupCountIds, insideLabelOf, parentNumberOf, placeNameOf, STEP_GROUP_COPY, type GroupOutput } from "@/lib/build/stepGroups";
import { WORKFLOW_COPY, WORKFLOW_TILE_NODES, type WorkflowFacts } from "@/lib/build/workflowFacts";
import { COMMAND_COPY, commandRunsOf, commandSampleOf, RUN_OPEN_MAX, type CommandFacts } from "@/lib/build/commandFacts";
import { planSampleOf } from "@/lib/build/textFacts";
import { PIECE_MENU_COPY } from "@/components/build/pieceMenuModel";
import { borderFor, outlineFor } from "@/lib/theme/partColour";
import { SELECT_RING } from "@/lib/theme/refinedControl";
import { refTo } from "@/lib/build/thread";
import { Glyph } from "@/components/brand/Glyph";
import { Pill } from "@/components/brand/Pill";
import type { SessionGroup, Step } from "@/lib/build/graph";
import { liveLinkOf } from "@/lib/build/liveResult";
import { footerFactsOf, resultTypeLine } from "@/lib/build/tileLines";
import { CARD_LAYOUT_COPY, cardLayoutOf, fullBodyOf, promptCardOf } from "@/lib/build/cardLayout";
import { usePieceCount } from "@/components/social/pieceCounts";
import { ShareWhatYouGot, useCanShare } from "@/components/build/justCopied";
import { FILLED_COPY, filledIn } from "@/lib/build/filledIn";
import { StepCountRow, StepRebuildsPanel, useCountRowParts, useStepReach, useStepReachValue } from "@/components/build/StepReach";
import { countRowWords } from "@/lib/build/stepReach";
import { HelpRequestLine, useHelpRequest } from "@/components/build/HelpRequestLine";
import { checkHistoryLine, checkStatus, isUntitled, KIND_NAME, kindNameOf, plainPreview, resultHolds, resultOpenWord, resultTitleSaysIt, sentWithLabel, stepLabel, stepRunsLabel, stepTitle, TOOL_TYPE, untitledName, untitledWords, withSentWith } from "@/lib/build/graph";
import { ChangedText } from "@/components/build/ChangedText";
import { copyTogether } from "@/lib/build/copyTogether";
import { ATTACHMENT_SIZE, AttachmentItem } from "@/components/build/AttachmentStrip";
import { ATTACHMENT_COPY } from "@/lib/build/attachments";
import { toast } from "sonner";
import { downloadPromptWithFiles } from "@/lib/build/promptDownload";
import { codeInPrompt, SENT_WITH_COPY, type CodeSuggestion } from "@/lib/build/sentWithSuggest";
import { readsOutsideContent } from "@/lib/build/outsideContent";
import { nextModelAfterToolChange } from "@/lib/tools/modelRules";
import { runsAsAgent, toolFor, toolName } from "@/lib/tools/registry";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { CONTROL, hoverFill } from "@/lib/theme/refinedControl";
import { t } from "@/lib/theme/tokens";
import { MarkPill } from "@/components/compose/rebuildMark";
import { treatmentWords } from "@/components/compose/rebuildTreatment";
import type { NodeTreatment } from "@/hooks/useRebuildDiff";
import { DM_MONO, textStep } from "@/lib/theme/type";

import {
  TEAM_COPY,
  madeLine,
  stepModel,
  suggestionKey,
  type ListResult,
  isClamped,
  type ListSuggestion,
} from "./buildListModel";
import { TextButton } from "./composeControls";
import { SessionFactsLine } from "./SessionFactsLine";
import { CODE_COPY, lineCount, looksLikeCode } from "./codeModel";
import { getMediaById, signedMediaUrl } from "@/lib/build/media";
import { OutsideWarning } from "./OutsideWarning";
import { MODEL_CLEARED_MS, MODEL_PICKER_COPY, ModelPicker } from "./ModelPicker";
import { DotLine, Quiet, ToolMark } from "./refinedPieces";
import { leadOf, teamHarnessOf } from "@/lib/build/teamLinks";
import { TeamSentences, sentencesOfStep } from "@/components/build/TeamSentences";
import { AgentRules, GateLine, JobLine, MentionText, TeamHead, TeamLinesContext, WaitsLine, mentionTeam } from "@/components/build/teamLines";
import { MobileIcon } from "@/components/brand/MobileIcon";
import { KIND_ICON } from "./phone/phoneEditorModel";
import type { MapTilePart } from "@/lib/build/mapLayout";
import { settingsRowsOf } from "@/lib/build/mapInside";
import type { Attachment } from "@/lib/build/attachments";
import { RouteBuildContext, RouteLine, SubagentBody, SubagentEyebrow } from "./RouteLine";
import { StepNumber } from "./StepNumber";
import { toolsUsedIn } from "@/lib/build/route";
import { ConnectionMark, BOX_ROWS, BoxRow, FOOT_LINK, KeyText, LIST_BOX, TEXT_LINK_BOX, textLinkBox, MarkedName, listRow, RUN, SmallCodeWell, TILE_EYEBROW, TILE_HEAD, TILE_INDENT, TILE_TEXT, TILE_TITLE, TileOptions, drawsGroup, groupCounts, tileStyle as tileCard } from "./tileRecipes";

/** CA-15b: a tile's body and foot sit 34 in, under its title. */
/* Prompt 23: a tile's lines stand under its title at TILE_INDENT on a computer; on a phone the title row stands above them and
   they start at the tile's own edge. */
const TileIndentContext = createContext<number>(TILE_INDENT);
const useTileIndent = (): number => useContext(TileIndentContext);

/**
 * MS-05 (README Decision 14): the List's tile is the map's tile. On the map (`variant: "map"`) a card leaves out what only
 * the List has: the drag handle, the List's menu (the map passes its own, or none), the colour button, the footer link,
 * Uses chips and nest buttons. Its badge shows the map's numbering, and its parts are only those in `show` (the text part
 * when absent). The List never sets this, so it draws exactly as before.
 */
export interface TileVariant {
  variant: "list" | "map";
  show?: readonly MapTilePart[];
  /** The number badge's text, from the map's numbering. Absent: the step's own number. */
  badge?: string;
  /** The map's ··· menu. Absent on the map: none. */
  menu?: ReactNode;
  /** MS-10: the tile's indent level in its box. Indented, its title is one step smaller (on the same line height). */
  level?: number;
  /**
   * LC-07 (LC-03's Maps, R4): the tile is an output a later step takes in. Its title is in the output's colour and "Used in …" sits
   * at the right of its kind line, so it never makes the tile taller. The map draws the 2px left edge (`StepTile`).
   */
  output?: { ink: string; usedIn: string; order: number };
  /** LC-07: room kept at the right of the kind line for what the map draws over the tile's top right corner (a chevron). */
  headRoom?: number;
}
export const TileVariantContext = createContext<TileVariant>({ variant: "list" });
/** CS-02: the List is the build page's, read only. Set by `BuildList` from `reader`. */
const ReaderContext = createContext<{ reader: boolean; copy?: (id: string) => void }>({ reader: false });
const useReader = () => useContext(ReaderContext);
/** A reader's menu is the piece menu (CS-05): the same items as on every piece. The List's own Copy answers for a step. */
function ReaderMenu({ step, noun, phone, inStep }: { step: Step; noun: string; phone: boolean; inStep?: { number: string; onOpen: () => void } }) {
  const { copy } = useReader();
  const own = useMemo(() => (copy ? { copy: (_size: WorkSize, piece: PieceRef) => (piece.id ? copy(piece.id) : undefined) } : {}), [copy]);
  return (
    <PieceActionsProvider value={own}>
      <PieceMenu size="step" piece={{ id: step.id, name: menuName(step) }} phone={phone} inStep={inStep} />
    </PieceActionsProvider>
  );
}
const useTileVariant = (): TileVariant => useContext(TileVariantContext);
/**
 * RP-03: a step's tile inside a repost card: this many lines of its words, and neither what it took in, what was sent with it, its reply
 * nor its foot (one line under the tile says what it held). 0, the List's own: everything.
 */
export const BriefTileContext = createContext(0);
const useBrief = (): number => useContext(BriefTileContext);
/** RP-05: the List as a page to read (a copy opened): its steps 16 apart, with no slot for a grip. */
export const ReadingListContext = createContext(false);
const briefLines = (lines: number): CSSProperties => ({ display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: lines, overflow: "hidden", whiteSpace: "normal", textOverflow: "clip" });
const useOnMap = (): boolean => useTileVariant().variant === "map";
/**
 * Whether a part of the tile is drawn: always on the List. On the map, `text` is the tile's body as the List draws it (a
 * prompt's text, a code tile's lines, a check's criteria and status, any other tile's body) and `files` its attachments.
 */
function useShows(...parts: MapTilePart[]): boolean {
  const variant = useTileVariant();
  if (variant.variant === "list") return true;
  const shown = variant.show ?? ["text"];
  return parts.some((part) => shown.includes(part));
}
/** MS-10: a tile's title, one step smaller on the map when the tile is indented. */
function useTitleStyle(): CSSProperties {
  const { variant, level } = useTileVariant();
  return variant === "map" && level ? { ...TILE_TITLE, fontSize: textStep.meta } : TILE_TITLE;
}
/**
 * LC-04 (Decision 5): whether the session head above already says this step's title: the session holds this one step and has the
 * same title. Only a top-level step; an item inside it ("4.1") has its own name.
 */
function useTitleSaid(step: Step): boolean {
  const said = useSaidAbove();
  return !step.number.includes(".") && step.title !== null && repeats(said, { kind: "stepTitle", title: step.title });
}
/** LC-04 (Decision 4): how a menu names its step: "Step 4", and an untitled prompt `Step 4 · "Write three reply…"`. */
const menuName = (step: Step): string => (isUntitled(step) ? untitledName(step) : stepLabel(step.number));
/** MS-10: a prompt's attachments the map shows: Files are the documents, Picture the pictures. The List shows them all. */
function useShownAttachments(step: Step): Attachment[] {
  const files = useShows("files");
  const pictures = useShows("picture");
  return (step.attachments ?? []).filter((each) => (each.kind === "picture" ? pictures : files));
}
/**
 * MS-10 (README Decision 14): a tile's Settings part on the map, as rows inside the card: the label at the left, the value
 * in mono at the right, in the List's `LIST_BOX` and `listRow`. Never on the List, which has its Details for them.
 */
function MapSettingsRows({ step }: { step: Step }) {
  const INDENT = useTileIndent();
  const onMap = useOnMap();
  const shown = useShows("settings");
  const rows = onMap && shown ? settingsRowsOf(step) : [];
  if (!rows.length) return null;
  return (
    <div style={{ paddingLeft: INDENT, minWidth: 0 }}>
      <ul data-testid="map-tile-settings" style={LIST_BOX}>
        {rows.map((row, at) => (
          <li key={row.label} style={listRow(at === 0)}>
            <span style={{ ...text(textStep.meta, 400, t.text2), flexShrink: 0 }}>{row.label}</span>
            <span style={{ fontFamily: DM_MONO, fontSize: textStep.meta, lineHeight: "19px", color: t.text, minWidth: 0, ...ellipsis }}>{row.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
import { AddPartRow, AddSessionRow, type AddSessionRowProps } from "./AddSessionRow";
import { WORKSTREAM_BODY, WORKSTREAM_FRAME, WORKSTREAM_GROUP } from "./workstreamRecipes";
import { FramePieces } from "./framePieces";
import { WORKSTREAM_HEAD_COPY, WorkstreamHead, type WorkstreamHeadView, type WorkstreamOps } from "./WorkstreamHead";
import { ToolPicker } from "./ToolPicker";
import { SortablePiece, SortablePieces } from "./sortablePieces";
import { canMovePiece, PIECE_ORDER_COPY, pieceRowOf } from "@/lib/build/pieceOrder";
import { DragHandle, NestList, NoNest, TAKES, useComposeDnd, useComposeDndHost, useNestTile, useTileNear } from "./listNest";
import { EmptyPlace, SkeletonLayer } from "./skeleton";
import { useBuildSorting, viewOf, type Commit, type DropAsk, type IncomingAdd } from "./useBuildSorting";
import { DropMenu } from "./DropMenu";
import { DROP_MENU_COPY, dropChoicesOf, type DropChoice, type SetupChoice } from "@/lib/build/dropChoices";
import { fileDropPlace, type DropBox, type FilePlace } from "@/lib/build/fileDrop";
import { holdsFolder, readDrop } from "./dropFolders";
import { SLIDE_ATTR } from "./flip";
import { listRuns, type Run } from "./buildRuns";
import { useBuildDirector } from "./buildDirector";
import { foldShut, useFoldMotion } from "./foldMotion";
import { outlineOnce } from "./buildMotion";
import { scrollToShow } from "./pageScroll";
import { FADE_AFTER_MS, FOLD } from "@/lib/build/buildMotion";
import { ListMotionContext, MotionBoundary, NO_SLIDE, useListMotion, type SlideOptions } from "./listMotion";
import { prefersReducedMotion } from "@/lib/theme/motion";
import { ArrivingBlock, useArrival, type Arriving } from "./arrival";
import { SESSION_HEAD_COPY, SessionHead, SetupRow, headName, type SessionOps } from "./SessionHead";
import { PICKER_JOBS } from "./toolPickerModel";
import {
  bareButton,
  ellipsis,
  menuItem,
  menuSurface,
  moduleStyle,
  text,
  tileStyle,
  tnum,
  wellField,
} from "./refinedStyles";
import { NO_APP, REPEAT_COPY, repeatedTiles, type SourceSession } from "./sourcesModel";
import { MenuContent, MenuSubContent } from "./ComposeMenu";
import { LINK_MAKING_COPY } from "./linkMakingCopy";
import { MENU_RULE, MenuRow } from "./MenuRow";
import { MAKER_UNKNOWN_COPY, UnplacedFiles } from "./UnplacedFiles";
import { PieceMenu } from "@/components/build/PieceMenu";
import type { BuiltPiece, SetupEntry } from "@/lib/build/placement";
import { BuiltPieces } from "./BuiltPieces";
import { PieceActionsProvider, type PieceRef } from "@/components/build/pieceActions";
import type { WorkSize } from "@/lib/openbuilds/types";
import { MENU_COPY, REASONS, moveReason } from "@/lib/build/componentMenus";
import { canMove as canMoveIn, locate, moveBy, moveModelOf, spotOf, type MoveModel, type MoveNames } from "@/lib/build/moveRules";
import { shortcutLabel } from "@/lib/build/shortcuts";
import { COUNT, BUTTON_PAD, BUTTON_PAD_SMALL_TEXT } from "./modalRecipes";
import { RemoveRow } from "./removePieces";
import { useBuildActionsContext } from "./useBuildActions";
import { useBuildSelectionContext } from "./useBuildSelection";
import { size, space } from "@/lib/theme/space";
import { r } from "@/lib/theme/radius";

/** CA-10: how long the add field is ringed after Add › Prompt reaches it. */
export const ADD_FLASH_MS = 1200;

export const LIST_COPY = {
  /** RT-06: in a prompt's and a subagent's menu. */
  addSubagent: "Add a subagent",
  /** UX-02 P5: the phone's one line; a computer has none (double-click is not a command, every tile shows its controls). */
  hintPhone: "Tap a step to see its details",
  /** CS-02: on the build page a tap opens the step. */
  hintPhoneReader: "Tap a step to read it",
  /** UX-02 P5: a tile's visible ways to open and to change it, in place of the double-click. */
  edit: "Edit…",
  /** Product names keep their case: "Open GitHub repository". */
  open: (noun: string) => `Open ${/^GitHub/.test(noun) ? noun : noun.charAt(0).toLowerCase() + noun.slice(1)}`,
  /** F15: the composer's field says what it does; the agent's field the same, for its agent. */
  placeholder: "Add a prompt to this session",
  placeholderAgent: "Add a prompt",
  /** F15: the composer's one button, in words; Enter still adds. */
  add: "Add",
  /** CA-15 P10: the one link in a prompt tile's footer. */
  openPrompt: "Open prompt",
  /** CA-03 P6. */
  remembers: (memory: string) => `Remembers ${memory}`,
  /** CA-05 P9. */
  tidies: (how: string) => `Tidies its notes: ${how}`,
} as const;

export interface BuildListProps {
  phone: boolean;
  /** RT-08: the build's sessions, which a step's route line and a session head's tools are read against. Absent: neither is drawn. */
  groups?: readonly SessionGroup[];
  /**
   * CS-02 (README Decision 1): the build page's List. Read only: no maker controls (drag handles, rename, colour buttons,
   * Add rows, the prompt box, suggestions to Accept or Dismiss), a tile's ··· holds Copy only, and Enter, like a double
   * click, opens the step's window (`onOpenPrompt` for a prompt, `onEditTile` for any other tile).
   */
  reader?: boolean;
  /** CS-13b: drawn inside a piece (`PieceView`): no hint line above, and a single part still has its head. */
  piece?: boolean;
  /** CS-13b: the piece's own control, drawn in its head: the part's, else the first session's. */
  pieceHead?: ReactNode;
  /** Reader, 768 to 1023 wide and phones: no Details beside the List, so a click or tap opens the step's window at once. */
  openOnClick?: boolean;
  /** Reader: the outside tools an agent can use, by step id, as the build's own record says (the List's `names` hold no tool nodes there). */
  outside?: (id: string) => readonly string[] | undefined;
  /** Reader: Copy in a tile's ··· menu, by step id. */
  onCopyStep?: (id: string) => void;
  steps: readonly Step[];
  /** CA-13 P8: the build's sessions, for the totals and for which figures readers see. Absent: no totals strip. */
  costGroups?: readonly SessionGroup[];
  /** The divider that goes before a step, keyed by its number. */
  dividers: ReadonlyMap<string, SourceSession>;
  /** CA-12 P3: sessions that hold no tile yet (Session 1 of a new post), each drawn as its head, after the others. */
  emptySessions?: readonly SourceSession[];
  /** CA-12 P3: "Pick an app" on the head of a session made here that has none. The tool is an id or a typed name; null clears it. */
  onPickApp?: (sessionKey: string, tool: string | null) => void;
  /** File and tool names, by node id, for the input chips. */
  names: Readonly<Record<string, string>>;
  suggestions: readonly ListSuggestion[];
  /** Step ids that go into the result. */
  intoResult: ReadonlySet<string>;
  results: readonly ListResult[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** UI-P67's full prompt window. Absent: nothing opens and "Read all" is disabled. */
  onOpenPrompt?: (id: string) => void;
  /** CS-16: reader mode: a session's name opens the session's window. */
  onOpenSession?: (key: string) => void;
  /** LP-01: a link inside the list to another step or session of the build, as a link's `to`: it opens, comes into view and is marked. Absent: plain words. */
  onGoTo?: (to: string) => void;
  /** CA-18: a double click on any other tile opens its own window, to change it. Absent: nothing opens. A phone has no double click. */
  onEditTile?: (id: string) => void;
  /** Synth 09: a tile's titled text box was pressed: open that box in the notepad over the tile's window. */
  onOpenBox?: (id: string, field: string) => void;
  onRename: (id: string, title: string) => void;
  onMove: (id: string, direction: -1 | 1) => Promise<unknown> | void;
  onRemove: (id: string) => void;
  /** TR-10 Part 2b: a piece dragged to another place among the pieces of its step. Absent: no grips. */
  onDropPiece?: (id: string, to: number) => void;
  /** TR-10 Part 4: the steps added since the page was opened, marked "Added". */
  added?: ReadonlySet<string>;
  onAccept: (suggestion: ListSuggestion) => void;
  onDismiss: (suggestion: ListSuggestion) => void;
  /** Resolves true once the prompt is saved, so the field can clear. */
  onAddPrompt: (input: { text: string; tool: string | null; model: string | null }) => Promise<boolean>;
  /** CA-02 P4: "Add as an agent" opens the agent dialog. Resolves true once the agent is saved, so the field can clear. */
  onAddAsAgent?: (input: AddAsAgentInput) => Promise<boolean>;
  /** CA-02 P7: "Keep it as code" opens the code dialog with the field's text. Resolves true once the code is saved, so the field can clear. */
  onKeepAsCode?: (text: string) => Promise<boolean>;
  /** The tools the build already uses, first in the tool picker. */
  inBuild?: readonly string[];
  /**
   * CA-10 (CA-09 F2): the add field itself, so Add › Prompt can focus it inside the tap that chose it (a counter read
   * by an effect focused it a render later, and the closing menu took it back).
   */
  addPromptRef?: Ref<HTMLTextAreaElement>;
  /** Changes each time the add field is reached from Add › Prompt: it is ringed for `ADD_FLASH_MS`. */
  addPromptFlash?: number;
  /**
   * CA-10: Add › Result is writing (on a new post, making the draft first): a tile stands in at the end of the list,
   * where the new one lands, saying so, at once. (A session is added from its own row, which says "Adding…".)
   */
  pendingAdd?: PendingAdd | null;
  /** CA-10: the tile just added, ringed once as the build page rings a `#node-` step. */
  ringedId?: string | null;
  /** UI-P69: "Add a prompt to this agent". Resolves true once it is saved. */
  onAddAgentPrompt: (agentId: string, text: string) => Promise<boolean>;
  /** UI-P69: "Add an agent to this team". */
  onAddAgentTo: (teamId: string) => void;
  /** AG-08: a team's sentence pressed: its window opens on how they worked together. Absent, the sentences are plain. */
  onEditTogether?: (teamId: string) => void;
  /** SV-18: "Add from Library" inside an agent (its prompts) or a team (its agents). Absent: the row is not shown. */
  onAddFromLibrary?: (parentId: string) => void;
  /** TF-06: "Attach a file" opens the file picker for this prompt. Absent: the item is not shown. */
  onAttach?: (id: string) => void;
  /** TF-06: files dropped on a prompt's card. Only with a fine pointer; absent: a card takes no drop. */
  onDropOnStep?: (id: string, files: File[]) => void;
  /** UX-02 P3: a row of Sources dropped on the List (a session to add, a file as a File tile or inside a step). Resolves true once written. */
  onAddFromSources?: (add: IncomingAdd) => Promise<boolean>;
  /** UX-02 P1: files dropped anywhere else on the List: at the place under the pointer (a session's head or a gap), or null for the end of the current session. Only with a fine pointer. */
  onDropFiles?: (files: File[], paths: string[] | undefined, place: FilePlace | null) => void;
  fine?: boolean;
  /** TF-08: "Add file name" selects the prompt and opens the Makes field in Details. Absent: the item is not shown. */
  onNameMade?: (id: string) => void;
  /** TF-08: the names of the files each step makes, by step id. */
  madeNames?: Readonly<Record<string, readonly string[]>>;
  /** SW-02 P3: "Send separately" in a step's menu: every tile sent with it becomes a step of its own again. Absent: no row. */
  onSendSeparately?: (id: string) => void;
  /** RT-06: "Add a subagent" in a prompt's and a subagent's menu. Absent: no row. */
  onAddSubagent?: (id: string) => void;
  /** SW-02 P2: the files each step made, by step id, numbered in its group, drawn under it after what was sent with it. */
  outputs?: Readonly<Record<string, readonly GroupOutput[]>>;
  /** SW-05 Part 3: what each session built, by the session's key, drawn below its last step as "Made in this session". */
  built?: Readonly<Record<string, readonly BuiltPiece[]>>;
  /** SW-05 Part 1: each session's Setup row (its setup items, and repositories placed as setup by their Usage), by the session's key. */
  setupEntries?: Readonly<Record<string, readonly SetupEntry[]>>;
  /** SW-05a answer 1: each session's repositories Provided as model context, unnumbered, that wait under "Not sent with a step". */
  unsent?: Readonly<Record<string, readonly Step[]>>;
  /** SW-05 Part 1: a name in a Setup row opens that item. Absent: the names are not buttons. */
  onOpenSetupItem?: (sessionKey: string, entry: SetupEntry) => void;
  /** CA-12 P4: "+ Add a session", the full-width row under the last session. Absent: no row. */
  addSession?: Omit<AddSessionRowProps, "phone">;
  /** CA-14 P3: the sessions that are folded to their head, by key. Any session can be. */
  collapsed?: ReadonlySet<string>;
  /** LP-05: the loops whose middle turns are shown, by the link's id. Absent: the List keeps its own, for as long as it is drawn. */
  loops?: { open: ReadonlySet<string>; onToggle: (id: string, open: boolean) => void };
  /** CA-14 P3: folding or opening a session. Resolves once it is kept. */
  onToggleCollapsed?: (sessionKey: string, collapsed: boolean) => void;
  /** CA-27 P1: Find in build: the words and the match for the List to draw, the sessions and parts it holds open, and the maker taking one over. */
  find?: { view: FindView; forced: ReadonlySet<string>; release: (key: string) => void };
  /** CA-14 P2: what the maker can do to a session's head. Absent: heads show no maker controls. */
  sessionOps?: SessionOps;
  /** CA-14 P4: a session's head dropped on another's. */
  onDropSession?: (key: string, over: string) => Promise<unknown> | void;
  /** CA-17 P2: the build's parts (two or more). */
  parts?: ListParts;
  /** CA-17 P2: a session's head dropped on a part's head. */
  onDropOnWorkstream?: (sessionKey: string, workstreamKey: string) => Promise<unknown> | void;
  /** CA-17 P2: a part's head dropped on another's. */
  onDropWorkstream?: (workstreamKey: string, over: string) => Promise<unknown> | void;
  /** CA-17 P2: "Add a part", the row under "Add a session". Resolves once the part is made. Absent: no row. */
  onAddPart?: () => void;
  /** SV-07 P3: a part is being written: "Add a part" is disabled until it lands. */
  addingPart?: boolean;
  /** CA-14 P5: the "+ Add tile" row at the end of a session, drawn by the page (it holds the Add items). */
  addToSession?: (sessionKey: string) => ReactNode;
  /** CA-14 P5: the session whose prompt box is open. An empty draft has Session 1's open without it. */
  promptIn?: string | null;
  /** CA-14 P4: a polite line for a screen reader ("Session 3 moved to 2."). */
  said?: string;
  /** CA-14 P7: "Split session here" in a tile's menu. Absent: no item. */
  onSplitHere?: (stepId: string) => void;
  /** CA-21 P7: a session on its way (added from a chat, or started empty): its lane opens at the end of its part and its prompts fall into place. */
  arriving?: Arriving | null;
  /** CA-21 P7: its animation is over (or it closed again because nothing was added). */
  onArrived?: (key: string, status: Arriving["status"]) => void;
  /** CA-12 P5: the session just added is scrolled to and outlined once. `n` changes on every add. */
  ringedSession?: { key: string; n: number } | null;
  /**
   * CA-04 P2: put a tile inside a step, sent with it, at `index` among what it holds, or (null) make it its own step at
   * `index` among the top-level steps. Resolves true once written. Absent: no handles, no drops, no buttons.
   */
  onNest?: (id: string, parentId: string | null, index: number) => Promise<boolean>;
  /**
   * SW-05a Part 1: a tile let go inside a step (dropped on it, or moved into it by the keys) asks first, in a menu: "Send with Step 2",
   * "Add to Session 2 setup" (only for a kind that can be setup) and "Its own step". Given, the page writes the choice as one edit
   * with one Undo; absent, a drop sends the tile with the step as before.
   */
  onDropChoice?: (drop: DropChoiceWrite) => Promise<unknown> | void;
  /** SW-05a Part 1: how a tile can be setup (its kind, or a repository by its Usage), or null when it cannot. */
  setupChoiceOf?: (id: string) => SetupChoice | null;
  /** SW-04a: a file the reader could not place, sent with a step (`number` names it) or left as its own. Absent: such files are drawn as any step. */
  onSendUnplaced?: (fileId: string, stepId: string, number: string) => void;
  onLeaveUnplaced?: (fileId: string) => void;
  /** TR-09 Part 3: what no recorded step made, by the session's key ("" for one that names none), drawn at the session's end. */
  makerUnknown?: Readonly<Record<string, readonly GroupOutput[]>>;
  /** TR-09 Part 3: one of them moved into the step it came from (`number` names it). Absent: they are only shown. */
  onPlaceInStep?: (id: string, stepId: string, number: string) => void;
  /** SV-28 P7: an agent's or a team's setup prompt, copied or shown. */
  onSetupPrompt?: (id: string, how: "copy" | "show") => void;
  /** CA-04 P2: whether a tile can go inside a step (`nestRefusal` says no to none of it). */
  canNest?: (id: string, parentId: string) => boolean;
  /** CA-04 P2: a tile dropped on another session's head goes into that session. Resolves true once written. */
  onMoveToSession?: (id: string, sessionKey: string, options?: { order?: readonly string[]; sentence?: string; said?: string; notice?: boolean; failed?: string }) => Promise<boolean>;
  /** CA-04 P2: Accept and Ignore on code sent with an imported prompt. Absent: nothing is offered. */
  onKeepSentWith?: (suggestion: CodeSuggestion) => void;
  onIgnoreSentWith?: (stepId: string, key: string) => void;
  /** CA-04 P4: "Setup {n}" on a session's head selects the session and scrolls Details to its Setup. */
  onOpenSetup?: (sessionKey: string) => void;
  /** CA-06 P3: the parts the post links to, by `to`. Each shows "Mentioned in the post · Back to the post". */
  mentioned?: ReadonlySet<string>;
  onBackToPost?: (to: string) => void;
  /** CA-06 P3: a part a link brought in: a team opens the agent that holds it. `n` changes on every visit. */
  reveal?: { id: string; n: number } | null;
  /**
   * CA-06 P4: the colour button on a tile and a session's head (in a tile's menu on a phone) opens the colour picker.
   * `to` is the part, `what` names it for the picker ("Prompt 3 · Launch email"), `anchor` is the button. Absent: no button.
   */
  onColour?: (to: string, anchor: HTMLElement, what: string, colour: string | null) => void;
  /**
   * SW-03b P2: a rebuild draft's marks, by node id (`useRebuildDiff`'s `nodes`): Changed, Added, Moved ("From Step 2.2") or not
   * sure, drawn on the step's tile and on each tile sent with it, as the rebuild tree draws them (CS-09). Absent: no marks.
   */
  rebuildMarks?: ReadonlyMap<string, NodeTreatment>;
}

/** CA-17 P2: one part of the build, as the List draws it. */
export interface ListPart {
  view: WorkstreamHeadView;
  /** "Part B · Support agent": the part in a menu or a message. */
  title: string;
  /** Its sessions' keys, in order. */
  sessions: readonly string[];
  /** The sessions it may start after, as the menu lists them. */
  startsAfterChoices: readonly { key: string; label: string }[];
}

/** CA-17 P2: the build's parts. Passed only with two or more; with one part the List is drawn as it always was. */
export interface ListParts {
  parts: readonly ListPart[];
  /** What the maker can do to a part. Absent: heads show no maker controls (a reader's build page). */
  ops?: WorkstreamOps;
  onToggle?: (key: string, collapsed: boolean) => void;
  /** The colour button and "Colour…" in a part's menu. */
  onColour?: (key: string, anchor: HTMLElement, what: string, colour: string | null) => void;
  /** "+ Add a session to this part" in an empty part. */
  onAddSession?: (key: string) => void;
  /** The sessions that share the stage of the session above them, by key. */
  withAbove?: ReadonlySet<string>;
}

/** Whether `ref`'s text is cut off by its line clamp; read after layout and on resize. Shared with the refined fork (UI-P93). */
export function useClamped<T extends HTMLElement>(text: string) {
  const ref = useRef<T>(null);
  const [clamped, setClamped] = useState(false);
  useLayoutEffect(() => {
    const box = ref.current;
    if (!box) return;
    const read = () => setClamped(isClamped(box));
    read();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(read);
    observer.observe(box);
    return () => observer.disconnect();
  }, [text]);
  return { ref, clamped };
}

export const clamp3: CSSProperties = { display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" };
export const clamp2: CSSProperties = PREVIEW;

/** CA-20 P3: the tile is chosen with others, and is drawn as selected is. */
const usePicked = (id: string): boolean => Boolean(useBuildSelectionContext()?.tiles.has(id));

/* ── small pieces ── */

/** CA-20 P7: Duplicate, in every tile's menu after Move down. */
function DuplicateRow({ step, phone }: { step: Step; phone: boolean }) {
  const actions = useBuildActionsContext();
  if (!actions) return null;
  return (
    <MenuRow phone={phone} shortcut="duplicate" onSelect={() => actions.duplicate([step.id])}>
      Duplicate
    </MenuRow>
  );
}

/** CA-20 P7: "Convert to Agent" and the like, after Rename, for the tiles that can change kind. */
function ConvertRows({ step, phone }: { step: Step; phone: boolean }) {
  const actions = useBuildActionsContext();
  if (!actions) return null;
  return (
    <>
      {actions.convertTargets(step.id).map((target) => (
        <MenuRow key={target.to} phone={phone} disabled={Boolean(target.reason)} reason={target.reason} onSelect={() => actions.convert(step.id, target.to)}>
          {`Convert to ${target.label.toLowerCase()}…`}
        </MenuRow>
      ))}
    </>
  );
}

/** LP-06: what a step can say of the ones it stands with: the selected steps repeat, and the agents it started. First in its menu, with a line under them. */
function LinkRows({ step, phone }: { step: Step; phone: boolean }) {
  const ask = useLinksHeld().edits?.ask;
  const selection = useBuildSelectionContext();
  if (!ask) return null;
  const selected = selection?.tiles.has(step.id) ? selection.items.flatMap((item) => (item.kind === "tile" ? [item.id] : [])) : [];
  const starts = !step.inside && STARTS_AGENTS.includes(step.kind);
  if (selected.length === 0 && !starts) return null;
  return (
    <>
      {selected.length > 0 ? <MenuRow phone={phone} onSelect={() => ask({ kind: "repeats", steps: selected })}>{LINK_MAKING_COPY.repeats.menu(selected.length)}</MenuRow> : null}
      {starts ? <MenuRow phone={phone} onSelect={() => ask({ kind: "started", step: step.id })}>{LINK_MAKING_COPY.started.menu}</MenuRow> : null}
      <Menu.Separator style={MENU_RULE} />
    </>
  );
}
/** The steps that can start agents of their own. */
const STARTS_AGENTS: readonly Step["kind"][] = ["prompt", "agent", "team", "code"];

/** CA-20 P7: Ungroup, after Colour, only when the tile is in a group. */
function UngroupRow({ step, phone }: { step: Step; phone: boolean }) {
  const actions = useBuildActionsContext();
  if (!actions || !actions.grouped(step.id)) return null;
  return (
    <MenuRow phone={phone} shortcut="ungroup" onSelect={() => actions.ungroup([step.id])}>
      Ungroup
    </MenuRow>
  );
}

/* ── links from the post (CA-06 P3) ── */

interface ListRefs {
  mentioned: ReadonlySet<string>;
  onBack?: (to: string) => void;
  onGoTo?: BuildListProps["onGoTo"];
  reveal: { id: string; n: number } | null;
  onColour?: BuildListProps["onColour"];
  /** CA-14 P5, P7: the sessions a tile can move to, the one each top-level tile is in, and the first tile of each. */
  sessions?: readonly { key: string; label: string }[];
  sessionOf?: ReadonlyMap<string, string>;
  /** The number of the session each top-level tile is in, for a prompt's name ("Prompt 3 · Session 2"). */
  sessionNumbers?: ReadonlyMap<string, number>;
  /** SV-07 P7: the prompt tiles of a repeated chat, to the number of the session they are also in. */
  alsoIn?: ReadonlyMap<string, number>;
  firstOf?: ReadonlySet<string>;
  onMoveToSession?: BuildListProps["onMoveToSession"];
  onSplitHere?: BuildListProps["onSplitHere"];
  /** CA-21 P1: whether a tile can move a place up or down: only the very first and last place in the build say no. */
  canMove?: (id: string, by: -1 | 1) => boolean;
  /** CA-21 P3: the tile (or session or part) held right now: its own element stays in the layout, hidden, as its place. */
  hidden?: string | null;
  onOpenBox?: BuildListProps["onOpenBox"];
  rebuildMarks?: BuildListProps["rebuildMarks"];
  added?: BuildListProps["added"];
}

/** CA-21 P1: a tile's Move up and Move down are greyed by its place in the build, not by its number among prompts. */
function useCanMove(id: string, index: number, last: boolean): (by: -1 | 1) => boolean {
  const { canMove } = useContext(ListRefsContext);
  return (by) => (canMove ? canMove(id, by) : by === -1 ? index !== 0 : !last);
}

const ListRefsContext = createContext<ListRefs>({ mentioned: new Set(), reveal: null });

/** SW-03b P2: the mark on its own line under a tile's title, in the header's text column. */
function RebuildMarkLine({ id }: { id: string }) {
  const { rebuildMarks, added } = useContext(ListRefsContext);
  if (!rebuildMarks?.get(id) && !added?.has(id)) return null;
  return (
    <span style={{ display: "flex", marginTop: 4, minWidth: 0 }}>
      <RebuildMark id={id} />
    </span>
  );
}

/** SW-03b P2: a tile's rebuild mark, if the draft has one for it: the rebuild tree's own pill and words. */
function RebuildMark({ id }: { id: string }) {
  const { rebuildMarks, added } = useContext(ListRefsContext);
  const mark = rebuildMarks?.get(id);
  // TR-10 Part 4: a step added since the page was opened says so in the same pill; a rebuild's own mark says more.
  if (!mark && added?.has(id)) return <span data-testid="added-mark" style={{ display: "inline-flex", flexShrink: 0 }}><MarkPill kind="added" words={PIECE_ORDER_COPY.added} /></span>;
  if (!mark) return null;
  return (
    <span data-testid="rebuild-mark" data-mark={mark.kind} style={{ display: "inline-flex", flexShrink: 0, minWidth: 0 }}>
      <MarkPill kind={mark.kind} words={treatmentWords(mark)} />
    </span>
  );
}

/** A tile's element, registered for the post's links as well as for moving tiles. */
function useCardRef(id: string, nestRef: (el: HTMLDivElement | null) => void) {
  const both = bothRefs<HTMLDivElement>(nestRef, usePartRef(refTo({ kind: "node", id })));
  const { reader } = useReader();
  /* CA-14: the colour picker anchors to the tile when "Colour…" is chosen in its menu, so the tile is findable by its id.
     CS-02: on the build page a tile is also `step-<id>`, the address `#node-<id>` and What you need scroll to. */
  return useCallback(
    (element: HTMLDivElement | null) => {
      both(element);
      element?.setAttribute("data-node-id", id);
      if (reader && element) element.id = `step-${id}`;
    },
    [both, id, reader],
  );
}

/** What a card holds that has its own press: its menu, Copy, Show all, its chips and links. */
const OWN_PRESS = "button, a, input, textarea, select, summary, video, audio, [role='button'], [role='menuitem'], [contenteditable='true']";

/** Whether a click in a step's card is a press on the step: not on one of its own controls, and not the end of a drag that selected its words. */
export function pressesStep(card: HTMLElement, target: EventTarget | null): boolean {
  const at = target as HTMLElement | null;
  // A menu's row is the card's in React and not on the page.
  if (!at || !card.contains(at)) return false;
  const own = at.closest(OWN_PRESS);
  if (own && own !== card && card.contains(own)) return false;
  const chosen = window.getSelection?.();
  return !(chosen && !chosen.isCollapsed && chosen.toString().trim() && card.contains(chosen.anchorNode));
}

/** A click selects; on the build page (`openOnClick`) it opens the step as well (ST-04: in the step viewer). */
function clickStep(props: Pick<BuildListProps, "onSelect" | "openOnClick" | "onEditTile">, id: string, event: ReactMouseEvent<HTMLElement>) {
  props.onSelect(id);
  if (props.openOnClick && pressesStep(event.currentTarget, event.target)) props.onEditTile?.(id);
}

const cardOf = (id: string): HTMLElement | null => document.querySelector<HTMLElement>(`[data-node-id="${id}"]`);

/** How a tile is named for its colour button: "Prompt 3", or by its title when it has no number ("Code order-form.tsx"). */
export const partName = (step: Pick<Step, "kind" | "number" | "title" | "defaultTitle">): string =>
  step.number ? stepLabel(step.number) : `${refKindOf(step)} ${stepTitle(step)}`;

/** What the colour picker's head says it colours: "Step 7 · Launch email", or the name alone without a title. */
const pickerName = (step: Step): string => (step.title && step.number ? `${partName(step)} · ${step.title}` : partName(step));

/** CA-06 P4: a coloured tile's edge, through the one helper. */
/** The maker's colour on a tile's edge. A colour never replaces the selection ring: a selected tile keeps the Mint ring outside it. */
const colourEdge = (colour: string | undefined, selected = false): CSSProperties | null => {
  if (!colour) return null;
  const edge = borderFor(colour);
  return selected ? { ...edge, boxShadow: `${edge.boxShadow}, ${SELECT_RING}` } : edge;
};

/** The colour button at the right of a tile's top row: on a desktop, or wherever the tile has no menu to put it in. */
function CardColour({ step, phone, inMenu = false }: { step: Step; phone: boolean; inMenu?: boolean }) {
  const { onColour } = useContext(ListRefsContext);
  const to = refTo({ kind: "node", id: step.id });
  /* CA-19 P5: a member of a named group says so, just before the tile's menu. */
  const label = <MemberLabel to={to} />;
  /* CA-14 P2: no colour, nothing drawn: "Colour…" in the tile's menu (or Details) is how one is given. */
  if (!onColour || !step.colour || (phone && inMenu)) return label;
  return (
    <>
      {label}
      <ColourButton what={partName(step)} colour={step.colour} size={phone ? 30 : 22} onPick={(anchor) => onColour(to, anchor, pickerName(step), step.colour ?? null)} />
    </>
  );
}

/** "Colour…" in a tile's menu. The picker opens as a sheet on a phone and beside the tile on a computer. */
function ColourMenuRow({ step, phone, anchor }: { step: Step; phone: boolean; anchor: () => HTMLElement | null }) {
  const { onColour } = useContext(ListRefsContext);
  if (!onColour) return null;
  return (
    <MenuRow
      phone={phone}
      onSelect={() => {
        const at = anchor();
        if (at) onColour(refTo({ kind: "node", id: step.id }), at, pickerName(step), step.colour ?? null);
      }}
    >
      Colour…
    </MenuRow>
  );
}

/**
 * CA-14 P5, P7: "Move to session…" (the other sessions, in a submenu, greyed with its reason while there is only one session)
 * and "Split session here" (any tile but the first of its session). Nothing for a tile that is not in a session of its own.
 */
function SessionTileRows({ step, phone }: { step: Step; phone: boolean }) {
  const refs = useContext(ListRefsContext);
  const mine = refs.sessionOf?.get(step.id);
  if (!mine) return null;
  const others = (refs.sessions ?? []).filter((session) => session.key !== mine);
  return (
    <>
      {refs.onMoveToSession && others.length === 0 ? <MenuRow phone={phone} disabled reason={REASONS.oneSession}>Move to session…</MenuRow> : null}
      {refs.onMoveToSession && others.length > 0 ? (
        <Menu.Sub>
          <Menu.SubTrigger style={menuItem(true, phone)}>Move to session…</Menu.SubTrigger>
          <Menu.Portal>
            <MenuSubContent sideOffset={4} style={menuSurface()} onClick={(event) => event.stopPropagation()}>
              {others.map((session) => (
                <MenuRow key={session.key} phone={phone} onSelect={() => void refs.onMoveToSession?.(step.id, session.key)}>
                  {session.label}
                </MenuRow>
              ))}
            </MenuSubContent>
          </Menu.Portal>
        </Menu.Sub>
      ) : null}
      {refs.onSplitHere && !refs.firstOf?.has(step.id) ? (
        <MenuRow phone={phone} onSelect={() => refs.onSplitHere?.(step.id)}>
          Split session here
        </MenuRow>
      ) : null}
    </>
  );
}

/** "Mentioned in the post · Back to the post", under a part the post links to. */
function MentionedLine({ to, phone }: { to: string; phone: boolean }) {
  const { mentioned, onBack } = useContext(ListRefsContext);
  if (!mentioned.has(to)) return null;
  return (
    <DotLine testId="mentioned-line">
      {REF_COPY.mentioned}
      {onBack ? (
        <>
          {" · "}
          <TextButton
            target={phone}
            underline
            style={{ ...textLinkBox(phone), ...text(textStep.meta, 500, t.text2) }}
            onClick={(event) => {
              event.stopPropagation();
              onBack(to);
            }}
          >
            {REF_COPY.backToPost}
          </TextButton>
        </>
      ) : null}
    </DotLine>
  );
}

/* ── tiles inside tiles (CA-04 P2) ── */

export const NEST_LIST_COPY = {
  /** SW-02: "Send with Step 2", the number of the step above. */
  sendWithAbove: (number: string) => STEP_GROUP_COPY.sentWithStep(number),
  ownStep: STEP_GROUP_COPY.sendSeparately,
  copyTogether: "Copy together",
  /** TR-02: a tile inside a step says which, "Step 2". */
  sentWith: (number: string) => STEP_GROUP_COPY.partOf(number),
  nowSentWith: (_name: string, number: string) => `${STEP_GROUP_COPY.nowSentWith(number)}.`,
  nowOwnStep: (_name: string) => `${STEP_GROUP_COPY.nowSeparate}.`,
  copied: (name: string) => `Copied ${name} together.`,
} as const;

/** What a card needs to take part in moving tiles. Null while the List does not move tiles. */
interface ListNest {
  move: (id: string, parentId: string | null, index: number) => void;
  canNest: (id: string, parentId: string) => boolean;
  /** The step above a top-level tile, or null for the first. */
  above: (id: string) => Step | null;
  /** The place after the top-level step that holds a tile, for "Make it its own step". */
  after: (id: string) => number;
  copy: (step: Step) => void;
}

const ListNestContext = createContext<ListNest | null>(null);

/**
 * CA-12 P6: "Send with the step above" is a control, so it is drawn as one (a text button with a small join glyph); on a
 * computer it shows while the tile is hovered or focused, and on a phone (no hover) always. CA-15 P10: with no fade.
 */
function useTileHover(phone: boolean) {
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useTileNear(ref, phone);
  return { ref, shown };
}

/** Whether "Send with the step above" (or "Make it its own step") is offered on a tile. */
function useNestAvailable(step: Step): boolean {
  const nest = useContext(ListNestContext);
  if (!nest) return false;
  if (step.inside) return true;
  const above = nest.above(step.id);
  return Boolean(above && nest.canNest(step.id, above.id));
}

/** "Send with the step above" on a top-level tile after the first; "Make it its own step" on a tile inside one. */
function NestButtons({ step, phone }: { step: Step; phone: boolean }) {
  const nest = useContext(ListNestContext);
  const { ref, shown } = useTileHover(phone);
  const available = useNestAvailable(step);
  /* SW-04a: a file the reader could not place is sent with a step from "Not sent with a step", which says it once. */
  if (!nest || !available || step.unplaced) return null;
  const above = step.inside ? null : nest.above(step.id);
  const own = Boolean(step.inside);
  const Icon = own ? SplitIcon : JoinIcon;
  return (
    /* Prompt 6 D5: at the top of its line, so the 21.7px line it inherits adds no fraction to the tile's height. */
    <span ref={ref} data-testid="nest-control" style={{ display: "inline-flex", verticalAlign: "top", opacity: shown ? 1 : 0 }}>
      <TextButton
        target={phone}
        style={{ ...textLinkBox(phone), ...text(textStep.meta, 500, t.text2), display: "inline-flex", alignItems: "center", gap: space[1] }}
        onClick={(event) => {
          event.stopPropagation();
          if (own) nest.move(step.id, null, nest.after(step.id));
          else if (above) nest.move(step.id, above.id, Number.MAX_SAFE_INTEGER);
        }}
      >
        <Icon size={size.icon} strokeWidth={1.6} aria-hidden="true" />
        {own ? NEST_LIST_COPY.ownStep : NEST_LIST_COPY.sendWithAbove(above?.number ?? "")}
      </TextButton>
    </span>
  );
}

/** "Copy together" in a top-level tile's menu. */
function CopyTogetherRow({ step, phone }: { step: Step; phone: boolean }) {
  const nest = useContext(ListNestContext);
  if (!nest) return null;
  return (
    <MenuRow phone={phone} onSelect={() => nest.copy(step)}>
      {NEST_LIST_COPY.copyTogether}
    </MenuRow>
  );
}

/** SW-02 P3: "Send separately" in a step's menu, when tiles were sent with it: each becomes a step of its own again, in order. */
function SendSeparatelyRow({ step, props }: { step: Step; props: BuildListProps }) {
  if (!props.onSendSeparately || step.inside || !step.sentWith?.length) return null;
  return (
    <MenuRow phone={props.phone} onSelect={() => props.onSendSeparately?.(step.id)}>
      {NEST_LIST_COPY.ownStep}
    </MenuRow>
  );
}

/** RT-06: "Add a subagent", on a step that can start one. */
function SubagentRow({ step, props }: { step: Step; props: BuildListProps }) {
  if (!props.onAddSubagent || !(step.kind === "prompt" || step.subagent)) return null;
  return (
    <MenuRow phone={props.phone} onSelect={() => props.onAddSubagent?.(step.id)}>
      {LIST_COPY.addSubagent}
    </MenuRow>
  );
}

/** SV-28 P7: Copy setup prompt, off with its reason while the agent (or every agent of the team) has no instructions. */
function SetupPromptRows({ step, phone, on }: { step: Step; phone: boolean; on: (id: string, how: "copy" | "show") => void }) {
  const said = Boolean(step.text.trim() || step.teamInstructions || step.children.some((child) => child.kind === "agent" && child.text.trim())) || toolFor(step.kind === "team" ? teamHarnessOf(step.teamWork, step.children) : step.harness)?.facts?.hosting === "vendor";
  return (
    <>
      <MenuRow phone={phone} disabled={!said} reason={said ? undefined : "Add instructions first"} onSelect={() => on(step.id, "copy")}>
        Copy setup prompt
      </MenuRow>
      <MenuRow phone={phone} onSelect={() => on(step.id, "show")}>
        Show setup prompt
      </MenuRow>
    </>
  );
}

/** A tile's name in the List's lines: its file name, else "prompt 2", else its kind. */
const tileName = (step: Step) => sentWithLabel(step);

/** CA-26: the name a tile's grip goes by: "Prompt 2", "Agent 5", the file's own name, or for a tile sent with another, whose it is. */
const gripName = (step: Step) => {
  const label = sentWithLabel(step);
  if ((step.kind === "code" || step.kind === "file") && step.filename) return label;
  if (step.inside && step.number.includes(".")) return placeNameOf(step.number, refKindOf(step));
  if (step.inside) return [step.number || null, refKindOf(step), insideWords(step)].filter(Boolean).join(" · ");
  return label.charAt(0).toUpperCase() + label.slice(1);
};

/** TR-02: what a tile inside a step says of it: "Step 2" (its number less its last part). */
const insideWords = (step: Step): string => {
  const parent = parentNumberOf(step.number);
  return parent ? NEST_LIST_COPY.sentWith(parent) : (step.inside?.label ?? "");
};

/** WD-09: "Dataset · Evaluation · tickets.csv"; with no role, no role word. */
const datasetTypeLine = (step: Step, place: string | null): string => ["Dataset", step.dataset?.use ? DATASET_USE_LABEL[step.dataset.use] : null, place].filter(Boolean).join(" · ");

/** SW-02: a number inside a step ("1.2", "3.1"), in the inner tile's number style. LC-02: four characters wide, so "1.2" and "1.10" give their titles one edge. */
function InnerNumber({ number }: { number: string }) {
  return <span data-testid="inner-card-number" style={{ fontFamily: DM_MONO, fontSize: textStep.meta, lineHeight: "19px", color: t.label, ...tnum, flexShrink: 0, minWidth: "4ch" }}>{number}</span>;
}

/**
 * LC-02 (R5): one inner tile for every item inside a step, attached or output. Three columns: the drag slot (16 wide, kept even where
 * the item cannot move), the number, and the title on the number's line. A description, a body or a nested list sits in the third
 * column, so it lines up with the title and not with the number. The same padding and the same one-line head give an item with no
 * description the same height whether it was attached or made.
 */
const ITEM_GRID: CSSProperties = { display: "grid", gridTemplateColumns: `${size.icon}px max-content minmax(0, 1fr)`, columnGap: 8, rowGap: 6, alignItems: "start" };
const ITEM_HEAD: CSSProperties = { gridColumn: 3, display: "flex", alignItems: "center", gap: 8, minWidth: 0, minHeight: 19 };
const ITEM_BODY: CSSProperties = { gridColumn: 3, minWidth: 0 };
const ITEM_NAME: CSSProperties = { ...text(textStep.body, 500, t.text), overflowWrap: "anywhere", minWidth: 0, flexGrow: 1 };

/** A tile inside another: its number in the step ("1.2") and the step it is part of. It can hold more tiles. */
function SentWithTile({ step, grip, props }: { step: Step; /** The handle of a tile dragged among its step's pieces, in place of its own. */ grip?: ReactNode; props: BuildListProps }) {
  const focus = useItemRing(step.id);
  const nest = useNestTile(step.id, Boolean(grip));
  const hidden = useContext(ListRefsContext).hidden === step.id;
  const cardRef = useCardRef(step.id, nest.setRef);
  const picked = usePicked(step.id);
  const selected = props.selectedId === step.id || picked;
  const named = step.kind === "code" ? (step.filename ?? step.language ?? null) : null;
  // Every kind by its one name (`KIND_NAME`): a dataset or a repository sent with a prompt is not a "Prompt".
  const kind = (step.kind === "code" ? kindNameOf(step) : KIND_NAME[step.kind]) ?? KIND_NAME.prompt;
  /* BP-04: inside a step shown in full, this tile is shown in full too. */
  const full = useTileFull();
  const said = useSaidAbove();
  /* LC-02 R1: "Step 1" is said by the step this tile sits in. It stays where nothing on screen says it (R2). */
  const parent = parentNumberOf(step.number);
  const partLine = parent && !repeats(said, { kind: "partOf", stepNumber: parent }) ? insideWords(step) : null;
  const title = step.title ?? (step.kind === "code" ? named : step.kind === "file" ? step.filename : stepTitle(step));
  const opens = Boolean(step.subagent) || (step.dataset ? datasetSampleShown(step.dataset) : false);
  const groupName = [step.number || null, kind, insideWords(step)].filter(Boolean).join(" · ");
  const headWords = step.kind === "dataset" ? datasetTypeLine(step, title ?? null) : [kind === KIND_NAME.prompt ? null : kind, title].filter(Boolean).join(" · ");
  return (
    <div
      ref={cardRef}
      {...nest.surface}
      role="group"
      aria-label={`${groupName}: ${stepTitle(step)}`}
      data-testid="sent-with-tile"
      data-kind={step.kind}
      data-skel-kind="nested"
      data-skel-id={step.id}
      data-skel-container={step.inside?.id ?? ""}
      {...{ [SLIDE_ATTR]: `nested:${step.id}` }}
      data-selected={selected ? "true" : undefined}
      tabIndex={0}
      {...focus.bind}
      onClick={(event) => {
        event.stopPropagation();
        // LP-12: a conversation opens on a press where a step does; it is a group's member, and its window has the way back.
        // VW-07: a dataset with sample rows opens as its table.
        if (opens) clickStep(props, step.id, event);
        else props.onSelect(step.id);
      }}
      onKeyDown={(event) => {
        if (event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) {
          event.preventDefault();
          event.stopPropagation();
          props.onSelect(step.id);
          if (opens && props.openOnClick) props.onEditTile?.(step.id);
        }
      }}
      style={{
        ...tileStyle,
        padding: 12,
        ...ITEM_GRID,
        outline: "none",
        ...focus.ring,
        cursor: "pointer",
        ...(selected ? { boxShadow: SELECT_RING } : null),
        ...colourEdge(step.colour, selected),
        ...(nest.takes ? TAKES : null), ...nest.touchStyle,
        ...(hidden ? { visibility: "hidden" } : null),
      }}
    >
      {grip ?? <DragHandle label={`Move ${gripName(step)}`} nest={nest} />}
      {step.number ? <InnerNumber number={step.number} /> : <span />}
      <div style={ITEM_HEAD}>
        {step.subagent ? <SubagentEyebrow step={step} /> : <span style={{ ...ITEM_NAME, color: step.title ? t.text : t.text2 }}>{headWords}</span>}
        {partLine && !step.subagent ? <Quiet style={wholeIf(full, { ...ellipsis, minWidth: 0 })}>{partLine}</Quiet> : null}
        <RebuildMark id={step.id} />
        <CardColour step={step} phone={props.phone} />
        {/* SW-03 P3: on the build page a tile inside a step has the piece menu, acting on it alone, with "Open Step 2". */}
        {props.reader && step.inside && parentNumberOf(step.number) ? (
          <ReaderMenu step={step} noun={kind} phone={props.phone} inStep={{ number: parentNumberOf(step.number) ?? "", onOpen: () => step.inside && props.onSelect(step.inside.id) }} />
        ) : step.inside && !props.reader ? (
          <InsideMenu id={step.id} name={groupName} of={{ id: step.inside.id, number: parentNumberOf(step.number) }} onEdit={props.onEditTile ? () => props.onEditTile?.(step.id) : undefined} onRemove={() => props.onRemove(step.id)} props={props} />
        ) : null}
      </div>
      {step.subagent ? (
        <SubagentBody step={step} style={ITEM_BODY} full={full} />
      ) : step.kind === "dataset" ? (
        /* WD-09: a dataset sent with a prompt reads as its tile does everywhere: the description, then its structure and access. */
        <div style={ITEM_BODY}><DatasetTileBody step={step} /></div>
      ) : step.kind === "code" ? (
        <div style={ITEM_BODY}>
          <CodeMonoLine step={step} />
          <CodePartLine step={step} />
        </div>
      ) : step.text ? (
        <p style={wholeIf(full, { ...ITEM_BODY, ...text(textStep.body, 400, t.text), lineHeight: "23px", margin: 0, overflowWrap: "anywhere", ...clamp2 })}>{step.text}</p>
      ) : null}
      {/* The trailing lines sit in one wrapper that is left out while it is empty (index.css), so an item with none keeps no empty row. */}
      <div data-item-tail style={{ ...ITEM_BODY, display: "flex", flexDirection: "column", gap: 6 }}>
        <MentionedLine to={refTo({ kind: "node", id: step.id })} phone={props.phone} />
        <SentWithList step={step} props={props} indent={0} />
        <UsedInFoot id={step.id} props={props} />
        <NestButtons step={step} phone={props.phone} />
      </div>
    </div>
  );
}

/**
 * CA-04 P2: code sent with an imported prompt in the chat. CA-15 P10: one row, "<n> items sent with this prompt were found in
 * the chat", with a Review button. Review opens a small panel listing each item with Accept (puts it inside) and Ignore
 * (leaves it out). With nothing offered, no row.
 */
function SentWithSuggestions({ step, props }: { step: Step; props: BuildListProps }) {
  const INDENT = useTileIndent();
  if (!props.onKeepSentWith || !props.onIgnoreSentWith) return null;
  const offered = codeInPrompt(step);
  if (offered.length === 0) return null;
  const { phone } = props;
  return (
    <div data-testid="sent-with-found" onClick={(event) => event.stopPropagation()} style={{ paddingLeft: INDENT, display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
      <span style={text(textStep.meta, 400, t.text2)}>{SENT_WITH_COPY.found(offered.length)}</span>
      <Popover.Root>
        <Popover.Trigger asChild>
          <Button style={phone ? BUTTON_PAD : BUTTON_PAD_SMALL_TEXT} variant="secondary" size={phone ? 44 : 32} fontSize={textStep.meta}>
            {SENT_WITH_COPY.review}
          </Button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            align="start"
            sideOffset={6}
            collisionPadding={16}
            onClick={(event) => event.stopPropagation()}
            data-testid="sent-with-review"
            style={{ ...menuSurface(360), maxHeight: "var(--radix-popover-content-available-height)", padding: 12, display: "flex", flexDirection: "column", gap: 12 }}
          >
            <span style={text(textStep.meta, 500, t.text)}>{SENT_WITH_COPY.keep}</span>
            {offered.map((suggestion) => (
              <div key={suggestion.key} data-testid="sent-with-suggestion" style={{ display: "flex", flexDirection: "column", gap: 6, paddingTop: 12, borderTop: `1px solid ${t.line}` }}>
                <span style={{ ...text(textStep.meta, 500, t.text), overflowWrap: "anywhere" }}>{["Code", suggestion.filename ?? (suggestion.language === "other" ? null : suggestion.language), `${lineCount(suggestion.source)} ${lineCount(suggestion.source) === 1 ? "line" : "lines"}`].filter(Boolean).join(" · ")}</span>
                <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <Button style={phone ? BUTTON_PAD : BUTTON_PAD_SMALL_TEXT} variant="secondary" size={phone ? 44 : 32} fontSize={textStep.meta} onClick={() => props.onKeepSentWith?.(suggestion)}>
                    {SENT_WITH_COPY.accept}
                  </Button>
                  <TextButton target={phone} style={{ ...textLinkBox(phone), ...text(textStep.meta, 500, t.text2) }} onClick={() => props.onIgnoreSentWith?.(suggestion.stepId, suggestion.key)}>
                    {SENT_WITH_COPY.ignore}
                  </TextButton>
                </span>
              </div>
            ))}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}

/** The tiles sent with a step, under its text, indented as its text is. */
function SentWithList({ step, props, indent: givenIndent }: { step: Step; props: BuildListProps; indent?: number }) {
  const INDENT = useTileIndent();
  const indent = givenIndent ?? INDENT;
  const sent = step.sentWith ?? [];
  // SW-02 (README Decision 1): a prompt's attachments are tiles of its step, numbered after the tiles nested in it. Drawing only:
  // they stay stored as attachments. On the map they follow the Files and Picture parts it shows (`useShownAttachments`).
  const shownAttachments = useShownAttachments(step);
  const { variant } = useTileVariant();
  const linkGroups = useLinksHeld().groups;
  const brief = useBrief() > 0;
  const attachmentNumber = (attachment: Attachment) => attachmentNumberOf(step, (step.attachments ?? []).indexOf(attachment));
  // SW-02 P2: then what came back from it; only a top-level step's own outputs (a tile inside one has none of its own here).
  const outputs = step.inside ? [] : (props.outputs?.[step.id] ?? []);
  // SW-03 P1: the map draws the instruction only (`GROUP_VARIANT_RULE`): what was sent with it and what came back are counted in
  // its foot (`mapGroupCounts`). The attachments the builder chose to show with the Files and Picture parts stay drawn.
  if (!drawsGroup(variant)) {
    if (shownAttachments.length === 0) return null;
    return (
      <div data-testid="sent-with" style={{ paddingLeft: indent, display: "flex", flexDirection: "column", gap: 8 }}>
        {shownAttachments.map((attachment) => (
          <AttachmentTile key={attachment.id} attachment={attachment} number={attachmentNumber(attachment)} of={step} props={props} />
        ))}
      </div>
    );
  }
  // LP-05: the groups the build's links make of what this step started. A fan-out whose conversations were not supplied is one with none.
  const started = linkGroups?.inStep.get(step.id) ?? NO_GROUPS;
  if (brief) return null;
  const bare = started.filter((group): group is StartedGroup => group.kind === "started" && group.conversations.length === 0);
  if (sent.length === 0 && shownAttachments.length === 0 && outputs.length === 0 && bare.length === 0) return null;
  // LC-02: the attached items are headed by their count ("3 attached") and the outputs by theirs, so no item repeats its heading.
  // TR-02: a piece says its own kind, so the outputs need a heading only to part them from what was sent with the step.
  // Its subagents stand among its outputs where the order of both was recorded (`insideOrder`): the pieces are drawn as they are numbered.
  const first = step.backTogether ? sent.filter((tile) => !tile.subagent) : sent;
  const linked = first.filter((tile) => tile.subagent && started.some((group) => (group.kind === "delegated" ? group.tasks : group.conversations).includes(tile)));
  const plain = linked.length > 0 ? first.filter((tile) => !linked.includes(tile)) : first;
  const back = cameBackOf(step, outputs);
  const headed = outputs.length > 0 && first.length + shownAttachments.length > 0;
  // LP-12: a group whose conversations came back on both sides of an output is drawn once, at the first of them.
  const inOrder = [...linked, ...back].map((one) => one.id);
  const firsts = new Set(started.flatMap((group) => inOrder.find((id) => (group.kind === "delegated" ? group.tasks : group.conversations).some((one) => one.id === id)) ?? []));
  return (
    <SaidAboveProvider said={saidByStep(step)}>
    <div data-testid="sent-with" style={{ paddingLeft: indent, display: "flex", flexDirection: "column", gap: 8, ...(props.phone && !headed && first.length + shownAttachments.length === 0 ? { marginTop: 4 } : null) }}>
      {plain.length + shownAttachments.length > 0 ? <div data-testid="group-label-sent"><Quiet>{insideLabelOf(step, plain.length + shownAttachments.length, plain.filter((tile) => tile.subagent).length)}</Quiet></div> : null}
      {plain.map((tile) => (
        <SentWithTile key={tile.id} step={tile} props={props} />
      ))}
      <SortablePieces phone={props.phone} pieces={shownAttachments} onDrop={shownAttachments.length === (step.attachments ?? []).length ? props.onDropPiece : undefined}>
        {shownAttachments.map((attachment) => (
          <AttachmentTile key={attachment.id} attachment={attachment} number={attachmentNumber(attachment)} of={step} props={props} />
        ))}
      </SortablePieces>
      {linked.length > 0 ? <Subagents step={step} subagents={linked} groups={started} firsts={firsts} props={props} /> : null}
      {bare.map((group) => <StartedAgents key={group.id} group={group} props={props} />)}
      <SortablePieces phone={props.phone} pieces={back.map((one) => ("kind" in one ? { id: one.id, name: stepTitle(one) } : one))} onDrop={props.onDropPiece}>
        {backRunsOf(back).map((run, place) => (
          <Fragment key={run.subagents ? `subagents-${place}` : `outputs-${place}`}>
            {run.subagents ? null : headed ? <div data-testid="group-label-output"><Quiet>{STEP_GROUP_COPY.outputsHeading(run.outputs?.length ?? 0)}</Quiet></div> : null}
            {run.subagents ? <Subagents step={step} subagents={run.subagents} groups={started} firsts={firsts} props={props} /> : null}
            {commandRunsOf(run.outputs ?? [], (output) => output.step?.kind === "command").map((commands, at) =>
              commands.kind === "one" ? (
                <OutputTile key={commands.piece.id} output={commands.piece} of={step} props={props} />
              ) : (
                /* TR-10: by its place, so moving its first command does not fold it shut. */
                <CommandsRun key={`run-${at}`} pieces={commands.pieces} of={step} props={props} />
              ),
            )}
          </Fragment>
        ))}
      </SortablePieces>
    </div>
    </SaidAboveProvider>
  );
}

const NO_GROUPS: readonly (StartedGroup | DelegatedGroup)[] = [];

/** What a step came back with, as it is drawn: subagents next to each other held together under their count, and so its outputs. */
function backRunsOf(back: readonly (GroupOutput | Step)[]): { subagents?: Step[]; outputs?: GroupOutput[] }[] {
  const out: { subagents?: Step[]; outputs?: GroupOutput[] }[] = [];
  for (const one of back) {
    const last = out[out.length - 1];
    if ("kind" in one) {
      if (last?.subagents) last.subagents.push(one);
      else out.push({ subagents: [one] });
    } else if (last?.outputs) last.outputs.push(one);
    else out.push({ outputs: [one] });
  }
  return out;
}

/** A subagent numbered among the outputs of its step: it moves among them as they do. */
function SubagentPiece({ step, props }: { step: Step; props: BuildListProps }) {
  return (
    <SortablePiece id={step.id} phone={props.phone} slot={null}>
      {(grip) => (grip ? <NoNest><SentWithTile step={step} grip={grip} props={props} /></NoNest> : <SentWithTile step={step} props={props} />)}
    </SortablePiece>
  );
}

/**
 * TR-05 (tile rule Decision 10): two or more commands next to each other, under "3 commands". Each keeps its number, its menu and its
 * address; the fold is only how they are drawn, and is never saved. Up to three stay open. A link to one inside, or a find that lands
 * on one, opens it; a step shown in full has no fold.
 */
function CommandsRun({ pieces, of, props }: { pieces: readonly GroupOutput[]; of: Step; props: BuildListProps }) {
  const fold = useFold(pieces.map((piece) => piece.id), [props.selectedId, props.ringedId], pieces.length <= RUN_OPEN_MAX);
  return (
    <RunFold testId="commands" words={COMMAND_COPY.run(pieces.length)} fold={fold} phone={props.phone}>
      {pieces.map((piece) => (
        <OutputTile key={piece.id} output={piece} of={of} props={props} />
      ))}
    </RunFold>
  );
}

/** LP-05: the tasks a planner delegated, under "3 delegated tasks", folded and opened as a run of commands is. */
function DelegatedRun({ group, props }: { group: DelegatedGroup; props: BuildListProps }) {
  const fold = useFold(group.tasks.map((task) => task.id), [props.selectedId, props.ringedId], group.tasks.length <= RUN_OPEN_MAX);
  if (manyTasks(group)) {
    // LP-12: more than ten open in their own list; only the one asked for stands in the page.
    const wanted = group.tasks.find((task) => task.id === fold.wanted);
    return (
      <div data-testid="delegated-run" style={{ display: "flex", flexDirection: "column", gap: space[2], minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: space[3], minWidth: 0 }}>
          <ShowTasks group={group} n={group.tasks.length} phone={props.phone} onGo={props.onGoTo} />
          <OpenGroup group={group} phone={props.phone} onGo={props.onGoTo} />
        </div>
        {wanted ? <SubagentPiece step={wanted} props={props} /> : null}
      </div>
    );
  }
  return (
    <RunFold testId="delegated" words={group.name} fold={fold} phone={props.phone} action={<OpenGroup group={group} phone={props.phone} onGo={props.onGoTo} />}>
      {group.tasks.map((task) => <SubagentPiece key={task.id} step={task} props={props} />)}
    </RunFold>
  );
}

/** A step's subagents, in runs: the ones a link holds as its group, at the first of them; the rest under their count, as before. */
function subagentRunsOf(subagents: readonly Step[], groups: readonly (StartedGroup | DelegatedGroup)[]): { group?: StartedGroup | DelegatedGroup; steps: Step[] }[] {
  const holder = new Map(groups.flatMap((group) => (group.kind === "delegated" ? group.tasks : group.conversations).map((step) => [step.id, group] as const)));
  const out: { group?: StartedGroup | DelegatedGroup; steps: Step[] }[] = [];
  for (const step of subagents) {
    const group = holder.get(step.id);
    const run = group ? out.find((one) => one.group === group) : out[out.length - 1]?.group ? undefined : out[out.length - 1];
    if (run) run.steps.push(step);
    else out.push({ group, steps: [step] });
  }
  return out;
}

/** Subagents next to each other in their step: a planner's tasks, the agents of a fan-out, or a count over the ones no link holds. */
function Subagents({ step, subagents, groups, firsts, props }: { step: Step; subagents: readonly Step[]; groups: readonly (StartedGroup | DelegatedGroup)[]; /** The first piece of each group. */ firsts: ReadonlySet<string>; props: BuildListProps }) {
  const runs = subagentRunsOf(subagents, groups).map(({ group, steps }) => {
    if (group && !steps.some((one) => firsts.has(one.id))) return null;
    if (group?.kind === "delegated") return <DelegatedRun key={group.id} group={group} props={props} />;
    if (group) return <StartedAgents key={group.id} group={group} props={props} />;
    return (
      <Fragment key={steps[0].id}>
        <div data-testid="group-label-subagents"><Quiet>{insideLabelOf(step, steps.length, steps.length)}</Quiet></div>
        {steps.map((tile) => <SubagentPiece key={tile.id} step={tile} props={props} />)}
      </Fragment>
    );
  });
  return <>{runs}</>;
}

function StartedAgents({ group, props }: { group: StartedGroup; props: BuildListProps }) {
  return <StartedTile group={group} phone={props.phone} picked={[props.selectedId, props.ringedId]} onGo={props.onGoTo} onOpenPiece={props.onEditTile} draw={(step) => <SubagentPiece key={step.id} step={step} props={props} />} />;
}

/** The two lines of a command's output its tile shows, as they were printed; nothing when its footer says all there is. */
function CommandSample({ facts }: { facts: CommandFacts }) {
  const reading = useStepReading();
  if (reading) return facts.output ? <LongLines text={facts.output} label={COMMAND_COPY.output} testId="command-output-whole" /> : null;
  const sample = commandSampleOf(facts);
  return sample.length > 0 ? (
    <pre data-testid="command-output-sample" aria-label={COMMAND_COPY.output} style={{ margin: 0, padding: `${space[2]}px ${space[3]}px`, background: t.well, border: `1px solid ${t.wellBorder}`, borderRadius: r.card, boxShadow: t.wellShadow, fontFamily: DM_MONO, fontSize: textStep.meta, lineHeight: "18px", color: t.text, overflowX: "auto" }}>
      <FindHit text={sample.join("\n")} />
    </pre>
  ) : null;
}

/** SW-02 (README Decision 1): a file sent with a prompt, as an inner tile: its number, "Step 1", the picture or file chip, its name and note. */
function AttachmentTile(props: { attachment: Attachment; number: string; of: Step; props: BuildListProps }) {
  return (
    <SortablePiece id={props.attachment.id} phone={props.props.phone} slot={<span aria-hidden="true" data-testid="attachment-slot" style={{ width: size.icon }} />}>
      {(grip) => <AttachmentCard {...props} grip={grip} />}
    </SortablePiece>
  );
}

function AttachmentCard({ attachment, number, of, grip, props }: { attachment: Attachment; number: string; of: Step; grip: ReactNode; props: BuildListProps }) {
  const selected = props.selectedId === attachment.id;
  const focus = useItemRing(attachment.id);
  const side = props.phone ? ATTACHMENT_SIZE.phone : ATTACHMENT_SIZE.tile;
  const part = of.number ? STEP_GROUP_COPY.partOf(of.number) : null;
  const full = useTileFull();
  const said = useSaidAbove();
  /* LC-02 R1: inside its own step an attached file says no "Step 1"; where nothing on screen says it (R2) it stays. */
  const partLine = of.number && !repeats(said, { kind: "partOf", stepNumber: of.number }) ? part : null;
  return (
    <div
      role="group"
      aria-label={`${[number || null, STEP_GROUP_COPY.file, part].filter(Boolean).join(" · ")}: ${attachment.name}`}
      data-testid="attachment-tile"
      data-skel-kind="nested"
      data-skel-id={attachment.id}
      data-selected={selected ? "true" : undefined}
      tabIndex={0}
      {...focus.bind}
      onClick={(event) => {
        event.stopPropagation();
        props.onSelect(attachment.id);
      }}
      onKeyDown={(event) => {
        if (event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) {
          event.preventDefault();
          event.stopPropagation();
          props.onSelect(attachment.id);
        }
      }}
      style={{ ...tileStyle, padding: 12, ...ITEM_GRID, outline: "none", ...focus.ring, cursor: "pointer", ...(selected ? { boxShadow: SELECT_RING } : null) }}
    >
      {grip}
      {number ? <InnerNumber number={number} /> : <span />}
      <div style={ITEM_HEAD}>
        <span style={ITEM_NAME}>{`${STEP_GROUP_COPY.file} · ${attachment.name}`}</span>
        {partLine ? <Quiet said={of.number ? saidProps(said, { kind: "partOf", stepNumber: of.number }) : undefined} style={wholeIf(full, { ...ellipsis, minWidth: 0 })}>{partLine}</Quiet> : null}
        <RebuildMark id={attachment.id} />
        {props.reader ? null : <InsideMenu id={attachment.id} name={number || attachment.name} of={{ id: of.id, number: of.number }} props={props} />}
      </div>
      <div style={{ ...ITEM_BODY, display: "flex", alignItems: "center", gap: 12 }}>
        <AttachmentItem attachment={attachment} side={side} />
        {attachment.note ? <span style={{ ...text(textStep.meta, 400, t.text2), overflowWrap: "anywhere" }}>{attachment.note}</span> : null}
        <UsedInFoot id={attachment.id} props={props} />
      </div>
    </div>
  );
}

/** What `stepEdges` reads of the List. */
const edgeContext = (props: BuildListProps): EdgeContext => ({ steps: props.steps, names: props.names ?? {}, outputs: props.outputs, groups: props.groups });

/** TR-04 (Decision 5): the steps that use a piece, in its foot: "Used in 5 and 7". Nothing when none does. */
function UsedInFoot({ id, of, props }: { id: string; /** The step the piece is in: its window's Outputs row outlines this line. */ of?: string; props: BuildListProps }) {
  const users = usersOf(edgeContext(props), id);
  return users.length > 0 ? <span data-edge-step={of}><span data-used-in="" data-edge-tab={`m-${id}`} style={text(textStep.meta, 400, t.label)}>{EDGES_COPY.usedInNumbers(users)}</span></span> : null;
}

/** LC-03: the files a step's words may name: those some other step made and a step takes in. A step's own files are not chips in its own words. */
function mentionedIn(step: Step, props: BuildListProps) {
  const made = props.outputs ?? {};
  const others = Object.fromEntries(Object.entries(made).filter(([id]) => id !== step.id));
  return mentionableOutputs(edgeContext(props), others);
}

/** LC-03: when this step's own result is taken in by a later step, its Response label is in the output's colour and says where it is used. */
function responseOutput(step: Step, props: BuildListProps, theme: ThemeKey, headSaysIt = false): { ink?: string; usedIn?: string } {
  const use = outputUseOf(step, edgeContext(props), props.outputs?.[step.id] ?? [], step.id);
  if (!use) return {};
  /* LC-07: on the map, "Used in" sits at the top right of the tile (`MapUsedIn`), so the Response line says it no second time (R1). */
  return headSaysIt ? { ink: fileInk(use.order, theme) } : { ink: fileInk(use.order, theme), usedIn: use.line };
}

/** A made piece is dragged among the pieces of its step only (`SortablePieces`), so its card tells no nesting where it is. */
const NO_NEST = () => undefined;

/** TR-03, TR-10: the kinds a made piece has a window of its own to edit in, in the composer. A command's, a text's and a file's own window has Edit (`SandboxPage`). */
const EDITS_IN_COMPOSER: ReadonlySet<Step["kind"]> = new Set<Step["kind"]>(["code", "file", "command", "text"]);

/** TR-10 Part 2b: Move up and Move down among the pieces of a step. Nothing for a piece that is not inside one. */
function MovePieceRows({ id, props }: { id: string; props: BuildListProps }) {
  const row = pieceRowOf(props.steps, props.outputs, id);
  if (!row) return null;
  const up = canMovePiece(row, -1);
  const down = canMovePiece(row, 1);
  return (
    <>
      <MenuRow phone={props.phone} disabled={!up} shortcut="moveUp" reason={up ? undefined : PIECE_ORDER_COPY.first} onSelect={() => props.onMove(id, -1)}>{PIECE_ORDER_COPY.up}</MenuRow>
      <MenuRow phone={props.phone} disabled={!down} shortcut="moveDown" reason={down ? undefined : PIECE_ORDER_COPY.last} onSelect={() => props.onMove(id, 1)}>{PIECE_ORDER_COPY.down}</MenuRow>
    </>
  );
}

/** TR-10 Part 2b: the composer's menu of a piece sent with a step: Edit, its place, its step, and Remove. */
function InsideMenu({ id, name, of, onEdit, onRemove, props }: { id: string; name: string; of: { id: string; number: string | null }; onEdit?: () => void; onRemove?: () => void; props: BuildListProps }) {
  const { phone } = props;
  return (
    <Menu.Root>
      <Menu.Trigger asChild>
        <TileOptions label={`${name} options`} phone={phone} onClick={(event) => event.stopPropagation()} />
      </Menu.Trigger>
      <Menu.Portal>
        <MenuContent align="end" sideOffset={4} style={menuSurface()} onClick={(event) => event.stopPropagation()}>
          {onEdit ? <MenuRow phone={phone} onSelect={onEdit}>{LIST_COPY.edit}</MenuRow> : null}
          <MovePieceRows id={id} props={props} />
          {of.number ? <MenuRow phone={phone} onSelect={() => props.onSelect(of.id)}>{PIECE_MENU_COPY.openStep(of.number)}</MenuRow> : null}
          {onRemove ? <RemoveRow label={MENU_COPY.removeTile} ariaLabel={MENU_COPY.removePiece(name)} phone={phone} onSelect={onRemove} /> : null}
        </MenuContent>
      </Menu.Portal>
    </Menu.Root>
  );
}

/** The kinds whose foot says facts: a command's end and time (TR-05), a plan's items and revisions (TR-06). A file's body has said its own. */
const SAYS_FACTS: ReadonlySet<Step["kind"]> = new Set<Step["kind"]>(["command", "text"]);

/** TR-06: a plan's first two items, each with its number. RP-07: all of them, uncut, where the step is read whole. */
function PlanSample({ items }: { items: readonly string[] }) {
  const reading = useStepReading();
  return (
    <ol data-testid="plan-sample" style={{ listStyle: "none", margin: 0, padding: 0, ...text(textStep.body, 400, t.text2), lineHeight: "23px" }}>
      {items.map((item, at) => (
        <li key={at} style={{ display: "flex", gap: 6, minWidth: 0 }}>
          <span style={tnum}>{at + 1}</span>
          <span style={wholeIf(reading, { minWidth: 0, overflowWrap: "anywhere", ...clamp2 })}>{item}</span>
        </li>
      ))}
    </ol>
  );
}

/** TR-07: a workflow's first nodes, numbered, each with its type at the right, and how many more there are. Never an arrow strip: its branches would be lost. */
function WorkflowSample({ facts }: { facts: WorkflowFacts }) {
  const shown = useStepReading() ? facts.nodes : facts.nodes.slice(0, WORKFLOW_TILE_NODES);
  const more = facts.nodes.length - shown.length;
  return (
    <ol data-testid="workflow-sample" style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 8, ...text(textStep.body, 400, t.text2), lineHeight: "23px" }}>
      {shown.map((node) => (
        <li key={node.key} style={{ display: "flex", alignItems: "baseline", gap: 12, minWidth: 0 }}>
          <span style={{ ...tnum, minWidth: 16, color: t.label }}>{node.at}</span>
          {/* Where a card is narrow, the type stands under the name. */}
          <span style={{ display: "flex", flexWrap: "wrap", columnGap: 12, flexGrow: 1, minWidth: 0 }}>
            <span style={{ flex: "1 1 136px", minWidth: 0, overflowWrap: "anywhere", color: t.text }}>{node.name}</span>
            <span style={{ maxWidth: "100%", overflowWrap: "anywhere", color: t.label }}>{node.type}</span>
          </span>
        </li>
      ))}
      {more > 0 ? <li style={{ paddingLeft: 28 }}>{WORKFLOW_COPY.moreNodes(more)}</li> : null}
    </ol>
  );
}

/** TR-03: a made piece's menu. A reader has the piece menu every step has (CS-05); the builder has Edit, its step, and Remove. */
function OutputMenu({ piece, of, props }: { piece: Step; of: Step | null; props: BuildListProps }) {
  const { phone } = props;
  const openStep = () => of && props.onSelect(of.id);
  if (props.reader) return <ReaderMenu step={piece} noun={refKindOf(piece)} phone={phone} inStep={of ? { number: of.number, onOpen: openStep } : undefined} />;
  return (
    <Menu.Root>
      <Menu.Trigger asChild>
        <TileOptions label={`${piece.number || stepTitle(piece)} options`} phone={phone} onClick={(event) => event.stopPropagation()} />
      </Menu.Trigger>
      <Menu.Portal>
        <MenuContent align="end" sideOffset={4} style={menuSurface()} onClick={(event) => event.stopPropagation()}>
          {props.onEditTile && EDITS_IN_COMPOSER.has(piece.kind) ? <MenuRow phone={phone} onSelect={() => props.onEditTile?.(piece.id)}>{LIST_COPY.edit}</MenuRow> : null}
          <MovePieceRows id={piece.id} props={props} />
          {of ? <MenuRow phone={phone} onSelect={openStep}>{PIECE_MENU_COPY.openStep(of.number)}</MenuRow> : null}
          <RemoveRow label={MENU_COPY.removeTile} ariaLabel={MENU_COPY.removePiece(piece.number || stepTitle(piece))} phone={phone} onSelect={() => props.onRemove(piece.id)} />
        </MenuContent>
      </Menu.Portal>
    </Menu.Root>
  );
}

const codeLabel = (step: Step): string => `${KIND_NAME.code}: ${stepTitle(step)}`;
/** RP-07: every line of a piece of code, numbered, for a step that is read whole. */
const CodeWhole = ({ step }: { step: Step }) => <LongLines numbered text={step.text} label={codeLabel(step)} testId="code-whole" />;

/** TR-03: the sample inside a made piece: three numbered lines of code, a file's preview, a command's last lines, two lines of a text. Null: nothing past its title. RP-07: `reading`, all of it. */
function outputSample(piece: Step, full: boolean, reading: boolean, props: BuildListProps): ReactNode {
  if (piece.kind === "code") {
    const lines = piece.text.replace(/(\r?\n)+$/, "").split(/\r?\n/);
    /* WD-14: what is shared, and where it changes an earlier version, stays above the code; the line over the title has said the language and the length. */
    const view = piece.codeView;
    return (
      <>
        {view && (view.notShared || view.changes || view.changesOnly) ? <CodeMonoLine step={piece} /> : null}
        <CodePartLine step={piece} />
        {!piece.text.trim() ? null : reading ? <CodeWhole step={piece} /> : <SmallCodeWell text={piece.text} lines={full ? lines.length : CODE_TILE_LINES} label={codeLabel(piece)} />}
      </>
    );
  }
  if (piece.workflow) return piece.workflow.nodes.length > 0 ? <WorkflowSample facts={piece.workflow} /> : null;
  if (piece.kind === "file") return <FileTileBody step={piece} lean onPreview={props.onEditTile ? () => props.onEditTile?.(piece.id) : undefined} />;
  if (piece.kind === "command") return piece.command && (reading ? piece.command.output : commandSampleOf(piece.command).length > 0) ? <CommandSample facts={piece.command} /> : null;
  /* TR-06: a plan shows its first two items; a revision shows none, because its line and its foot say what it changes. */
  if (piece.written?.plan) {
    const items = reading ? piece.written.plan.items.map((item) => item.text) : planSampleOf(piece.written, piece.planLinks);
    return items.length > 0 ? <PlanSample items={items} /> : null;
  }
  /* A text whose first line is its name does not say it twice. */
  const words = piece.text.trim();
  const title = stepTitle(piece);
  /* Only a whole line or sentence is left out: "Run it once, not on every read." under "Run it once" is shown as it was written. */
  const rest = words.startsWith(title) && /^(\s*$|[.:]?\s*\n|[.:]\s)/.test(words.slice(title.length)) ? words.slice(title.length).replace(/^[.:]?\s*/, "") : words;
  return rest ? <p data-testid="text-sample" style={wholeIf(full, { ...text(textStep.body, 400, t.text2), lineHeight: "23px", margin: 0, overflowWrap: "anywhere", whiteSpace: "pre-line", ...clamp2 })}>{rest}</p> : null;
}

/**
 * TR-03 (tile rule, "The card, for every kind"): a piece a step brought back, as a full card inside it: its number, its kind and two
 * facts, its name, a short sample, its facts, one Open link and its menu. `of` is the step it is drawn in; null where it is drawn on
 * its own (a quote, a post, Library). Where a page knows only a file's name (`output.step` absent) it is its number, kind and name.
 */
function OutputTile(props: { output: GroupOutput; of: Step | null; props: BuildListProps }) {
  return (
    <SortablePiece id={props.output.id} phone={props.props.phone} slot={<span aria-hidden="true" data-testid="output-slot" style={{ width: size.icon }} />}>
      {(grip) => <OutputCard {...props} grip={grip} />}
    </SortablePiece>
  );
}

function OutputCard({ output, of, grip, props }: { output: GroupOutput; of: Step | null; grip: ReactNode; props: BuildListProps }) {
  const piece = output.step ?? null;
  const { phone } = props;
  const picked = usePicked(output.id);
  const selected = props.selectedId === output.id || picked;
  const said = useSaidAbove();
  const focus = useItemRing(output.id);
  const cardRef = useCardRef(output.id, NO_NEST);
  const full = useTileFull();
  const { reader } = useReader();
  /* TR-02: the line over a piece is its kind ("Code · TypeScript · 84 lines"), never "Output". */
  const eyebrow = (piece ? cardLayoutOf(piece).eyebrow : output.eyebrow) || STEP_GROUP_COPY.file;
  const kind = piece ? refKindOf(piece) : eyebrow.split(" · ")[0];
  /* LC-03 (R4): an output a later step takes in has its colour (title and a 2px left edge) and (TR-04) says in its foot where it is used; one nobody uses has neither. */
  const theme = useResolvedTheme();
  const used = of ? outputUseOf(of, edgeContext(props), props.outputs?.[of.id] ?? [], output.id) : null;
  const ink = used ? fileInk(used.order, theme) : null;
  const usedFoot = used && of ? <UsedInFoot id={output.id} of={of.id} props={props} /> : null;
  const reading = useStepReading();
  const sample = piece ? outputSample(piece, full, reading, props) : null;
  return (
    <div
      ref={cardRef}
      role="group"
      aria-label={`${output.number ? placeNameOf(output.number, kind) : kind}: ${output.name}`}
      data-testid="output-tile"
      /* TR-04: `#node-<id>` of a piece scrolls to it (CS-02's address of a tile). */
      id={reader ? `step-${output.id}` : undefined}
      data-kind={piece?.kind}
      data-output-ink={ink ?? undefined}
      data-skel-kind="nested"
      data-skel-id={output.id}
      data-selected={selected ? "true" : undefined}
      tabIndex={0}
      {...focus.bind}
      onClick={(event) => {
        event.stopPropagation();
        if (piece) clickStep(props, output.id, event);
        else props.onSelect(output.id);
      }}
      onDoubleClick={props.reader && piece ? (event) => (event.stopPropagation(), props.onEditTile?.(output.id)) : undefined}
      onKeyDown={(event) => {
        if (event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) {
          event.preventDefault();
          event.stopPropagation();
          /* CS-02: on the build page Enter opens the piece's window, as a double click does. */
          if (props.reader && piece && event.key === "Enter") props.onEditTile?.(output.id);
          else props.onSelect(output.id);
        }
      }}
      style={{ ...tileStyle, padding: 12, ...ITEM_GRID, outline: "none", ...focus.ring, cursor: "pointer", ...colourEdge(piece?.colour, selected), ...(ink ? { borderLeft: `2px solid ${ink}` } : null), ...(selected ? { boxShadow: SELECT_RING } : null) }}
    >
      {grip}
      <InnerNumber number={output.number} />
      {/* The number stands on the eyebrow's line, so the kind, the name and the sample share one left edge. */}
      <div style={{ ...ITEM_HEAD, alignItems: "flex-start" }}>
        <div style={{ flex: "1 1 auto", minWidth: 0, display: "flex", flexDirection: "column" }}>
          <span data-testid="output-eyebrow" style={{ ...text(textStep.meta, 400, t.label), lineHeight: "19px", overflowWrap: "anywhere" }}>{eyebrow}</span>
          <span data-output-title="" style={{ ...ITEM_NAME, ...(piece?.kind === "command" ? { fontFamily: DM_MONO, fontWeight: 400 } : null), ...(ink ? { color: ink } : null) }}><FindHit text={output.name} /></span>
        </div>
        <RebuildMark id={output.id} />
        {piece ? <CardColour step={piece} phone={phone} inMenu /> : null}
        {/* TR-11: on a phone the 44 target stands on the eyebrow's line and takes no height of its own. */}
        {piece ? phone ? <span style={{ display: "inline-flex", flexShrink: 0, margin: "-12px 0" }}><OutputMenu piece={piece} of={of} props={props} /></span> : <OutputMenu piece={piece} of={of} props={props} /> : null}
      </div>
      <div data-item-tail="" style={{ ...ITEM_BODY, display: "flex", flexDirection: "column", gap: 8 }}>
        {piece ? (
          <>
            {/* The line above the title has said the kind and its facts (LC-04). */}
            {sample ? <SaidAboveProvider said={{ ...said, kindLine: eyebrow }}>{sample}</SaidAboveProvider> : null}
            <LinkLines lines={[...callsOf(piece.id, props.steps), ...definesOf(piece.id, props.steps)]} onOpen={props.onSelect} indent={0} />
            <MentionedLine to={refTo({ kind: "node", id: piece.id })} phone={phone} />
            <TileIndentContext.Provider value={0}>
              <TileFoot step={piece} props={props} withGoes={false} usedIn={usedFoot} facts={SAYS_FACTS.has(piece.kind) || piece.workflow ? cardLayoutOf(piece).footer : []} link={openLink(piece, kind, props)} />
            </TileIndentContext.Provider>
          </>
        ) : usedFoot}
      </div>
    </div>
  );
}

/** The row under a step's text, and the words at its right. */
const footRow = (indent: number): CSSProperties => ({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: 8,
  paddingLeft: indent,
  minHeight: 22,
});


/* ── a session's head (SessionHead.tsx) and what sits under it ── */

/** CA-04 P6, CA-05: what the session worked until, when it runs, and how it went: one quiet line each, under an open session's head. */
function SessionLines({ session, setup, phone = false, onOpenSetupItem }: { session: SourceSession; setup?: readonly SetupEntry[]; phone?: boolean; onOpenSetupItem?: (key: string, entry: SetupEntry) => void }) {
  const { onGoTo } = useContext(ListRefsContext);
  return (
    <>
      {session.sameStageAs ? <DotLine testId="same-stage-line">{WORKSTREAM_HEAD_COPY.sameStage(session.sameStageAs)}</DotLine> : null}
      {session.goal ? (
        <DotLine testId="goal-line" dot={session.goal.reached ? t.evidence : t.label}>
          {session.goal.line}
        </DotLine>
      ) : null}
      {session.runsWhen ? <DotLine testId="runs-when-line">{session.runsWhen}</DotLine> : null}
      <SessionFactsLine facts={session.facts} beside={session.beside} phone={phone} onGoTo={onGoTo} />
      {/* SW-05 Part 1: what was in place for the whole session, under its facts line. */}
      {setup?.length ? <SetupRow sessionKey={session.key} sessionNumber={session.number} entries={setup} phone={phone} onOpen={onOpenSetupItem} /> : null}
      {(session.lines ?? []).map((line) => (
        <DotLine key={line} testId="session-detail-line">
          {line}
        </DotLine>
      ))}
    </>
  );
}

/* ── the uses row ── */

function Suggestion({ label, onAccept, onDismiss }: { label: string; onAccept: () => void; onDismiss: () => void }) {
  const accept = useInteractive<HTMLButtonElement>();
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 8,
        height: 28,
        padding: "0 4px 0 8px",
        boxSizing: "border-box",
        borderRadius: 6,
        border: `1px dashed ${t.line}`,
        ...text(textStep.meta, 400, t.text2),
        whiteSpace: "nowrap",
        maxWidth: "100%",
      }}
    >
      <span style={{ ...ellipsis, minWidth: 0 }}>{label}</span>
      <button
        type="button"
        data-hit=""
        {...accept.handlers}
        onClick={(event) => {
          event.stopPropagation();
          onAccept();
        }}
        style={{
          ...CONTROL,
          ...(accept.state.hovered ? { background: hoverFill() } : null),
          height: size.controlSmall,
          padding: `0 ${space[2]}px`,
          boxSizing: "border-box",
          borderRadius: r.chip,
          ...text(textStep.meta, 500, t.text),
          cursor: "pointer",
          flexShrink: 0,
          ...ring(accept.state.focusVisible),
        }}
      >
        Accept
      </button>
      <TextButton
        onClick={(event) => {
          event.stopPropagation();
          onDismiss();
        }}
        style={{ ...TEXT_LINK_BOX, ...text(textStep.meta, 400, t.text2), flexShrink: 0 }}
      >
        Dismiss
      </TextButton>
    </span>
  );
}

/**
 * What a step's "Uses" row holds: the suggestions waiting on it, and whether it goes into the result. MV-03: what it takes in is
 * drawn as tabs on its top edge (`UsesTabs`), not here.
 */
function usesParts(step: Step, props: Pick<BuildListProps, "suggestions" | "intoResult" | "reader">, withGoes: boolean) {
  const mine = props.reader ? [] : props.suggestions.filter((suggestion) => suggestion.stepId === step.id);
  const goes = withGoes && props.intoResult.has(step.id);
  return { mine, goes, any: mine.length > 0 || goes };
}

function UsesRow({
  step,
  props,
  withGoes = true,
}: {
  step: Step;
  props: Pick<BuildListProps, "steps" | "names" | "suggestions" | "intoResult" | "onAccept" | "onDismiss" | "onSelect" | "reader">;
  withGoes?: boolean;
}) {
  const { mine, goes, any } = usesParts(step, props, withGoes);
  if (!any) return null;
  return (
    <>
      {mine.length > 0 ? <Quiet>Uses</Quiet> : null}
      {mine.map((suggestion) => (
        <Suggestion
          key={suggestionKey(suggestion.use)}
          label={`${suggestion.label} · ${suggestion.reason}`}
          onAccept={() => props.onAccept(suggestion)}
          onDismiss={() => props.onDismiss(suggestion)}
        />
      ))}
      {goes ? <GoesInto /> : null}
    </>
  );
}

function GoesInto() {
  return (
    <>
      <Quiet>Outputs</Quiet>
      <Pill tone="evidence">Result</Pill>
    </>
  );
}

/* ── a title, renamed in place ── */

function RenameField({ label, draft, placeholder, phone, onDraft, onFinish }: { label: string; draft: string; placeholder: string; phone: boolean; onDraft: (value: string) => void; onFinish: (save: boolean) => void }) {
  return (
    <input
      autoFocus
      aria-label={label}
      value={draft}
      maxLength={80}
      placeholder={placeholder}
      onChange={(event) => onDraft(event.target.value)}
      onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === "Enter") onFinish(true);
        if (event.key === "Escape") onFinish(false);
      }}
      onBlur={() => onFinish(true)}
      style={{ ...wellField, flexGrow: 1, minWidth: 0, height: 28, padding: "0 8px", fontSize: phone ? 16 : 14, fontWeight: 500 }}
    />
  );
}


/** "Makes brand-guide.md", quiet, under a step's text. */
function MadeLine({ names }: { names: readonly string[] | undefined }) {
  const INDENT = useTileIndent();
  const line = madeLine(names ?? []);
  return line ? <Quiet style={{ paddingLeft: INDENT, overflowWrap: "anywhere" }}>{line}</Quiet> : null;
}

/* ── what every tile shares (CA-15 P10): its header, its menu and its footer ── */

/** A tile's rename: asked for from its menu, started once the menu has closed (closing returns focus to its button, which would end an edit opened sooner). */
function useRename(step: Step, props: BuildListProps) {
  const [renaming, setRenaming] = useState(false);
  const [draft, setDraft] = useState("");
  const next = useRef(false);
  const finish = (save: boolean) => {
    setRenaming(false);
    if (save && draft.trim() !== (step.title ?? "")) props.onRename(step.id, draft);
  };
  return {
    renaming,
    draft,
    setDraft,
    finish,
    ask: () => {
      next.current = true;
    },
    onCloseAutoFocus: (event: Event) => {
      if (!next.current) return;
      event.preventDefault();
      next.current = false;
      setDraft(step.title ?? "");
      setRenaming(true);
    },
  };
}

/** The ⋯ menu at the right of a tile's header: rename, copy together, move, colour, session, then Remove tile. */
function TileMenu({ step, noun, index, last, props, rename }: { step: Step; noun: string; index: number; last: boolean; props: BuildListProps; rename: ReturnType<typeof useRename> }) {
  const { phone } = props;
  const can = useCanMove(step.id, index, last);
  if (props.reader) return <ReaderMenu step={step} noun={noun} phone={phone} />;
  return (
    <Menu.Root>
      <Menu.Trigger asChild>
        <TileOptions label={`${menuName(step)} options`} phone={phone} onClick={(event) => event.stopPropagation()} />
      </Menu.Trigger>
      <Menu.Portal>
        <MenuContent align="end" sideOffset={4} style={menuSurface()} onClick={(event) => event.stopPropagation()} onCloseAutoFocus={rename.onCloseAutoFocus}>
          <LinkRows step={step} phone={phone} />
          {props.onEditTile ? <MenuRow phone={phone} onSelect={() => props.onEditTile?.(step.id)}>{LIST_COPY.edit}</MenuRow> : null}
          <MenuRow phone={phone} onSelect={rename.ask}>Rename</MenuRow>
          <ConvertRows step={step} phone={phone} />
          <CopyTogetherRow step={step} phone={phone} />
          <SendSeparatelyRow step={step} props={props} />
          <SubagentRow step={step} props={props} />
          {props.onSetupPrompt && !step.subagent && (step.kind === "agent" || step.kind === "team") ? <SetupPromptRows step={step} phone={phone} on={props.onSetupPrompt} /> : null}
          <MenuRow phone={phone} disabled={!can(-1)} shortcut="moveUp" reason={moveReason("tile", -1, !can(-1))} onSelect={() => props.onMove(step.id, -1)}>Move up</MenuRow>
          <MenuRow phone={phone} disabled={!can(1)} shortcut="moveDown" reason={moveReason("tile", 1, !can(1))} onSelect={() => props.onMove(step.id, 1)}>Move down</MenuRow>
          <DuplicateRow step={step} phone={phone} />
          <ColourMenuRow step={step} phone={phone} anchor={() => cardOf(step.id)} />
          <UngroupRow step={step} phone={phone} />
          <SessionTileRows step={step} phone={phone} />
          <RemoveRow label={MENU_COPY.removeTile} ariaLabel={MENU_COPY.removeStep(step.number)} phone={phone} shortcut={phone ? undefined : <span aria-hidden="true" style={COUNT}>{shortcutLabel("remove")}</span>} onSelect={() => props.onRemove(step.id)} />
        </MenuContent>
      </Menu.Portal>
    </Menu.Root>
  );
}

/**
 * Synth 09: the tile's titled text boxes, one row each under its title: Raised, radius 8, padded 6 10, the title 13/500 and
 * the Expand glyph at the right. Pressing one opens that box in the notepad over the tile's window. Untitled boxes do not show.
 */
function BoxRows({ step, phone }: { step: Step; phone: boolean }) {
  const { onOpenBox } = useContext(ListRefsContext);
  const { reader } = useReader();
  /* LC-04: the Response box ("What it built") is not a row of its own where the tile draws its Response line. */
  const said = useSaidAbove();
  const responseSaid = repeats(said, { kind: "whatItBuilt" });
  /* CS-02: a build's own titled text boxes (`payload.text_boxes`, Synth 08) are rows too, so a reader keeps what it had: `box:<n>`. */
  const boxes = [...(step.boxTitles ?? []).filter((box) => !(responseSaid && box.field === "Response")), ...(reader ? (step.boxes ?? []).map((box, at) => ({ field: `box:${at}`, title: box.title })) : [])];
  if (boxes.length === 0) return null;
  return (
    <ul data-testid="tile-box-rows" data-no-drag="" style={BOX_ROWS}>
      {boxes.map((box) => (
        <li key={box.field} style={{ minWidth: 0 }}>
          <BoxRow title={box.title} field={box.field.startsWith("box:") ? "Text" : box.field} phone={phone} onOpen={onOpenBox ? () => onOpenBox(step.id, box.field) : undefined} />
        </li>
      ))}
    </ul>
  );
}

/**
 * A tile's header: the number in its square, a type line (11.5, `--label`) with the title under it (14 / 500, one line, an
 * ellipsis), the colour (only when one is set) and the ⋯ menu. The drag handle is drawn while the tile is hovered or has focus.
 */
function TileHeader({ step, nest, phone, typeLine: kindLine, typeTestId, title, menu: listMenu, selected = false }: { step: Step; nest: ReturnType<typeof useNestTile>; phone: boolean; typeLine: ReactNode; typeTestId: string; title: ReactNode; menu: ReactNode; selected?: boolean }) {
  const variant = useTileVariant();
  const onMap = variant.variant === "map";
  /* LP-05: a step that is a turn of a loop says which: "Prompt · turn 1". The Map draws turns itself (LP-11). */
  const turn = useLinksHeld().groups?.turnOf.get(step.id);
  const typeLine = turn && !onMap ? <>{kindLine}<span data-testid="turn-of">{` · ${LINK_GROUP_COPY.turn(turn.n)}`}</span></> : kindLine;
  const menu = onMap ? (variant.menu ?? null) : listMenu;
  const badge = variant.badge ?? step.number;
  /* BP-04: a step shown in full wraps its kind line rather than cutting it. */
  const brief = useBrief() > 0;
  const reading = useContext(ReadingListContext);
  const full = useTileFull();
  const output = onMap ? variant.output : undefined;
  if (phone) {
    /* Prompt 23: on a phone, a header row (the grip, the number box, the kind's icon at 16 and the kind 13 Text 2, the first
       titled box's title at the right), then the title 15/600 under it. The boxes themselves open from the step's sheet. */
    const boxTitle = step.boxes?.[0]?.title;
    return (
      <div data-testid="tile-head-phone" style={{ display: "flex", flexDirection: "column", gap: space[1], minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: space[2], minWidth: 0 }}>
          {onMap || brief || reading ? null : <DragHandle label={`Move ${gripName(step)}`} nest={nest} />}
          <StepNumber id={step.id} number={step.number} selected={selected}>{badge}</StepNumber>
          <span aria-hidden="true" style={{ display: "inline-flex", color: t.text2, flexShrink: 0 }}>
            <MobileIcon name={KIND_ICON[step.kind] ?? "prompt"} size={16} />
          </span>
          <span data-testid={typeTestId} style={wholeIf(full, { ...text(textStep.meta, 400, t.text2), lineHeight: "16px", flex: "1 1 auto", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" })}>
            {typeLine}
          </span>
          {output ? <MapUsedIn output={output} /> : null}
          {boxTitle ? (
            <span data-testid="tile-box-title" style={{ ...text(textStep.meta, 400, t.text2), lineHeight: "16px", maxWidth: "40%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flexShrink: 1 }}>
              {boxTitle}
            </span>
          ) : null}
          {onMap ? null : <CardColour step={step} phone={phone} inMenu />}
          {menu}
        </div>
        <OutputTitle output={output}>{title}</OutputTitle>
        <RouteLine step={step} />
        {brief ? null : <RebuildMark id={step.id} />}
        {step.gate ? <GateLine gate={step.gate} /> : null}
        {step.waitsFor ? <WaitsLine waitsFor={step.waitsFor} /> : null}
        {brief ? null : <StepInputs stepId={step.id} />}
      </div>
    );
  }
  return (
    <>
    <div style={TILE_HEAD}>
      {onMap || brief || reading ? null : <DragHandle label={`Move ${gripName(step)}`} nest={nest} />}
      <StepNumber id={step.id} number={step.number} selected={selected}>{badge}</StepNumber>
      <div style={TILE_TEXT}>
        {output ? (
          <span style={{ display: "flex", alignItems: "baseline", gap: space[2], minWidth: 0, paddingRight: variant.headRoom }}>
            <span data-testid={typeTestId} style={{ ...wholeIf(full, TILE_EYEBROW), flex: "1 1 auto", minWidth: 0 }}>
              {typeLine}
            </span>
            <MapUsedIn output={output} />
          </span>
        ) : (
          <span data-testid={typeTestId} style={wholeIf(full, TILE_EYEBROW)}>
            {typeLine}
          </span>
        )}
        <OutputTitle output={output}>{title}</OutputTitle>
        <RouteLine step={step} />
        {brief ? null : <RebuildMarkLine id={step.id} />}
        <BoxRows step={step} phone={phone} />
        {step.gate ? <GateLine gate={step.gate} /> : null}
        {step.waitsFor ? <WaitsLine waitsFor={step.waitsFor} /> : null}
      </div>
      {onMap ? null : <CardColour step={step} phone={phone} inMenu />}
      {menu}
    </div>
    {brief ? null : <StepInputs stepId={step.id} indent={TILE_INDENT} />}
    </>
  );
}

/** LC-07: "Used in Step 4 and Step 6" at the right of a map tile's kind line, in the output's colour, at meta size, on the kind line's own line height. */
function MapUsedIn({ output }: { output: NonNullable<TileVariant["output"]> }) {
  return (
    <span data-testid="map-used-in" data-output-order={output.order} style={{ ...TILE_EYEBROW, color: output.ink, flex: "0 1 auto", maxWidth: "60%" }}>
      {output.usedIn}
    </span>
  );
}

/**
 * LC-07: a map tile's title in its output's colour. The title reads `--text` (or `--text2` while it is the automatic one), so the
 * wrapper re-declares both from the output's ink and lays out as if it were not there.
 */
function OutputTitle({ output, children }: { output?: TileVariant["output"]; children: ReactNode }) {
  if (!output || !children) return <>{children}</>;
  return (
    <span data-testid="map-output-title" data-output-ink={output.ink} style={{ display: "contents", ["--text" as string]: output.ink, ["--text2" as string]: output.ink }}>
      {children}
    </span>
  );
}

/** A tile's title: one line, an ellipsis, in `--text2` while it is the automatic one. */
function TileTitle({ step, rename, noun, phone }: { step: Step; rename: ReturnType<typeof useRename>; noun: string; phone: boolean }) {
  const isDefault = step.title === null;
  const titleStyle = useTitleStyle();
  const full = useTileFull();
  /* LC-04 (Decision 5): the session's head says this title once. */
  const sessionSaid = useTitleSaid(step);
  if (sessionSaid && !rename.renaming) return null;
  return rename.renaming ? (
    <RenameField label={`Title of step ${step.number}`} draft={rename.draft} placeholder={step.defaultTitle} phone={phone} onDraft={rename.setDraft} onFinish={rename.finish} />
  ) : (
    <h3 data-default-title={isDefault ? "true" : undefined} title={stepTitle(step)} style={wholeIf(full, { ...titleStyle, ...(isDefault && step.command ? { fontFamily: DM_MONO, fontWeight: 400 } : isDefault ? { color: t.text2 } : null) })}>
      {/* Prompt 23: no app or harness mark beside a name on a phone; the name stays as plain text. */}
      {(step.kind === "tool" || step.kind === "repo") && !phone ? (
        <MarkedName name={step.kind === "tool" ? (step.tool ?? stepTitle(step)) : "github"} after={customMark(step)}>
          <FindHit text={stepTitle(step)} />
        </MarkedName>
      ) : (
        <FindHit text={stepTitle(step)} />
      )}
    </h3>
  );
}

/** RT-03: a custom tool's connection mark, after its name, where it has one. */
function customMark(step: Step): ReactNode {
  return step.kind === "tool" && step.app?.custom ? <ConnectionMark connection={step.app.connection} /> : null;
}

/** The one text link at the right of a tile's footer: "Open prompt", "Show agents". It does not reach the tile's own click; "Open prompt" selects the prompt through its handler (F11). */
function FooterLink({ phone, onClick, expanded, children }: { phone: boolean; onClick: () => void; expanded?: boolean; children: ReactNode }) {
  return (
    <TextButton
      target={phone}
      aria-expanded={expanded}
      style={{ ...FOOT_LINK, ...textLinkBox(phone), userSelect: "none" }}
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
    >
      {children}
    </TextButton>
  );
}

/** What stands above a tile's footer: its "Uses" chips. Not drawn when it has none. */
function ExtraRow({ step, props, withGoes = true }: { step: Step; props: BuildListProps; withGoes?: boolean }) {
  const INDENT = useTileIndent();
  // MS-05: the map's lines carry what a tile uses, so it has no Uses chips.
  if (useOnMap()) return null;
  if (!usesParts(step, props, withGoes).any) return null;
  return (
    <div style={footRow(INDENT)}>
      <UsesRow step={step} props={props} withGoes={withGoes} />
    </div>
  );
}

/** A tile's number by its id, anywhere in the build. */
function numberIn(steps: readonly Step[], id: string): Step["number"] | undefined {
  for (const step of steps) {
    if (step.id === id) return step.number;
    const inner = numberIn(step.children, id);
    if (inner !== undefined) return inner;
  }
  return undefined;
}

/** The facts a foot has room for are three: the conversation count takes the last place, and the step's own facts the two before it. */
const withCounts = (facts: readonly string[], counts: string | null): readonly string[] => (counts ? [...facts.slice(0, 2), counts] : facts);

/** CM-04: the step's help line, on a row of its own under the foot; nothing when no request attaches it. */
function HelpStepLine({ id, indent }: { id: string; indent: number }) {
  if (!useHelpRequest("step", id)) return null;
  return (
    <div style={{ display: "flex", marginTop: 4 }}>
      <HelpRequestLine size="step" id={id} indent={indent} />
    </div>
  );
}

/**
 * The foot of every tile: its "Uses" chips, then one mono line of at most three counted facts with at most one link. "Send
 * with the step above" shares that line, so a tile that can take it needs no row of its own.
 */
function TileFoot({ step, props, link, facts, withGoes = true, usedIn }: { step: Step; props: BuildListProps; link?: ReactNode; facts?: readonly string[]; withGoes?: boolean; /** TR-04: a piece inside a step: "Used in 5 and 7", first on the line. */ usedIn?: ReactNode }) {
  const INDENT = useTileIndent();
  const nest = useNestAvailable(step);
  const onMap = useOnMap();
  const brief = useBrief() > 0;
  /* CS-07: "3 comments · 1 suggestion" in the foot; nothing at zero, and nothing where no page gave counts. */
  /* SW-03a P5: a step's foot counts its whole group (what was sent with it and its outputs); a tile inside it, only its own. */
  const ids = groupCountIds(step, props.outputs);
  /* TR-03: on the List every piece the step brought back is drawn as its own card with its own count, so the step does not count it again; the map draws no pieces and counts them all. */
  const count = usePieceCount("node", onMap ? ids : groupCountIds(step));
  /* CS-08: a step that took a suggestion says so in its foot, and nothing more of the credit (the window has the rest). The count is the build's own, so it stays when the comment is deleted.
     CN-03 H8, H15, H26: merged with where the step travelled, "2 new comments · 2 posts · 3 rebuilds", each a link; on the map only new comments and posts. */
  const parts = useCountRowParts({ count, used: step.credit?.kind === "suggested", ids, onMap });
  const talk = countRowWords(parts);
  /* SW-03 P1: on the map a group's tiles are counted, not drawn. */
  const group = useMapGroupCounts(step, props);
  const counts = [group, talk].filter(Boolean).join(" · ") || null;
  const reachValue = useStepReachValue();
  const linked = parts.some((part) => part.key === "newComments" || part.key === "posts" || part.key === "rebuilds" || (part.key === "suggestions" && Boolean(reachValue?.onOpenSuggestions)));
  /* CN-03 H26 opened: the step in each rebuild, under the step; choosing rebuilds again closes it. */
  const [rebuildsOpen, setRebuildsOpen] = useState(() => reachValue?.openRebuilds === step.id);
  const rebuilds = useStepReach(ids).rebuilds;
  const panelId = `step-rebuilds-${step.id}`;
  /* TR-04: a step whose own result is used says so in its foot, unless its Response line does (`responseOutput`) or the map's head.
     A piece inside a step says it first in its foot, as a line its step's window can outline (`usedIn`). */
  const users = onMap || step.reply || usedIn ? [] : usersOf(edgeContext(props), step.id);
  const usedWords = users.length > 0 ? EDGES_COPY.usedInNumbers(users) : null;
  const row = linked ? <StepCountRow parts={parts} lead={[usedWords, group].filter((words): words is string => Boolean(words))} stepId={step.id} ids={ids} open={rebuildsOpen} controls={panelId} onToggle={() => setRebuildsOpen((was) => !was)} /> : undefined;
  /* LC-04: what the tile already draws above its foot (a check's "since" line, an agent's listed prompts) is not said again. */
  const said = useSaidAbove();
  const routed = useContext(RouteBuildContext) !== null;
  /* CN-12: "1 variable" says what rebuilds put there, once one has; and just after Copy, "Share what you got" stands in the foot. */
  const filled = useMemo(() => (step.kind === "prompt" || step.kind === "system_prompt" ? filledIn(step.text, rebuilds) : []), [step.kind, step.text, rebuilds]);
  const own = facts ?? footerFactsOf(step, (id) => numberIn(props.steps, id) ?? pieceOf({ outputs: props.outputs }, id)?.piece.number, { words: false, said, routed });
  const withFilled = filled.length > 0 ? own.map((fact) => (/^\d+ variables?$/.test(fact) ? FILLED_COPY.filled(filled) : fact)) : own;
  /* LP-02: a piece that holds the design of a loop, a fan-out or a group says which, with a link to it. The map draws those as lines (LP-11). */
  const defines = useDefinesMark(onMap ? null : step, props.onGoTo, props.phone);
  /* LP-05: what brought a group's replies together says which: "Combines 1.2, 1.3 and 1.4". */
  const combines = useLinksHeld().groups?.combines.get(step.id);
  const before = combines && !onMap ? <span data-testid="combines">{combines}{usedIn ? " · " : null}{usedIn}</span> : usedIn;
  const canShare = useCanShare(step.id);
  const foot = canShare ? (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 12 }}>
      <ShareWhatYouGot id={step.id} />
      {link}
    </span>
  ) : link;
  if (brief) return null;
  return (
    <>
      <MapSettingsRows step={step} />
      <ExtraRow step={step} props={props} withGoes={withGoes} />
      {/* UX-02 P10: a prompt step tile in the composer does not show its word count. MS-05: on the map, no link and no nest buttons. */}
      <TileFooter lead={defines} first={before} facts={withCounts(withFilled, [usedWords, counts].filter(Boolean).join(" · ") || null)} link={onMap ? null : foot} extra={nest && !onMap ? <NestButtons step={step} phone={props.phone} /> : null} indent={INDENT} last={row} plain={Boolean(step.command || step.madeIn)} />
      {rebuildsOpen && !onMap && rebuilds.length > 0 ? <StepRebuildsPanel id={panelId} rebuilds={rebuilds} place={stepLabel(step.number)} phone={props.phone} indent={INDENT} /> : null}
      {/* CM-04: a request for help attaches this step: "Help requested for this step · 1 post, answered". */}
      {onMap ? null : <HelpStepLine id={step.id} indent={INDENT} />}
    </>
  );
}

/**
 * SW-03 P1: what the map's tile counts of its group: the tiles sent with it it does not draw (an attachment shown with the Files or
 * Picture part is drawn, so not counted) and its outputs. A check's files are its test cases, counted by its own facts. Null on the
 * List, where the whole group is drawn.
 */
function useMapGroupCounts(step: Step, props: BuildListProps): string | null {
  const { variant } = useTileVariant();
  const shown = useShownAttachments(step);
  const said = useSaidAbove();
  if (drawsGroup(variant) || step.inside || step.kind === "check") return null;
  const sent = (step.sentWith?.length ?? 0) + (step.attachments?.length ?? 0) - shown.length;
  // LC-02: where the outputs are drawn beside the tile (the map visualiser) they are not counted again.
  return groupCounts({ sent, outputs: props.outputs?.[step.id]?.length ?? 0, outputsShown: said.outputsShown === true });
}

/* ── a prompt's card ── */

function StepCard({ step, index, last, props }: { step: Step; index: number; last: boolean; props: BuildListProps }) {
  const INDENT = useTileIndent();
  const focus = useItemRing(step.id);
  const { phone, selectedId } = props;
  const can = useCanMove(step.id, index, last);
  const picked = usePicked(step.id);
  const selected = selectedId === step.id || picked;
  const title = stepTitle(step);
  const isDefault = step.title === null;
  /* LC-04 (Decision 4): a prompt its maker never named. Its text is its name inside its own tile, so it draws no title line there. */
  const untitled = isUntitled(step);
  /* LC-04 (Decision 5): the one step of a session whose title it shares: the session's head says the title once. */
  const sessionSaid = useTitleSaid(step);
  const { alsoIn: repeated } = useContext(ListRefsContext);
  const alsoIn = repeated?.get(step.id);
  const [renaming, setRenaming] = useState(false);
  const [draft, setDraft] = useState("");
  const [over, setOver] = useState(false);
  const { ref: textRef } = useClamped<HTMLParagraphElement>(step.text);
  const outputTheme = useResolvedTheme();
  /* LC-07: the map's head says where this step's output is used. */
  const onMapHead = Boolean(useTileVariant().output);
  const open = props.onOpenPrompt ? () => props.onOpenPrompt?.(step.id) : undefined;
  const editable = step.kind === "prompt";

  /* Rename starts once the menu has closed: closing returns focus to the menu's button, which would blur a field
     opened any earlier and end the edit. */
  const renameNext = useRef(false);
  const nameNext = useRef(false);
  const finish = (save: boolean) => {
    setRenaming(false);
    if (save && draft.trim() !== (step.title ?? "")) props.onRename(step.id, draft);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === "Enter") {
      event.preventDefault();
      open?.();
    } else if (event.key === " ") {
      event.preventDefault();
      props.onSelect(step.id);
    }
  };

  const nest = useNestTile(step.id);
  const cardRef = useCardRef(step.id, nest.setRef);
  const takesDrops = Boolean(props.fine && props.onDropOnStep);
  const carriesFiles = (event: DragEvent) => Array.from(event.dataTransfer?.types ?? []).includes("Files");
  const showText = useShows("text");
  const titleStyle = useTitleStyle();
  /* BP-04 (BP README Decision 4): on the build page a step can be shown in full in place: every line, with its line breaks. */
  const full = useTileFull();
  const brief = useBrief();
  const short = brief > 0 && !full ? { ...text(textStep.body, 400, t.text), lineHeight: "22px", margin: 0, overflowWrap: "anywhere" as const, ...briefLines(brief) } : null;
  /* TR-01: a prompt's title and body from the one card layout. A Summary, and a prompt with marked changes (its marks sit on its
     words as written), keep the text as it was drawn. */
  const plain = !step.summary && !step.changes?.length;
  const layout = plain ? promptCardOf(step, { all: full || brief > 0 }) : null;
  const layoutTitle = layout && !(step.trigger && step.title === null) ? layout.title : null;
  const layoutBody = layout ? (full ? fullBodyOf(step.text, layout.titleIsFirstLine) : layout.body) : null;

  return (
    <div
      ref={cardRef}
      {...nest.surface}
      role="group"
      aria-label={step.summary ? `${SUMMARY_COPY.title}: ${step.title ?? "untitled"}` : `${stepLabel(step.number)}: ${step.title ?? "untitled"}`}
      data-testid="step-card"
      data-kind={step.summary ? "summary" : "prompt"}
      data-selected={selected ? "true" : undefined}
      tabIndex={0}
      {...focus.bind}
      onClick={(event) => clickStep(props, step.id, event)}
      // F17: a click selects; a double click opens the prompt window, as Edit in the right panel does.
      onDoubleClick={open}
      onKeyDown={onKeyDown}
      onDragEnter={takesDrops ? (event) => {
        if (!carriesFiles(event)) return;
        event.preventDefault();
        setOver(true);
      } : undefined}
      onDragOver={takesDrops ? (event) => {
        if (!carriesFiles(event)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
        setOver(true);
      } : undefined}
      onDragLeave={takesDrops ? (event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(false);
      } : undefined}
      onDrop={takesDrops ? (event) => {
        if (!carriesFiles(event)) return;
        event.preventDefault();
        setOver(false);
        const files = Array.from(event.dataTransfer.files);
        if (files.length > 0) props.onDropOnStep?.(step.id, files);
      } : undefined}
      style={{ ...tileCard(selected || over, props.phone), outline: "none", ...focus.ring, cursor: "pointer", ...colourEdge(step.colour, selected || over), ...(nest.takes ? TAKES : null), ...nest.touchStyle }}
    >
      {/* LC-04: the Response line under the text says what the "What it built" box row would. */}
      <SaidAboveProvider said={step.reply ? { responseShown: true } : {}}>
      <TileHeader
        selected={selected}
        step={step}
        nest={nest}
        phone={phone}
        typeLine={
          alsoIn ? (
            <>
              {cardLayoutOf(step).eyebrow}
              {/* SV-07 P7: a tile of the same chat imported again, under its kind line. */}
              <span data-testid="also-in" style={{ display: "block" }}>
                {REPEAT_COPY.alsoIn(alsoIn)}
              </span>
            </>
          ) : (
            cardLayoutOf(step).eyebrow
          )
        }
        typeTestId="prompt-eyebrow"
        title={
          renaming ? (
            <RenameField label={`Title of step ${step.number}`} draft={draft} placeholder={step.defaultTitle} phone={phone} onDraft={setDraft} onFinish={finish} />
          ) : sessionSaid ? null : layoutTitle ? (
            /* TR-01: the card layout's title: the maker's own, else the prompt's first line. The body never says it again. */
            <h3 data-default-title={isDefault ? "true" : undefined} title={layoutTitle} style={wholeIf(full || brief > 0, titleStyle)}>
              <FindHit text={layoutTitle} />
            </h3>
          ) : (showText && (untitled || (isDefault && props.reader && !step.trigger))) ? null : (
            /* SW-05a Part 5: a Trigger is called by its event, so the reader sees that title even with the words shown. */
            /* F42: the title alone, as every tile's (F44): the maker's own, else the first eight words; the place is the badge. F17: no
               pencil; Rename is in the menu and in the prompt window. */
            <h3 data-default-title={isDefault ? "true" : undefined} title={title} style={wholeIf(full || brief > 0, { ...titleStyle, ...(isDefault ? { color: t.text2 } : null) })}>
              {/* LC-04 (Decision 4): where its text does not show, an untitled prompt is called by its first words, in quotes. */}
              <FindHit text={untitled ? untitledWords(step) : title} />
            </h3>
          )
        }
        menu={
          props.reader ? <ReaderMenu step={step} noun="Prompt" phone={phone} /> : editable ? (
          <Menu.Root>
            <Menu.Trigger asChild>
              <TileOptions label={`${menuName(step)} options`} phone={phone} onClick={(event) => event.stopPropagation()} />
            </Menu.Trigger>
            <Menu.Portal>
              <MenuContent
                align="end"
                sideOffset={4}
                style={menuSurface()}
                onClick={(event) => event.stopPropagation()}
                onCloseAutoFocus={(event) => {
                  /* CA-10: "Add file name" opens a field in Details; the closing menu must not take focus
                     back to its trigger after the field has it, so the ask runs once the menu has let go. */
                  if (nameNext.current) {
                    event.preventDefault();
                    nameNext.current = false;
                    props.onNameMade?.(step.id);
                    return;
                  }
                  if (!renameNext.current) return;
                  event.preventDefault();
                  renameNext.current = false;
                  setDraft(step.title ?? "");
                  setRenaming(true);
                }}
              >
                <LinkRows step={step} phone={phone} />
                {props.onEditTile ? <MenuRow phone={phone} onSelect={() => props.onEditTile?.(step.id)}>{LIST_COPY.edit}</MenuRow> : null}
                <MenuRow phone={phone} onSelect={() => (renameNext.current = true)}>Rename</MenuRow>
                <ConvertRows step={step} phone={phone} />
                <MenuRow phone={phone} disabled={!open} reason={REASONS.readAll} onSelect={open}>Read all</MenuRow>
                <CopyTogetherRow step={step} phone={phone} />
                <SendSeparatelyRow step={step} props={props} />
                <SubagentRow step={step} props={props} />
                {step.attachments?.length ? (
                  <MenuRow
                    phone={phone}
                    onSelect={() =>
                      void downloadPromptWithFiles(step).then(
                        (missing) => {
                          if (missing.length > 0) toast(`Left out ${missing.join(", ")}: ${missing.length === 1 ? "it" : "they"} couldn't be fetched.`);
                        },
                        () => toast.error("Couldn't download the files. Try again."),
                      )
                    }
                  >
                    {ATTACHMENT_COPY.downloadWithFiles}
                  </MenuRow>
                ) : null}
                {props.onAttach ? <MenuRow phone={phone} onSelect={() => props.onAttach?.(step.id)}>Attach a file</MenuRow> : null}
                {props.onNameMade ? <MenuRow phone={phone} onSelect={() => (nameNext.current = true)}>Add file name</MenuRow> : null}
                <MenuRow phone={phone} disabled={!can(-1)} shortcut="moveUp" reason={moveReason("tile", -1, !can(-1))} onSelect={() => props.onMove(step.id, -1)}>Move up</MenuRow>
                <MenuRow phone={phone} disabled={!can(1)} shortcut="moveDown" reason={moveReason("tile", 1, !can(1))} onSelect={() => props.onMove(step.id, 1)}>Move down</MenuRow>
          <DuplicateRow step={step} phone={phone} />
                <ColourMenuRow step={step} phone={phone} anchor={() => cardOf(step.id)} />
          <UngroupRow step={step} phone={phone} />
              <SessionTileRows step={step} phone={phone} />
              <RemoveRow label={MENU_COPY.removeTile} ariaLabel={MENU_COPY.removeStep(step.number)} phone={phone} shortcut={phone ? undefined : <span aria-hidden="true" style={COUNT}>{shortcutLabel("remove")}</span>} onSelect={() => props.onRemove(step.id)} />
              </MenuContent>
            </Menu.Portal>
          </Menu.Root>
        ) : null
        }
      />
      </SaidAboveProvider>
      {step.origin || step.asksFor ? (
        <p data-testid="prompt-origin" style={{ ...text(textStep.meta, 400, t.label), margin: 0, paddingLeft: INDENT }}>
          {[step.origin ? originLine(step.origin) : null, step.asksFor ? ASKS_FOR_LABEL[step.asksFor] : null].filter(Boolean).join(" · ")}
        </p>
      ) : null}
      {showText && layoutBody !== null ? (
        layoutBody.length > 0 ? (
          /* TR-01: the body is the lines after the title, two at most (every one when shown in full); a one-line prompt has no box. */
          <KeyText phone={phone} flush={props.reader} testId="key-text">
            <p
              ref={textRef}
              data-full={full ? "true" : undefined}
              data-testid="prompt-body"
              style={
                full
                  ? { ...text(textStep.body, 400, t.text), lineHeight: "22px", margin: 0, ...WHOLE }
                  : short
                  ? short
                  : phone
                  ? { ...text(textStep.meta, 400, t.text2), lineHeight: "18px", margin: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }
                  : { ...text(textStep.body, 400, t.text), lineHeight: "22px", margin: 0, overflowWrap: "anywhere", whiteSpace: "pre-line", ...clamp2 }
              }
            >
              <OutputProse text={phone && !full && !short ? layoutBody[0] : layoutBody.join(short ? " " : "\n")} outputs={mentionedIn(step, props)} />
            </p>
          </KeyText>
        ) : null
      ) : showText ? (
      /* CONNECTIVITY 4b: the key text sits on the notepad layer. */
      <KeyText phone={phone} flush={props.reader} testId="key-text">
      <p
        ref={textRef}
        data-full={full ? "true" : undefined}
        style={
          full
            ? /* BP-04: the whole key text, 15/22 Text, on as many lines as it takes, with the line breaks it was written with. */
              { ...text(textStep.body, 400, t.text), lineHeight: "22px", margin: 0, ...WHOLE }
            : short
            ? short
            : phone
            ? /* Prompt 23: its first line, 13/18 Text 2, cut with an ellipsis. */
              { ...text(textStep.meta, 400, t.text2), lineHeight: "18px", margin: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }
            : { ...text(textStep.body, 400, t.text), lineHeight: "22px", margin: 0, overflowWrap: "anywhere", ...clamp2 }
        }
      >
        {/* F19: plain words; a prompt with marked changes keeps its text as written, so the marks stay on their words. */}
        {step.changes?.length ? <ChangedText text={step.text} changes={step.changes} /> : <OutputProse text={full ? step.text : plainPreview(step.text)} outputs={mentionedIn(step, props)} />}
      </p>
      </KeyText>
      ) : null}
      {step.reply && !brief ? <ReplyBlock reply={step.reply} kind={step.replyKind} indent={INDENT} lean {...responseOutput(step, props, outputTheme, onMapHead)} prose={(words) => <OutputProse text={words} outputs={mentionedIn(step, props)} />} /> : null}
      {step.outputShape ? <ShapeChip shape={step.outputShape} indent={INDENT} /> : null}
      <TileCostLines step={step} audience="maker" groups={props.costGroups ?? []} indent={INDENT} />
      <MadeLine names={props.outputs?.[step.id]?.length ? undefined : props.madeNames?.[step.id]} />
      <MentionedLine to={refTo({ kind: "node", id: step.id })} phone={props.phone} />
      <SentWithList step={step} props={props} />
      <SentWithSuggestions step={step} props={props} />
      <TileFoot
        step={step}
        props={props}
        link={
          /* F17 (D8): a prompt tile has no footer link (Edit in the right panel, or a double click, opens it); a Summary tile keeps its one footer action (F44). */
          open && step.summary && !phone ? (
            <FooterLink phone={phone} onClick={open}>
              {LIST_COPY.openPrompt}
            </FooterLink>
          ) : null
        }
      />
      <ShowAll id={step.id} phone={phone} label={stepLabel(step.number)} />
    </div>
  );
}

/* ── agents and teams (UI-P69) ── */

/** CA-03 P7: the outside tools an agent can use, its tools read from the List's names (an id to a service). */
const outsideOf = (agent: Step, props: Pick<BuildListProps, "names" | "outside">): string[] =>
  (props.outside?.(agent.id) as string[] | undefined) ??
  readsOutsideContent(agent, (agent.toolRefs ?? []).flatMap((id) => (props.names[id] ? [{ id, type: TOOL_TYPE, payload: { service: props.names[id] } }] : [])));

function InnerCard({ step, eyebrow, runs, nested, made, outside = [], phone = false, team }: { step: Step; eyebrow?: string; runs?: string; nested?: boolean; made?: readonly string[]; outside?: readonly string[]; phone?: boolean; team?: readonly Step[] }) {
  // An agent's instructions are its own text, not a part of their own.
  const to = step.id.endsWith(":instructions") ? null : refTo({ kind: "node", id: step.id });
  const part = usePartRef(to);
  // MS-12: on the map a child keeps its "3.1" form under its parent's badge ("S2·3.1"), in every numbering.
  const { variant, badge } = useTileVariant();
  const number = variant === "map" && badge ? childBadge(badge, step.number.split(".")[0], step.number) : step.number;
  /* BP-04: inside a step shown in full, every line. */
  const full = useTileFull();
  return (
    <div ref={part} data-testid={nested ? "inner-prompt" : "inner-card"} style={{ ...tileStyle, padding: 12, display: "flex", flexDirection: "column", gap: 6, ...colourEdge(to ? step.colour : undefined) }}>
      {eyebrow ? <Quiet>{eyebrow}</Quiet> : null}
      <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
        {/* Prompt 6 D5: a whole-pixel line (19 for 12px; the inherited 1.55 gave 18.6). */}
        <InnerNumber number={number} />
        <span style={wholeIf(full, { ...text(textStep.body, 500, step.title ? t.text : t.text2), flexGrow: 1, minWidth: 0, ...ellipsis })}>{stepTitle(step)}</span>
        {to ? <CardColour step={step} phone={phone} /> : null}
      </div>
      {runs ? <DotLine testId="runs-line">{runs}</DotLine> : null}
      {step.kind === "agent" && step.memory ? <DotLine testId="memory-line">{LIST_COPY.remembers(step.memory)}</DotLine> : null}
      {step.kind === "agent" && step.memoryTidy ? <DotLine testId="memory-tidy-line">{LIST_COPY.tidies(step.memoryTidy)}</DotLine> : null}
      {step.id.endsWith(":instructions") && !step.text.trim() ? (
        <span data-testid="agent-instructions" style={text(textStep.meta, 400, t.label)}>{TILE_COPY.noInstructions}</span>
      ) : team ? (
        <MentionText value={step.text} team={mentionTeam(team)} style={full ? WHOLE : clamp3} />
      ) : (
        <p data-testid={step.id.endsWith(":instructions") ? "agent-instructions" : undefined} style={{ ...text(textStep.body, 400, t.text), lineHeight: "23px", margin: 0, overflowWrap: "anywhere", whiteSpace: step.id.endsWith(":instructions") ? "pre-wrap" : undefined, ...(step.id.endsWith(":instructions") ? clamp3 : clamp2), ...(full ? WHOLE : null) }}>{step.text}</p>
      )}
      {step.job ? <JobLine job={step.job} /> : null}
      <AgentRules agent={step} />
      {madeLine(made ?? []) ? <Quiet>{madeLine(made ?? [])}</Quiet> : null}
      <OutsideWarning names={outside} />
      {to ? <MentionedLine to={to} phone={phone} /> : null}
    </div>
  );
}

/** A dashed, text-only row that adds something inside an agent or a team. */
function GhostAdd({ label, phone, onClick }: { label: string; phone: boolean; onClick: () => void }) {
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  const { reader } = useContext(ReaderContext);
  // MS-05: adding to an agent or a team is the List's; the map edits no step. BP-04: nor does the build page.
  if (useOnMap() || reader) return null;
  return (
    <button
      type="button"
      {...handlers}
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
      style={{
        ...bareButton,
        minHeight: phone ? 44 : 32,
        padding: "0 12px",
        boxSizing: "border-box",
        borderRadius: 6,
        border: `1px dashed ${state.hovered ? t.text2 : t.line}`,
        ...text(textStep.meta, 400, t.text2),
        ...ring(state.focusVisible),
      }}
    >
      {label}
    </button>
  );
}

/** The field "Add a prompt to this agent" opens: a well, Cancel and the boxed `up` (the agent's model applies). */
function AgentPromptField({ agent, props, onDone }: { agent: Step; props: BuildListProps; onDone: () => void }) {
  const [text_, setText] = useUnsentBox(`agent:${agent.id}`);
  const [busy, setBusy] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => field.current?.focus(), []);
  /* Cancel and Escape throw the text away: it is not left behind, hidden, for the checklist to find. */
  const cancel = () => {
    setText("");
    onDone();
  };
  const submit = async () => {
    if (!text_.trim() || busy) return;
    setBusy(true);
    const saved = await props.onAddAgentPrompt(agent.id, text_);
    setBusy(false);
    if (saved) {
      setText("");
      onDone();
    }
  };
  return (
    <div data-testid="agent-prompt-field" onClick={(event) => event.stopPropagation()} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <textarea
        ref={field}
        aria-label={`Add a prompt to agent ${agent.number}`}
        rows={2}
        value={text_}
        placeholder={LIST_COPY.placeholderAgent}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.stopPropagation();
            cancel();
          } else if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            void submit();
          }
        }}
        style={{ ...wellField, resize: "none", minHeight: space[16], padding: `${space[2]}px ${space[3]}px`, fontSize: props.phone ? 16 : 13.5 }}
      />
      <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 8 }}>
        <TextButton onClick={cancel} target={props.phone} style={{ ...textLinkBox(props.phone), ...text(textStep.meta, 500, t.text2) }}>
          Cancel
        </TextButton>
        <Button style={props.phone ? BUTTON_PAD : BUTTON_PAD_SMALL_TEXT} variant="primary" size={props.phone ? 44 : 32} fontSize={textStep.meta} aria-label="Add prompt to this agent" data-testid="agent-prompt-add" disabled={!text_.trim() || busy} onClick={() => void submit()}>
          {LIST_COPY.add}
        </Button>
      </div>
    </div>
  );
}

/** "Agent · ", the model's mark at 14 and its name: the eyebrow's words are the current look's. */
/** The ids of every step under this one, for "is this the tile a link points into". */
const holds = (step: Step, id: string): boolean => step.children.some((child) => child.id === id || holds(child, id));

/** An agent's instructions: the first line of its own text. Nothing when it has none. */
const instructionsLine = (agent: Step): string => (agent.children.find((child) => child.id.endsWith(":instructions"))?.text ?? "").split(/\r?\n/).find((line) => line.trim())?.trim() ?? "";

/** The most tool marks an agent's tile shows. */
const AGENT_TILE_TOOLS = 3;

/** A team's agents as a compact list: the name at the left, the role and the model in mono at the right. */
function TeamAgents({ team }: { team: Step }) {
  const INDENT = useTileIndent();
  const full = useTileFull();
  const lead = leadOf(team.teamWork, team.children.map((agent) => agent.id));
  return (
    <div style={{ paddingLeft: INDENT, minWidth: 0 }}>
      <ul data-testid="team-agents" style={LIST_BOX}>
        {team.children.map((agent, at) => {
          const right = [agent.id === lead ? "Lead" : null, agent.harness ? (toolName(agent.harness) ?? agent.harness) : null, stepModel(agent)].filter(Boolean).join(" · ");
          return (
            <li key={agent.id} data-testid="team-agent" style={listRow(at === 0)}>
              <span style={wholeIf(full, { ...text(textStep.body, 400, agent.title ? t.text : t.text2), flexGrow: 1, minWidth: 0, ...ellipsis })}>{stepTitle(agent)}</span>
              <span style={wholeIf(full, { fontFamily: DM_MONO, fontSize: textStep.meta, lineHeight: "19px", color: t.label, flexShrink: 0, maxWidth: "55%", ...ellipsis })}>{right}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function ContainerCard({ step, index, last, props }: { step: Step; index: number; last: boolean; props: BuildListProps }) {
  const INDENT = useTileIndent();
  const focus = useItemRing(step.id);
  const isTeam = step.kind === "team";
  const noun = isTeam ? "Team" : "Agent";
  /** AG-08: an agent is said to lead only where the team says so; "Handed work to" stands under a lead that comes first. */
  const leadId = isTeam ? leadOf(step.teamWork, step.children.map((agent) => agent.id)) : null;
  const leads = leadId !== null && leadId === step.children[0]?.id;
  const picked = usePicked(step.id);
  const selected = props.selectedId === step.id || picked;
  /* UX-01 P1: an agent whose prompt box still holds unsent text opens it again. */
  const unsentStore = useContext(UnsentContext);
  const [adding, setAdding] = useState(() => Boolean(unsentStore?.get(`agent:${step.id}`)));
  /** Its prompts, or a team's agents, start folded behind the footer link. */
  const [unfolded, setUnfolded] = useState(false);
  /** One agent of a team shows its own prompts at a time. */
  const [openAgent, setOpenAgent] = useState<string | null>(null);
  /* CA-06 P3: a link to an agent's own prompt opens that agent first. CA-15 P10: and unfolds the tile that holds it. */
  const { reveal } = useContext(ListRefsContext);
  useEffect(() => {
    if (!reveal) return;
    if (holds(step, reveal.id)) setUnfolded(true);
    if (!isTeam) return;
    const holder = step.children.find((child) => child.children.some((grand) => grand.id === reveal.id));
    if (holder) setOpenAgent(holder.id);
  }, [reveal, isTeam, step]);
  const rename = useRename(step, props);
  const nest = useNestTile(step.id);
  const cardRef = useCardRef(step.id, nest.setRef);
  const { phone } = props;
  /* AG-07: the line under the title says what it ran in and on; the map draws no such line, so its kind line keeps it. */
  const routed = useContext(RouteBuildContext) !== null;
  /* BP-04: a team or an agent shown in full has every tool, and every agent and prompt in it shown in full. */
  const full = useTileFull();
  const instructions = isTeam ? "" : instructionsLine(step);
  const toolNames = isTeam ? [] : (step.toolRefs ?? []).map((id) => props.names[id]).filter(Boolean).slice(0, full ? undefined : AGENT_TILE_TOOLS);
  /* A team folds its agents; an agent folds its prompts. An agent's own instructions are no prompt of its own, so an agent with only them has nothing to fold. */
  const folds = isTeam ? step.children.length > 0 : step.children.some((child) => !child.id.endsWith(":instructions"));
  const shown = unfolded || !folds || full;
  /* LC-04: an agent's prompts listed inside it are not counted again in its foot, and its line of instructions is not said again
     over the 3.1 Instructions item that shows the same words. Folded, both stay (R2). */
  const insideSaid: SaidAbove = !isTeam && shown ? { promptsListed: true, instructionsShown: step.children.find((child) => child.id.endsWith(":instructions"))?.text ?? "" } : {};
  const noteSaid = repeats(insideSaid, { kind: "agentNote", text: instructions });
  return (
    <div
      ref={cardRef}
      {...nest.surface}
      role="group"
      aria-label={`${stepLabel(step.number)}: ${stepTitle(step)}`}
      data-testid="step-card"
      data-kind={step.kind}
      tabIndex={0}
      {...focus.bind}
      onClick={(event) => clickStep(props, step.id, event)}
      onKeyDown={(event) => {
        if (props.reader && event.key === "Enter" && event.target === event.currentTarget) props.onEditTile?.(step.id);
      }}
      style={{ ...tileCard(selected, props.phone), outline: "none", ...focus.ring, cursor: "pointer", ...colourEdge(step.colour, selected), ...(nest.takes ? TAKES : null), ...nest.touchStyle }}
    >
      <TileHeader
        selected={selected}
        step={step}
        nest={nest}
        phone={phone}
        typeLine={cardLayoutOf(step, { routed }).eyebrow}
        typeTestId="container-eyebrow"
        title={<TileTitle step={step} rename={rename} noun={noun} phone={phone} />}
        menu={<TileMenu step={step} noun={noun} index={index} last={last} props={props} rename={rename} />}
      />
      {isTeam ? (
        <>
          <TeamAgents team={step} />
          {/* AG-08: how they worked together; the builder presses one to edit it. */}
          <TeamSentences sentences={sentencesOfStep(step)} onEdit={props.reader || !props.onEditTogether ? undefined : () => props.onEditTogether?.(step.id)} phone={phone} style={{ paddingLeft: INDENT }} />
          <TeamHead team={step} style={{ paddingLeft: INDENT }} />
        </>
      ) : (
        <>
        {instructions && !noteSaid ? (
          <KeyText phone={phone} flush={props.reader}>
            <span data-testid="agent-instructions-line" style={wholeIf(full, { ...text(textStep.body, 400, t.text), ...ellipsis, display: "block" })}>
              {instructions}
            </span>
          </KeyText>
        ) : null}
        <div style={{ display: "flex", flexDirection: "column", gap: 4, paddingLeft: INDENT, minWidth: 0 }}>
          <AgentRules agent={step} />
          <DotLine testId="runs-line">{triggerLine(step)}</DotLine>
          {toolNames.length > 0 ? (
            <span data-testid="agent-tools" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
              {toolNames.map((name) => (
                <span key={name} title={name} style={{ display: "inline-flex", alignItems: "center", gap: 4, ...text(textStep.meta, 400, t.text2) }}>
                  <ToolMark tool={name} size={14} />
                  {name}
                </span>
              ))}
            </span>
          ) : null}
        </div>
        </>
      )}
      {isTeam && stepRunsLabel(step) ? <DotLine testId="runs-line" style={{ paddingLeft: INDENT }}>{stepRunsLabel(step)}</DotLine> : null}
      {step.outputShape ? <ShapeChip shape={step.outputShape} indent={INDENT} /> : null}
      <TileCostLines step={step} audience="maker" groups={props.costGroups ?? []} indent={INDENT} />
      {isTeam ? null : <OutsideWarning names={outsideOf(step, props)} style={{ marginLeft: INDENT }} />}
      {shown ? (
      <div data-testid="container-inside" style={{ marginLeft: INDENT, paddingLeft: 16, borderLeft: `1px solid ${t.hairlineModule}`, display: "flex", flexDirection: "column", gap: 8 }}>
        {step.children.map((child, index) => {
          const own = isTeam ? child.children.filter((grand) => !grand.id.endsWith(":instructions")) : [];
          const open = isTeam && (openAgent === child.id || full);
          return (
            <div key={child.id} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {isTeam && index === 1 && leads ? (
                <span data-testid="handed-work-to" style={{ ...text(textStep.meta, 500, t.label), paddingTop: 4 }}>
                  {TEAM_COPY.handedTo}
                </span>
              ) : null}
              <InnerCard
                step={child}
                eyebrow={isTeam ? (child.id === leadId ? TEAM_COPY.lead : TEAM_COPY.agent(stepTitle(child))) : undefined}
                runs={isTeam ? stepRunsLabel(child) : undefined}
                outside={isTeam ? outsideOf(child, props) : []}
                made={props.madeNames?.[child.id]}
                phone={props.phone}
                team={isTeam ? step.children : undefined}
              />
              {own.length > 0 ? (
                <div style={{ paddingLeft: 12, display: "flex", flexDirection: "column", gap: 8 }}>
                  {full ? null : <span>
                    <TextButton
                      target={props.phone}
                      aria-expanded={open}
                      style={{ ...textLinkBox(props.phone), ...text(textStep.meta, 500, t.text2) }}
                      onClick={(event) => {
                        event.stopPropagation();
                        setOpenAgent(open ? null : child.id);
                      }}
                    >
                      {open ? `Hide its ${own.length === 1 ? "prompt" : `${own.length} prompts`}` : `Show its ${own.length === 1 ? "prompt" : `${own.length} prompts`}`}
                    </TextButton>
                  </span>}
                  {open ? own.map((grand) => <InnerCard key={grand.id} step={grand} nested made={props.madeNames?.[grand.id]} phone={props.phone} />) : null}
                </div>
              ) : null}
            </div>
          );
        })}
        {isTeam ? (
          <GhostAdd label="Add an agent to this team" phone={props.phone} onClick={() => props.onAddAgentTo(step.id)} />
        ) : adding ? (
          <AgentPromptField agent={step} props={props} onDone={() => setAdding(false)} />
        ) : (
          <GhostAdd label={LIST_COPY.placeholderAgent} phone={props.phone} onClick={() => setAdding(true)} />
        )}
        {props.onAddFromLibrary && !adding ? <GhostAdd label={isTeam ? "Add an agent from Library" : "Add a prompt from Library"} phone={props.phone} onClick={() => props.onAddFromLibrary?.(step.id)} /> : null}
      </div>
      ) : null}
      <MentionedLine to={refTo({ kind: "node", id: step.id })} phone={props.phone} />
      <SaidAboveProvider said={insideSaid}>
      <TileFoot
        step={step}
        props={props}
        link={
          folds && !full ? (
            <FooterLink phone={phone} expanded={unfolded} onClick={() => setUnfolded((open) => !open)}>
              {unfolded ? (isTeam ? "Hide agents" : "Hide prompts") : isTeam ? "Show agents" : "Show prompts"}
            </FooterLink>
          ) : (
            openLink(step, noun, props)
          )
        }
      />
      </SaidAboveProvider>
      <ShowAll id={step.id} phone={phone} label={stepLabel(step.number)} />
    </div>
  );
}


/** Work done outside AI (UI-P70): a module like a prompt's, its eyebrow saying so; no new colour. */
/**
 * CA-12: a tile that is a module with a head (grip, number, eyebrow and title, colour, options) and a body of its own: a
 * manual step, a tool, a file. The body is the shared one (`tileBodies`), so the maker sees what readers see.
 */
function PlainCard({ step, index, last, props, noun, body, after, link, typeLine }: { step: Step; index: number; last: boolean; props: BuildListProps; noun: string; body: (indent: number) => ReactNode; after?: ReactNode; link?: ReactNode; typeLine?: ReactNode }) {
  const INDENT = useTileIndent();
  const focus = useItemRing(step.id);
  const { phone } = props;
  const picked = usePicked(step.id);
  const selected = props.selectedId === step.id || picked;
  const rename = useRename(step, props);
  const nest = useNestTile(step.id);
  const cardRef = useCardRef(step.id, nest.setRef);
  const showText = useShows("text");
  return (
    <div
      ref={cardRef}
      {...nest.surface}
      role="group"
      aria-label={`${stepLabel(step.number)}: ${stepTitle(step)}`}
      data-testid="step-card"
      data-kind={step.kind}
      data-tile-id={step.id}
      data-selected={selected ? "true" : undefined}
      tabIndex={0}
      {...focus.bind}
      onClick={(event) => clickStep(props, step.id, event)}
      onDoubleClick={props.reader ? () => props.onEditTile?.(step.id) : undefined}
      onKeyDown={(event) => {
        if (event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) {
          event.preventDefault();
          /* CS-02: on the build page Enter opens the step's window, as a double click does. */
          if (props.reader && event.key === "Enter") props.onEditTile?.(step.id);
          else props.onSelect(step.id);
        }
      }}
      style={{ ...tileCard(selected, props.phone), outline: "none", ...focus.ring, cursor: "pointer", ...colourEdge(step.colour, selected), ...(nest.takes ? TAKES : null), ...nest.touchStyle }}
    >
      <TileHeader
        selected={selected}
        step={step}
        nest={nest}
        phone={phone}
        typeLine={typeLine ?? cardLayoutOf(step).eyebrow}
        typeTestId={`${step.kind}-eyebrow`}
        title={<TileTitle step={step} rename={rename} noun={noun} phone={phone} />}
        menu={<TileMenu step={step} noun={noun} index={index} last={last} props={props} rename={rename} />}
      />
      {/* LC-04: the body does not say a kind word the kind line above already says ("MCP server" under "Tool · MCP server"). */}
      {showText ? <SaidAboveProvider said={{ kindLine: typeof typeLine === "string" ? typeLine : cardLayoutOf(step).eyebrow }}>{body(INDENT)}</SaidAboveProvider> : null}
      {after}
      <MadeLine names={props.outputs?.[step.id]?.length ? undefined : props.madeNames?.[step.id]} />
      <MentionedLine to={refTo({ kind: "node", id: step.id })} phone={props.phone} />
      <SentWithList step={step} props={props} />
      <TileFoot step={step} props={props} link={link ?? openLink(step, noun, props)} />
      <ShowAll id={step.id} phone={phone} label={stepLabel(step.number)} />
    </div>
  );
}

/** UX-02 P5: "Open tool", "Open file": the tile's window, as the double-click opened it. The footer's one link, where it has no other. None where nothing opens. */
function openLink(step: Step, noun: string, props: BuildListProps): ReactNode {
  /* Prompt 23: no Open link on a phone; the whole tile is the button that opens its sheet. */
  if (!props.onEditTile || props.phone) return null;
  /* TR-01: the link is named for the kind by the one card layout. */
  return (
    <FooterLink phone={props.phone} onClick={() => props.onEditTile?.(step.id)}>
      {cardLayoutOf(step).open ?? CARD_LAYOUT_COPY.open(noun)}
    </FooterLink>
  );
}

function ManualCard({ step, index, last, props }: { step: Step; index: number; last: boolean; props: BuildListProps }) {
  const reading = useStepReading();
  const command = step.command;
  if (command) return <PlainCard step={step} index={index} last={last} props={props} noun={KIND_NAME.command} body={(indent) => <ManualCommandBody step={step} facts={command} indent={indent} />} />;
  /* TR-01: the footer has one job: its facts ("4 steps · 1 screenshot"), then "Open manual step". Every step and the screenshot are in the window. */
  return (
    <PlainCard
      step={step}
      index={index}
      last={last}
      props={props}
      noun="Manual step"
      body={() => <KeyText phone={props.phone} flush={props.reader}><ManualTileBody step={step} picture={reading} lean /></KeyText>}
    />
  );
}

/** TR-05: a command the builder ran by hand: the command where the title is their own words, what they wrote of it, and two lines of what it printed. */
function ManualCommandBody({ step, facts, indent }: { step: Step; facts: CommandFacts; indent: number }) {
  const full = useTileFull();
  const note = step.text.trim();
  return (
    <div data-testid="manual-command" style={{ display: "flex", flexDirection: "column", gap: space[2], paddingLeft: indent, minWidth: 0 }}>
      {step.title ? <span data-testid="manual-command-line" style={{ fontFamily: DM_MONO, fontSize: textStep.meta, lineHeight: "20px", color: t.text, overflowWrap: "anywhere" }}><FindHit text={facts.line} /></span> : null}
      {note && note !== facts.line ? <p style={wholeIf(full, { ...text(textStep.body, 400, t.text2), lineHeight: "23px", margin: 0, overflowWrap: "anywhere", whiteSpace: "pre-line", ...clamp2 })}><FindHit text={note} /></p> : null}
      <CommandSample facts={facts} />
    </div>
  );
}

/** CA-12 P7: a tool as a tile: its app's mark and name, and what it did. How it was connected is in its type line. */
function ToolCard({ step, index, last, props }: { step: Step; index: number; last: boolean; props: BuildListProps }) {
  return <PlainCard step={step} index={index} last={last} props={props} noun="Tool" body={(indent) => <ToolTileBody step={step} lean indent={indent} />} />;
}

/** CA-13 P2: a decision as a tile: one line per question, the first two. It runs in the app, which its tile in Details says. */
function DecisionCard({ step, index, last, props }: { step: Step; index: number; last: boolean; props: BuildListProps }) {
  const INDENT = useTileIndent();
  return <PlainCard step={step} index={index} last={last} props={props} noun="Decision" body={(indent) => <DecisionTileBody step={step} lean indent={indent} />} after={<TileCostLines step={step} audience="maker" groups={props.costGroups ?? []} indent={INDENT} />} />;
}

/** SV-29 P2: a Retrieval tile: what it indexes, how many it returns and how well; the index and query are on the build page and in Details. */
function RetrievalCard({ step, index, last, props }: { step: Step; index: number; last: boolean; props: BuildListProps }) {
  const INDENT = useTileIndent();
  return <PlainCard step={step} index={index} last={last} props={props} noun="Retrieval" body={(indent) => <RetrievalTileBody step={step} lean indent={indent} />} after={<TileCostLines step={step} audience="maker" groups={props.costGroups ?? []} indent={INDENT} />} />;
}

/** CA-15 P9: a system prompt as a tile: its text in two lines, with its variables as chips; what it applies to is in its type line. */
function SystemPromptCard({ step, index, last, props }: { step: Step; index: number; last: boolean; props: BuildListProps }) {
  return <PlainCard step={step} index={index} last={last} props={props} noun="System prompt" body={() => <KeyText phone={props.phone} flush={props.reader}><SystemPromptTileBody step={step} /></KeyText>} />;
}

/** CA-15 P9: a dataset as a tile: what it is and its columns; its use is in its type line. */
function DatasetCard({ step, index, last, props }: { step: Step; index: number; last: boolean; props: BuildListProps }) {
  const reading = useStepReading();
  return <PlainCard step={step} index={index} last={last} props={props} noun="Dataset" body={(indent) => <DatasetTileBody step={step} indent={indent} sample={reading && step.dataset ? <DatasetSample facts={step.dataset} /> : null} />} />;
}

/** CA-15 P9: a GitHub repository as a tile: what it is for and how it was used, with a link to it. */
function RepoCard({ step, index, last, props }: { step: Step; index: number; last: boolean; props: BuildListProps }) {
  return <PlainCard step={step} index={index} last={last} props={props} noun="GitHub repository" body={(indent) => <RepoTileBody step={step} indent={indent} />} link={step.repo ? <OpenOnGitHub url={step.repo.url} /> : null} />;
}

/** CA-12 P8: a file as a tile: its mark and name, and a short preview; its type and size are in its type line. */
/** F3: "Open file": a picture opens in the tile's window; any other stored file opens in a new tab (the tab is opened in the click, then pointed at the signed link). */
function openFileInTab(mediaId: string) {
  const tab = window.open("about:blank", "_blank");
  if (tab) tab.opener = null;
  void getMediaById(mediaId)
    .then((media) => (media ? signedMediaUrl(media, { width: "original" }) : null))
    .then((url) => {
      if (url && tab) tab.location.href = url;
      else tab?.close();
    })
    .catch(() => tab?.close());
}

function FileCard({ step, index, last, props }: { step: Step; index: number; last: boolean; props: BuildListProps }) {
  const facts = step.fileFacts;
  const own = facts && facts.kind !== "picture" && facts.mediaId ? facts.mediaId : null;
  const link = own ? (
    <FooterLink phone={props.phone} onClick={() => openFileInTab(own)}>
      {cardLayoutOf(step).open}
    </FooterLink>
  ) : undefined;
  return <PlainCard step={step} index={index} last={last} props={props} noun="File" link={link} body={(indent) => <FileTileBody step={step} lean indent={indent} onPreview={props.onEditTile ? () => props.onEditTile?.(step.id) : undefined} />} />;
}

/** CA-02 P7, WD-14: a piece of code as a module: its type line, its title, then one mono line (scope, file, language) and no code. RP-07: read whole, its code is under that. */
function CodeCard({ step, index, last, props }: { step: Step; index: number; last: boolean; props: BuildListProps }) {
  const INDENT = useTileIndent();
  const reading = useStepReading();
  const focus = useItemRing(step.id);
  const { phone } = props;
  const picked = usePicked(step.id);
  const selected = props.selectedId === step.id || picked;
  const rename = useRename(step, props);
  const nest = useNestTile(step.id);
  const cardRef = useCardRef(step.id, nest.setRef);
  return (
    <div
      ref={cardRef}
      {...nest.surface}
      role="group"
      aria-label={`${stepLabel(step.number)}: ${stepTitle(step)}`}
      data-testid="step-card"
      data-kind="code"
      data-selected={selected ? "true" : undefined}
      tabIndex={0}
      {...focus.bind}
      onClick={(event) => clickStep(props, step.id, event)}
      onDoubleClick={props.reader ? () => props.onEditTile?.(step.id) : undefined}
      onKeyDown={(event) => {
        if (event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) {
          event.preventDefault();
          /* CS-02: on the build page Enter opens the step's window, as a double click does. */
          if (props.reader && event.key === "Enter") props.onEditTile?.(step.id);
          else props.onSelect(step.id);
        }
      }}
      style={{ ...tileCard(selected, props.phone), outline: "none", ...focus.ring, cursor: "pointer", ...colourEdge(step.colour, selected), ...(nest.takes ? TAKES : null), ...nest.touchStyle }}
    >
      <TileHeader
        selected={selected}
        step={step}
        nest={nest}
        phone={phone}
        typeLine={cardLayoutOf(step).eyebrow}
        typeTestId="code-eyebrow"
        title={<TileTitle step={step} rename={rename} noun="Code" phone={phone} />}
        menu={<TileMenu step={step} noun="Code" index={index} last={last} props={props} rename={rename} />}
      />
      <div style={{ paddingLeft: INDENT, minWidth: 0, display: "flex", flexDirection: "column", ...(reading ? { gap: space[2] } : null) }}>
        <CodeMonoLine step={step} />
        <CodePartLine step={step} />
        {reading && step.text.trim() ? <CodeWhole step={step} /> : null}
      </div>
      <LinkLines lines={[...callsOf(step.id, props.steps), ...definesOf(step.id, props.steps)]} onOpen={props.onSelect} indent={INDENT} />
      <TileCostLines step={step} audience="maker" groups={props.costGroups ?? []} indent={INDENT} />
      <MadeLine names={props.outputs?.[step.id]?.length ? undefined : props.madeNames?.[step.id]} />
      <MentionedLine to={refTo({ kind: "node", id: step.id })} phone={props.phone} />
      <SentWithList step={step} props={props} />
      <TileFoot step={step} props={props} link={openLink(step, "Code", props)} />
      <ShowAll id={step.id} phone={phone} label={stepLabel(step.number)} />
    </div>
  );
}

/** How many lines of code a tile shows before "Show all <n> lines". */
export const CODE_TILE_LINES = 3;

/** RP-07: a line of a check that its tile leaves to its window, for a step that is read whole. */
function CheckWords({ label, indent, children }: { label?: string; indent: number; children: string | null | undefined }) {
  return children?.trim() ? (
    <p data-testid="check-words" style={{ ...text(textStep.body, 400, t.text), lineHeight: "22px", margin: 0, paddingLeft: indent, overflowWrap: "anywhere", whiteSpace: "pre-line" }}>
      {label ? <span style={text(textStep.meta, 400, t.text2)}>{`${label}: `}</span> : null}
      {children.trim()}
    </p>
  ) : null;
}

/** CA-03 P5: how the build checked its work: its pass criteria, and one status line with a 7px dot. */
function CheckCard({ step, index, last, props }: { step: Step; index: number; last: boolean; props: BuildListProps }) {
  const INDENT = useTileIndent();
  const focus = useItemRing(step.id);
  const { phone } = props;
  const picked = usePicked(step.id);
  const selected = props.selectedId === step.id || picked;
  const rename = useRename(step, props);
  const nest = useNestTile(step.id);
  const cardRef = useCardRef(step.id, nest.setRef);
  const reading = useStepReading();
  const status = step.check ? checkStatus(step.check) : null;
  const criteria = step.check?.passing.trim() ?? "";
  const history = step.check ? checkHistoryLine(step.check.runs) : null;
  const showText = useShows("text");
  const full = useTileFull();
  return (
    <div
      ref={cardRef}
      {...nest.surface}
      role="group"
      aria-label={`${stepLabel(step.number)}: ${stepTitle(step)}`}
      data-testid="step-card"
      data-kind="check"
      data-selected={selected ? "true" : undefined}
      tabIndex={0}
      {...focus.bind}
      onClick={(event) => clickStep(props, step.id, event)}
      onDoubleClick={props.reader ? () => props.onEditTile?.(step.id) : undefined}
      onKeyDown={(event) => {
        if (event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) {
          event.preventDefault();
          /* CS-02: on the build page Enter opens the step's window, as a double click does. */
          if (props.reader && event.key === "Enter") props.onEditTile?.(step.id);
          else props.onSelect(step.id);
        }
      }}
      style={{ ...tileCard(selected, props.phone), outline: "none", ...focus.ring, cursor: "pointer", ...colourEdge(step.colour, selected), ...(nest.takes ? TAKES : null), ...nest.touchStyle }}
    >
      <TileHeader
        selected={selected}
        step={step}
        nest={nest}
        phone={phone}
        typeLine={cardLayoutOf(step).eyebrow}
        typeTestId="check-eyebrow"
        title={<TileTitle step={step} rename={rename} noun="Check" phone={phone} />}
        menu={<TileMenu step={step} noun="Check" index={index} last={last} props={props} rename={rename} />}
      />
      {reading && step.check?.tested !== stepTitle(step) ? <CheckWords indent={INDENT}>{step.check?.tested}</CheckWords> : null}
      {showText && criteria ? (
        <KeyText phone={phone} flush={props.reader}>
          <p data-testid="check-criteria" style={wholeIf(full, { ...text(textStep.body, 400, t.text), lineHeight: "22px", margin: 0, overflowWrap: "anywhere", ...clamp2 })}>
            <span style={{ ...text(textStep.meta, 400, t.text2) }}>Pass criteria: </span>
            {criteria}
          </p>
        </KeyText>
      ) : null}
      {reading ? <CheckWords label={STEP_READING_COPY.onFail} indent={INDENT}>{step.check?.onFail}</CheckWords> : null}
      {showText && status ? (
        <DotLine testId="check-status" dot={t.label} style={{ paddingLeft: INDENT, ...text(textStep.body, 400, t.text), lineHeight: "22px" }}>
          <span style={tnum}>{status.line}</span>
        </DotLine>
      ) : null}
      {history ? (
        <DotLine testId="check-history" style={{ paddingLeft: INDENT }}>
          <span style={tnum}>{history}</span>
        </DotLine>
      ) : null}
      <MentionedLine to={refTo({ kind: "node", id: step.id })} phone={props.phone} />
      <SentWithList step={step} props={props} />
      {/* LC-04: the status line above says when it last ran ("since 6 Oct"), so the foot's "Last used" goes, where that line is drawn (R2). */}
      <SaidAboveProvider said={showText && status && step.check?.runAt ? SAID_SINCE : {}}>
        <TileFoot step={step} props={props} link={openLink(step, "Check", props)} />
      </SaidAboveProvider>
      <ShowAll id={step.id} phone={phone} label={stepLabel(step.number)} />
    </div>
  );
}

/** CA-10: what stands in for a Result while Add writes it. */
export type PendingAdd = "result";
export const PENDING_ADD_COPY: Record<PendingAdd, { eyebrow: string; adding: string }> = {
  result: { eyebrow: "Result", adding: "Adding a result…" },
};

function PendingAddCard({ kind }: { kind: PendingAdd }) {
  return (
    <div data-testid="add-pending" data-kind={kind} aria-busy="true" style={{ ...tileCard(false), flexDirection: "row", alignItems: "center", gap: 12 }}>
      <span
        aria-hidden="true"
        style={{ width: 24, height: 24, borderRadius: 6, background: t.evidenceFill, color: t.evidence, display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}
      >
        <Glyph name="check" size={size.icon} />
      </span>
      <div role="status" style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
        <Quiet>{PENDING_ADD_COPY[kind].eyebrow}</Quiet>
        <span style={text(textStep.body, 500, t.text2)}>{PENDING_ADD_COPY[kind].adding}</span>
      </div>
    </div>
  );
}

/** LC-06: the result's footer: "From Step 9" on the left, its one action ("Open site") on the right. */
export const RESULT_CARD_COPY = {
  from: (number: string) => `From ${stepLabel(number)}`,
} as const;

/**
 * LC-06 (R1): the result is said once. The eyebrow is "Result · <kind>", the title the result itself (its address, file or table
 * name) and, when the title is its address, the title is the link to it: the link row under it, which said the address and the
 * kind again, is left out. A title in the maker's own words keeps the row (R2).
 */
function ResultCard({ result, selected, ringed = false, onSelect, onEdit, openOnClick = false }: { result: ListResult; selected: boolean; ringed?: boolean; onSelect: (id: string) => void; onEdit?: (id: string) => void; openOnClick?: boolean }) {
  /* VW-04: on the build page a press on a live result, its link included, opens it in its viewer. With a modifier key the link is the browser's own. */
  const opens = openOnClick && onEdit && liveLinkOf(result) ? onEdit : null;
  const focus = useItemRing(result.id);
  const titled = resultTitleSaysIt(result.title, result.facts);
  const address = titled ? result.facts.link : null;
  const titleStyle: CSSProperties = { ...text(textStep.body, 500, t.text), ...ellipsis };
  const link = useInteractive<HTMLAnchorElement>();
  return (
    <div
      data-testid="result-card"
      data-tile-id={result.id}
      role="button"
      tabIndex={0}
      {...focus.bind}
      aria-pressed={selected}
      onClickCapture={(event) => {
        if (!opens || !(event.target as HTMLElement).closest("a") || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        event.stopPropagation();
        onSelect(result.id);
        opens(result.id);
      }}
      onClick={(event) => {
        onSelect(result.id);
        if (pressesStep(event.currentTarget, event.target)) opens?.(result.id);
      }}
      onKeyDown={(event) => {
        if (event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) {
          event.preventDefault();
          onSelect(result.id);
          if (event.key === "Enter") opens?.(result.id);
        }
      }}
      style={{ ...tileCard(selected), flexDirection: "row", alignItems: "flex-start", gap: 12, outline: "none", ...focus.ring, cursor: "pointer", ...ring(ringed) }}
    >
      <span
        aria-hidden="true"
        style={{ width: 24, height: 24, borderRadius: 6, background: t.evidenceFill, color: t.evidence, display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}
      >
        <Glyph name="check" size={size.icon} />
      </span>
      <div style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0, flexGrow: 1 }}>
        <span data-testid="result-eyebrow" style={{ ...text(textStep.meta, 400, t.label), ...ellipsis }}>
          {resultTypeLine(result.facts)}
        </span>
        {address ? (
          <a
            data-testid="result-title-link"
            href={address.url}
            target="_blank"
            rel="noopener noreferrer"
            title={result.title}
            onClick={(event) => event.stopPropagation()}
            onKeyDown={(event) => event.stopPropagation()}
            {...link.handlers}
            style={{ ...titleStyle, alignSelf: "flex-start", maxWidth: "100%", borderRadius: 4, textDecoration: link.state.hovered ? "underline" : "none", textUnderlineOffset: 3, outline: "none", ...ring(link.state.focusVisible) }}
          >
            {result.title}
          </a>
        ) : (
          <span title={result.title} style={titleStyle}>
            {result.title}
          </span>
        )}
        <ResultTileBody facts={result.facts} titled={titled} />
        {/* UX-02 P5: a result has no menu: its one link opens its window, where it is read and changed. */}
        <TileFooter
          facts={result.from ? [RESULT_CARD_COPY.from(result.from)] : [resultHolds(result.facts) ? result.holds : null]}
          link={
            onEdit ? (
              <TextButton
                style={{ ...TEXT_LINK_BOX, ...FOOT_LINK }}
                onClick={(event) => {
                  event.stopPropagation();
                  onEdit(result.id);
                }}
              >
                {resultOpenWord(result.facts)}
              </TextButton>
            ) : null
          }
        />
      </div>
    </div>
  );
}

/* ── the add field ── */

export const ADD_PROMPT_COPY = {
  /** CA-02 P4: the tool changed and does not offer the model that was chosen. */
  cleared: MODEL_PICKER_COPY.cleared,
  /** RT-02: a tool that usually runs as an agent, named on a prompt: an offer beside the prompt, never in place of it. */
  runsItself: (tool: string) => `${tool} usually works as an agent. You could add it as one instead.`,
  addAsAgent: "Add as an agent",
} as const;

/** How long the "Model cleared" line stays. */
export const CLEARED_NOTE_MS = MODEL_CLEARED_MS;

/** What "Add as an agent" hands the agent dialog: the tool as the harness, the field's text as the instructions. */
export interface AddAsAgentInput {
  harness: string;
  instructions: string;
}

function AddPrompt({
  phone,
  onAddPrompt,
  onAddAsAgent,
  onKeepAsCode,
  addPromptRef,
  addPromptFlash = 0,
  inBuild = [],
  sessionTool = null,
  sessionKey = null,
}: Pick<BuildListProps, "phone" | "onAddPrompt" | "onAddAsAgent" | "onKeepAsCode" | "addPromptRef" | "addPromptFlash" | "inBuild"> & {
  /** The tool its session is typed in: the prompt starts with it, and the maker can still change it. */
  sessionTool?: string | null;
  /** The session the prompt box sits in; it is named by where it stands, so no "Adding to" picker is drawn. */
  sessionKey?: string | null;
}) {
  const [value, setValue] = useUnsentBox(sessionKey);
  /** CA-02 P7: true once text was pasted in, until the field is emptied. Only pasted text is offered as code. */
  const [pasted, setPasted] = useState(false);
  const [tool, setTool] = useState<string | null>(null);
  const [model, setModel] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [cleared, setCleared] = useState<string | null>(null);
  const announce = useAnnounce();
  useEffect(() => {
    if (cleared) announce(cleared);
  }, [cleared, announce]);
  const field = useRef<HTMLTextAreaElement | null>(null);
  const setField = useCallback(
    (element: HTMLTextAreaElement | null) => {
      field.current = element;
      if (typeof addPromptRef === "function") addPromptRef(element);
      else if (addPromptRef) (addPromptRef as MutableRefObject<HTMLTextAreaElement | null>).current = element;
    },
    [addPromptRef],
  );

  /* CA-10: reached from Add › Prompt, the block is ringed for a moment so the eye finds it. The focus itself was
     given in the tap; this only draws. */
  const [lit, setLit] = useState(false);
  useEffect(() => {
    if (addPromptFlash === 0) return;
    setLit(true);
    const timer = window.setTimeout(() => setLit(false), ADD_FLASH_MS);
    return () => window.clearTimeout(timer);
  }, [addPromptFlash]);

  /* CA-04 P1, CA-14 P5: the session the box stands in gives it its tool; the maker can still change it. */
  useEffect(() => {
    if (sessionKey === null) return;
    setTool(sessionTool ? (toolFor(sessionTool)?.id ?? sessionTool) : null);
    setModel(null);
  }, [sessionKey, sessionTool]);

  useEffect(() => {
    if (!cleared) return;
    const timer = window.setTimeout(() => setCleared(null), CLEARED_NOTE_MS);
    return () => window.clearTimeout(timer);
  }, [cleared]);

  const toolLabel = tool ? (toolName(tool) ?? tool.trim()) : null;
  const known = toolFor(tool);
  /* RT-02: a tool that usually runs as an agent is still the prompt's tool; the field only offers to add it as an agent. */
  const suggestAgent = known !== null && runsAsAgent(known);

  const changeTool = (next: string | null) => {
    setTool(next);
    const after = nextModelAfterToolChange(next, model);
    if (after.cleared && model) setCleared(ADD_PROMPT_COPY.cleared(toolName(next) ?? (next ?? "").trim(), model));
    else setCleared(null);
    setModel(after.model);
  };

  const submit = async () => {
    if (!value.trim() || busy) return;
    setBusy(true);
    const saved = await onAddPrompt({ text: value, tool, model });
    setBusy(false);
    if (saved) {
      setValue("");
      setPasted(false);
    }
  };

  /* Never converted by itself: the maker chooses to keep it as code, and the field keeps its text until it is saved. */
  const offerCode = pasted && Boolean(onKeepAsCode) && looksLikeCode(value);
  const asCode = async () => {
    if (!onKeepAsCode) return;
    if (await onKeepAsCode(value)) {
      setValue("");
      setPasted(false);
    }
  };

  const asAgent = async () => {
    if (!known || !onAddAsAgent) return;
    // The field keeps its text until the agent is saved.
    const saved = await onAddAsAgent({ harness: known.id, instructions: value });
    if (saved) {
      setValue("");
      setTool(null);
      setModel(null);
    }
  };

  return (
    <div data-testid="add-prompt" data-lit={lit || undefined} style={{ ...moduleStyle(false, 12), display: "flex", flexDirection: "column", gap: 12, fontSize: textStep.body, ...ring(lit) }}>
      <textarea
        ref={setField}
        aria-label="Add a prompt"
        rows={2}
        value={value}
        placeholder={LIST_COPY.placeholder}
        onChange={(event) => {
          setValue(event.target.value);
          if (!event.target.value) setPasted(false);
        }}
        onPaste={() => setPasted(true)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            void submit();
          }
        }}
        style={{ ...wellField, resize: "none", minHeight: space[16], padding: `${space[2]}px ${space[3]}px`, fontSize: phone ? 16 : 13.5 }}
      />
      {offerCode ? (
        <div data-testid="keep-as-code" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
          <Quiet>{CODE_COPY.looksLikeCode}</Quiet>
          <Button style={phone ? BUTTON_PAD : BUTTON_PAD_SMALL_TEXT} variant="secondary" size={phone ? 44 : 32} fontSize={textStep.meta} onClick={() => void asCode()}>
            {CODE_COPY.keepAsCode}
          </Button>
        </div>
      ) : null}
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
        <ToolPicker label={`Prompt tool · ${toolLabel ?? "pick a tool"}`} value={tool} onChange={changeTool} inBuild={inBuild} allowNone phone={phone} jobs={PICKER_JOBS.prompt} />
        {/* CA-03: this row has no field label, so the model menu says it is the model while empty (F41: "Model"); chosen, it shows the model's name. */}
        <ModelPicker tool={tool} value={model} onChange={setModel} phone={phone} placeholder={MODEL_PICKER_COPY.label} />
        <span style={{ flexGrow: 1 }} />
        {/* F15 (D3): the add is a button in words, not an arrow. */}
        <Button style={phone ? BUTTON_PAD : BUTTON_PAD_SMALL_TEXT} variant="primary" size={phone ? 44 : 32} fontSize={textStep.meta} data-testid="composer-add" disabled={!value.trim() || busy} onClick={() => void submit()}>
          {LIST_COPY.add}
        </Button>
      </div>
      {suggestAgent && known ? (
        <div data-testid="add-as-agent" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
          <Quiet>{ADD_PROMPT_COPY.runsItself(known.name)}</Quiet>
          <Button style={phone ? BUTTON_PAD : BUTTON_PAD_SMALL_TEXT} variant="secondary" size={phone ? 44 : 32} fontSize={textStep.meta} disabled={!onAddAsAgent} onClick={() => void asAgent()}>
            {ADD_PROMPT_COPY.addAsAgent}
          </Button>
        </div>
      ) : null}
      <div data-testid="model-cleared">
        {cleared ? <Quiet>{cleared}</Quiet> : null}
      </div>
    </div>
  );
}

/* ── the list ── */

/** The tiles of a session: 16 in from its head, with the 2px line down their left, 8 in from their edge. */

/** UX-02 P3: the stand-in an incoming file is drawn from while held: only its place matters, it is never seen. */
const incomingStepOf = (id: string): Step => ({ id, kind: "file", number: id, title: null, defaultTitle: "", text: "", children: [] }) as unknown as Step;
/** The same for an incoming session: a head with its key, never drawn. Sessions are drawn in number order, so it is numbered between its neighbours. */
const incomingHeadOf = (key: string, number: number): SourceSession => ({ key, number, tool: "", detail: "", prompts: [] }) as unknown as SourceSession;
/** Half way between the numbers of the sessions either side of `key` in the live order. */
function incomingNumber(live: MoveModel, key: string, heads: ReadonlyMap<string, SourceSession>): number {
  const order = live.parts.flatMap((part) => part.sessions);
  const at = order.indexOf(key);
  const before = order.slice(0, Math.max(0, at)).reverse().find((entry) => heads.has(entry));
  const after = order.slice(at + 1).find((entry) => heads.has(entry));
  if (before) return (heads.get(before) as SourceSession).number + 0.5;
  if (after) return (heads.get(after) as SourceSession).number - 0.5;
  return 0.5;
}

/** The slot an item from Sources holds while it is over the List: as tall as its row, hidden, measured like a held thing's own place. */
function IncomingSlot({ kind, id, container, height }: { kind: "tile" | "session"; id: string; container: string; height: number }) {
  return <div data-testid="incoming-slot" aria-hidden="true" data-skel-kind={kind} data-skel-id={id} data-skel-container={container} {...{ [SLIDE_ATTR]: `${kind}:${id}` }} style={{ height, minWidth: 0, visibility: "hidden", flexShrink: 0 }} />;
}

/** A tile's name in the List's lines, from the tiles by id. */
const labelOf = (tiles: ReadonlyMap<string, Step>, id: string): string => {
  const tile = tiles.get(id);
  return tile ? tileName(tile) : "that step";
};

/** A session's head and its tiles, registered for the post's links by the session's key. */
/** The gaps a folding run cancels: a session's, between its head and its tiles, and a part's, between its head and its sessions. */
const SESSION_GAP = space[2];
const PART_GAP = space[2];

function SessionRun({ head, phone, first: _first, lit = false, found = false, part: partKey = "", hidden = false, tight = false, under = false, children }: { head: SourceSession | null; phone: boolean; first: boolean; lit?: boolean; found?: boolean; part?: string; hidden?: boolean; tight?: boolean; /** LP-05: it stands under the group it ran in. */ under?: boolean; children: ReactNode }) {
  const part = usePartRef(head && !head.key.startsWith("typed-legacy-") ? refTo({ kind: "session", id: head.key }) : null);
  // CA-06 P4: a coloured session has a thin line round its head and its tiles, and room inside it only then.
  const colour = head?.colour;
  return (
    <div
      ref={part}
      data-session-key={head?.key}
      {...(head ? { "data-skel-kind": "session", "data-skel-id": head.key, "data-skel-container": partKey, [SLIDE_ATTR]: `session:${head.key}` } : null)}
      data-lit={lit || undefined}
      data-session-colour={colour}
      style={{ display: "flex", flexDirection: "column", gap: SESSION_GAP, minWidth: 0, ...(colour ? { ...outlineFor(colour), padding: space[3] } : null), ...(lit ? ring(true) : null), ...(found ? FOUND_RING : null), ...(hidden ? { visibility: "hidden" } : null), ...(tight ? { marginTop: -space[3] } : null), ...(under ? { marginLeft: phone ? space[2] : space[4] } : null) }}
      data-under-group={under || undefined}
    >
      {children}
    </div>
  );
}

/** CA-27 P1: what a find holds open is drawn open, and a fold the maker makes is theirs, not the find's. */
function withFindOpen(props: BuildListProps): BuildListProps {
  const find = props.find;
  if (!find) return props;
  const { forced, release } = find;
  const keep = <A extends unknown[]>(run: ((key: string, closed: boolean, ...rest: A) => void) | undefined) => (run ? (key: string, closed: boolean, ...rest: A) => (release(key), run(key, closed, ...rest)) : undefined);
  const parts = props.parts && forced.size > 0 ? { ...props.parts, parts: props.parts.parts.map((part) => (forced.has(part.view.key) && part.view.collapsed ? { ...part, view: { ...part.view, collapsed: false } } : part)), onToggle: keep(props.parts.onToggle) } : props.parts ? { ...props.parts, onToggle: keep(props.parts.onToggle) } : props.parts;
  const collapsed = props.collapsed && forced.size > 0 ? new Set([...props.collapsed].filter((key) => !forced.has(key))) : props.collapsed;
  return { ...props, collapsed, parts, onToggleCollapsed: keep(props.onToggleCollapsed) };
}

/**
 * MS-05: one top-level tile, the card its kind draws. The List draws every tile through it, and the map draws the same card
 * (`StepTile.tsx`) inside a `TileVariantContext` of `variant: "map"`. `index` and `last` place it among its kind's peers
 * for the menu's Move up and Move down.
 */
export function ListTile({ step, index, last, props }: { step: Step; index: number; last: boolean; props: BuildListProps }) {
  const Card =
    step.kind === "prompt"
      ? StepCard
      : step.kind === "manual"
        ? ManualCard
        : step.kind === "tool"
          ? ToolCard
          : step.kind === "decision"
            ? DecisionCard
            : step.kind === "retrieval"
              ? RetrievalCard
              : step.kind === "system_prompt"
                ? SystemPromptCard
                : step.kind === "dataset"
                  ? DatasetCard
                  : step.kind === "repo"
                    ? RepoCard
                    : step.kind === "file"
                      ? FileCard
                      : step.kind === "code"
                        ? CodeCard
                        : step.kind === "check"
                          ? CheckCard
                          : ContainerCard;
  /* TR-03: a piece a step brought back, drawn on its own (a quote, a post, Library), is the same tile it is inside its step. */
  if (step.madeIn) {
    return (
      <TileFullScope id={step.id}>
        <OutputTile output={{ id: step.id, number: step.number, name: stepTitle(step), step }} of={null} props={props} />
      </TileFullScope>
    );
  }
  /* BP-04: on the build page each step carries its own Show all state to everything inside it. */
  return (
    <TileFullScope id={step.id}>
      <WithInputs step={step} props={props}>
        <Card step={step} index={index} last={last} props={props} />
      </WithInputs>
    </TileFullScope>
  );
}

/* ── TR-04: what a step takes in, as a row under its title. WD-04: read by `stepEdgesOf`, the one function the windows read too. ── */

/** A step's inputs, given to its head to draw. What was sent with the step is drawn inside it, so only what it takes from elsewhere is here. The Map draws its own tabs. */
function WithInputs({ step, props, children }: { step: Step; props: BuildListProps; children: ReactNode }) {
  const onMap = useOnMap();
  const value = useMemo(
    () => {
      if (onMap) return null;
      const rows = stepEdgesOf(step, edgeContext(props)).inputs.filter((row) => row.use);
      // LP-03: a branch goes to its session; every other input is a step or a piece of the list.
      const onSelect = (id: string) => {
        const target = edgeTarget(id, props.groups);
        if (target.kind === "session") props.onGoTo?.(refTo(target));
        else props.onSelect(id);
      };
      return { stepId: step.id, rows, onSelect, phone: props.phone };
    },
    [onMap, step, props],
  );
  return <StepInputsContext.Provider value={value}>{children}</StepInputsContext.Provider>;
}

/** MS-05: a Result's card, as the List draws it, for the map. */
export const ListResultTile = ResultCard;

export function BuildList(raw: BuildListProps) {
  const incoming = withFindOpen(raw);
  /* CA-22 P2, P3: what leaves is held on screen while it lifts out, then the new view is drawn and the rest slides; what arrives drops in. */
  const rootHolder = useRef<RefObject<HTMLDivElement | null> | null>(null);
  const busyHolder = useRef(false);
  /* SV-06 P1: the List's one animator. It is the only thing that animates the build list; the hooks below say what is coming. */
  const [listRoot] = useState<RefObject<HTMLElement | null>>(() => ({ get current() { return rootHolder.current?.current ?? null; } }) as RefObject<HTMLElement | null>);
  const motion = useListMotion(listRoot);
  /** A tile moved from its menu: outlined once where it lands, when the slide that takes it there has ended. */
  const ringAfterSlide = useRef<string | null>(null);
  const director = useBuildDirector(incoming, motion, useCallback(() => rootHolder.current?.current ?? null, []), useCallback(() => busyHolder.current, []));
  const base = director.view;
  /* CA-22 P5: a session or part being folded keeps its tiles drawn while they rise away behind the head. */
  const partsFolded = useMemo(() => new Set((base.parts?.parts ?? []).filter((part) => part.view.collapsed).map((part) => part.view.key)), [base.parts]);
  const folding = useFoldMotion({ sessions: base.collapsed, parts: partsFolded, getRoot: useCallback(() => rootHolder.current?.current ?? null, []) });
  const [said, setSaid] = useState("");
  const announce = useAnnounce();
  useEffect(() => {
    if (said) announce(said);
  }, [said, announce]);
  /* CA-21 P3: while something is held, or its write is on its way, the page is drawn from the live order. */
  const baseModel = useMemo(
    () => moveModelOf({ steps: base.steps, heads: base.dividers, empties: base.emptySessions, parts: base.parts?.parts.map((part) => ({ key: part.view.key, sessions: part.sessions })) }),
    [base.steps, base.dividers, base.emptySessions, base.parts],
  );
  const stepsById = new Map(base.steps.flatMap(withSentWith).map((step) => [step.id, step]));
  const headByKey = new Map([...base.dividers.values(), ...(base.emptySessions ?? [])].map((head) => [head.key, head]));
  const names: MoveNames = {
    tile: (id) => {
      const step = stepsById.get(id);
      if (!step) return "that step";
      const word = tileName(step);
      return step.number && !step.filename ? word.charAt(0).toUpperCase() + word.slice(1) : word;
    },
    session: (key) => (headByKey.get(key) ? `Session ${(headByKey.get(key) as SourceSession).number}` : "that session"),
    part: (key) => base.parts?.parts.find((part) => part.view.key === key)?.view.label ?? "that part",
  };
  const composeDnd = useComposeDnd();
  /* SW-05a Part 1: the drop menu, while it is open. */
  const [dropAsk, setDropAsk] = useState<DropAsk | null>(null);
  const topIdOf = (id: string): string => base.steps.find((top) => top.id === id || withSentWith(top).some((inner) => inner.id === id))?.id ?? id;
  const sorting = useBuildSorting({
    model: baseModel,
    phone: base.phone,
    names,
    canTake: (id, parentId) => base.canNest?.(id, parentId) ?? false,
    collapsed: base.collapsed,
    onOpen: (key) => base.onToggleCollapsed?.(key, false),
    onSelect: (id) => base.onSelect(id),
    commit: (commit: Commit) => {
      const write = commit.write;
      if (write.kind === "tile" && write.session) return base.onMoveToSession?.(commit.held.id, write.session, { order: write.atEnd, sentence: commit.sentence, notice: true, failed: "Couldn't move the step. Try again." });
      if (write.kind === "nested" && write.parent !== undefined && write.index !== undefined) return base.onNest?.(write.id, write.parent, write.index);
      if (write.kind === "session") {
        if (write.toPart) return write.before ? base.onDropSession?.(write.id, write.before) : base.onDropOnWorkstream?.(write.id, write.toPart);
        // Within its part it takes the place of the session that stood where it lands.
        const now = locate(commit.end, write.id);
        const over = now?.kind === "session" ? commit.start.parts.find((part) => part.key === now.part)?.sessions[now.index] : undefined;
        return over ? base.onDropSession?.(write.id, over) : undefined;
      }
      if (write.kind === "part" && write.over) return base.onDropWorkstream?.(write.id, write.over);
      return undefined;
    },
    send: async (id, parentId) => (await base.onNest?.(id, parentId, Number.MAX_SAFE_INTEGER)) ?? false,
    sentLine: (id, parentId) => NEST_LIST_COPY.nowSentWith(labelOf(stepsById, id), stepsById.get(parentId)?.number ?? labelOf(stepsById, parentId)),
    askDrop: (drop) => {
      if (!base.onDropChoice) return false;
      setDropAsk(drop);
      return true;
    },
    say: setSaid,
    restOf: motion.restOf,
    slidesDone: () => motion.plan().slides.finished,
    add: base.onAddFromSources,
    // A held file goes inside a step that takes a dropped file: a prompt (as a file dropped on its card is attached, P1).
    takesFile: (id) => stepsById.get(id)?.kind === "prompt",
    addedLine: (add) =>
      add.kind === "attach-file" ? `Attached a file to ${names.tile(add.into)}.` : add.kind === "add-file" ? `Added a file to ${names.session(add.session)}.` : "Added a session.",
  });
  /* UX-02 P3: inside the composer the drag context is the page's, round Sources and the List: the List hands it its drag state,
     always, as a row of Sources can be dropped here even when nothing in the List can be moved. */
  useComposeDndHost(composeDnd, sorting);
  /* CA-21 P6: Move up and Move down in the menus show the move at once, sliding; when the write does not land, they slide back. */
  const slid = (id: string, by: -1 | 1, run: (id: string, by: -1 | 1) => unknown) => {
    const result = moveBy(baseModel, id, by);
    const written = run(id, by);
    if (result) {
      sorting.show(result.model, "", Promise.resolve(written) as Promise<unknown>);
      // CA-22 P4: it slides (CA-21), and is outlined once where it lands: when that commit's slide has ended (below).
      if (!prefersReducedMotion()) ringAfterSlide.current = id;
    }
    return written as Promise<unknown> | void;
  };
  useLayoutEffect(() => {
    const id = ringAfterSlide.current;
    if (!id) return;
    ringAfterSlide.current = null;
    void motion.plan().slides.finished.then(() => {
      const moved = rootHolder.current?.current?.querySelector<HTMLElement>(`[data-skel-id="${id}"]`);
      if (moved) outlineOnce(moved);
    });
  });
  /* UX-02 P3: an item from Sources held over the List has a place in the live order; it is drawn there as a slot the size of its row
     (a hidden socket, as a held tile's own element is), so the build slides apart for it and the skeleton says where. */
  const fromSources = sorting.incoming && sorting.live && spotOf(sorting.live, sorting.incoming.held.id) ? sorting.incoming : null;
  const incomingStep = fromSources?.source === "file" ? incomingStepOf(fromSources.held.id) : null;
  const incomingHead = fromSources?.source === "session" && !headByKey.has(fromSources.id) && sorting.live ? incomingHeadOf(fromSources.id, incomingNumber(sorting.live, fromSources.id, headByKey)) : null;
  const shown = viewOf(incomingStep || incomingHead ? { ...base, steps: incomingStep ? [...base.steps, incomingStep] : base.steps, emptySessions: incomingHead ? [...(base.emptySessions ?? []), incomingHead] : base.emptySessions } : base, sorting.live);
  const props: BuildListProps = {
    ...shown,
    onMove: (id, by) => slid(id, by, base.onMove),
    sessionOps: shown.sessionOps ? { ...shown.sessionOps, onMove: (key, by) => void slid(key, by, base.sessionOps?.onMove ?? (() => undefined)) } : undefined,
    parts: shown.parts ? { ...shown.parts, ops: shown.parts.ops ? { ...shown.parts.ops, onMove: (key, by) => void slid(key, by, base.parts?.ops?.onMove ?? (() => undefined)) } : undefined } : undefined,
  };
  rootHolder.current = sorting.rootRef;
  busyHolder.current = sorting.live !== null || sorting.skeleton !== null;
  const { steps } = props;
  const reading = useContext(ReadingListContext);
  const prompts = steps.filter((step) => step.kind === "prompt");
  /* CA-04 P2: tiles move once there is somewhere to move them: two steps, or a tile already inside one. */
  const nestOn = Boolean(props.onNest) && (steps.length > 1 || steps.some((step) => (step.sentWith?.length ?? 0) > 0));
  /** CA-17 P2: "+ Add a session to this part" in an empty part opens the Add a session picker with that part chosen. */
  const [addFor, setAddFor] = useState<{ part: string; n: number } | null>(null);
  const tiles = new Map(steps.flatMap(withSentWith).map((step) => [step.id, step]));
  const label = (id: string) => {
    const tile = tiles.get(id);
    return tile ? tileName(tile) : "that step";
  };
  const topOf = (id: string): Step | undefined => steps.find((step) => withSentWith(step).some((tile) => tile.id === id));

  /** F2: the tile that became its own step is the selection, scrolled to (nearest) and ringed once; the ring honours reduced motion. */
  const showOwnStep = (id: string) => {
    props.onSelect(id);
    let tries = 0;
    const find = () => {
      const card = cardOf(id);
      if (!card) {
        if (tries++ < 10) window.requestAnimationFrame(find);
        return;
      }
      scrollToShow(card, { align: "nearest" });
      outlineOnce(card);
    };
    window.requestAnimationFrame(find);
  };
  const move = (id: string, parentId: string | null, index: number) => {
    void props.onNest?.(id, parentId, index).then((done) => {
      if (!done) return;
      setSaid(parentId ? NEST_LIST_COPY.nowSentWith(label(id), tiles.get(parentId)?.number || label(parentId)) : NEST_LIST_COPY.nowOwnStep(label(id)));
      if (!parentId) showOwnStep(id);
    });
  };
  const nest: ListNest | null = nestOn
    ? {
        move,
        canNest: (id, parentId) => props.canNest?.(id, parentId) ?? false,
        // The step above is read from the build as it stands (not the live order of a drag), so no tile gains or loses its "Send with" line, and so its size, while something is held.
        above: (id) => {
          const at = base.steps.findIndex((step) => step.id === id);
          return at > 0 ? base.steps[at - 1] : null;
        },
        after: (id) => {
          const top = topOf(id);
          return top ? steps.indexOf(top) + 1 : steps.length;
        },
        copy: (step) => {
          const words = copyTogether(step);
          const done = () => setSaid(NEST_LIST_COPY.copied(tileName(step)));
          try {
            void navigator.clipboard?.writeText(words).then(done, () => undefined);
          } catch {
            /* No clipboard: nothing to say. */
          }
        },
      }
    : null;
  const card = (step: Step) => {
    const among = step.kind === "prompt" ? prompts : steps;
    return <ListTile key={step.id} step={step} index={among.indexOf(step)} last={among.indexOf(step) === among.length - 1} props={props} />;
  };
  /* CA-27 P3: a build of WINDOW_FROM tiles or more draws only the tiles near the view; the ones the page needs stay drawn. */
  const windowed = nestOn && steps.length >= WINDOW_FROM;
  const forcedTop = new Set<string>();
  if (windowed) {
    for (const id of [props.selectedId, props.ringedId, props.find?.view.current, sorting.hidden, props.reveal?.id]) {
      const top = id ? topOf(id) : undefined;
      if (top) forcedTop.add(top.id);
    }
  }
  /* Each top-level tile stands in a wrapper the page can find (to measure, to slide and to hide while it is held). */
  const placed = (step: Step) => {
    if (incomingStep && step.id === incomingStep.id) return <IncomingSlot key={step.id} kind="tile" id={step.id} container={containerOfTile.get(step.id) ?? ""} height={fromSources?.size.h ?? 0} />;
    if (!nestOn) return card(step);
    const box = {
      "data-skel-kind": "tile",
      "data-skel-id": step.id,
      "data-skel-container": containerOfTile.get(step.id) ?? "",
      [SLIDE_ATTR]: `tile:${step.id}`,
      style: { position: "relative", display: "flex", flexDirection: "column", minWidth: 0, ...(sorting.hidden === step.id ? { visibility: "hidden" } : null) } as CSSProperties,
    };
    if (windowed) return <WindowedTile key={step.id} id={step.id} kind={step.kind} index={steps.indexOf(step)} forced={forcedTop.has(step.id)} box={box} render={() => card(step)} />;
    return (
      <div key={step.id} {...box}>
        {card(step)}
      </div>
    );
  };
  const runs = listRuns(steps, props.dividers, props.emptySessions ?? []);
  /* LP-05: the groups the build's links make. A loop shows its first turn and its last; the ones between are folded until asked for, or until something points at one. */
  const linkGroups = useLinksHeld().groups;
  /* A piece of the build (a step in a post) draws a group only with every member that stands under it: a turn on its own is a step. */
  const drawn = new Set([...steps.map((step) => step.id), ...runs.flatMap((run) => run.head?.key ?? [])]);
  const stands = (group: LinkGroup) => (group.kind === "beside" ? group.members.filter((member) => member.near) : group.kind === "loop" ? group.turns : []).every((one) => drawn.has("key" in one ? one.key : one.id));
  const loopFolding = (id: string): LoopGroup | null => {
    const loop = foldedIn(linkGroups, id);
    return loop && stands(loop) ? loop : null;
  };
  const pointedLoop = [props.selectedId, props.ringedId, props.find?.view.current, props.reveal?.id].map((id) => (id ? loopFolding(id)?.id : null)).find(Boolean) ?? null;
  const pointedAt = [props.selectedId, props.ringedId, props.find?.view.current, props.reveal ? `${props.reveal.id}:${props.reveal.n}` : null].join(" ");
  const [ownLoops, setOwnLoops] = useState<ReadonlySet<string>>(() => new Set(pointedLoop ? [pointedLoop] : []));
  const openLoops = props.loops?.open ?? ownLoops;
  const toggleLoop = (id: string, open: boolean) => (props.loops ? props.loops.onToggle(id, open) : setOwnLoops((before) => new Set(open ? [...before, id] : [...before].filter((one) => one !== id))));
  useEffect(() => {
    if (pointedLoop) toggleLoop(pointedLoop, true);
    // Only when what is pointed at changes, so a loop the reader folds again stays folded.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pointedLoop, pointedAt]);
  /** What stands over a session or a step: the groups whose first member it is. */
  const groupsOver = (over: readonly (BesideGroup | LoopGroup)[] = []) => over.filter(stands).map((group) => <LinkGroupTile key={group.id} group={group} shown={group.kind === "loop" ? group.turns.length - (openLoops.has(group.id) ? 0 : foldedTurns(group).length) : 0} phone={props.phone} onGo={props.onGoTo} />);
  /** The sessions that stand under the group they ran in. */
  const underGroup = new Set(linkGroups?.all.flatMap((group) => (group.kind === "beside" && group.members.length > 1 && stands(group) ? group.members.filter((member) => member.near).map((member) => member.key) : [])));
  /** A run's steps with the loops over their first turns, and the turns between the first and the last folded where they stand. */
  const drawSteps = (list: readonly Step[]) => {
    const loopOf = (step?: Step): LoopGroup | null => (step ? loopFolding(step.id) : null);
    return drawBranches(list, (step) => step, steps, (step) => {
      const at = list.indexOf(step);
      const loop = loopOf(step);
      const over = groupsOver(linkGroups?.aboveStep.get(step.id));
      if (!loop && over.length === 0) return placed(step);
      const starts = loop && loopOf(list[at - 1]) !== loop;
      const inRow = starts ? list.slice(at).findIndex((one) => loopOf(one) !== loop) : 0;
      const open = loop !== null && openLoops.has(loop.id);
      return (
        <Fragment key={step.id}>
          {over}
          {loop && starts ? <FoldedTurns group={loop} count={inRow < 0 ? list.length - at : inRow} open={open} phone={props.phone} onToggle={() => toggleLoop(loop.id, !open)} /> : null}
          {loop && !open ? null : placed(step)}
        </Fragment>
      );
    });
  };
  const arrival = useArrival({ arriving: base.arriving, landed: Boolean(base.arriving && runs.some((run) => run.head !== incomingHead && run.head?.key === base.arriving?.key)), rootRef: sorting.rootRef, motion, onArrived: base.onArrived });
  const containerOfTile = new Map(runs.flatMap((run) => (run.head ? run.steps.map((step) => [step.id, run.head?.key ?? ""] as const) : [])));
  const numberDigits = String(runs.reduce((most, run) => Math.max(most, run.head?.number ?? 0), 0)).length;
  const headOrder = runs.flatMap((run) => (run.head && !run.head.key.startsWith("typed-legacy-") ? [run.head.key] : []));
  const headed = runs.some((run) => run.head);
  /* CA-17 P2: with two or more parts the sessions stand in part groups; with one, nothing about parts is drawn. */
  const parts = props.parts && (props.parts.parts.length >= 2 || (props.piece && props.parts.parts.length >= 1)) ? props.parts : null;
  const partOfSession = new Map<string, ListPart>();
  if (parts) for (const part of parts.parts) for (const key of part.sessions) partOfSession.set(key, part);
  const numberByKey = new Map(runs.flatMap((run) => (run.head ? [[run.head.key, run.head.number] as const] : [])));
  /* CA-21 P1: where everything stands, for Move up and Move down. */
  const moveModel: MoveModel = moveModelOf({ steps, heads: props.dividers, empties: props.emptySessions, parts: parts?.parts.map((part) => ({ key: part.view.key, sessions: part.sessions })) });
  /* CA-21 P7: the part a session on its way joins: the one it was added to, else the last. */
  const arrivingPart = parts ? (parts.parts.find((part) => part.view.key === base.arriving?.part)?.view.key ?? parts.parts[parts.parts.length - 1].view.key) : null;
  /* SW-04a: a session's files the reader could not place stand at its end, under "Not sent with a step", until each is sent with a step or left as its own. */
  const settling = !props.reader && Boolean(props.onSendUnplaced && props.onLeaveUnplaced);
  const unplacedIn = (run: Run) => {
    const loose = settling && run.head ? run.steps.filter((step) => step.unplaced) : [];
    return { kept: loose.length ? run.steps.filter((step) => !step.unplaced) : run.steps, loose };
  };
  const drawUnplaced = (run: Run) => {
    const { kept, loose: files } = unplacedIn(run);
    const loose = [...files, ...(settling && run.head ? (props.unsent?.[run.head.key] ?? []) : [])];
    if (loose.length === 0) return null;
    const targets = kept.filter((step) => step.kind !== "file" && (props.canNest?.(loose[0].id, step.id) ?? true)).map((step) => ({ id: step.id, number: step.number, title: stepTitle(step) }));
    const before = (fileId: string) => {
      const at = run.steps.findIndex((step) => step.id === fileId);
      const earlier = run.steps.slice(0, at).reverse().find((step) => targets.some((target) => target.id === step.id));
      return earlier?.id ?? null;
    };
    return (
      <UnplacedFiles
        files={loose.map((step) => ({ id: step.id, name: step.filename ?? stepTitle(step), size: step.fileFacts?.size ?? null }))}
        targets={targets}
        suggested={before}
        phone={props.phone}
        draw={(fileId) => {
          const step = loose.find((candidate) => candidate.id === fileId);
          return step ? placed(step) : null;
        }}
        onSend={(fileId, stepId, number) => props.onSendUnplaced?.(fileId, stepId, number)}
        onLeave={(fileId) => props.onLeaveUnplaced?.(fileId)}
      />
    );
  };
  /* TR-09 Part 3: what an import brought in and could not place inside a step, at the end of its session. One that names no session stands in the last. */
  const lastHead = [...runs].reverse().find((run) => run.head)?.head?.key;
  const drawMakerUnknown = (run: Run) => {
    const key = run.head?.key;
    const pieces = key ? [...(props.makerUnknown?.[key] ?? []), ...(key === lastHead ? (props.makerUnknown?.[""] ?? []) : [])] : [];
    if (pieces.length === 0) return null;
    return (
      <UnplacedFiles
        testId="maker-unknown"
        words={props.onPlaceInStep ? MAKER_UNKNOWN_COPY : { ...MAKER_UNKNOWN_COPY, hint: undefined }}
        files={pieces.map((piece) => ({ id: piece.id, name: piece.name, size: null }))}
        targets={props.onPlaceInStep ? unplacedIn(run).kept.filter((step) => step.kind !== "file").map((step) => ({ id: step.id, number: step.number, title: stepTitle(step) })) : []}
        phone={props.phone}
        draw={(id) => pieces.filter((piece) => piece.id === id).map((piece) => <OutputTile key={id} output={piece} of={null} props={props} />)}
        onSend={(id, stepId, number) => props.onPlaceInStep?.(id, stepId, number)}
      />
    );
  };
  const drawRun = (run: Run, at: number, inPart: ListPart | null = null) => {
        const key = run.head?.key ?? null;
        const closed = key !== null && Boolean(props.onToggleCollapsed) && Boolean(props.collapsed?.has(key));
        /** What is drawn: a fold in progress still shows the tiles. */
        const shut = closed && !(key !== null && folding.sessions.has(key));
        const tilesId = `session-tiles-${key ?? run.key}`;
        const headed = run.head !== null;
        const editable = headed && !run.head.key.startsWith("typed-legacy-");
        const here = inPart ? inPart.sessions.indexOf(key ?? "") : -1;
        const isFirstHead = inPart ? here === 0 : headed && headOrder.indexOf(run.head.key) === 0;
        const isLastHead = inPart ? here === inPart.sessions.length - 1 : headed && headOrder.indexOf(run.head.key) === headOrder.length - 1;
        const emptyDraft = steps.length === 0 && at === 0;
        const promptHere = !props.reader && headed && (props.promptIn === key || emptyDraft);
        if (incomingHead && key === incomingHead.key) return <IncomingSlot key={run.key} kind="session" id={key} container={inPart?.view.key ?? ""} height={fromSources?.size.h ?? 0} />;
        const sameStageAs = parts && inPart && key && here > 0 && parts.withAbove?.has(key) ? `Session ${numberByKey.get(inPart.sessions[here - 1]) ?? ""}`.trim() : undefined;
        /* BP-03: on the build page a folded session is one row, and folded rows stand 20 apart (the run's gap less 12), as steps do. */
        const above = inPart ? (here > 0 ? inPart.sessions[here - 1] : null) : (runs[at - 1]?.head?.key ?? null);
        const over = groupsOver(linkGroups?.aboveSession.get(key ?? ""));
        const tight = Boolean(over.length === 0 && props.reader && shut && above && props.collapsed?.has(above));
        const runCounts = countsOfSteps(run.steps, props.outputs);
        const session = (
          <SessionRun key={run.key} under={Boolean(key && underGroup.has(key))} head={run.head} phone={props.phone} first={at === 0 || inPart !== null} lit={Boolean(key && props.ringedSession?.key === key)} found={Boolean(key && props.find?.view.current === key)} part={inPart?.view.key} hidden={Boolean(key && sorting.hidden === key)} tight={tight}>
            {run.head ? (
              <SessionHead
                session={run.head}
                tools={base.groups ? toolsUsedIn(run.steps, { steps: base.steps, groups: base.groups, names: base.names }) : undefined}
                numberDigits={numberDigits}
                phone={props.phone}
                tiles={runCounts.steps}
                outputs={runCounts.outputs}
                collapsed={closed}
                controls={tilesId}
                onToggle={() => props.onToggleCollapsed?.(run.head.key, !closed)}
                first={isFirstHead}
                last={isLastHead}
                canMove={editable ? (by) => canMoveIn(moveModel, run.head.key, by) : undefined}
                ops={props.sessionOps}
                readerExtra={props.pieceHead && !parts && run.head === runs.find((r) => r.head)?.head ? props.pieceHead : undefined}
                onOpenWindow={props.reader && props.onOpenSession ? () => props.onOpenSession?.(run.head.key) : undefined}
                readerMenu={props.reader ? <PieceMenu size="session" piece={{ key: run.head.key, name: `Session ${run.head.number}`, firstStep: run.steps[0]?.id ?? null }} phone={props.phone} /> : undefined}
                editable={editable}
                part={parts && inPart ? { moveTo: parts.parts.filter((other) => other !== inPart).map((other) => ({ key: other.view.key, label: other.title })), firstInPart: here === 0, withAbove: Boolean(key && parts.withAbove?.has(key)) } : undefined}
                onOpenSetup={props.onOpenSetup}
                setupEntries={props.setupEntries?.[run.head.key]}
                onPickApp={props.onPickApp}
                inBuild={props.inBuild}
                onEdit={props.onEditTile ? () => props.onEditTile?.(run.head.key) : undefined}
                onColour={props.onColour ? (anchor) => props.onColour?.(refTo({ kind: "session", id: run.head.key }), anchor, `Session ${run.head.number}`, run.head.colour ?? null) : undefined}
              />
            ) : null}
            {run.head ? (
              <SessionTiles id={tilesId} sessionKey={run.head.key} said={saidBySession(run.head, run.steps.length)} hidden={shut} skip={steps.length >= WINDOW_FROM} style={headed ? (closed && !shut ? { ...RUN, ...foldShut(SESSION_GAP) } : props.reader && shut ? { ...RUN, display: "none" } : RUN) : undefined}>
                {shut ? null : (
                  <>
                    <MentionedLine to={refTo({ kind: "session", id: run.head.key })} phone={props.phone} />
                    <SessionLines session={sameStageAs ? { ...run.head, sameStageAs } : run.head} setup={props.setupEntries?.[run.head.key]} phone={props.phone} onOpenSetupItem={props.onOpenSetupItem} />
                    {drawSteps(unplacedIn(run).kept)}
                    {drawUnplaced(run)}
                    {drawMakerUnknown(run)}
                    {/* SW-05 Part 3: what the session built, below its steps, unnumbered. */}
                    {props.built?.[run.head.key]?.length ? (
                      <BuiltPieces
                        pieces={props.built[run.head.key]}
                        sessionNumber={run.head.number}
                        phone={props.phone}
                        selectedId={props.selectedId}
                        onSelect={props.onSelect}
                        onOpen={(step) => (step.kind === "prompt" ? props.onOpenPrompt?.(step.id) : props.onEditTile?.(step.id))}
                        menu={props.reader ? (piece, name) => <PieceMenu size="step" piece={{ id: piece.step.id, name }} phone={props.phone} /> : undefined}
                      />
                    ) : null}
                    {/* SV-07 P6: an empty session looks one way, "No tiles yet" and "+ Add tile"; the dashed place shows only while a tile is dragged. */}
                    {run.steps.length === 0 && !promptHere ? sorting.held && sorting.held.type !== "session" && sorting.held.type !== "part" ? <EmptyPlace words="Drop a step here" /> : <p style={{ ...text(textStep.body, 400, t.label), margin: 0 }}>{SESSION_HEAD_COPY.noTiles}</p> : null}
                    {promptHere ? (
                      <AddPrompt
                        phone={props.phone}
                        onAddPrompt={props.onAddPrompt}
                        onAddAsAgent={props.onAddAsAgent}
                        onKeepAsCode={props.onKeepAsCode}
                        addPromptRef={props.addPromptRef}
                        addPromptFlash={props.addPromptFlash}
                        inBuild={props.inBuild}
                        sessionTool={run.head.tool === NO_APP ? null : run.head.tool}
                        sessionKey={run.head.key}
                      />
                    ) : null}
                    {editable && props.addToSession ? props.addToSession(run.head.key) : null}
                  </>
                )}
              </SessionTiles>
            ) : (
              drawSteps(run.steps)
            )}
          </SessionRun>
        );
        return over.length > 0 ? <Fragment key={run.key}>{over}{session}</Fragment> : session;
  };
  const drawPart = (part: ListPart, at: number) => {
    const view = part.view;
    const mine = runs.filter((run) => run.head && (partOfSession.get(run.head.key) ?? parts?.parts[0]) === part);
    const bodyId = `workstream-body-${view.key}`;
    const neighbour = parts?.parts[at - 1] ?? parts?.parts[at + 1];
    const count = parts?.parts.length ?? 0;
    return (
      <div key={view.key} id={props.reader ? `step-${view.key}` : undefined} data-testid="workstream-group" data-workstream-group={view.key} data-skel-kind="part" data-skel-id={view.key} data-skel-container="" {...{ [SLIDE_ATTR]: `part:${view.key}` }} style={{ ...WORKSTREAM_GROUP, paddingLeft: space[4], paddingRight: space[4], /* Prompt 23: on a phone a part is a full-width row; its sessions follow at the list's own edges. */ ...(props.phone ? { paddingTop: 0, paddingRight: 0, paddingBottom: 0, paddingLeft: 0 } : null), ...(sorting.hidden === view.key ? { visibility: "hidden" } : null), ...(props.find?.view.current === view.key ? FOUND_RING : null) }}>
        <FramePieces radius={WORKSTREAM_FRAME.radius} colour={WORKSTREAM_FRAME.colour} />
        <WorkstreamHead
          part={view}
          phone={props.phone}
          first={at === 0}
          last={at === count - 1}
          controls={bodyId}
          onToggle={() => parts?.onToggle?.(view.key, !view.collapsed)}
          ops={parts?.ops}
          readerExtra={at === 0 ? props.pieceHead : undefined}
          readerMenu={props.reader ? <PieceMenu size="part" piece={{ key: view.key, name: part.title || view.label, keys: part.sessions, firstStep: mine[0]?.steps[0]?.id ?? null }} phone={props.phone} /> : undefined}
          startsAfterChoices={part.startsAfterChoices}
          joins={neighbour?.view.label ?? ""}
          onColour={parts?.onColour ? (anchor) => parts.onColour?.(view.key, anchor, part.title, view.colour ?? null) : undefined}
        />
        <MentionedLine to={refTo({ kind: "workstream", id: view.key })} phone={props.phone} />
        <div id={bodyId} data-testid="workstream-body" hidden={view.collapsed && !folding.parts.has(view.key)} style={{ ...(view.collapsed && folding.parts.has(view.key) ? { ...WORKSTREAM_BODY, ...foldShut(PART_GAP) } : props.piece ? { ...WORKSTREAM_BODY, gap: space[3] } : WORKSTREAM_BODY), /* BP-03 Part 3: on a phone the build page's sessions sit 8 in from the part's frame, in line with the post group. */ ...(props.phone && props.reader ? { padding: `0 ${space[2]}px ${space[2]}px` } : null) }}>
          {view.collapsed && !folding.parts.has(view.key) ? null : mine.length > 0 || (arrival.block && arrivingPart === view.key) ? (
            <>
              {mine.map((run) => drawRun(run, runs.indexOf(run), part))}
              {arrival.block && base.arriving && arrivingPart === view.key && base.arriving.key !== incomingHead?.key ? <ArrivingBlock arriving={base.arriving} rootRef={sorting.rootRef} first={mine.length === 0} /> : null}
            </>
          ) : (
            <div data-testid="workstream-empty" style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 4, padding: "4px 8px" }}>
              {sorting.held?.type === "session" ? <EmptyPlace words="Drop a session here" /> : <p style={{ ...text(textStep.body, 400, t.label), margin: 0 }}>{WORKSTREAM_HEAD_COPY.empty}</p>}
              {parts?.ops ? (
                <TextButton
                  target={props.phone}
                  style={{ ...textLinkBox(props.phone), ...text(textStep.body, 500, t.text2) }}
                  onClick={() => {
                    setAddFor((current) => ({ part: view.key, n: (current?.n ?? 0) + 1 }));
                    parts.onAddSession?.(view.key);
                  }}
                >
                  {WORKSTREAM_HEAD_COPY.addHere}
                </TextButton>
              ) : null}
            </div>
          )}
        </div>
      </div>
    );
  };
  useRovingList(sorting.rootRef, props.onSelect);
  /* UX-02 P1: files dropped on the List and not on a step that takes them (that step's card has handled the drop): a File tile at the
     place under the pointer. The boxes are read once, at the drop. */
  const takesFiles = Boolean(props.fine && props.onDropFiles);
  const carriesFiles = (event: DragEvent) => Array.from(event.dataTransfer?.types ?? []).includes("Files");
  const placeOfDrop = (point: { x: number; y: number }): FilePlace | null => {
    const root = sorting.rootRef.current;
    if (!root) return null;
    const boxOf = (element: Element): DropBox => {
      const r = element.getBoundingClientRect();
      return { x: r.left, y: r.top, w: r.width, h: r.height };
    };
    const sessions = runs.flatMap((run) => {
      if (!run.head || run.head.key.startsWith("typed-legacy-")) return [];
      const element = root.querySelector(`[data-session-key="${run.head.key}"]`);
      if (!element) return [];
      const head = element.querySelector('[data-testid="session-head"]');
      const tiles = run.steps.flatMap((step) => {
        const card = element.querySelector(`[data-node-id="${step.id}"]`);
        return card ? [{ id: step.id, box: boxOf(card) }] : [];
      });
      return [{ key: run.head.key, box: boxOf(element), head: head ? boxOf(head) : null, tiles }];
    });
    return fileDropPlace(point, sessions);
  };
  const fileDrop = takesFiles
    ? {
        onDragOver: (event: DragEvent<HTMLDivElement>) => {
          if (!carriesFiles(event) || event.defaultPrevented) return;
          event.preventDefault();
          event.dataTransfer.dropEffect = "copy";
        },
        onDrop: (event: DragEvent<HTMLDivElement>) => {
          if (!carriesFiles(event) || event.defaultPrevented) return;
          event.preventDefault();
          const place = placeOfDrop({ x: event.clientX, y: event.clientY });
          // CA-04 P4: a folder is walked, so a skill's files keep their places.
          if (holdsFolder(event.dataTransfer)) {
            void readDrop(event.dataTransfer).then(({ files, paths }) => {
              if (files.length > 0) props.onDropFiles?.(files, paths, place);
            });
            return;
          }
          const files = Array.from(event.dataTransfer.files);
          if (files.length > 0) props.onDropFiles?.(files, undefined, place);
        },
      }
    : null;
  const dropMenuOf = (ask: DropAsk) => {
    const target = stepsById.get(ask.parentId);
    const topId = topIdOf(ask.parentId);
    const key = spotOf(baseModel, topId)?.session ?? null;
    const head = key ? headByKey.get(key) : undefined;
    const session = key && head ? { key, number: head.number } : null;
    const setup = base.setupChoiceOf?.(ask.id) ?? null;
    const number = target?.number || labelOf(stepsById, ask.parentId);
    const name = names.tile(ask.id);
    const close = () => {
      setDropAsk(null);
      if (ask.viaKeys) window.setTimeout(() => document.querySelector<HTMLElement>(`[data-skel-id="${CSS.escape(ask.id)}"]`)?.focus(), 0);
    };
    return (
      <DropMenu
        name={name}
        stepNumber={number}
        anchorId={ask.parentId}
        heldId={ask.id}
        sessionNumber={session?.number ?? null}
        choices={dropChoicesOf(setup)}
        phone={props.phone}
        onCancel={() => {
          close();
          setSaid(DROP_MENU_COPY.putBack(name));
        }}
        onChoose={(choice) => {
          close();
          const sentence = choice === "send" ? DROP_MENU_COPY.sent(number) : choice === "setup" ? DROP_MENU_COPY.added(session?.number ?? 0) : DROP_MENU_COPY.made;
          setSaid(sentence);
          void base.onDropChoice?.({ id: ask.id, parentId: ask.parentId, index: ask.index, topId, choice, setup, session, sentence });
        }}
      />
    );
  };
  const list = (
    /* The global field rule makes a field inherit its size on a desktop (`font-size: inherit !important`), so the
     fields' type is set here, where they inherit it. */
    <div ref={sorting.rootRef} data-testid="build-list" {...fileDrop} style={{ display: "flex", flexDirection: "column", gap: reading ? space[4] : parts ? space[6] : space[8], minWidth: 0, fontSize: textStep.body, ...(sorting.skeleton || arrival.skeleton || director.skeleton ? { position: "relative", isolation: "isolate" } : null) }}>
      {sorting.skeleton ? <SkeletonLayer skeleton={sorting.skeleton} shown={sorting.skeletonShown} /> : arrival.skeleton ? <SkeletonLayer skeleton={arrival.skeleton} shown={arrival.shown} fadeIn={arrival.fadeIn} opening={arrival.opening} fadeAfter={arrival.fadeAfter} onGone={arrival.gone} /> : director.skeleton ? <SkeletonLayer skeleton={director.skeleton} shown={director.shown} fadeAfter={FADE_AFTER_MS} onGone={director.gone} /> : null}
      {dropAsk ? dropMenuOf(dropAsk) : null}
      {props.phone && !props.piece ? <p style={{ ...text(textStep.meta, 400, t.label), margin: 0 }}>{props.reader ? LIST_COPY.hintPhoneReader : LIST_COPY.hintPhone}</p> : null}
      {props.costGroups ? <CostStrip steps={steps} groups={props.costGroups} audience="maker" /> : null}
      {parts ? (
        <>
          {runs.filter((run) => !run.head).map((run) => drawRun(run, runs.indexOf(run)))}
          {parts.parts.map((part, at) => drawPart(part, at))}
        </>
      ) : (
        <>
          {runs.map((run, at) => drawRun(run, at))}
          {arrival.block && base.arriving && base.arriving.key !== incomingHead?.key ? <ArrivingBlock arriving={base.arriving} rootRef={sorting.rootRef} first={runs.length === 0} /> : null}
        </>
      )}
      {props.results.map((result) => (
        <ResultCard key={result.id} result={result} selected={props.selectedId === result.id} ringed={props.ringedId === result.id} onSelect={props.onSelect} onEdit={props.onEditTile} openOnClick={props.openOnClick} />
      ))}
      {props.pendingAdd ? <PendingAddCard kind={props.pendingAdd} /> : null}
      {/* SV-07 P5: what the List says is heard through the page's one announcer, and the notice is the one thing seen. These
          two keep the last sentence as a record only: never drawn, and hidden from screen readers so nothing is said twice. */}
      {nestOn || said ? (
        <div data-testid="nest-said" aria-hidden="true" style={VISUALLY_HIDDEN}>
          {said}
        </div>
      ) : null}
      <div data-testid="sessions-said" aria-hidden="true" style={VISUALLY_HIDDEN}>
        {props.said}
      </div>
      {/* CA-14 P5: with session heads the prompt box stands in its session; an old draft with none keeps it at the foot, as it was. */}
      {headed || props.reader ? null : (
        <AddPrompt
          phone={props.phone}
          onAddPrompt={props.onAddPrompt}
          onAddAsAgent={props.onAddAsAgent}
          onKeepAsCode={props.onKeepAsCode}
          addPromptRef={props.addPromptRef}
          addPromptFlash={props.addPromptFlash}
          inBuild={props.inBuild}
        />
      )}
      {props.addSession ? <AddSessionRow phone={props.phone} {...props.addSession} openFor={addFor} /> : null}
      {props.onAddPart ? <AddPartRow phone={props.phone} adding={(props.addSession?.adding ?? false) || Boolean(props.addingPart)} onAdd={props.onAddPart} /> : null}
    </div>
  );
  /* SV-06 P1: what this commit's slides take, when a hook times them: a put back, a fold, a lane opening. */
  const slide: SlideOptions = sorting.settleMs !== null ? { ms: sorting.settleMs } : folding.moving ? { ms: FOLD } : arrival.slideMs !== null ? { ms: arrival.slideMs } : NO_SLIDE;
  const body = (
    <FindProvider value={props.find?.view ?? NO_FIND}>
      <ListMotionContext.Provider value={motion}>
        <MotionBoundary motion={motion} slide={slide}>
          {list}
        </MotionBoundary>
      </ListMotionContext.Provider>
    </FindProvider>
  );
  const sessionOf = new Map<string, string>();
  const sessionNumbers = new Map<string, number>();
  const firstOf = new Set<string>();
  for (const run of runs) {
    if (!run.head || run.head.key.startsWith("typed-legacy-")) continue;
    run.steps.forEach((step, at) => {
      sessionOf.set(step.id, run.head?.key ?? "");
      sessionNumbers.set(step.id, run.head?.number ?? 0);
      if (at === 0) firstOf.add(step.id);
    });
  }
  const refs: ListRefs = {
    onOpenBox: props.onOpenBox,
    rebuildMarks: props.rebuildMarks,
    added: props.added,
    mentioned: props.mentioned ?? NO_MENTIONS,
    onBack: props.onBackToPost,
    onGoTo: props.onGoTo,
    reveal: props.reveal ?? null,
    onColour: props.onColour,
    sessions: runs.flatMap((run) => (run.head && !run.head.key.startsWith("typed-legacy-") ? [{ key: run.head.key, label: [headName(run.head), run.head.title].filter(Boolean).join(" · ") }] : [])),
    sessionOf,
    sessionNumbers,
    alsoIn: repeatedTiles(runs),
    firstOf,
    onMoveToSession: props.onMoveToSession,
    onSplitHere: props.onSplitHere,
    canMove: (id, by) => canMoveIn(moveModel, id, by),
    hidden: sorting.hidden,
  };
  /* Sessions move once there are two to put in order, even when no tile can move yet. */
  const sessionsMove = (Boolean(props.onDropSession) && headOrder.length > 1) || Boolean(parts?.ops);
  // SV-28: a team's, an agent's, a job's and an Approval step's lines open steps and name tools through this.
  const routeBuild = useMemo(() => (base.groups ? { steps: base.steps, groups: base.groups, names: base.names } : null), [base.steps, base.groups, base.names]);
  const readerValue = useMemo(() => ({ reader: Boolean(props.reader), copy: props.onCopyStep }), [props.reader, props.onCopyStep]);
  const lines = (
    <ReaderContext.Provider value={readerValue}>
    <RouteBuildContext.Provider value={routeBuild}>
    <TileIndentContext.Provider value={props.phone ? 0 : TILE_INDENT}>
      <TeamLinesContext.Provider value={{ open: props.onSelect, names: props.names, phone: props.phone, steps: props.steps.flatMap((step) => [step, ...step.children]) }}>{body}</TeamLinesContext.Provider>
    </TileIndentContext.Provider>
    </RouteBuildContext.Provider>
    </ReaderContext.Provider>
  );
  if (!nest && !sessionsMove) return <ListRefsContext.Provider value={refs}>{lines}</ListRefsContext.Provider>;
  return (
    <ListRefsContext.Provider value={refs}>
      <ListNestContext.Provider value={nest}>
        <NestList phone={props.phone} sorting={sorting}>
          {lines}
        </NestList>
      </ListNestContext.Provider>
    </ListRefsContext.Provider>
  );
}

const NO_MENTIONS: ReadonlySet<string> = new Set();

/** SW-05a Part 1: a choice from the drop menu, for the page to write. */
export interface DropChoiceWrite {
  id: string;
  /** The step it was let go on, and where inside it the move would have put it. */
  parentId: string;
  index: number;
  /** The top-level step that holds the step it was let go on (itself when it is top-level). */
  topId: string;
  choice: DropChoice;
  setup: SetupChoice | null;
  /** The session the step sits in: its key and number. */
  session: { key: string; number: number } | null;
  /** "Sent with Step 2", "Added to Session 2 setup", "Made its own step": the history's step and the List's line. */
  sentence: string;
}

export default BuildList;
