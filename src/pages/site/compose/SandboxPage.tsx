/* UI-P63 — /compose in the new composer: the container.

   It makes no write of its own. `useComposePage` (beside `ComposePage`) holds
   every field, the first-change-makes-the-draft rule, the debounced save, the
   cover and Publish, and this file hands the same values to `SandboxView`, so
   the Card writes exactly what the old composer did.

   What it adds is what the frame shows: the counts in the Build panel's head,
   whether Map is available yet (CONCEPT §5: two sessions or an agent), and
   which view is chosen. Everything here is read from the build already
   loaded; the steps are `buildSteps(tree)`.

   UI-P64: Sources. The sessions, files and library it draws are shaped in
   `sourcesModel.ts`. "Add session" is `attachSession` (which refreshes the
   making stats itself); a dropped or chosen file is `uploadMedia` then
   `addFile`, queued behind the composer's other node writes; a dropped `.json`
   is taken for a session export and sent to the intake.

   UI-P69: agents and teams. Add › "Agent or team" opens the dialog; `trail` is
   the agents and teams opened in the Map, outermost first (one level shows at a
   time, Esc or "Back to build" goes up one); the List's ghost rows add a prompt
   to an agent and an agent to a team.

   Mounted by `ComposeRoute` only while SANDBOX_COMPOSER_ENABLED is on. */

import { countsOfSteps } from "@/lib/build/stepAndOutputCounts";
import { labelOf } from "@/lib/build/customEntry";
import { HELP_LINE_COPY, HelpRequestsProvider, SHARE_UPDATED_BODY } from "@/components/build/HelpRequestLine";
import { createReply } from "@/lib/openbuilds/posts";
import { BuildConnectionsProvider, type BuildConnections } from "@/components/build/BuildConnections";
import { useDatasetUse } from "@/hooks/useDatasetUse";
import { listHelpRequests } from "@/lib/openbuilds/connections";
import { QUIET_LINE } from "./tileRecipes";
import { removedLine } from "@/components/compose/rebuildRemoved";
import { lazy, Suspense, type ComponentProps, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { usePageReady } from "@/lib/routing/pageReady";
import { flushSync } from "react-dom";
import { useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { shortReason } from "@/lib/errors/code";

import { SeoHead } from "@/components/SeoHead";
import { useAuth } from "@/contexts/AuthContext";
import { useResolvedTheme } from "@/contexts/ThemeContext";
import { useFinePointer, useIsPhone } from "@/components/shell/useMinWidth";
import { composeBuildQueryKey } from "@/hooks/useComposeBuild";
import type { BuildNode, NodeTree } from "@/lib/build/types";
import { evalChoicesOf } from "@/lib/build/comparison";
import { afterForIndex, type FilePlace } from "@/lib/build/fileDrop";
import { branchNamesOf } from "@/lib/build/sessionBranches";
import { sentTogetherOf, STEP_GROUP_COPY } from "@/lib/build/stepGroups";
import { workflowUpload, type ReadWorkflow } from "@/lib/build/workflowFile";
import { addFile, placeStepAfter, topSteps, buildSteps, contextRepoSteps, withSentWith, fileKindOf, previewOf, canCheck, resultFactsOf, resultHoldsWord, FILE_TYPE, groupKey, groupOfStep, nestRefusal, groupKind, COMMAND_TYPE, madeFileNamesOf, madeFilesOf, makersOf, RESULT_TYPE, sessionGroups, shownGroups, stepLabel, stepTitle, takesSubagent, testedStepOf, TEXT_TYPE, TOOL_TYPE, usesOf, type ResultInput, type Step } from "@/lib/build/graph";
import { toolFor } from "@/lib/tools/registry";
import { addWrittenPrompt } from "@/lib/build/composePrompts";
import { addSetupFile, addSetupPlugin, addSetupRule, addSetupServer, addSetupWorkflow, isSetupPayload, needsText, routeSetupFiles, setNotShared, setupItemsOf, type DroppedFile, type SetupDraft } from "@/lib/build/setup";
import { connection } from "@/lib/build/connection";
import { pendingWrites, trackWrite } from "@/lib/build/pendingWrites";
import { fieldLabel } from "@/lib/build/clash";
import type { RawClash } from "@/lib/build/staleWrites";
import { RECONNECTED } from "@/lib/build/reconnect";
import { goalRefusal, patchMaking, type Making, type SessionGoal } from "@/lib/build/making";
import { countCases, isTestFileName, TEST_FILE_MAX_BYTES } from "@/lib/build/testCases";
import { extrasOf, extrasRefusal, readResultFile, withExtras, type SessionExtras } from "@/lib/build/sessionFacts";
import { claudePromptOf, runsWhenLine, type WorkflowEvent } from "@/lib/build/runsFrom";
import { excludedModelsOf, isLegacySession, isTypedSession, sessionMetaChanged, sessionOrderOf, sessionsMetaOf, sessionToolsOf, setSessionMeta, storedWorkstreamsOf, todayDay, newSessionKey, type MakingSession, type SessionMeta, type Workstream } from "@/lib/build/making";
import { defaultWorkstream, labelsOf, orderByWorkstream, orderWithNewSession, workstreamKeyOf, workstreamLabel, workstreamMark, workstreamsOf } from "@/lib/build/workstreams";
import { deleteMedia, fileKindFor, getMediaById, MEDIA_MAX_BYTES, mediaKindFor, signedMediaUrl, uploadMedia } from "@/lib/build/media";
import { addSessionCopy, addSessionToBuild, fillMissingTiles, hasSession, type SessionCopy } from "@/lib/build/addSession";
import { buildSessionRowsKey } from "./useComposeSessions";
import { insertBuildSessionIfTable, nextSessionPosition } from "@/lib/build/buildSessions";
import { nextSessionNumber as nextNumber } from "@/lib/build/sessionNumbers";
import { collapsedKeys as readCollapsed, getSessionOrder, setCollapsed, setSessionOrder, orderKeys } from "@/lib/build/sessionLayout";
import { SessionJump, jumpItemsOf, useCurrentSession } from "@/components/build/SessionJump";
import { headerHeight } from "@/components/shell/chromeSize";
import { useSessionEdits } from "./useSessionEdits";
import { useViewOptions } from "./viewOptions";
import { movedLine, movedStep, moveBy, moveModelOf, writeOf, type MoveNames } from "@/lib/build/moveRules";
import { listPartsOf } from "./partsModel";
import type { Arriving } from "./arrival";
import { numberedWithArriving, replacedBy, withArrivingPart, withPartFolds, withParts, withoutSession } from "./sessionModel";
import { useNodeType, useNodeTypes } from "@/hooks/useNodeType";

import { mergeSave, PUBLISH_WORDS } from "./composeModel";
import { runtimeChecks, runtimeFindings } from "@/lib/build/runtimeChecks";
import { postFacts, publishChecklist, unpublishFailure, type ConfirmInput } from "@/lib/build/publishChecklist";
import { cardLines } from "@/lib/classify/lines";
import { allTiles, orderOf } from "@/lib/build/buildSelection";
import { useComposePage } from "./ComposePage";
import type { PreviewMaker } from "@/components/post/PostPreview";
import type { PostTab as PostTabImpl } from "./PostTab";
import { useComposeThread } from "./useComposeThread";
import { markCounts, markMain, resultNodesOf } from "@/lib/classify/results";
import { useClassificationCard } from "./useClassificationCard";
import { useStoredBuildCounts, useStoredModelsUsed } from "./useStoredBuildCounts";
import { windowOrder } from "@/lib/build/windowPlace";
import { effectiveSettings, modelsRunOn } from "@/lib/build/effectiveSettings";
import { routeOf } from "@/lib/build/route";
import { storedCountsOf } from "@/lib/build/buildCounts";
import { BuildAnnouncer, noticeWords, useAnnounce } from "./BuildAnnouncer";
import { AddMenu, SandboxView, type AddMenuProps, type PanelState, type SandboxCounts, type SandboxMissingItem, type SandboxLens } from "./SandboxView";
import type { PanelName } from "./PanelBoundary";
import type { AddManualStepDialog as AddManualStepDialogImpl, AddManualStepInput } from "./AddManualStepDialog";
import type { LinkMaking as LinkMakingImpl } from "./LinkMaking";
import { LINK_MAKING_COPY } from "./linkMakingCopy";
import type { AddResultDialog as AddResultDialogImpl, AddResultInput } from "./AddResultDialog";
import type { AddToolDialog as AddToolDialogImpl, AddToolInput } from "./AddToolDialog";
import type { DeploymentWindow as DeploymentWindowImpl } from "./DeploymentDialog";
import { deploymentTilesOf, type DeploymentKind } from "@/lib/build/deployment";
import { buildSummary } from "@/lib/build/buildSummary";
import type { AddCheckDialog as AddCheckDialogImpl, AddCheckInput } from "./AddCheckDialog";
import type { AddCodeDialog as AddCodeDialogImpl, AddCodeInput } from "./AddCodeDialog";
import type { AddSubagentDialog as AddSubagentDialogImpl } from "./AddSubagentDialog";
import type { AddCodeWhereDialog as AddCodeWhereDialogImpl } from "./AddCodeWhereDialog";
import { CODE_PLACES_COPY, codeChoices, insideChoices, type CodePlace } from "@/lib/build/codePlaces";
import { canMovePiece, movedTo, numbersById, PIECE_ORDER_COPY, pieceRowOf } from "@/lib/build/pieceOrder";
import type { CommandInput } from "@/lib/build/commandFacts";
import type { TextInput } from "@/lib/build/textFacts";
import { toolName } from "@/lib/tools/registry";
import type { AddDatasetDialog as AddDatasetDialogImpl } from "./AddDatasetDialog";
import type { AddRetrievalDialog as AddRetrievalDialogImpl } from "./AddRetrievalDialog";
import type { AddDecisionDialog as AddDecisionDialogImpl } from "./AddDecisionDialog";
import type { AddRepoDialog as AddRepoDialogImpl } from "./AddRepoDialog";
import type { AddSystemPromptDialog as AddSystemPromptDialogImpl } from "./AddSystemPromptDialog";
import type { DecisionInput } from "@/lib/build/graph";
import { DEFAULT_AGENT_MODEL, type AddAgentInput, type AgentSeed } from "./AddAgentDialog";
import type { AgentPathsData } from "./AgentPathFields";
import { agentChangeWrites, agentCurrent, editTitle } from "./tileEdits";
import { AddAgentOrTeamDialog, type AddTeamInput } from "./AddTeamDialog";
import { ADD_FLASH_MS, BuildList, partName, type AddAsAgentInput, type PendingAdd } from "./BuildList";
import { useComposerScrollPadding } from "./composeChrome";
import { dividers, suggestionKey, type ListResult, type ListSuggestion } from "./buildListModel";
import type { FullPromptWindow as FullPromptWindowImpl } from "@/components/build/FullPromptWindow";
import { attachFiles } from "./attachFiles";
import { ATTACHMENT_COPY, ATTACHMENTS_MAX, placeholderFor, type Attachment } from "@/lib/build/attachments";
import { PictureEditor } from "@/components/build/PictureEditor";
import { replacePicture } from "@/lib/build/pictureEdit";
import { DetailsPanel, type DetailsHandlers } from "./DetailsPanel";
import { COMPOSED_COPY, ComposedPanel } from "./ComposedPanel";
import { breakdownOfDraft } from "@/lib/breakdown/breakdowns";
import { promptText } from "@/lib/build/composePrompts";
import { promptWordsOf } from "@/lib/build/promptWords";
import { useEarlierWords, WrittenFromOutput } from "./WrittenFromOutput";
import { composedDraftKey, readComposedDraft, settleRebuilt, takeOverDraft } from "@/lib/build/composedDraft";
import type { TileEditDialog as TileEditDialogImpl } from "./TileEditDialog";
import { EditFileDialog } from "./EditFileDialog";
import { AddCommandDialog, EditCommandDialog, type WhoRan } from "./AddCommandDialog";
import { AddTextDialog } from "./AddTextDialog";
import { canSendInside, insideTargetOf, nextNumbersOf, stepHolding } from "./insideTarget";
import type { InsideKey } from "./addItems";
import { EditTextDialog, plansBefore } from "./EditTextDialog";
import type { SetupPromptWindow as SetupPromptWindowImpl } from "./SetupPromptWindow";
import { teammateSessions } from "@/lib/build/teammates";
import { madeInSession, madeOutputs, madePieces, sessionNumbersOf, setupEntriesOf, testsChoicesOf, unplacedBySession } from "@/lib/build/placement";
import { setupItemViews } from "@/lib/build/setupWindow";
import { setupChoiceOf, writeDropChoice } from "@/lib/build/dropChoices";
import type { DropChoiceWrite } from "./BuildList";
import { opensEditDialog } from "./TileEditDialog";
import { bringTogetherOptions, buildFactsOf, pieces, resolveView, type MediaFacts } from "./detailsView";
import { mapPiecesOf, sessionMapFor, type MapPieceLike } from "@/lib/build/sessionMap";
import { centre, partElement } from "@/components/build/partNav";
import { flashOutline } from "@/components/post/RefLinks";
import { MAP_COPY, SessionMapColumn, NoMap } from "./SessionMap";
import type { SessionMapPanel as SessionMapPanelImpl } from "./SessionMapPanel";
import { teamConnections, teamLinksOf } from "@/lib/build/teamLinks";
import { makerMapOf, mapViewOf, type MapSettings } from "@/lib/build/making";
import { MAP_EDIT_COPY, mapEditPatch, type MapEdit } from "@/lib/build/mapEdits";
import { addressedStep, landWhenDrawn, mapTileOf, useSelectionAddress } from "@/pages/site/build/selectionAddress";
import { MomentMap } from "@/pages/site/build/MomentMap";
import { stepsViewOf } from "@/pages/site/build/stepsViewOf";
import { suggestUses } from "@/lib/build/suggest";
import type { SourcesPanel as SourcesPanelImpl } from "./SourcesPanel";
import { FIRST_SESSION_KEY, NO_APP, isChatExport, librarySources, repeatsOf, projectFileReminders, shortDate, sourceFiles, sourceSessions, unfinishedSources, type SourceSession } from "./sourcesModel";
import { librarySessionsKey } from "@/hooks/useLibrarySessions";
import { useOnScreen } from "@/hooks/useOnScreen";
import { refGroups, refLookup } from "@/lib/build/postRefs";
import { makingWithGroupColours, previewGroupColour, withGroupColours, type ReferenceGroup } from "@/lib/build/referenceGroups";
import { setReferenceGroups } from "@/lib/build/referenceGroupsWrite";
import { NOTICE_ROOM, ReferenceNotice } from "./referencePieces";
import { useWindowSize } from "./DetailsAside";
import { THREE_PANELS_FROM } from "./detailsLayout";
import { ModalShell } from "./ModalFrame";
import { ProposalPanel, ProposalStrip, proposalHeading, type ConfirmedProposal } from "./ProposalPanel";
import { OfflineStrip, SignedOutStrip, OtherTabStrip, Strips } from "./saveStrips";
import { useConnectionWatch, useOffline, usePendingWrites, useReconnected } from "./usePendingWrites";
import { useLeaveGuard } from "./useLeaveGuard";
import { UnsentContext, useUnsentPrompts } from "./useUnsentPrompts";
import { useWriteGuard } from "./useWriteGuard";
import type { LeaveWindow as LeaveWindowImpl } from "./saveWindows";
import type { ClashWindow as ClashWindowImpl } from "./ClashWindow";
import { useTwoTabs, type ClashDescription } from "./useTwoTabs";
import { useReferences } from "./useReferences";
import { BoxTitleSinkContext } from "./modalRecipes";
import { BuildHistoryContext, useBuildHistory } from "./useBuildHistory";
import { useUseThis } from "./useUseThis";
import { useSourceChange } from "./useSourceChange";
import { CopyChangesProvider } from "./copyChanged";
import { rowOf } from "./useComposeNodes";
import { ComposeDnd } from "./ComposeDnd";
import type { IncomingAdd } from "./useBuildSorting";
import { classificationKey } from "./useClassificationCard";
import { writeClassification, type StoredClassification } from "@/lib/classify/storage";
import { computeFacets, hasClassification, shapeFromBuilt, shownValues } from "@/lib/classify/facets";
import { ReferenceBridgeContext, useReferenceBridge } from "./useReferenceBridge";
import type { ReferenceBridge } from "@/lib/build/referenceBridge";
import { BuildActionsContext, tileName, useBuildActions } from "./useBuildActions";
import { findTargetsOf } from "./findIndex";
import { useBuildFind } from "./useBuildFind";
import { useBuildShortcuts } from "./useBuildShortcuts";
import { BuildSelectionContext, useBuildSelection } from "./useBuildSelection";
import { SelectionBar, type SelectionBarProps } from "./removePieces";
import type { PhoneEditorExtras } from "./phone/PhoneEditor";
import { foldOnArrival } from "./phone/phoneEditorModel";
import { normaliseHex } from "@/lib/theme/partColour";
import { outlineOnce, useHeld } from "./buildMotion";
import { scrollToShow } from "./pageScroll";
import { MotionChannel, MotionChannelContext } from "./listMotion";
import { BASE, scrollBehavior } from "@/lib/theme/motion";
import type { Drawn } from "@/lib/build/buildSelection";
import { VERSION_COPY } from "@/lib/build/agentVersions";
import { ADDED, HANDLERS_THAT_CHANGE_NOTHING, HANDLERS_THAT_REMOVE, handlerSentence } from "@/lib/build/stepSentences";
import { NOTICE_COPY } from "@/lib/build/referenceHistory";
import { BuildLinksProvider, type LinkEdits } from "@/components/build/DefinedLinks";
import { buildLinksOf, sessionsOfLink } from "@/lib/build/buildLinks";
import { dismissProposal, removeBuildLink, saveBuildLink, saveProposal, setSessionsTogether } from "@/lib/build/buildLinkWrites";
import { newestOf, usedByATurn } from "@/lib/build/definitionVersions";
import { linkPiecesOf } from "@/lib/build/linkPieces";
import { linkProposalsOf } from "@/lib/build/linkProposals";
import type { LinkAsk, MadeLink } from "@/lib/build/linkMaking";
import { LINK_WRITE_COPY } from "@/lib/build/linkSentences";
import type { BuildLink } from "@/lib/build/buildLinks";
import { GroupLabelsProvider } from "./groupLabels";
import { RemovedKeysProvider } from "./removedKeys";
import { POSTING_COPY, scanBuildForSecrets, type BuildTexts } from "@/lib/build/secretScan";
import { useReferenceActions } from "./useReferenceActions";
import { DetailsReferencesProvider, type DetailsReferencesValue } from "./DetailsReferences";
import type { ReferenceWindows as ReferenceWindowsImpl } from "./ReferenceWindows";
import { showWords } from "./showWords";
import { useHistoryKeys } from "./useReferenceHistory";
import { PartRegistryProvider, type PartRegistry } from "@/components/build/partNav";
import { useWindowComments } from "@/components/build/stepWindowKit";
import { allParts, PartWindow } from "@/components/build/PartWindow";
import { linkOf } from "@/lib/build/linkRules";
import { parseRefTo, refTo } from "@/lib/build/thread";
import { MemberCrumbProvider } from "@/components/build/groupTrail";
import { usePostLinks } from "./usePostLinks";
import { useColourPicking } from "./useColourPicking";
import { previewColours, previewWorkstreams, type ColourPreview } from "@/lib/build/colourPreview";
import { sayFailed } from "./draftStart";
import { lazyWindow, preloadComposerWindows, useWarmWindowsOnIntent } from "./lazyWindow";
import { preloadAddFromLibrary } from "./addFromLibraryReads";
import { sessionCopyOf, type LibraryPlace } from "@/lib/build/fromLibrary";
import { touchSavedItems, type LibrarySavedItem } from "@/lib/library/savedItems";
import { reportError } from "@/lib/errors/report";
import { useFlushWhenSessionInQuestion } from "./useFlushWhenSessionInQuestion";
import { useSessionPhase } from "@/components/pagestate/useSessionPhase";
import { DONE } from "@/lib/copy/copy";

/** A node anywhere in the tree, by id. */
function nodeIn(list: readonly NodeTree[], id: string): NodeTree | null {
  for (const node of list) {
    if (node.id === id) return node;
    const inner = node.children?.length ? nodeIn(node.children, id) : null;
    if (inner) return inner;
  }
  return null;
}

/** builds.making.sessions, read defensively: it is a json column. */
function makingSessions(making: unknown): MakingSession[] {
  const list = (making as { sessions?: unknown } | null)?.sessions;
  return Array.isArray(list) ? (list as MakingSession[]) : [];
}

/** CA-12 P8: the first 4 lines of a text or code file, for its tile; empty for anything else, and for a file too big to read here. */
async function previewOfFile(file: File): Promise<string[]> {
  if (file.size > 512 * 1024 || fileKindOf(file.name, file.type) === "picture" || fileKindOf(file.name, file.type) === "pdf" || fileKindOf(file.name, file.type) === "other") return [];
  try {
    return previewOf(await file.slice(0, 4096).text());
  } catch {
    return [];
  }
}

const flatten = (steps: readonly Step[]): Step[] => steps.flatMap((step) => [step, ...flatten(step.children)]);
/** A step anywhere in the build: in an agent or a team, or sent with another. */
const findStepIn = (steps: readonly Step[], id: string): Step | null => {
  for (const step of steps) {
    if (step.id === id) return step;
    const inner = findStepIn([...(step.children ?? []), ...(step.sentWith ?? [])], id);
    if (inner) return inner;
  }
  return null;
};

/** Shown when Publish is pressed with no connection. */
const PUBLISH_OFFLINE = "You're offline. Post when you reconnect.";

/** The later of two moments, either of which may be missing. */
/** SV-07 P3: where a jump tab puts a session's head: this far below the sticky header. */
const JUMP_GAP = 24;
/** How long "Readers can still see v1" stays, long enough to press Remove; the agent's window has Remove for good. */
const VERSION_NOTICE_MS = 20_000;

/** SV-26 P3: these windows load the first time they open, or at idle once the composer is ready (lazyWindow.tsx). */
const LinkMaking = lazyWindow<ComponentProps<typeof LinkMakingImpl>>(() => import("./LinkMaking").then((m) => ({ default: m.LinkMaking })), (p) => p.ask !== null);
const AddManualStepDialog = lazyWindow<ComponentProps<typeof AddManualStepDialogImpl>>(() => import("./AddManualStepDialog").then((m) => ({ default: m.AddManualStepDialog })), (p) => p.open);
const AddResultDialog = lazyWindow<ComponentProps<typeof AddResultDialogImpl>>(() => import("./AddResultDialog").then((m) => ({ default: m.AddResultDialog })), (p) => p.open);
/** SV-27 P7: the deployment window, its own chunk. */
const loadDeploymentDialog = () => import("./DeploymentDialog").then((m) => ({ default: m.DeploymentWindow }));
const DeploymentDialog = lazyWindow<ComponentProps<typeof DeploymentWindowImpl>>(loadDeploymentDialog, (p) => p.kind !== null);
const warmDeployment = () => void loadDeploymentDialog();
const MapViews = lazy(() => import("./ArchitectureMap").then((m) => ({ default: m.MapViews })));
/** MS-15: the map editor loads the first time the Map view opens, never at idle. */
/** The map column's place for the editor: no box of its own, so the editor lays out in the column as it always did. */
const DeploymentSection = lazy(() => import("./DeploymentSection").then((m) => ({ default: m.DeploymentSection })));
const AddToolDialog = lazyWindow<ComponentProps<typeof AddToolDialogImpl>>(() => import("./AddToolDialog").then((m) => ({ default: m.AddToolDialog })), (p) => p.open);
const AddCheckDialog = lazyWindow<ComponentProps<typeof AddCheckDialogImpl>>(() => import("./AddCheckDialog").then((m) => ({ default: m.AddCheckDialog })), (p) => p.open);
/** WD-12: the manual step Written by hand adds when none is selected; its builder can edit both lines. */
const CODE_MANUAL_TOOL = "By hand";
const CODE_MANUAL_TEXT = "Code written by hand";
const AddCodeWhereDialog = lazyWindow<ComponentProps<typeof AddCodeWhereDialogImpl>>(() => import("./AddCodeWhereDialog").then((m) => ({ default: m.AddCodeWhereDialog })), (p) => p.open);
const AddCodeDialog = lazyWindow<ComponentProps<typeof AddCodeDialogImpl>>(() => import("./AddCodeDialog").then((m) => ({ default: m.AddCodeDialog })), (p) => p.open);
const AddRetrievalDialog = lazyWindow<ComponentProps<typeof AddRetrievalDialogImpl>>(() => import("./AddRetrievalDialog").then((m) => ({ default: m.AddRetrievalDialog })), (p) => p.open);
const AddDatasetDialog = lazyWindow<ComponentProps<typeof AddDatasetDialogImpl>>(() => import("./AddDatasetDialog").then((m) => ({ default: m.AddDatasetDialog })), (p) => p.open);
const AddDecisionDialog = lazyWindow<ComponentProps<typeof AddDecisionDialogImpl>>(() => import("./AddDecisionDialog").then((m) => ({ default: m.AddDecisionDialog })), (p) => p.open);
const AddSubagentDialog = lazyWindow<ComponentProps<typeof AddSubagentDialogImpl>>(() => import("./AddSubagentDialog").then((m) => ({ default: m.AddSubagentDialog })), (p) => p.into !== null);
const AddRepoDialog = lazyWindow<ComponentProps<typeof AddRepoDialogImpl>>(() => import("./AddRepoDialog").then((m) => ({ default: m.AddRepoDialog })), (p) => p.open);
const AddSystemPromptDialog = lazyWindow<ComponentProps<typeof AddSystemPromptDialogImpl>>(() => import("./AddSystemPromptDialog").then((m) => ({ default: m.AddSystemPromptDialog })), (p) => p.open);
const TileEditDialog = lazyWindow<ComponentProps<typeof TileEditDialogImpl>>(() => import("./TileEditDialog").then((m) => ({ default: m.TileEditDialog })), (p) => opensEditDialog(p.view));
const FullPromptWindow = lazyWindow<ComponentProps<typeof FullPromptWindowImpl>>(() => import("@/components/build/FullPromptWindow").then((m) => ({ default: m.FullPromptWindow })), (p) => p.openId !== null);

/** SV-26 P3: the Post tab, the Map's panel and Sources are panes that draw when their tab or window is on; same loading. */
const PostTab = lazyWindow<ComponentProps<typeof PostTabImpl>>(() => import("./PostTab").then((m) => ({ default: m.PostTab })), () => true);
const SessionMapPanel = lazyWindow<ComponentProps<typeof SessionMapPanelImpl>>(() => import("./SessionMapPanel").then((m) => ({ default: m.SessionMapPanel })), () => true);
const SourcesPanel = lazyWindow<ComponentProps<typeof SourcesPanelImpl>>(() => import("./SourcesPanel").then((m) => ({ default: m.SourcesPanel })), () => true);

const ReferenceWindows = lazyWindow<ComponentProps<typeof ReferenceWindowsImpl>>(
  () => import("./ReferenceWindows").then((m) => ({ default: m.ReferenceWindows })),
  (p) => Boolean(p.actions.groupWindow) || p.actions.coloursOpen,
);

const ClashWindow = lazyWindow<ComponentProps<typeof ClashWindowImpl>>(() => import("./ClashWindow").then((m) => ({ default: m.ClashWindow })), (p) => Boolean(p.view));
const LeaveWindow = lazyWindow<ComponentProps<typeof LeaveWindowImpl>>(() => import("./saveWindows").then((m) => ({ default: m.LeaveWindow })), (p) => p.open);

/** SV-18: the Add from Library window is its own chunk, fetched on hover or focus of Add › From Library and at idle. */
const AddFromLibrary = lazy(() => import("./AddFromLibrary"));
/** SV-28 P7: Show setup prompt, its own chunk. */
const SetupPromptWindow = lazyWindow<ComponentProps<typeof SetupPromptWindowImpl>>(() => import("./SetupPromptWindow").then((m) => ({ default: m.SetupPromptWindow })), (p) => p.id !== null);

/** SV-07 P2: what `insertSession` adds: a chat imported, an empty session started here, or a ready-made copy. */
type SessionSource =
  | { kind: "import"; importId: string; head: { tool: string; detail: string; date: string }; count: number }
  | { kind: "empty" }
  | { kind: "copy"; copy: SessionCopy; head: { tool: string; detail: string; date: string } };

/** What a session that has no entry yet starts from: a typed session's tool and day, else nothing of its own. */
const fallbackMeta = (group: Parameters<typeof groupKind>[0] & { tool?: string | null; startedAt?: string | null } | undefined, key: string): SessionMeta =>
  groupKind(group ?? { sessionId: key }) === "typed" ? { tool: group?.tool ?? null, date: group?.startedAt ?? todayDay() } : { tool: null, date: "" };
const latestOf = (a: Date | null | undefined, b: Date | null | undefined): Date | null => (a && b ? (a.getTime() >= b.getTime() ? a : b) : (a ?? b ?? null));

/** F16: the notice after a prompt is added from the composer. */
const COMPOSER_ADDED_COPY = { prompt: "Prompt added." } as const;

/** The page, with its one announcer around it (CA-26 P4). */
export function SandboxPage() {
  return (
    <BuildAnnouncer>
      <SandboxPageBody />
    </BuildAnnouncer>
  );
}

function SandboxPageBody() {
  const announce = useAnnounce();
  /* CA-10 (CA-09 F10): the session library polls only while Sources is on screen (on a phone, while its sheet is open). */
  const [sourcesAnchor, sourcesOnScreen] = useOnScreen<HTMLDivElement>();
  const { viewProps, missing, build, tree, ensureBuild, firstSession, nodes, sessions, prompts, compose, rebuild, buildId, rehydrate, flushTyped } = useComposePage({ sessionsActive: sourcesOnScreen });
  usePageReady("composer", !buildId || Boolean(build));
  const navigate = useNavigate();
  /* CA-20: the build's one history: every change the maker makes is a step of it, CA-19's colour and link steps too. */
  const bridgeHolder = useRef<ReferenceBridge | undefined>(undefined);
  /* SV-06 P2: where every action says how the List should move for it; the List and Sources take it from here. */
  const [motion] = useState(() => new MotionChannel());
  const buildHistory = useBuildHistory({ buildId, nodes, motion, getBridge: () => bridgeHolder.current, peek: () => ({ making: (build as { making?: unknown } | null)?.making, sessions: sessions.rows }) });
  /* UX-01 P1: text left in a prompt box, kept for a reload, and read by the checklist and the leave window. */
  const unsent = useUnsentPrompts(buildId);
  const notice = buildHistory.notice;
  useEffect(() => {
    if (notice) announce(noticeWords(notice));
  }, [notice, announce]);
  const queryClient = useQueryClient();
  const phone = useIsPhone();
  const fine = useFinePointer();
  /* CA-10 (CA-09 F12): a focused field or a new tile scrolled into view lands above the phone's dock and action bar. */
  useComposerScrollPadding(phone);

  /* PT-05: the thread of the post above the build. Held here so the status line and Publish can see it. */
  const thread = useComposeThread({ build, buildId, isOwner: compose.isOwner, ensureBuild });
  const { flush: flushThread, hold: threadHold } = thread;
  /* G22: the session went into question: the post's words and every tile's and Details' typed text still in their 800 ms pause
     are written now, into the write guard's held line, before the editor says the session ended. */
  useFlushWhenSessionInQuestion(() => {
    void flushThread();
    void flushTyped();
  });
  /* PT-07: the post draws the signed-in maker beside it, and its preview draws them too. */
  const { user, profile } = useAuth();
  const maker = useMemo<PreviewMaker>(
    () => ({
      id: user?.id ?? null,
      name: profile?.display_name ?? profile?.username ?? null,
      handle: profile?.username ?? null,
      avatar: profile?.avatar_url ?? null,
    }),
    [user?.id, profile?.display_name, profile?.username, profile?.avatar_url],
  );
  /* CA-14 P6: the View switches, kept for this maker on this device. */
  const [viewOptions, setViewOptions] = useViewOptions(user?.id ?? null);
  const runtimeIssues = useMemo(() => runtimeChecks(buildSteps(tree)), [tree]);
  /* CA-25 P3: unpublish through the build's own update. A refusal (row-level security, a trigger) is told apart from a try that can be
     made again, and nothing is done to get around it. */
  const unpublish = useCallback(async (): Promise<"done" | "refused" | "failed"> => {
    try {
      await compose.unpublish();
      return "done";
    } catch (cause) {
      // eslint-disable-next-line no-console -- a deliberate log, as before (SV-26)
      console.error("[Sandbox] unpublish failed", cause);
      const failure = unpublishFailure(cause);
      toast.error(failure === "failed" ? "Couldn't unpublish the build. Try again." : `Build not unpublished: ${shortReason(cause)}`);
      return failure;
    }
  }, [compose]);
  const runtimeFound = useMemo(() => runtimeFindings(buildSteps(tree)), [tree]);
  /* CA-25: what Publish waits for before the checklist opens: a connection, and the post's words written. The checklist and Confirm replace the
     toasts: a broken Decision, a post that cannot be saved and the reminders are items there. */
  const preparePublish = useCallback(async (): Promise<boolean> => {
    // Publishing waits for a connection: a publish held until later would go live when the maker has long moved on.
    if (connection.isOffline()) {
      toast(PUBLISH_OFFLINE);
      return false;
    }
    await flushThread();
    return true;
  }, [flushThread]);
  /* CN-07: "in 3 other builds" on a dataset's tile. Nothing else of the build page's connections is said here. */
  const datasetIn = useDatasetUse(buildId, nodes.tree);
  const connections = useMemo<BuildConnections>(() => ({ save: null, usedIn: new Map(), datasetIn }), [datasetIn]);
  const onPublish = useCallback((options?: { reply?: boolean }) => viewProps.onPublish(options), [viewProps]);
  /* CA-23: the one pending-writes count, and whether there is a connection. The write guard holds writes while there is none. */
  useConnectionWatch();
  /* CA-23 P4: two tabs (or two devices) on one build. What each clash is called and where it falls is said once the page knows its tiles (`describeClash`, below). */
  const describeClash = useRef<(clash: RawClash) => ClashDescription>(() => ({ name: "This", badge: "", rank: 0 }));
  const twoTabs = useTwoTabs({ buildId, nodes, history: buildHistory, thread, rehydrate, describe: (clash) => describeClash.current(clash) });
  /* G22: once the writes kept on this device from an earlier load have gone (signed out or offline before they could), the
     build is read again and the post and the fields are drawn from it, as Show changes does: a read made while those writes
     were being settled may have answered with the row as it was before them. Unsaved typing is never replaced. */
  useWriteGuard(buildId, {
    onWritten: twoTabs.announce,
    onKeptSent: () => {
      if (!buildId) return;
      void queryClient.refetchQueries({ queryKey: composeBuildQueryKey(buildId), exact: true }).then(() => {
        thread.reload?.();
        rehydrate();
      });
    },
  });
  useEffect(() => () => pendingWrites.reset(), []);
  const offline = useOffline();
  const { pending, failed: writesFailed, failedCount, retry: retryWrites } = usePendingWrites();
  /* CA-23 P3: leaving with changes that have not landed (or have stopped) asks first; closing the tab asks the browser's way. */
  const leaving = useLeaveGuard(pending + failedCount, unsent.entries().length);
  useReconnected((count) => buildHistory.notify(RECONNECTED.saved(count), { undo: false }));
  /* G21: the session ended here: the editor's own banner (no dialog until Sign in is pressed), and saving reads as paused. */
  const sessionEnded = useSessionPhase() === "ended";
  /* Retry sends every write that stopped, in order: the header's, the post's, and the node queue's and the rest of the tasks'. */
  const onRetrySave = useCallback(() => {
    if (thread.save === "error") thread.retry();
    if (viewProps.save === "error") viewProps.onRetrySave();
    if (writesFailed) void retryWrites();
  }, [thread, viewProps, writesFailed, retryWrites]);

  const [lens, setLens] = useState<SandboxLens>("list");
  const onLens = useCallback((next: SandboxLens) => setLens(next), []);
  /** CN-11: the lens last landed on, for the selected step to come into view on the one switched to. */
  const lensWas = useRef<SandboxLens>("list");

  /* CA-21 P7: the session on its way, for the List to open a lane for and fill; it lets go when its animation is over. */
  const [arriving, setArriving] = useState<Arriving | null>(null);
  const storedMade = (build as { making?: unknown } | null)?.making;
  /* SV-07 P2: one model from the click to the saved row. An import that replaces the empty Session 1 is drawn in its place from the
     click: that session is left out of what is drawn, so the two are never drawn side by side. */
  const replaced = useMemo(() => replacedBy(storedMade, getSessionOrder(storedMade, sessions.rows), (key) => hasSession(tree, key), arriving), [storedMade, sessions.rows, tree, arriving]);
  /* SV-07 P3: the parts Add a part is writing, drawn from the click until the stored parts have them. */
  const [shownParts, setShownParts] = useState<readonly Workstream[] | null>(null);
  /* SV-07 P3: a part folded or opened shows it at once, as a session does, until the write lands. */
  const [partFolds, setPartFolds] = useState<Readonly<Record<string, boolean>>>({});
  const made = useMemo(() => withArrivingPart(withPartFolds(withParts(withoutSession(storedMade, replaced), shownParts), partFolds), arriving), [storedMade, replaced, shownParts, partFolds, arriving]);
  /* CA-12 P5: sessions are numbered by `build_sessions.position`; a draft with no rows is numbered by its steps, as before. */
  const order = useMemo(() => orderByWorkstream(getSessionOrder(made, sessions.rows).filter((key) => key !== replaced), sessionsMetaOf(made), storedWorkstreamsOf(made)), [made, sessions.rows, replaced]);
  /** CA-06 P5: the colour the picker shows before it is saved, laid over the build everywhere it is drawn. */
  const [colourPreview, setColourPreview] = useState<ColourPreview | null>(null);
  const { counts, hasAgent, sessionCount, steps: savedSteps, groups: savedGroups } = useMemo(() => {
    const steps = buildSteps(tree);
    // CA-04 P1: every step sits in a session; a session made here carries its tool and day in `making.sessions_meta`.
    // SV-07 P2: the session on its way already has its number, and the ones after it have theirs.
    const groups = numberedWithArriving(sessionGroups(steps, makingSessions(made), sessionToolsOf(made), sessionsMetaOf(made), order, storedWorkstreamsOf(made)), arriving, (group) => groupKey(group));
    const all = flatten(steps);
    const next: SandboxCounts = {
      sessions: shownGroups(groups).length,
      // SW-02 (README Decision 10): the Build line counts steps, as the windows' "2 of 6" does. This supersedes F57's prompt count.
      steps: countsOfSteps(steps).steps,
      files: tree.filter((node) => node.type === FILE_TYPE && !isSetupPayload(node.payload)).length,
    };
    return { counts: next, hasAgent: all.some((step) => step.kind === "agent" || step.kind === "team"), sessionCount: shownGroups(groups).length, steps, groups };
  }, [tree, made, order, arriving]);
  /* CS-08: `?use=<comment id>` opens the suggestion beside the builder's step, at the top of the Build column. */
  const useThis = useUseThis({ buildId, tree: nodes.tree, steps: savedSteps, phone, track: buildHistory.track, take: prompts.takeSuggestion, takeGroup: prompts.takeGroupSuggestion, current: nodes.current });
  /* CN-02 H22: `?source=<step>&from=<source step>` opens the same panel for a change the rebuild's source made after the rebuild. */
  const sourceChange = useSourceChange({ build, tree: nodes.tree, steps: savedSteps, phone, track: buildHistory.track, take: prompts.takeSourceChange, current: nodes.current });
  const stripsOf = (proposal: ReactNode) =>
    proposal || sessionEnded || offline || twoTabs.changedElsewhere || useThis || sourceChange ? (
      <Strips>
        {sessionEnded ? <SignedOutStrip /> : null}
        {offline ? <OfflineStrip /> : null}
        {twoTabs.changedElsewhere ? <OtherTabStrip onShow={() => void twoTabs.showChanges()} /> : null}
        {useThis}
        {sourceChange}
        {proposal}
      </Strips>
    ) : null;
  /* CA-17 P5: the sessions of a part, for its picker's "Also colour its sessions that have no colour", and the parts with the previewed colour on. */
  const sessionsOfPart = useCallback((workstream: string): readonly string[] => workstreamsOf(made, orderKeys(savedGroups)).find((part) => part.key === workstream)?.sessions ?? [], [made, savedGroups]);
  /* CA-19: single colours and reference groups, the one history of colour and link steps, and what is written but not yet saved. */
  const writeRef = useRef<(to: string, colour: string | null) => void>(() => undefined);
  const saveGroupsRef = useRef<(groups: ReferenceGroup[], order?: string[]) => Promise<void>>(async () => undefined);
  const nameRef = useRef<(to: string) => string>((to) => to);
  const references = useReferences({
    made,
    savedSteps,
    savedGroups,
    writeColour: (to, colour) => writeRef.current(to, colour),
    saveGroups: (list, order) => saveGroupsRef.current(list, order),
    loaded: Boolean(build),
    nameOf: (to) => nameRef.current(to),
    join: buildHistory.join,
  });
  /* CA-20: the only way removing, restoring, duplicating and grouping touch colours, groups and the post's links. */
  const bridge = useReferenceBridge(references);
  bridgeHolder.current = bridge;
  // A member is drawn in its group's colour; the picker's live colour goes over that.
  // The picker opened for a group (its window's Change…) previews the group's colour on every member.
  const previewedGroup = colourPreview && parseRefTo(colourPreview.to)?.kind === "group" ? (parseRefTo(colourPreview.to)?.id ?? null) : null;
  const makingDrawn = useMemo(() => previewGroupColour(references.making, previewedGroup, colourPreview?.colour ?? null), [references.making, previewedGroup, colourPreview?.colour]);
  const { steps, groups } = useMemo(() => {
    const drawn = withGroupColours(savedSteps, savedGroups, makingDrawn, references.pending);
    return previewColours(drawn.steps, drawn.groups, colourPreview, sessionsOfPart);
  }, [savedSteps, savedGroups, makingDrawn, references.pending, colourPreview, sessionsOfPart]);
  const madeShown = useMemo(() => previewWorkstreams(makingWithGroupColours(makingDrawn, references.pending), colourPreview), [makingDrawn, references.pending, colourPreview]);
  const sessionTools = useMemo(() => sessionToolsOf(made), [made]);

  /* CA-23 P4: what a clash is called, and where it falls in the build: the post, the build's own fields, parts, then each session before its tiles. */
  describeClash.current = (clash) => {
    if (clash.kind === "post") return { name: "Post", badge: "P", rank: 0 };
    if (clash.kind === "field") return { name: fieldLabel(clash.key), badge: "F", rank: 1 };
    if (clash.kind === "part") {
      const at = Math.max(0, storedWorkstreamsOf(made).findIndex((part) => part.key === clash.key));
      return { name: workstreamLabel(at, labelsOf(made)), badge: workstreamMark(at, labelsOf(made)), rank: 10 + at };
    }
    const all = flatten(savedSteps);
    if (clash.kind === "session") {
      const group = savedGroups.find((entry) => groupKey(entry) === clash.key);
      const first = group ? all.findIndex((step) => group.stepNumbers.includes(step.number)) : -1;
      return { name: `Session ${group?.number ?? ""}`.trim(), badge: `S${group?.number ?? ""}`, rank: first < 0 ? 1500 : 2000 + first - 0.5 };
    }
    const at = all.findIndex((step) => step.id === clash.key);
    const step = all[at];
    return { name: step ? tileName(step) : "Step", badge: step?.number ? String(step.number) : "T", rank: at < 0 ? 9000 : 2000 + at };
  };

  /* The tools this build uses, read once: its steps' own and its sessions' (TF-02). The tool picker lists them first. */
  const inBuild = useMemo(() => {
    const names = [...flatten(steps).flatMap((step) => [step.tool, step.harness]), ...groups.map((group) => group.tool)];
    return names.filter((name): name is string => Boolean(name));
  }, [steps, groups]);

  const mapAvailable = sessionCount >= 2;

  /* ── agents and teams (UI-P69) ── */

  const [addAgentOpen, setAddAgentOpen] = useState(false);
  /** CA-13 P1, P2: Add › Decision, disabled until the `decision` node type is live. */
  /** AG-02: a build can't hold a team until the site's `team` type is switched on. */
  const teamsAvailable = Boolean(useNodeType(compose.nodeTypes, "team")?.is_active);
  const decisionType = useNodeType(compose.nodeTypes, "decision");
  const decisionAvailable = Boolean(decisionType?.is_active);
  const [addDecisionOpen, setAddDecisionOpen] = useState(false);
  /** CA-15 P9: Add › System prompt, Dataset and GitHub repository, each disabled until its node type is live. */
  const systemPromptType = useNodeType(compose.nodeTypes, "system_prompt");
  const datasetType = useNodeType(compose.nodeTypes, "dataset");
  const retrievalType = useNodeType(compose.nodeTypes, "retrieval_config");
  const [addRetrievalOpen, setAddRetrievalOpen] = useState(false);
  const repoType = useNodeType(compose.nodeTypes, "repo");
  const systemPromptAvailable = Boolean(systemPromptType?.is_active);
  const datasetAvailable = Boolean(datasetType?.is_active);
  const repoAvailable = Boolean(repoType?.is_active);
  const [addSystemPromptOpen, setAddSystemPromptOpen] = useState(false);
  /** SV-27 P7: the deployment window: which kind, and the agent it is aimed at (Add deployment on an agent). */
  const [deploymentOpen, setDeploymentOpen] = useState<DeploymentKind | null>(null);
  const nodeTypeList = useNodeTypes(compose.nodeTypes);
  /** SV-27 P7: the build's agents and teams, for a deployment tile's For. */
  const deploymentTiles = deploymentTilesOf(tree);
  const deploymentLive = (type: string) => Boolean(nodeTypeList.find((entry) => entry.key === type)?.is_active);
  const [addDatasetOpen, setAddDatasetOpen] = useState(false);
  const [addRepoOpen, setAddRepoOpen] = useState(false);
  /** CA-02 P4: "Add as an agent" opens the dialog with the tool and the field's text, and waits to hear it was saved. */
  const [agentSeed, setAgentSeed] = useState<AgentSeed | null>(null);
  const seedDone = useRef<((saved: boolean) => void) | null>(null);
  /** True from Add until the agent's write settles, so closing the dialog on Add does not settle the field as unsaved. */
  const savingSeed = useRef(false);
  const settleSeed = useCallback((saved: boolean) => {
    seedDone.current?.(saved);
    seedDone.current = null;
  }, []);
  const onAddAsAgent = useCallback(
    (input: AddAsAgentInput) =>
      new Promise<boolean>((resolve) => {
        settleSeed(false);
        seedDone.current = resolve;
        setAgentSeed({ harness: input.harness, instructions: input.instructions });
        setAddAgentOpen(true);
      }),
    [settleSeed],
  );
  const onAgentDialog = useCallback(
    (open: boolean) => {
      setAddAgentOpen(open);
      if (!open) {
        setAgentSeed(null);
        // A dialog closed without saving leaves the field as it was; Add settles it once the write lands.
        if (!savingSeed.current) settleSeed(false);
      }
    },
    [settleSeed],
  );
  const [addManualOpen, setAddManualOpen] = useState<boolean | "approval">(false);
  /** CA-03 P5: Add › Check. */
  const [addCheckOpen, setAddCheckOpen] = useState(false);
  /** AG-05: the Check window, opened on an agent whose work a model reviewed. */
  const [reviewed, setReviewed] = useState<{ id: string; model: string | null } | null>(null);
  const addReviewer = useCallback((id: string, model: string | null) => {
    setReviewed({ id, model });
    setAddCheckOpen(true);
  }, []);
  /** CA-02 P6: Add › Tool names its tool first. */
  const [addToolOpen, setAddToolOpen] = useState(false);
  /** CA-02 P7: Add › Code, and "Keep it as code" with the text pasted into Typed here, which waits to hear it was saved. */
  const [addCodeOpen, setAddCodeOpen] = useState(false);
  /** WD-12 Part 1: Add › Code asks where it goes first; the answer decides the window that follows. */
  const [addCodeWhereOpen, setAddCodeWhereOpen] = useState(false);
  /** RT-06: the step a subagent is being added to, and where "Add a subagent" was pressed. */
  const [subagentIn, setSubagentIn] = useState<{ id: string; from: "list" | "window" } | null>(null);
  const [codePlace, setCodePlace] = useState<CodePlace | null>(null);
  /** TR-10: the piece being added inside a step, and the step, from the menu to the last answer. */
  const [insideAdd, setInsideAdd] = useState<{ key: InsideKey; stepId: string } | null>(null);
  const [codeSeed, setCodeSeed] = useState<string | null>(null);
  const codeDone = useRef<((saved: boolean) => void) | null>(null);
  const savingCode = useRef(false);
  const settleCode = useCallback((saved: boolean) => {
    codeDone.current?.(saved);
    codeDone.current = null;
  }, []);
  const onKeepAsCode = useCallback(
    (text: string) =>
      new Promise<boolean>((resolve) => {
        settleCode(false);
        codeDone.current = resolve;
        setCodeSeed(text);
        setAddCodeOpen(true);
      }),
    [settleCode],
  );
  const onCodeDialog = useCallback(
    (open: boolean) => {
      setAddCodeOpen(open);
      if (!open) {
        setCodeSeed(null);
        setCodePlace(null);
        if (!savingCode.current) settleCode(false);
      }
    },
    [settleCode],
  );
  const manualType = useNodeType(compose.nodeTypes, "manual_step");
  const manualAvailable = Boolean(manualType?.is_active);
  /* TR-10: listed in Add only once their registry rows are live. */
  const textType = useNodeType(compose.nodeTypes, TEXT_TYPE);
  const commandType = useNodeType(compose.nodeTypes, COMMAND_TYPE);
  /* ── List (UI-P65) ── */

  /* CA-10 (CA-09 F2): Add › Prompt focuses the add field INSIDE THE TAP that chose it, so an iPhone raises the
     keyboard, and says so (true), so the menu does not hand focus back to Add. The field is drawn only in the List: from
     the Map it switches first, in the same tap. Scrolled to the middle (the page's scroll padding keeps it above the
     phone's bars), then focused without a second scroll, then ringed for a moment. */
  const addPromptField = useRef<HTMLTextAreaElement | null>(null);
  /** CA-14 P5: opens the prompt box in the session being added to. Set once the sessions are known, below. */
  const promptOpenRef = useRef<(() => void) | null>(null);
  const [addPromptFlash, setAddPromptFlash] = useState(0);
  /** "Name a file it makes": the prompt whose Makes field Details opens, and when it was asked. */
  const [focusMakes, setFocusMakes] = useState<{ id: string; at: number } | null>(null);
  const onAddPromptFocus = useCallback((): boolean => {
    if (lens !== "list") {
      lensWas.current = "list"; // The field comes into view here, not the selected step.
      flushSync(() => onLens("list"));
    }
    /* CA-14 P5: the prompt box stands inside the session being added to; it is opened in this tap (flushSync), so the
       field exists to take focus before the tap ends and an iPhone raises its keyboard. */
    flushSync(() => promptOpenRef.current?.());
    const field = addPromptField.current;
    if (!field) return false;
    field.scrollIntoView?.({ block: "center" });
    field.focus({ preventScroll: true });
    setAddPromptFlash((count) => count + 1);
    return true;
  }, [lens, onLens]);
  /** SW-02 P2: the files each step made, numbered in its group, drawn under it in the List. */
  const groupOutputsByStep = useMemo(() => madeOutputs(tree, steps), [steps, tree]);
  const listFacts = useMemo(() => {
    // TR-04: a session's branch may be an input, named by the session's own fact.
    const names: Record<string, string> = branchNamesOf(groups);
    const intoResult = new Set<string>();
    const results: ListResult[] = [];
    const numberOf = new Map(steps.map((step) => [step.id, step.number]));
    // TR-02: a made piece is not a step: a link to it is drawn by its name, and a result from it comes from the step that made it.
    const makers = makersOf(tree);
    for (const output of Object.values(groupOutputsByStep).flat()) names[output.id] = output.name;
    for (const [id, name] of madeFileNamesOf(tree)) names[id] = name;
    for (const node of tree) {
      const payload = (node.payload ?? {}) as Record<string, unknown>;
      const str = (key: string) => (typeof payload[key] === "string" && (payload[key] as string).trim() ? (payload[key] as string) : null);
      if (node.type === FILE_TYPE) names[node.id] = str("title") ?? "Untitled file";
      else if (node.type === TOOL_TYPE) names[node.id] = labelOf(payload.service) ?? "Tool";
      else if (node.type === RESULT_TYPE) {
        const from = usesOf(node).find((use) => use.kind === "output");
        if (from) intoResult.add(makers.get(from.node_id) ?? from.node_id);
        results.push({
          id: node.id,
          title: str("summary") ?? str("url") ?? "Result",
          holds: resultHoldsWord(resultFactsOf(node)),
          facts: resultFactsOf(node),
          from: from ? (numberOf.get(makers.get(from.node_id) ?? from.node_id) ?? null) : null,
        });
      }
    }
    return { names, intoResult, results };
  }, [tree, steps, groups, groupOutputsByStep]);
  const mapPieces = useMemo(() => pieces(tree, []), [tree]);
  const madeFiles = useMemo(() => madeFilesOf(tree), [tree]);
  const madeNames = useMemo(() => madeFileNamesOf(tree), [tree]);
  /** The files each step makes, by step id: the List's "Makes" line. */
  const madeByStep = useMemo(() => {
    const out: Record<string, string[]> = {};
    for (const [fileId, stepId] of madeFiles) {
      const name = madeNames.get(fileId);
      if (name) (out[stepId] ??= []).push(name);
    }
    return out;
  }, [madeFiles, madeNames]);
  /** TR-03: every piece a step brought back, read as a step is, for its own window. */
  const madeAsBuilt = useMemo(() => madePieces(tree, steps), [steps, tree]);
  const makerUnknownByKey = useMemo(() => unplacedBySession(madeAsBuilt), [madeAsBuilt]);
  const outputNumbers = useMemo(() => new Map(Object.values(groupOutputsByStep).flatMap((list) => list.map((output): [string, string] => [output.id, output.number]))), [groupOutputsByStep]);
  /* TR-10 Parts 3 and 4: the numbers when the page was opened. The composer saves as you go, so "since it was saved" is "since it was
     opened": a step it did not hold then is marked Added, and a piece with another number says the one it had. Kept in memory only. */
  const numbersNow = useMemo(() => numbersById(steps, groupOutputsByStep), [steps, groupOutputsByStep]);
  const openedAs = useRef<{ buildId: string; numbers: ReadonlyMap<string, string> } | null>(null);
  if (build && openedAs.current?.buildId !== build.id) openedAs.current = { buildId: build.id, numbers: numbersNow };
  const openedNumbers = openedAs.current?.numbers ?? null;
  const addedSteps = useMemo(() => (openedNumbers?.size ? new Set(steps.filter((step) => !openedNumbers.has(step.id)).map((step) => step.id)) : undefined), [openedNumbers, steps]);
  /** WD-07: the files steps made, for a dataset taken from an earlier step. */
  const earlierOutputs = useMemo(
    () =>
      flatten(steps).flatMap((step) =>
        (groupOutputsByStep[step.id] ?? []).filter((output) => madeFiles.has(output.id)).map((output) => ({ id: output.id, name: output.name, from: `${step.number} · ${step.title ?? step.defaultTitle}` })),
      ),
    [steps, groupOutputsByStep, madeFiles],
  );
  /* SW-05: what each session built (below its steps) and each session's Setup row, worked out from the stored nodes. */
  const builtBySessionKey = useMemo(() => Object.fromEntries(madeInSession(tree, steps)), [tree, steps]);
  /** SW-05a Part 4: the setup item whose read-only window is open (no setup kind has a window of its own). */
  const [setupOpen, setSetupOpen] = useState<string | null>(null);
  /** TR-06 Part 4: the text whose words, items and links are being changed. */
  const [writtenEdit, setWrittenEdit] = useState<string | null>(null);
  const setupItemsShown = useMemo(() => setupItemViews(tree, sessionNumbersOf(tree, madeShown as Making, steps)), [tree, madeShown, steps]);
  /** SW-05a Part 1: how a tile can be setup, for the drop menu's "Add to Session 2 setup". */
  const setupChoiceById = useCallback(
    (id: string) => {
      const step = steps.flatMap(withSentWith).find((one) => one.id === id);
      return step ? setupChoiceOf(step, nodeIn(tree, id)?.payload) : null;
    },
    [steps, tree],
  );
  // SW-05a answer 1: the composer lists an unanswered model-context repository under "Not sent with a step", not on the Setup row.
  const setupEntriesByKey = useMemo(() => Object.fromEntries([...setupEntriesOf(tree)].map(([key, entries]) => [key, entries.filter((entry) => !entry.context)])), [tree]);
  const unsentByKey = useMemo(() => {
    const out: Record<string, Step[]> = {};
    for (const step of contextRepoSteps(tree)) if (step.session) out[step.session] = [...(out[step.session] ?? []), step];
    return out;
  }, [tree]);
  /** The files and every other piece a step made (TR-04), each with the step that makes it: a tile that reads one reads from that step's session. */
  const mapFiles = useMemo<MapPieceLike[]>(() => mapPiecesOf(mapPieces.files.map((file) => ({ id: file.id, name: file.name, madeBy: madeFiles.get(file.id) ?? null, number: outputNumbers.get(file.id) ?? null })), groupOutputsByStep), [mapPieces.files, madeFiles, outputNumbers, groupOutputsByStep]);
  // UI-P71: exact facts only — a file named word for word in a prompt.
  const suggestions: ListSuggestion[] = useMemo(
    () =>
      suggestUses(
        steps,
        Object.entries(listFacts.names)
          .filter(([id]) => tree.some((node) => node.id === id && node.type === FILE_TYPE && !isSetupPayload(node.payload)))
          .map(([id, name]) => ({ id, name })),
        madeFiles,
      ).map((suggestion) => ({ ...suggestion, label: listFacts.names[suggestion.use.node_id] ?? "File" })),
    [steps, tree, listFacts.names, madeFiles],
  );
  /** CA-04 P4: each session's setup, and how many items it holds. */
  const setupCounts = useMemo(() => {
    const out: Record<string, number> = {};
    for (const item of setupItemsOf(tree)) out[item.session] = (out[item.session] ?? 0) + 1;
    return out;
  }, [tree]);
  /** CA-04 P6: when each session runs, from the workflow files in its setup. */
  const runsWhen = useMemo(() => {
    const events = new Map<string, WorkflowEvent[]>();
    for (const item of setupItemsOf(tree)) if (item.workflow?.events) events.set(item.session, [...(events.get(item.session) ?? []), ...item.workflow.events]);
    return Object.fromEntries([...events].map(([key, list]) => [key, runsWhenLine(list)]));
  }, [tree]);
  const dividerRows = useMemo(() => dividers(steps, groups, setupCounts, runsWhen), [steps, groups, setupCounts, runsWhen]);
  /** CA-06 P2: what the post's words can link to: each session, then its tiles. */
  const postRefGroups = useMemo(() => refGroups({ steps, groups, making: madeShown }), [steps, groups, madeShown]);

  /* ── Sources ── */

  const [selectedId, setSelectedRaw] = useState<string | null>(null);
  /** F11: the one function that sets the selection. Every action aimed at a tile calls it; the tile is then scrolled into view (F12, F13). */
  const [reveal, setReveal] = useState<{ id: string } | null>(null);
  const select = useCallback((id: string | null) => {
    setSelectedRaw(id);
    setReveal(id ? { id } : null);
  }, []);
  /* CS-04 P2: Edit on a step in the build page's window opens the composer at it (`?step=<node id>`): selected once, then scrolled in. */
  const [composeParams] = useSearchParams();
  /* CN-11: or at the step its own address names, which the last selection left there. */
  const [openedAt] = useState(addressedStep);
  const wantedStep = openedAt ?? composeParams.get("step");
  useSelectionAddress(selectedId);
  const wantedDone = useRef(false);
  useEffect(() => {
    if (!wantedStep || wantedDone.current || steps.length === 0) return;
    wantedDone.current = true;
    select(wantedStep);
  }, [wantedStep, steps, select]);
  /* The selected tile is brought into view, block "nearest": a tile that is already on screen does not move. A tile just added is
     not drawn until its write lands, so this waits for it and runs when the steps change. */
  useEffect(() => {
    if (!reveal) return;
    const tile = document.querySelector<HTMLElement>(`[data-tile-id="${reveal.id}"], [data-node-id="${reveal.id}"]`);
    if (!tile) return;
    tile.scrollIntoView?.({ block: "nearest" });
    setReveal(null);
  }, [reveal, steps, tree]);
  /* CN-11: switching between List and Map keeps the selected step in view, in the middle on both. */
  useEffect(() => {
    if (lensWas.current === lens) return;
    lensWas.current = lens;
    if (!selectedId) return;
    return landWhenDrawn(() => (lens === "list" ? document.querySelector<HTMLElement>(`[data-tile-id="${CSS.escape(selectedId)}"], [data-node-id="${CSS.escape(selectedId)}"]`) : mapTileOf(selectedId)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lens]);
  const onNameMade = useCallback((stepId: string) => {
    select(stepId);
    setFocusMakes({ id: stepId, at: Date.now() });
  }, [select]);
  // The ask belongs to the prompt it was made on: once something else is selected it is spent.
  useEffect(() => {
    if (focusMakes && selectedId !== focusMakes.id) setFocusMakes(null);
  }, [selectedId, focusMakes]);
  /** UI-P67: the prompt open in the full prompt window. */
  const [openPromptId, setOpenPromptId] = useState<string | null>(null);
  /** The attached picture being cropped or blurred. */
  const [editingPicture, setEditingPicture] = useState<Attachment | null>(null);
  const [adding, setAdding] = useState<ReadonlySet<string>>(new Set());
  const picker = useRef<HTMLInputElement>(null);
  /** The prompt that opened the picker; none for Sources and Add › File, which add to the build. */
  const pickFor = useRef<string | null>(null);
  const pick = useCallback(() => {
    pickFor.current = null;
    tileNext.current = false;
    picker.current?.click();
  }, []);
  /** CA-12 P8: Add › File places a File tile at the end of the current session, as well as listing the file under Sources. */
  const tileNext = useRef(false);
  const pickTile = useCallback(() => {
    pickFor.current = null;
    tileNext.current = true;
    picker.current?.click();
  }, []);
  /** TR-10: the step the next files were made by, or sent with, and whether each must be a workflow. */
  const pickInside = useRef<{ stepId: string; role: "sent" | "made"; workflow: boolean } | null>(null);
  const pickFileInside = useCallback((into: { stepId: string; role: "sent" | "made"; workflow: boolean }) => {
    pickFor.current = null;
    pickInside.current = into;
    picker.current?.click();
  }, []);
  const pickForStep = useCallback((stepId: string) => {
    pickFor.current = stepId;
    picker.current?.click();
  }, []);

  const sourceSessionRows = useMemo(() => sourceSessions(groups, steps, sessions.sessions, sessionTools, setupCounts, runsWhen), [groups, steps, sessions.sessions, sessionTools, setupCounts, runsWhen]);
  const sourceFileRows = useMemo(() => sourceFiles(tree, groups, steps), [tree, groups, steps]);

  /* ── links in the post (CA-06 P3) ── */

  const registry = useRef<PartRegistry>(new Map()).current;
  const baseLookup = useMemo(() => refLookup(postRefGroups), [postRefGroups]);
  const groupEntriesOf = references.groupEntries;
  const groupTargets = useMemo(() => groupEntriesOf(baseLookup), [groupEntriesOf, baseLookup]);
  const foldRef = useRef<{ closed: ReadonlySet<string>; open: (key: string) => void } | null>(null);
  const links = usePostLinks({
    fold: foldRef,
    steps,
    groups,
    refGroups: postRefGroups,
    registry,
    lens: phone ? "list" : lens,
    phone,
    setSelectedId: select,
    setOpenPromptId,
    groupEntries: groupTargets,
  });
  /** CA-19: every link target, groups too, and the screen's name for each. */
  const withGroupTargets = references.withGroups;
  const nameIn = references.nameIn;
  const allTargets = useMemo(() => withGroupTargets(links.lookup), [withGroupTargets, links.lookup]);
  const nameOfTarget = useCallback((to: string) => nameIn(allTargets, to), [nameIn, allTargets]);
  nameRef.current = nameOfTarget;

  /* ── sessions (CA-04 P1) ── */

  /** The session the maker chose for what they add next; the build's last session while they have chosen none. */
  const [chosenSession, setChosenSessionState] = useState<string | null>(null);
  /* CA-14 P5: choosing a session for what is added next takes effect in the same tap, before the next render: an Add item's
     handler reads it straight away. */
  const chosenRef = useRef<string | null>(null);
  const setChosenSession = useCallback((key: string | null) => {
    chosenRef.current = key;
    setChosenSessionState(key);
  }, []);
  const shown = useMemo(() => shownGroups(groups), [groups]);
  const currentSession = useMemo(() => {
    if (chosenSession && sourceSessionRows.some((row) => row.key === chosenSession)) return chosenSession;
    const last = shown[shown.length - 1];
    return last ? groupKey(last) : null;
  }, [chosenSession, sourceSessionRows, shown]);
  /* CA-12 P3: a session with no tile yet is still drawn, as its head. A post whose draft is not made has Session 1 already. */
  const emptySessions = useMemo<SourceSession[]>(() => {
    const withTiles = new Set(shown.filter((group) => group.stepNumbers.length > 0).map((group) => groupKey(group)));
    // CA-14 P1: a session in the order with no tile is drawn, imported or made here.
    const empties = sourceSessionRows.filter((row) => !withTiles.has(row.key) && (isTypedSession(row.key) || order.includes(row.key)));
    // SV-07 P2: the empty Session 1 of a post with no draft is drawn only while nothing is on its way.
    if (empties.length === 0 && !buildId && shown.length === 0 && !arriving) return [{ key: FIRST_SESSION_KEY, number: 1, tool: NO_APP, detail: "", prompts: [] }];
    return empties;
  }, [shown, sourceSessionRows, buildId, order, arriving]);
  /* UX-01 P1: Session 1's box, typed in before the draft existed, follows the session to its real key. */
  const firstReal = firstSession.current;
  useEffect(() => {
    if (buildId && firstReal && firstReal !== FIRST_SESSION_KEY) unsent.rename(FIRST_SESSION_KEY, firstReal);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buildId, firstReal]);
  const refreshRecord = useCallback(async (id: string) => queryClient.invalidateQueries({ queryKey: composeBuildQueryKey(id) }), [queryClient]);

  /** An old build's run of typed prompts, saved as a session made here so it can change. Resolves its new key. */
  const claim = useCallback(
    async (key: string, change: Partial<SessionMeta> = {}): Promise<string | null> => {
      const group = groups.find((candidate) => groupKey(candidate) === key);
      if (!group) return null;
      const ids = steps.filter((step) => group.stepNumbers.includes(step.number)).map((step) => step.id);
      const meta: SessionMeta = { tool: group.tool ? (toolFor(group.tool)?.id ?? group.tool) : null, date: todayDay(), ...change };
      const next = await prompts.claimSession(ids, meta);
      if (next) setChosenSession(next);
      return next;
    },
    [groups, steps, prompts],
  );

  /* ── CA-14: naming, moving, folding, removing, merging and splitting sessions ── */

  /** What a screen reader hears when a session moves ("Session 3 moved to 2."). */
  const [sessionSaid, setSessionSaid] = useState("");
  useEffect(() => {
    if (sessionSaid) announce(sessionSaid);
  }, [sessionSaid, announce]);
  /** The session whose prompt box is open. An empty draft has Session 1's open without it. */
  const [promptSession, setPromptSession] = useState<string | null>(null);
  /* CA-17 P2: the build's parts, when it has two or more. */
  const theme = useResolvedTheme();
  const partsModel = useMemo(() => listPartsOf(madeShown, groups, theme), [madeShown, groups, theme]);
  /** CA-17 P3: the parts "Add to" can choose; none until the build has two. */
  const addToParts = useMemo(() => partsModel?.list.map((part) => ({ key: part.view.key, label: part.view.label, title: part.title, colour: part.view.colour })), [partsModel]);
  /* CA-21 P1: where every tile, session and part stands: Move up, Move down, the keys and keyboard dragging all ask it. */
  const moveModel = useMemo(
    () => moveModelOf({ steps, heads: dividerRows, empties: emptySessions, parts: partsModel?.list.map((part) => ({ key: part.view.key, sessions: part.sessions })) }),
    [steps, dividerRows, emptySessions, partsModel],
  );
  const edits = useSessionEdits({ buildId, made, nodes, steps, groups, claim, say: setSessionSaid, moveModel, parts: partsModel ?? undefined, history: buildHistory, bridge, showParts: setShownParts, onGone: (key) => {
    if (chosenRef.current === key) setChosenSession(null);
    setPromptSession((current) => (current === key ? null : current));
  } });
  /** SV-07 P3: fold or open a part, shown at once; the at-once fold lets go when the write has landed (or failed). */
  const onPartFold = useCallback(
    (key: string, collapsed: boolean): Promise<void> => {
      setPartFolds((previous) => ({ ...previous, [key]: collapsed }));
      return edits.onPartFold(key, collapsed).finally(() =>
        setPartFolds((previous) => {
          if (previous[key] !== collapsed) return previous;
          const { [key]: _done, ...rest } = previous;
          return rest;
        }),
      );
    },
    [edits],
  );
  /* CA-20: removing (and, later, selecting, duplicating, converting and grouping) in one place, for the menus, the keys and the bars. */
  const { actions, dialogs: actionDialogs } = useBuildActions({
    buildId,
    made,
    onCleared: () => {
      setChosenSession(null);
      setPromptSession(null);
    },
    nodes,
    history: buildHistory,
    bridge,
    steps,
    groups,
    outputs: groupOutputsByStep,
    removeSessions: edits.onRemoveSessions,
    onGrouped: (group) => referenceActions.setGroupWindow({ draft: { ...group, members: [...group.members] }, isNew: false }),
  });
  /* CA-20 P3: choosing several tiles and sessions. The order is how the List draws them: a session's head, then its top-level tiles. */
  const drawn = useMemo<Drawn>(
    () => ({
      sessions: groups.map((group) => {
        const key = groupKey(group);
        return { key: group.implicit || isLegacySession(key) ? null : key, tiles: steps.filter((step) => group.stepNumbers.includes(step.number)).map((step) => step.id) };
      }),
    }),
    [groups, steps],
  );
  const selection = useBuildSelection({ drawn, onSelect: select, phone });
  /* CA-20 P5: every change the maker makes, other than typing, is a step of the build's history. `asStep` makes a handler one. */
  const track = buildHistory.track;
  /* Synth 09: the box titles an Add window was saved with, waiting for the tile it makes. The window hands them over just
     before it calls its add, so the step that writes the tile takes them (and clears them) at once. */
  const pendingTitles = useRef<Record<string, string> | null>(null);
  const titleSink = useMemo(
    () => ({
      commit: (titles: Record<string, string>) => {
        pendingTitles.current = titles;
        /* A window that adds calls its step in the same tick it is saved; a window that does not (an edit) must
           not leave its titles waiting for the next tile someone adds. */
        window.setTimeout(() => {
          if (pendingTitles.current === titles) pendingTitles.current = null;
        }, 0);
      },
    }),
    [],
  );
  const asStep = useCallback(
    <A extends unknown[], R>(sentence: string | ((first: A[0]) => string), fn: (...args: A) => R | Promise<R>) =>
      (...args: A): Promise<R> => {
        const titles = pendingTitles.current;
        pendingTitles.current = null;
        return track(typeof sentence === "string" ? sentence : sentence(args[0]), async () => {
          const made = await fn(...args);
          if (titles && typeof made === "string" && Object.values(titles).some((title) => title.trim())) await prompts.setBoxTitles(made, titles);
          return made;
        });
      },
    [track, prompts],
  );

  promptOpenRef.current = () => {
    const picked = chosenRef.current;
    const key = picked && sourceSessionRows.some((row) => row.key === picked) ? picked : currentSession;
    setPromptSession(key ?? FIRST_SESSION_KEY);
    if (key && collapsedKeys.has(key)) onToggleCollapsed(key, false);
  };

  /**
   * The session a new step records. None while it is an old build's last run of typed prompts, which a step added at
   * the end joins by itself; an earlier run is saved first, so the step can name it.
   */
  const sessionToWrite = useCallback(async (wanted?: string | null): Promise<string | null> => {
    const picked = chosenRef.current;
    // UX-02 P1: a tile dropped on a session goes to that session; otherwise the one chosen, else the current one.
    const key = wanted && sourceSessionRows.some((row) => row.key === wanted) ? wanted : picked && sourceSessionRows.some((row) => row.key === picked) ? picked : currentSession;
    // CA-14 P5: a tile added to a session that is not the last is put with its own session once it is written.
    edits.arm();
    // CA-12 P3: a new post's first change makes the draft and its Session 1, and goes into it.
    if (!key) {
      if (!buildId) await ensureBuild();
      return firstSession.current;
    }
    if (!isLegacySession(key)) return key;
    const last = shown[shown.length - 1];
    if (last && groupKey(last) === key) return null;
    return claim(key);
  }, [currentSession, sourceSessionRows, edits, shown, claim, buildId, ensureBuild, firstSession]);

  /* UX-02 P3: resolves once the List's sessions hold `key` (a session just written, before it is moved into place). */
  const drawnWaiters = useRef(new Map<string, () => void>());
  const drawnGroups = useRef(groups);
  drawnGroups.current = groups;
  const sessionDrawn = useCallback((key: string) => new Promise<void>((resolve) => {
    if (orderKeys(drawnGroups.current).includes(key)) return resolve();
    drawnWaiters.current.set(key, resolve);
    // Never wait for ever: the move then reads the List as it stands.
    window.setTimeout(() => {
      if (drawnWaiters.current.get(key) === resolve) drawnWaiters.current.delete(key);
      resolve();
    }, 3000);
  }), []);
  useEffect(() => {
    for (const [key, resolve] of drawnWaiters.current) {
      if (!orderKeys(groups).includes(key)) continue;
      drawnWaiters.current.delete(key);
      resolve();
    }
  }, [groups]);

  /* CA-12 P4/P5: the session just added is scrolled to and outlined once; the row says "Adding…" until the write lands. */
  const [ringedSession, setRingedSession] = useState<{ key: string; n: number } | null>(null);
  const [startingSession, setStartingSession] = useState(false);
  /** SV-07 P3: the part a session was last added to, marked in Your sessions' "Add this session to". */
  const [lastPart, setLastPart] = useState<string | undefined>(undefined);
  /* SV-05 P2: a new session's number is the next place at the end of its part, from the one numbering. */
  const nextSessionNumber = useCallback(
    (part?: string) => nextNumber(shownGroups(groups).map(groupKey), { meta: sessionsMetaOf(made), workstreams: storedWorkstreamsOf(made) }, part),
    [groups, made],
  );
  useEffect(() => {
    if (!ringedSession) return;
    // SV-07 P4: only through SV-06's scroll helper, and only when the session just added is wholly off screen.
    const session = document.querySelector<HTMLElement>(`[data-session-key="${ringedSession.key}"]`);
    const box = session?.getBoundingClientRect();
    if (session && box && (box.bottom < 0 || box.top > window.innerHeight)) scrollToShow(session, { align: "middle" });
    const timer = window.setTimeout(() => setRingedSession(null), ADD_FLASH_MS);
    return () => window.clearTimeout(timer);
  }, [ringedSession]);

  /**
   * SV-07 P2: the one way a session is added: a chat imported, an empty one started here, or a ready-made copy (SV-18, SV-21).
   * The pending entry is drawn at once, in its final part and place, with its number; the animator is told first; the saved
   * session then takes its place in the same frame (`arriving`, below the List). Resolves the new keys, for `motion.expect`.
   */
  const insertSession = useCallback(
    async (source: SessionSource, workstream?: string): Promise<string[]> => {
      const part = buildId ? defaultWorkstream(made, workstream) : undefined;
      const key = source.kind === "import" ? source.importId : source.kind === "copy" ? source.copy.key : newSessionKey();
      const number = nextSessionNumber(part);
      const head = source.kind === "empty" ? { tool: NO_APP, detail: "", date: shortDate(new Date().toISOString()) } : source.head;
      // SV-07 P3: a closed part is opened first (the animator's unfold), and the session then arrives in it.
      if (part && storedWorkstreamsOf(made).some((entry) => entry.key === part && entry.collapsed)) void onPartFold(part, false).catch(() => undefined);
      if (workstream) setLastPart(workstream);
      motion.expect({ kind: "add", keys: [key] });
      setArriving({ key, kind: source.kind === "empty" ? "empty" : "chat", head: { key, number, prompts: [], ...head }, count: source.kind === "import" ? source.count : source.kind === "copy" ? source.copy.tiles.length : 0, part, status: "writing" });
      if (source.kind === "import") setSessionSaid(`Adding ${head.tool} · ${head.date} as Session ${number}…`);
      try {
        const id = await ensureBuild();
        if (source.kind === "import") {
          // SV-05 P4: the progress row follows the tiles as each batch is written. Stop is not offered: a session is never half-added.
          await addSessionToBuild(source.importId, { kind: "existing", buildId: id, workstream }, ({ done, total, groups }) =>
            setArriving((current) => (current && current.key === key ? { ...current, progress: { done, total }, ...(groups ? { written: groups.map((group) => group.text), writtenFiles: groups.map((group) => group.files) } : null) } : current)),
          );
        } else if (source.kind === "copy") await addSessionCopy(id, source.copy, workstream);
        else {
          const keys = orderKeys(groups).filter((entry) => !isLegacySession(entry));
          await trackWrite("making", async () => {
            await setSessionMeta(id, key, { tool: null, date: todayDay(), ...(part ? { workstream: part } : null) });
            await insertBuildSessionIfTable({ buildId: id, sessionKey: key, importId: null, position: nextSessionPosition(sessions.rows) });
            // SV-07 P1: the order as it is stored when it is written: a session added meanwhile, not yet drawn here, keeps its place.
            const withStored = (fresh: Record<string, unknown>) => [...keys, ...sessionOrderOf(fresh).filter((entry) => !keys.includes(entry) && entry !== key)];
            if (part) await setSessionOrder(id, (fresh) => orderWithNewSession(fresh, withStored(fresh), key, part));
            else await patchMaking(id, (fresh) => ({ session_order: [...withStored(fresh), key] }));
          });
        }
        await Promise.all([
          refreshRecord(id),
          queryClient.invalidateQueries({ queryKey: ["build", "listBuildSessions"] }),
          ...(source.kind === "empty" ? [] : [queryClient.invalidateQueries({ queryKey: ["build", "getMadeWith"] })]),
          ...(source.kind === "import" ? [queryClient.invalidateQueries({ queryKey: librarySessionsKey })] : []),
        ]);
        setChosenSession(key);
        setArriving((current) => (current && current.key === key ? { ...current, status: "written" } : current));
        setRingedSession((current) => ({ key, n: (current?.n ?? 0) + 1 }));
        return [key];
      } catch (cause) {
        setArriving((current) => (current && current.key === key ? { ...current, status: "failed" } : current));
        throw cause;
      }
    },
    [buildId, made, nextSessionNumber, ensureBuild, groups, sessions.rows, refreshRecord, queryClient, setChosenSession, onPartFold],
  );

  /**
   * CA-14 P5: "Start a new session": an empty session at the end, "No app chosen", at once. Its app is picked later in
   * its head. If Session 1 is still empty and has no app, nothing new is made: Session 1 is the one to use. Written
   * where a session made here is kept (`sessions_meta`, `build_sessions` when the table is there, `session_order`), so it
   * works before the CA-12 table is live.
   */
  const onStartSession = useCallback(async function again(workstream?: string) {
    setStartingSession(true);
    try {
      const fresh = !buildId;
      const first = shown[0];
      // CA-17 P3: with parts the session joins the chosen one (else the last); an empty Session 1 is used only when it is in that part.
      const part = fresh ? undefined : defaultWorkstream(made, workstream);
      const emptyFirst = Boolean(first && groupKind(first) === "typed" && !first.tool && first.stepNumbers.length === 0 && (!part || workstreamKeyOf(sessionsMetaOf(made)[groupKey(first)], storedWorkstreamsOf(made)) === part));
      if (fresh || (emptyFirst && first)) {
        // Nothing new is made: a new post's Session 1, or the empty one there is, is the one to use.
        const id = await ensureBuild();
        const key = fresh ? firstSession.current : groupKey(first);
        await Promise.all([refreshRecord(id), queryClient.invalidateQueries({ queryKey: ["build", "listBuildSessions"] })]);
        if (key) {
          setChosenSession(key);
          setRingedSession((current) => ({ key, n: (current?.n ?? 0) + 1 }));
        }
      } else await insertSession({ kind: "empty" }, workstream);
    } catch (cause) {
      // eslint-disable-next-line no-console -- a deliberate log, as before (SV-26)
      console.error("[Sandbox] session not made", cause);
      sayFailed(cause, "Couldn't make the session. Try again.", () => void again(workstream));
    } finally {
      setStartingSession(false);
    }
  }, [ensureBuild, buildId, shown, made, firstSession, refreshRecord, queryClient, setChosenSession, insertSession]);

  /** CA-12 P5: opening or closing a long session, kept; it shows at once and the server's answer follows. */
  const [collapseOverride, setCollapseOverride] = useState<Readonly<Record<string, boolean>>>({});
  const collapsedKeys = useMemo(() => {
    const out = readCollapsed(made, sessions.rows, sourceSessionRows.map((row) => row.key));
    for (const [key, closed] of Object.entries(collapseOverride)) {
      if (closed) out.add(key);
      else out.delete(key);
    }
    return out;
  }, [made, sessions.rows, sourceSessionRows, collapseOverride]);
  const onToggleCollapsed = useCallback(
    function again(key: string, closed: boolean) {
      setCollapseOverride((previous) => ({ ...previous, [key]: closed }));
      if (!buildId) return;
      void setCollapsed(buildId, key, closed)
        .then(() => Promise.all([queryClient.invalidateQueries({ queryKey: buildSessionRowsKey(buildId) }), queryClient.invalidateQueries({ queryKey: composeBuildQueryKey(buildId) })]))
        .catch((cause) => {
          // eslint-disable-next-line no-console -- a deliberate log, as before (SV-26)
          console.error("[Sandbox] collapse not saved", cause);
          setCollapseOverride((previous) => ({ ...previous, [key]: !closed }));
          sayFailed(cause, "Couldn't save the fold. Try again.", () => again(key, closed));
        });
    },
    [buildId, queryClient],
  );

  foldRef.current = { closed: collapsedKeys, open: (key) => onToggleCollapsed(key, false) };

  /* CA-20 P7: Collapse all folds every session and part; once all are folded the same item opens them. Not a step of the history. */
  const foldAll = useMemo(() => {
    const keys = orderKeys(groups).filter((key) => !isLegacySession(key));
    const parts = storedWorkstreamsOf(made);
    if (keys.length + parts.length === 0) return undefined;
    const anyOpen = keys.some((key) => !collapsedKeys.has(key)) || parts.some((part) => !part.collapsed);
    return {
      anyOpen,
      run: (closed: boolean) => {
        for (const key of keys) if (collapsedKeys.has(key) !== closed) onToggleCollapsed(key, closed);
        for (const part of parts) if (Boolean(part.collapsed) !== closed) void onPartFold(part.key, closed);
      },
    };
  }, [groups, made, collapsedKeys, onToggleCollapsed, onPartFold]);

  const onSessionMeta = useCallback(
    async function again(key: string, change: { tool?: string | null; date?: string; model?: string | null }): Promise<void> {
      try {
        if (isLegacySession(key)) {
          await claim(key, change);
          return;
        }
        const id = await ensureBuild();
        const group = groups.find((candidate) => groupKey(candidate) === key);
        // SV-07 P1: changed on the entry as it is stored, not as this page last read it. SW-06a P1: an imported session's entry
        // starts with no tool and no day of its own (`fallbackMeta`), and a model taken away leaves the import's in its place.
        await setSessionMeta(id, key, (stored) => sessionMetaChanged(stored ?? fallbackMeta(group, key), change));
        await refreshRecord(id);
      } catch (cause) {
        // eslint-disable-next-line no-console -- a deliberate log, as before (SV-26)
        console.error("[Sandbox] session not saved", cause);
        sayFailed(cause, "Couldn't save the session. Try again.", () => void again(key, change));
      }
    },
    [claim, ensureBuild, groups, refreshRecord],
  );

  /** CA-04 P6: what a session worked until; an old build's run of typed prompts is saved as a session first. */
  const onSessionGoal = useCallback(
    async function again(key: string, goal: SessionGoal | null): Promise<void> {
      if (goal) {
        const why = goalRefusal(goal);
        if (why) {
          toast.error(why);
          return;
        }
      }
      try {
        if (isLegacySession(key)) {
          await claim(key, { goal: goal ?? undefined });
          return;
        }
        const id = await ensureBuild();
        const group = groups.find((candidate) => groupKey(candidate) === key);
        await setSessionMeta(id, key, (stored) => {
          const { goal: _old, ...rest } = stored ?? fallbackMeta(group, key);
          return goal ? { ...rest, goal } : rest;
        });
        await refreshRecord(id);
      } catch (cause) {
        // eslint-disable-next-line no-console -- a deliberate log, as before (SV-26)
        console.error("[Sandbox] goal not saved", cause);
        sayFailed(cause, "Couldn't save the goal. Try again.", () => void again(key, goal));
      }
    },
    [claim, ensureBuild, groups, refreshRecord],
  );

  /** CA-05: what a session carries beyond its steps (cost, background, ...), written whole; an old build's run of typed prompts is saved as a session first. */
  const onSessionExtras = useCallback(
    async function again(key: string, extras: SessionExtras): Promise<void> {
      const why = extrasRefusal(extras);
      if (why) {
        toast.error(why);
        return;
      }
      try {
        if (isLegacySession(key)) {
          await claim(key, extras);
          return;
        }
        const id = await ensureBuild();
        const group = groups.find((candidate) => groupKey(candidate) === key);
        await setSessionMeta(id, key, (stored) => withExtras(stored ?? fallbackMeta(group, key), extras));
        await refreshRecord(id);
      } catch (cause) {
        // eslint-disable-next-line no-console -- a deliberate log, as before (SV-26)
        console.error("[Sandbox] session facts not saved", cause);
        sayFailed(cause, "Couldn't save the session details. Try again.", () => void again(key, extras));
      }
    },
    [claim, ensureBuild, groups, refreshRecord],
  );

  /** What a session's entry starts as when a link names it and it has none (LP-04). */
  const entryFor = useCallback(
    (key: string): SessionMeta | null => {
      const group = groups.find((candidate) => groupKey(candidate) === key);
      return group ? fallbackMeta(group, key) : null;
    },
    [groups],
  );

  /** CA-05 P5: the sessions one ran at the same time as. LP-04: written on every side, and in the group that holds them, in one step. */
  const onSessionTogether = useCallback(
    async function again(key: string, next: string[]): Promise<void> {
      try {
        const self = isLegacySession(key) ? await claim(key) : key;
        if (!self) return;
        const id = await ensureBuild();
        await setSessionsTogether(id, self, next, entryFor);
        await refreshRecord(id);
      } catch (cause) {
        // eslint-disable-next-line no-console -- a deliberate log, as before (SV-26)
        console.error("[Sandbox] sessions at the same time not saved", cause);
        sayFailed(cause, "Couldn't save Ran alongside. Try again.", () => void again(key, next));
      }
    },
    [claim, ensureBuild, entryFor, refreshRecord],
  );

  /** LP-06: the questions open for a group made by hand, or null. */
  const [linkAsk, setLinkAsk] = useState<LinkAsk | null>(null);
  /** LP-05: a link changed or taken away in its group's window: a step of the build's history, and no piece it names is touched. */
  const linkEdits = useMemo<LinkEdits>(() => {
    const write = async (sentence: string, run: (id: string) => Promise<unknown>, notice = false): Promise<void> => {
      try {
        await track(sentence, async () => {
          const id = await ensureBuild();
          await run(id);
          await refreshRecord(id);
        }, { notice });
      } catch (cause) {
        // eslint-disable-next-line no-console -- a deliberate log, as before (SV-26)
        console.error("[Sandbox] link not saved", cause);
        sayFailed(cause, LINK_WRITE_COPY.failed, () => void write(sentence, run, notice));
      }
    };
    return {
      save: (link: BuildLink) => void write(LINK_WRITE_COPY.saved, (id) => saveBuildLink(id, link, entryFor)),
      remove: (id: string, what?: "group") => void write(what ? LINK_WRITE_COPY.groupRemoved : LINK_WRITE_COPY.removed, (build) => removeBuildLink(build, id), Boolean(what)),
      ask: setLinkAsk,
    };
  }, [track, ensureBuild, refreshRecord, entryFor]);
  /** LP-09: the newest version of a file or code a turn of a loop used, which new text for it comes after; null where none did. */
  const versionAfter = (id: string): string | null => (usedByATurn(id, buildLinksOf(references.making), linkPieces) ? (newestOf(id, linkPieces)?.id ?? null) : null);
  const saidVersion = (created: string | null) => {
    if (!created) return;
    afterWrite();
    toast(LINK_WRITE_COPY.newVersion);
  };
  /** LP-06: a group made by hand: the step it came together in when one is added, the link, and the pieces that define it, as one step to undo. */
  const onMakeLink = async (made: MadeLink): Promise<void> => {
    const there = buildLinksOf(references.making).some((one) => one.id === made.link.id);
    const sentence = there ? LINK_WRITE_COPY.saved : LINK_WRITE_COPY.added[made.link.kind === "parallel" ? "beside" : made.link.kind === "each" ? "started" : "repeats"];
    try {
      await track(
        sentence,
        async () => {
          const id = await ensureBuild();
          let { link } = made;
          let key = made.addStep?.session ?? null;
          // An old build's run of typed prompts has no key of its own until it is written about.
          for (const legacy of sessionsOfLink(link).filter(isLegacySession)) {
            const next = await claim(legacy);
            if (!next) return;
            link = { ...link, parts: link.parts.map((part) => (part.type === "session" && part.key === legacy ? { ...part, key: next } : part)) };
            if (key === legacy) key = next;
          }
          if (made.addStep) {
            const { afterId, sessions, uses } = made.addStep;
            const step = await prompts.addManual({ tool: CODE_MANUAL_TOOL, text: LINK_MAKING_COPY.beside.step(sessions), file: null, afterId, session: key, uses });
            if (step) link = { ...link, joinedIn: { node: step } };
          }
          await saveBuildLink(id, link, entryFor);
          if (made.defines) await prompts.setDefines(link.id, made.defines);
          await refreshRecord(id);
        },
        { notice: true },
      );
    } catch (cause) {
      // eslint-disable-next-line no-console -- a deliberate log, as before (SV-26)
      console.error("[Sandbox] group not saved", cause);
      sayFailed(cause, LINK_WRITE_COPY.failed);
    }
  };
  /** LP-07: the groups the imports point to, one at a time: grouped with what the builder changed, or not now. */
  const onGroupProposal = async ({ key, link, others, defines, adds }: ConfirmedProposal): Promise<void> => {
    setProposalOpen(false);
    const id = adds ?? crypto.randomUUID();
    try {
      await track(LINK_WRITE_COPY.grouped, async () => {
        const build = await ensureBuild();
        await saveProposal(build, [{ ...link, id }, ...others], key, entryFor);
        if (defines.length > 0) await prompts.setDefines(id, defines);
        await refreshRecord(build);
      }, { notice: true });
    } catch (cause) {
      // eslint-disable-next-line no-console -- a deliberate log, as before (SV-26)
      console.error("[Sandbox] proposed group not saved", cause);
      sayFailed(cause, LINK_WRITE_COPY.failed);
    }
  };
  const onNotNow = async (key: string): Promise<void> => {
    setProposalOpen(false);
    try {
      await track(LINK_WRITE_COPY.notNow, async () => {
        const build = await ensureBuild();
        await dismissProposal(build, key);
        await refreshRecord(build);
      }, { notice: true });
    } catch (cause) {
      // eslint-disable-next-line no-console -- a deliberate log, as before (SV-26)
      console.error("[Sandbox] proposal not left out", cause);
      sayFailed(cause, LINK_WRITE_COPY.failed, () => void onNotNow(key));
    }
  };
  const linkBuild = useMemo(() => ({ steps, groups, names: listFacts.names, outputs: groupOutputsByStep, built: [...Object.values(builtBySessionKey).flat(), ...madeAsBuilt], tree: nodes.tree, credit: { build: compose.build?.title ?? "", by: profile?.username ?? "" } }), [steps, groups, listFacts.names, groupOutputsByStep, builtBySessionKey, madeAsBuilt, nodes.tree, compose.build?.title, profile?.username]);

  const linkPieces = useMemo(() => linkPiecesOf(linkBuild), [linkBuild]);
  const proposals = useMemo(() => (compose.isOwner ? linkProposalsOf({ making: references.making, build: linkBuild, pieces: linkPieces, tree: nodes.tree }) : []), [compose.isOwner, references.making, linkBuild, linkPieces, nodes.tree]);
  const { width: windowWidth } = useWindowSize();
  const detailsBeside = !phone && windowWidth >= THREE_PANELS_FROM;
  const [proposalOpen, setProposalOpen] = useState(false);
  const proposalPanel = (headless: boolean) =>
    proposals.length > 0 ? <ProposalPanel key={proposals[0].key} proposal={proposals[0]} waiting={proposals.length} build={linkBuild} pieces={linkPieces} phone={phone} headless={headless} onGroup={(made) => void onGroupProposal(made)} onNotNow={(key) => void onNotNow(key)} /> : undefined;

  /** CA-06 P4: a session's colour, or none; an old build's run of typed prompts has no colour button, so is never here. */
  const onSessionColour = useCallback(
    async function again(key: string, colour: string | null): Promise<void> {
      try {
        const id = await ensureBuild();
        const group = groups.find((candidate) => groupKey(candidate) === key);
        // In the node queue, behind any write already going: a part's colour and its sessions' are written one after another.
        await nodes.run(() =>
          setSessionMeta(id, key, (stored) => {
            const { colour: _old, ...rest } = stored ?? fallbackMeta(group, key);
            return colour ? { ...rest, colour } : rest;
          }),
        );
        await refreshRecord(id);
      } catch (cause) {
        // eslint-disable-next-line no-console -- a deliberate log, as before (SV-26)
        console.error("[Sandbox] session colour not saved", cause);
        sayFailed(cause, "Couldn't save the colour. Try again.", () => void again(key, colour));
      }
    },
    [ensureBuild, groups, refreshRecord, nodes],
  );

  /** CA-12 P3: "Pick an app" on a session made here. On a post with no draft yet, the draft and its Session 1 are made first. */
  const onPickApp = useCallback(
    async function again(key: string, tool: string | null): Promise<void> {
      try {
        const id = await ensureBuild();
        const real = key === FIRST_SESSION_KEY ? firstSession.current : key;
        if (!real) return;
        await setSessionMeta(id, real, (stored) => ({ ...(stored ?? { tool: null, date: todayDay() }), tool }));
        await refreshRecord(id);
      } catch (cause) {
        // eslint-disable-next-line no-console -- a deliberate log, as before (SV-26)
        console.error("[Sandbox] app not saved", cause);
        sayFailed(cause, "Couldn't save the app. Try again.", () => void again(key, tool));
      }
    },
    [ensureBuild, firstSession, refreshRecord],
  );

  const onAddPrompt = useCallback(
    async (input: { text: string; tool: string | null; model: string | null }) => {
      const session = await sessionToWrite();
      // F13: the id is chosen before the write, so the new prompt can be selected when it lands.
      const id = crypto.randomUUID();
      const saved = await prompts.addNow({ ...input, session, id });
      // The box stays open in its session, ready for the next prompt.
      if (saved && session) setPromptSession(session);
      if (saved) select(id);
      return saved;
    },
    [prompts, sessionToWrite, select],
  );
  const reminderRows = useMemo(() => projectFileReminders(sourceSessionRows, sourceFileRows), [sourceSessionRows, sourceFileRows]);
  /* SV-07 P7: the same chat imported again says which session it repeats. */
  const repeats = useMemo(() => repeatsOf(sessions.sessions, groups), [sessions.sessions, groups]);
  const libraryRows = useMemo(() => librarySources(sessions.library, adding, Date.now(), buildId ?? null, repeats), [sessions.library, adding, buildId, repeats]);
  const unfinishedRows = useMemo(() => unfinishedSources(sessions.unfinished, Date.now()), [sessions.unfinished]);

  /* ── Details (UI-P66) ── */

  // A session's prompts are read when it is selected, for its checklist.
  const selectedSession = sourceSessionRows.find((row) => row.key === selectedId && !row.key.startsWith("typed-"));
  const { setOpenIds } = sessions;
  useEffect(() => {
    setOpenIds(selectedSession ? [selectedSession.key] : []);
  }, [selectedSession, setOpenIds]);

  /** Media ids a selected file or result points at; their names and sizes come from build_media. */
  const mediaIds = useMemo(() => {
    const node = tree.find((candidate) => candidate.id === selectedId);
    const id = (node?.payload as { media_id?: unknown } | null)?.media_id;
    return typeof id === "string" && id ? [id] : [];
  }, [tree, selectedId]);
  const mediaRows = useQueries({
    queries: mediaIds.map((id) => ({ queryKey: ["build", "getMediaById", id], queryFn: () => getMediaById(id), staleTime: 60_000 })),
  });
  const mediaFacts = useCallback(
    (id: string): MediaFacts | undefined => {
      const row = mediaRows[mediaIds.indexOf(id)]?.data;
      return row ? { name: row.filename, bytes: row.bytes } : undefined;
    },
    [mediaRows, mediaIds],
  );

  const view = useMemo(
    () =>
      resolveView({
        selectedId,
        steps,
        groups,
        tree,
        sources: sourceSessionRows,
        sourceFiles: sourceFileRows,
        promptsState: sessions.promptsState,
        intoResult: listFacts.intoResult,
        media: mediaFacts,
        outputs: groupOutputsByStep,
        opened: openedNumbers,
      }),
    [selectedId, steps, groups, tree, sourceSessionRows, sourceFileRows, sessions.promptsState, listFacts.intoResult, mediaFacts, groupOutputsByStep, openedNumbers],
  );

  /* TR-10 Part 3: what readers said about the selected piece, on a build that is posted. */
  const pieceSelected = selectedId !== null && Boolean(numbersNow.get(selectedId)?.includes("."));
  const { rows: pieceCommentRows } = useWindowComments(build?.id ?? "", pieceSelected && selectedId ? [selectedId] : NO_IDS, pieceSelected && Boolean(build?.published_at));
  const pieceComments = useMemo(() => pieceCommentRows.map((row) => ({ id: row.id, by: row.author?.username || row.author?.displayName || "someone", body: row.body })), [pieceCommentRows]);

  /* CA-18: the tile whose own window is open (to change it), seen as Details sees it. */
  const [editId, setEditId] = useState<string | null>(null);
  /** Synth 09: the text box a tile's titled row asked to open in the notepad, with the tile's window under it. */
  const [editBox, setEditBox] = useState<string | null>(null);
  /** The window opens at one question: AG-07, the panel's Answer (its output); AG-08, a team's sentence (how they worked together). */
  const [openAt, setOpenAt] = useState<"output" | "together" | null>(null);
  /** SV-28 P7: the agent or team whose setup prompt is shown; copying it loads the assembler on the click. */
  /* CM-04: the post keeps what it was given; "Share the updated version" adds a reply with the piece as it is now (a draft's, a copy). */
  const shareUpdated = useCallback(
    (size: "step" | "session" | "part", key: string, postId: string) => {
      if (!buildId) return;
      const attachment = size === "step" ? { kind: "step" as const, buildId, nodeId: key } : size === "session" ? { kind: "session" as const, buildId, sessionKey: key } : { kind: "part" as const, buildId, partKey: key };
      void createReply({ parentId: postId, body: SHARE_UPDATED_BODY, attachments: [attachment] }).then(
        () => toast(HELP_LINE_COPY.shared),
        () => toast.error(HELP_LINE_COPY.shareFailed),
      );
    },
    [buildId],
  );
  /* CM-04: the requests for help that attach this build's pieces, for the line under each. */
  /* MC-06: a draft a connected tool composed opens on its panel where the empty line shows; its tool's own text is tagged where it sits. */
  const composedQuery = useQuery({ queryKey: composedDraftKey(buildId), queryFn: () => readComposedDraft(buildId as string), enabled: Boolean(buildId), staleTime: 60_000,
    /* RE-06: while a tool is writing it, look again, and read the build when its revision has moved. */
    refetchInterval: (query) => (query.state.data?.live && query.state.data.draft?.writing ? 5_000 : false), refetchIntervalInBackground: false });
  const composed = composedQuery.data?.live ? composedQuery.data.draft : null;
  const seenRevision = useRef<number | null>(null);
  useEffect(() => {
    if (!composed) return;
    if (seenRevision.current !== null && seenRevision.current !== composed.revision) void queryClient.refetchQueries({ queryKey: composeBuildQueryKey(buildId), exact: true });
    seenRevision.current = composed.revision;
  }, [buildId, composed, queryClient]);
  const takeOver = useCallback(async () => {
    if (!buildId) return;
    await takeOverDraft(buildId);
    await queryClient.invalidateQueries({ queryKey: composedDraftKey(buildId), exact: true });
  }, [buildId, queryClient]);
  const stepNumbers = useMemo(() => new Map(steps.map((step) => [step.id, step.number])), [steps]);
  const settleComposed = useCallback(
    async (nodeId: string, choice: "kept" | "removed") => {
      if (!buildId) return;
      await settleRebuilt(buildId, nodeId, choice);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: composedDraftKey(buildId), exact: true }),
        choice === "removed" ? queryClient.refetchQueries({ queryKey: composeBuildQueryKey(buildId), exact: true }) : null,
      ]);
    },
    [buildId, queryClient],
  );
  /* TR-08: a Check whose commands a tool linked opens on them. */
  const openLinked = (id: string) => (select(id), setEditId(id));
  /* RE-08: the breakdown it was written from, read once a tool composed it. A failed read shows no link. */
  const breakdownQuery = useQuery({ queryKey: ["breakdown", "ofDraft", buildId], queryFn: () => breakdownOfDraft(buildId as string), enabled: Boolean(buildId && composed && compose.isOwner), staleTime: 60_000 });
  const composedPanel = composed ? (
    <ComposedPanel
      draft={composed}
      stepName={(id) => (stepNumbers.has(id) ? `Step ${stepNumbers.get(id)}` : null)}
      onSettle={compose.isOwner ? settleComposed : undefined}
      onTakeOver={compose.isOwner ? takeOver : undefined}
      breakdownId={compose.build?.status === "draft" ? breakdownQuery.data : null}
      links={steps.flatMap((step) => (step.check?.tried?.proposed ? [{ id: step.id, name: `Step ${step.number} · ${step.title ?? step.defaultTitle}` }] : []))}
      loose={Object.values(makerUnknownByKey).flat().map((piece) => ({ id: piece.id, name: piece.name }))}
      fromOutput={steps.flatMap((step) => (step.fromOutput ? [{ id: step.id, name: `Step ${step.number}` }] : []))}
      onOpen={openLinked}
      onShow={select}
    />
  ) : undefined;
  /* RE-09: whose words the selected prompt holds. An edit clears either tag. */
  const selectedNode = composed && selectedId ? nodeIn(tree, selectedId) : null;
  const words = promptWordsOf(selectedNode?.source_ref);
  const writtenBy = composed && selectedId && composed.aiWritten.includes(selectedId) && !words.edited ? { tool: composed.composedBy } : null;
  const earlierWords = useEarlierWords(composed ? steps : NO_STEPS);
  const fromOutput = composed && selectedNode && words.source === "written_from_output" ? (
    <WrittenFromOutput key={selectedNode.id} tool={composed.composedBy} asWritten={!words.edited} breakdownId={breakdownQuery.data ?? null} stepKey={words.key} text={promptText(selectedNode)}
      earlier={words.edited ? earlierWords(selectedNode.id) : []} onPutBack={compose.isOwner ? (text) => prompts.setTextOf(selectedNode.id, text) : undefined} phone={phone} />
  ) : null;
  const helpRequests = useQuery({ queryKey: ["openbuilds", "listHelpRequests", buildId], queryFn: () => listHelpRequests(buildId as string), enabled: Boolean(buildId), staleTime: 60_000 });
  const [promptFor, setPromptFor] = useState<string | null>(null);
  const copySetup = (text: string) => void navigator.clipboard?.writeText(text).then(() => buildHistory.notify(DONE.setupCopied, { undo: false }), () => undefined);
  const onSetupPrompt = (id: string, how: "copy" | "show") =>
    how === "show" ? setPromptFor(id) : void import("@/lib/build/setupPrompt").then((m) => copySetup(m.setupPromptOf(id, { tree: nodes.current(), showCost: true }).text));
  /** A tile as its own window reads it. */
  const viewOf = useCallback(
    (id: string) =>
      resolveView({
        selectedId: id,
        steps,
        groups,
        tree,
        sources: sourceSessionRows,
        sourceFiles: sourceFileRows,
        promptsState: sessions.promptsState,
        intoResult: listFacts.intoResult,
        media: mediaFacts,
        outputs: groupOutputsByStep,
        opened: openedNumbers,
      }),
    [steps, groups, tree, sourceSessionRows, sourceFileRows, sessions.promptsState, listFacts.intoResult, mediaFacts, groupOutputsByStep, openedNumbers],
  );
  const editView = useMemo(() => (editId ? viewOf(editId) : null), [editId, viewOf]);
  /* Synth 09: the tile's own window starts from its box titles and writes them back when it is saved. */
  const editTitles = useMemo(() => {
    const step = editId ? findStepIn(steps, editId) : null;
    const seed = Object.fromEntries((step?.boxTitles ?? []).map((box) => [box.field, box.title]));
    return { seed, expand: editBox, commit: (titles: Record<string, string>) => void (editId ? prompts.setBoxTitles(editId, titles) : undefined) };
  }, [editId, editBox, steps, prompts]);
  /** CA-18: how Details names the other tiles a section points at. */
  const buildFacts = useMemo(() => buildFactsOf({ steps, groups, names: listFacts.names, outputs: groupOutputsByStep, results: listFacts.results }), [steps, groups, groupOutputsByStep, listFacts.names, listFacts.results]);
  /** CA-18: a prompt as Details reads it, for the prompt window's Model, Uses and Makes. */
  const promptDetails = useCallback(
    (id: string) => {
      const found = resolveView({ selectedId: id, steps, groups, tree, sources: sourceSessionRows, sourceFiles: sourceFileRows, promptsState: sessions.promptsState, intoResult: listFacts.intoResult, media: mediaFacts });
      return found?.kind === "prompt" ? found : null;
    },
    [steps, groups, tree, sourceSessionRows, sourceFileRows, sessions.promptsState, listFacts.intoResult, mediaFacts],
  );
  /** Select a tile and open its window: a prompt's own window, any other tile's, a session's. A tile with none (a file) is only selected. */
  const openTile = useCallback(
    (id: string) => {
      select(id);
      setOpenAt(null);
      const part = allParts(steps).find((candidate) => candidate.id === id);
      const type = part ? null : nodeIn(tree, id)?.type;
      if (part?.kind === "prompt" && !part.id.endsWith(":instructions")) setOpenPromptId(id);
      /* TR-03: a command, a text and a file that came back open in the window a reader has; a text's and a file's have Edit (TR-06, TR-07). */
      else if (type === COMMAND_TYPE || type === TEXT_TYPE || (type === FILE_TYPE && makersOf(tree).has(id))) setSetupOpen(id);
      else setEditId(id);
    },
    [steps, select, tree],
  );
  const editTogether = useCallback((id: string) => { openTile(id); setOpenAt("together"); }, [openTile]);
  const answerOutput = useMemo(() => (selectedId ? () => { openTile(selectedId); setOpenAt("output"); } : undefined), [selectedId, openTile]);
  /** F11: "Open prompt" selects the prompt it opens. */
  const openPrompt = useCallback(
    (id: string) => {
      select(id);
      setOpenPromptId(id);
    },
    [select],
  );

  /* Synth 09: a tile's titled box row opens that box in the notepad over the tile's own window: a prompt's in the prompt window,
     every other kind's in its edit window. */
  const [promptBox, setPromptBox] = useState<string | null>(null);
  const openBox = useCallback(
    (id: string, field: string) => {
      if (findStepIn(steps, id)?.kind === "prompt") {
        setPromptBox(field);
        openPrompt(id);
        return;
      }
      setEditBox(field);
      setEditId(id);
    },
    [steps, openPrompt],
  );
  /* The prompt window saves as it goes, so each box's title is written as it is left. */
  const promptTitles = useMemo(() => {
    const step = openPromptId ? findStepIn(steps, openPromptId) : null;
    return {
      seed: Object.fromEntries((step?.boxTitles ?? []).map((box) => [box.field, box.title])),
      expand: promptBox,
      onTitle: (field: string, title: string) => {
        if (!openPromptId) return;
        const had = step?.boxTitles?.find((box) => box.field === field)?.title ?? "";
        if (had !== title.trim()) void prompts.setBoxTitles(openPromptId, { [field]: title });
      },
    };
  }, [openPromptId, promptBox, steps, prompts]);

  /** Writes to a node inside an agent or a team are not laid over the tree, so read the build again once they land. */
  const afterWrite = useCallback(() => {
    void nodes.settled().then(() => {
      if (build?.id) void queryClient.invalidateQueries({ queryKey: composeBuildQueryKey(build.id) });
    });
  }, [nodes, build?.id, queryClient]);

  /* ── colour (CA-06 P4) ── */

  /** Writes a part's colour, or takes it off: a tile's `payload.colour`, a session's `sessions_meta[key].colour`. */
  const writeColour = useCallback(
    (to: string, colour: string | null) => {
      const target = parseRefTo(to);
      // CA-19: a group's colour is kept on the group, never on a component.
      if (!target || target.kind === "group") return;
      if (target.kind === "session") void onSessionColour(target.id, colour);
      else if (target.kind === "workstream") void edits.onPartColour(target.id, colour);
      else {
        prompts.setColour(target.id, colour);
        afterWrite();
      }
    },
    [onSessionColour, prompts, afterWrite, edits],
  );
  writeRef.current = writeColour;
  saveGroupsRef.current = async function again(list: ReferenceGroup[], order?: string[]): Promise<void> {
    try {
      await nodes.run(async () => {
        const id = await ensureBuild();
        await setReferenceGroups(id, list, order);
        await refreshRecord(id);
      });
    } catch (cause) {
      // eslint-disable-next-line no-console -- a deliberate log, as before (SV-26)
      console.error("[Sandbox] reference groups not saved", cause);
      sayFailed(cause, "Couldn't save the colours. Try again.", () => void again(list, order));
    }
  };
  /* CA-06 P5: the picker the colour buttons open. */
  /* CA-19 P4: the picker's linked text and groups, and Done as one step of the history. */
  const referenceActions = useReferenceActions({ references, lookup: allTargets, nameOf: nameOfTarget, dropPreview: () => setColourPreview(null) });
  const { onColour, picker: colourPicker, open: pickerOpen } = useColourPicking({
    preview: colourPreview,
    setPreview: setColourPreview,
    savedSteps,
    savedGroups,
    write: writeColour,
    phone,
    sessionsOfPart,
    commit: referenceActions.commit,
    references: referenceActions.pickerReferences,
    history: referenceActions.history,
  });
  useHistoryKeys(pickerOpen, references.history);
  /** Details' colour: the selected tile's or session's, with its button. */
  const detailsColour = useMemo(() => {
    if (!selectedId) return null;
    const group = shown.find((candidate) => groupKey(candidate) === selectedId && groupKind(candidate) !== "legacy");
    if (group) {
      const what = `Session ${group.number}`;
      const to = refTo({ kind: "session", id: selectedId });
      return { what, colour: group.colour ?? null, to, onPick: (anchor: HTMLElement) => onColour(to, anchor, what, group.colour ?? null) };
    }
    const step = allParts(steps).find((candidate) => candidate.id === selectedId);
    if (!step) return null;
    const what = partName(step);
    const to = refTo({ kind: "node", id: step.id });
    return { what, colour: step.colour ?? null, to, onPick: (anchor: HTMLElement) => onColour(to, anchor, what, step.colour ?? null) };
  }, [selectedId, shown, steps, onColour]);

  /* CA-18b P3: colour and references at the foot of Details. Read only: a row selects, Go to it scrolls, Open group opens CA-19's window. */
  const detailsRefs = useMemo<DetailsReferencesValue>(
    () => ({
      model: references.model,
      lookup: allTargets,
      linked: (to) => {
        const doc = references.editor && !references.editor.isDestroyed ? references.editor.state.doc : null;
        const range = doc ? linkOf(doc, to) : null;
        return range ? { words: range.text, post: range.post } : null;
      },
      onSelect: (to) => {
        const target = parseRefTo(to);
        if (target?.kind === "node" || target?.kind === "session") select(target.id);
        else links.goTo(to, null);
      },
      onGoTo: showWords,
      onOpenGroup: referenceActions.openGroup,
    }),
    [references.model, references.editor, allTargets, links, referenceActions.openGroup, select],
  );

  /* ── tiles inside tiles (CA-04 P2) ── */

  const canNest = useCallback((id: string, parentId: string) => nestRefusal(tree, id, parentId) === null, [tree]);
  const onNest = useCallback(
    async (id: string, parentId: string | null, index: number) => {
      const done = await prompts.nest(id, parentId, index);
      if (done) afterWrite();
      return done;
    },
    [prompts, afterWrite],
  );
  const onAddAgentOrTeam = useCallback(
    async ({ note, ...input }: AddAgentInput) => {
      savingSeed.current = true;
      const session = await sessionToWrite();
      const id = await prompts.addAgentOrTeam({ ...input, session }).finally(() => {
        savingSeed.current = false;
      });
      settleSeed(Boolean(id));
      if (!id) return;
      // SW-09: the description the builder gave, as the step's note.
      if (note) await prompts.setNote(id, note);
      select(id);
      afterWrite();
    },
    [prompts, afterWrite, settleSeed, sessionToWrite, select],
  );

  /** AG-01: a version kept on a posted build is public, so the save says so, with Remove beside it. */
  const posted = (build as { status?: string } | null)?.status !== undefined && (build as { status?: string } | null)?.status !== "draft";
  const onKeepVersion = async (id: string, before: unknown, changedIn: string | null) => {
    const kept = await prompts.keepVersion(id, before, changedIn);
    if (kept === null || !posted) return;
    toast(VERSION_COPY.readersSee(kept), { duration: VERSION_NOTICE_MS, action: { label: VERSION_COPY.remove, onClick: () => void track(VERSION_COPY.removed(kept), () => prompts.removeVersion(id, kept)) } });
  };

  /** SW-08 P1: a team, made with every agent the Team progression added; then it is selected, as an agent is. */
  const onAddTeam = useCallback(
    async ({ note, ...input }: AddTeamInput) => {
      savingSeed.current = true;
      const session = await sessionToWrite();
      const id = await prompts.addTeamOf({ ...input, session }).finally(() => {
        savingSeed.current = false;
      });
      settleSeed(Boolean(id));
      if (!id) return;
      if (note) await prompts.setNote(id, note);
      select(id);
      afterWrite();
    },
    [prompts, afterWrite, settleSeed, sessionToWrite, select],
  );

  const onAddDecision = useCallback(
    async (input: DecisionInput) => {
      const session = await sessionToWrite();
      const id = await prompts.addDecisionTile({ ...input, session });
      if (!id) return;
      select(id);
      setRinged((current) => ({ id, n: (current?.n ?? 0) + 1 }));
      afterWrite();
    },
    [prompts, afterWrite, sessionToWrite, select],
  );

  /** CA-15 P9: a system prompt, a dataset or a repository is placed at the end of the current session and selected, as a tool is. */
  const onAddSourceTile = useCallback(
    async (add: (session: string | null) => Promise<string | null>) => {
      const session = await sessionToWrite();
      const id = await add(session);
      if (!id) return;
      select(id);
      setRinged((current) => ({ id, n: (current?.n ?? 0) + 1 }));
      afterWrite();
    },
    [afterWrite, sessionToWrite, select],
  );

  const onAddAgentTo = useCallback(
    async (teamId: string) => {
      const team = steps.find((candidate) => candidate.id === teamId);
      // The new agent starts on the model of the last one in the team.
      const model = team?.children[team.children.length - 1]?.model ?? DEFAULT_AGENT_MODEL;
      const id = await prompts.addAgentTo(teamId, model);
      if (!id) return;
      select(id);
      afterWrite();
    },
    [prompts, steps, afterWrite, select],
  );

  /** Goes after the selected step (the one a selected step sits in, when it is inside an agent or a team), else at the end. */
  const afterStep = useMemo(() => stepHolding(steps, groupOutputsByStep, selectedId), [steps, groupOutputsByStep, selectedId]);

  const onAddManual = useCallback(
    async ({ note, ...input }: AddManualStepInput) => {
      const id = await prompts.addManual({ ...input, afterId: afterStep?.id ?? null, session: await sessionToWrite() });
      if (!id) return;
      if (note) await prompts.setNote(id, note);
      select(id);
      afterWrite();
    },
    [prompts, afterStep, afterWrite, sessionToWrite, select],
  );

  const onAddCheck = useCallback(
    async ({ evidenceFile, evidenceDraft, note, ...input }: AddCheckInput) => {
      try {
        // CA-15 P5: evidence is a URL, or one file stored through the same media path as every other file.
        let evidence = input.evidence ?? null;
        if (evidenceFile) {
          const build = await ensureBuild();
          const media = await nodes.run(() => uploadMedia({ buildId: build, file: evidenceFile }));
          evidence = { ...(evidenceDraft?.kind ? { kind: evidenceDraft.kind } : null), media_id: media.id, name: evidenceFile.name };
        }
        // A check uses the step it tested: the selected one, else the last agent, team or code.
        // SW-08 P3: the check uses the output of the step it says it tested, when that is a step of its own; a session or a piece
        // inside a step is said by `tests` alone.
        const testedStep = input.tests ? (steps.some((step) => step.id === input.tests) ? input.tests : null) : testedStepOf(steps, afterStep?.id ?? null);
        const id = await prompts.addCheckStep({ ...input, ...(evidence ? { evidence } : null), testedStep, session: await sessionToWrite() });
        if (!id) return;
        if (note) await prompts.setNote(id, note);
        select(id);
        afterWrite();
      } catch (cause) {
        // eslint-disable-next-line no-console -- a deliberate log, as before (SV-26)
        console.error("[Sandbox] check not added", cause);
        sayFailed(cause, "Couldn't add the check. Try again.");
      }
    },
    [ensureBuild, nodes, prompts, steps, afterStep, afterWrite, sessionToWrite, select],
  );

  const onAddCode = useCallback(
    async (input: AddCodeInput) => {
      savingCode.current = true;
      const session = await sessionToWrite();
      let place = input.place;
      // WD-12: Written by hand with no manual step selected adds one and attaches the code to it.
      if (place?.role === "manual" && !place.stepId) {
        const manual = await prompts.addManual({ tool: CODE_MANUAL_TOOL, text: CODE_MANUAL_TEXT, file: null, afterId: place.afterId ?? afterStep?.id ?? null, session });
        if (!manual) {
          savingCode.current = false;
          settleCode(false);
          return;
        }
        place = { ...place, stepId: manual };
      }
      const id = await prompts.addCodeSteps({ ...input, place, session }).finally(() => {
        savingCode.current = false;
      });
      settleCode(Boolean(id));
      if (id) select(id);
    },
    [prompts, settleCode, sessionToWrite, select, afterStep],
  );

  /** TR-10: a piece the step brought back, typed in: it is selected, as a step is. */
  const onAddMade = async (add: () => Promise<string | null>) => {
    const id = await add();
    if (!id) return;
    select(id);
    setRinged((current) => ({ id, n: (current?.n ?? 0) + 1 }));
    afterWrite();
  };
  /** TR-10 Part 2: a command goes inside its step when the harness ran it, and is a manual step after it when the builder did. */
  const onAddCommand = (stepId: string, who: WhoRan, input: CommandInput) =>
    onAddMade(async () => {
      if (who === "harness") return prompts.addCommand(stepId, input);
      const home = steps.find((step) => step.id === stepId);
      return prompts.addManual({ command: input, file: null, afterId: stepId, session: home?.session ?? (await sessionToWrite()) });
    });

  const onAddAgentPrompt = useCallback(
    async (agentId: string, text: string) => {
      const saved = await prompts.addPromptTo(agentId, text);
      if (saved) afterWrite();
      return saved;
    },
    [prompts, afterWrite],
  );

  /* ── SV-18: Add from Library ──
     The window lists the reader's saved items that fit where the maker is adding: the session they are adding to, or the agent
     or team whose "Add … from Library" row they pressed. Insert puts them in through the composer's one writer: tiles as one
     step of the history, like Duplicate, with the animator told first; a saved session through `insertSession`, the way a
     session is added. */
  const [library, setLibrary] = useState<{ place: LibraryPlace; open: boolean } | null>(null);
  const [inserted, setInserted] = useState<{ id: string; n: number } | null>(null);
  const sessionName = useCallback(
    (key: string | null): string => {
      const row = key ? sourceSessionRows.find((entry) => entry.key === key) : undefined;
      return row ? [`Session ${row.number}`, row.title].filter(Boolean).join(" · ") : "this build";
    },
    [sourceSessionRows],
  );
  const openLibrary = useCallback(
    async (place: LibraryPlace) => {
      try {
        // A new post has no draft yet: it is made now, so the pick has somewhere to go.
        if (!buildId) await ensureBuild();
        setLibrary({ place, open: true });
      } catch (cause) {
        sayFailed(cause, "Library did not open");
      }
    },
    [buildId, ensureBuild],
  );
  const onAddFromLibrary = useCallback(() => {
    const picked = chosenRef.current;
    const key = picked && sourceSessionRows.some((row) => row.key === picked) ? picked : currentSession;
    void openLibrary({ kind: "top", session: key, name: sessionName(key) });
  }, [sourceSessionRows, currentSession, openLibrary, sessionName]);
  const onAddFromLibraryTo = useCallback(
    (parentId: string) => {
      const step = flatten(steps).find((candidate) => candidate.id === parentId);
      if (!step) return;
      const top = steps.find((candidate) => candidate.id === parentId || flatten(candidate.children).some((child) => child.id === parentId));
      const where = top?.session ? sessionName(top.session) : "";
      void openLibrary({ kind: step.kind === "team" ? "team" : "agent", id: parentId, name: [where, step.title ?? step.defaultTitle].filter(Boolean).join(" · ") });
    },
    [steps, openLibrary, sessionName],
  );
  const warmLibrary = useCallback(() => preloadAddFromLibrary(queryClient, user?.id ?? null), [queryClient, user?.id]);
  /* SV-26 P3: and on the first hover or focus of a control, if that comes before idle. */
  useWarmWindowsOnIntent();
  /* Once the composer is up, at idle: the window's code and its first reads, so the first open is not a wait. */
  useEffect(() => {
    if (!user?.id) return;
    const schedule = window.requestIdleCallback ?? ((run: () => void) => window.setTimeout(run, 1500));
    const cancel = window.cancelIdleCallback ?? window.clearTimeout;
    const handle = schedule(() => {
      preloadAddFromLibrary(queryClient, user.id);
      preloadComposerWindows();
    });
    return () => cancel(handle as number);
  }, [queryClient, user?.id]);
  const onInsertFromLibrary = useCallback(
    async (items: LibrarySavedItem[], place: LibraryPlace) => {
      const copier = user?.id;
      if (!copier || items.length === 0) return;
      try {
        const at: LibraryPlace = place.kind === "top" ? { ...place, session: await sessionToWrite() } : place;
        let run: LibrarySavedItem[] = [];
        let first: string | null = null;
        const flush = async () => {
          if (run.length === 0) return;
          const ids = await actions.insertFromLibrary(run, at, copier);
          first ??= ids[0] ?? null;
          run = [];
        };
        for (const item of items) {
          if (item.kind !== "session") {
            run.push(item);
            continue;
          }
          await flush();
          const copy = sessionCopyOf(item, copier);
          await insertSession({ kind: "copy", copy, head: { tool: copy.meta.tool ?? NO_APP, detail: "", date: shortDate(new Date().toISOString()) } });
        }
        await flush();
        if (first) {
          select(first);
          setInserted((current) => ({ id: first as string, n: (current?.n ?? 0) + 1 }));
        }
        void touchSavedItems(items.map((item) => item.id)).catch(() => undefined);
        void queryClient.invalidateQueries({ queryKey: ["library", "savedItemsUsedIn"] });
        void queryClient.invalidateQueries({ queryKey: ["library", "listSavedItems"] });
      } catch (cause) {
        // eslint-disable-next-line no-console -- a deliberate log, as before (SV-26)
        console.error("[Compose] not added from Library", cause);
        sayFailed(cause, "Not added from Library", () => void onInsertFromLibrary(items, place));
      }
    },
    [user?.id, sessionToWrite, actions, insertSession, queryClient, select],
  );
  /* The new tile is brought into view only when it would be wholly off screen (SV-06's helper), and ringed once. */
  useEffect(() => {
    if (!inserted) return;
    const tile = document.querySelector<HTMLElement>(`[data-tile-id="${inserted.id}"]`);
    const box = tile?.getBoundingClientRect();
    if (tile && box && (box.bottom < 0 || box.top > window.innerHeight)) scrollToShow(tile, { align: "middle" });
    const timer = window.setTimeout(() => setInserted(null), ADD_FLASH_MS);
    return () => window.clearTimeout(timer);
  }, [inserted]);

  const addPiece = useCallback(
    async (kind: "tool" | "result", name?: string) => {
      const id = await prompts.addPiece(kind, name);
      if (id) select(id);
      return id;
    },
    [prompts, select],
  );

  /* CA-10 (CA-09 T7, Add › Result and Add › Session): until the write lands (on a new post `ensureBuild` makes the
     draft first) a tile saying so stands at the end of the List, where the new one will be, drawn and scrolled to in
     the tap itself, so the press never shows nothing. A new Result is then scrolled to the middle and ringed once, as
     the build page rings a `#node-` step; a session's steps land where its tile stood. */
  const [pendingAdd, setPendingAdd] = useState<PendingAdd | null>(null);
  const [ringed, setRinged] = useState<{ id: string; n: number } | null>(null);
  const showPending = useCallback(
    (kind: PendingAdd) => {
      if (lens !== "list") return;
      flushSync(() => setPendingAdd(kind));
      document.querySelector('[data-testid="add-pending"]')?.scrollIntoView?.({ block: "center" });
    },
    [lens],
  );
  const [addResultOpen, setAddResultOpen] = useState(false);
  /** CA-12 P9: Add › Result asks what the result is first; the files it holds are stored, then the tile stands at the end of the List. */
  const onAddResultInput = useCallback(
    async function again(input: AddResultInput): Promise<void> {
      showPending("result");
      try {
        const caption = input.caption.trim() || undefined;
        const upload = async (file: File) => {
          const build = await ensureBuild();
          return nodes.run(() => uploadMedia({ buildId: build, file }));
        };
        let made: ResultInput;
        if (input.kind === "link") made = { kind: "link", url: input.url, caption };
        else if (input.kind === "deployed") made = { kind: "deployed", url: input.url, caption };
        else if (input.kind === "model") made = { kind: "model", baseModel: input.baseModel, method: input.method, caption };
        else if (input.kind === "text") made = { kind: "text", text: input.text, caption };
        else if (input.kind === "message") made = { kind: "message", channel: input.channel, message: input.message, caption };
        else if (input.kind === "external_change") made = { kind: "external_change", application: input.application, change: input.change, caption };
        else if (input.kind === "metric") made = { kind: "metric", value: input.value, label: input.label, unit: input.unit, before: input.before, caption };
        else if (input.kind === "audio") {
          const media = await upload(input.file);
          made = { kind: "audio", mediaId: media.id, name: input.file.name, size: input.file.size, mime: input.file.type || null, seconds: media.duration ?? null, caption };
        } else if (input.kind === "table") {
          const media = input.file ? await upload(input.file) : null;
          made = { kind: "table", mediaId: media?.id ?? null, name: input.file?.name ?? null, size: input.file?.size ?? null, mime: input.file?.type || null, csv: input.csv, columns: input.columns, caption };
        } else if (input.kind === "offline") {
          const media = input.photo ? await upload(input.photo) : null;
          made = { kind: "offline", description: input.description, photoId: media?.id ?? null, caption };
        } else {
          const stored = [];
          for (const file of input.kind === "file" ? [input.file] : input.files) stored.push({ file, media: await upload(file) });
          made =
            input.kind === "file"
              ? { kind: "file", mediaId: stored[0].media.id, name: stored[0].file.name, size: stored[0].file.size, mime: stored[0].file.type || null, caption }
              : { kind: "media", mediaIds: stored.map((one) => one.media.id), names: stored.map((one) => one.file.name), caption };
        }
        const id = await prompts.addResultOf(made);
        if (id) {
          select(id);
          setRinged((current) => ({ id, n: (current?.n ?? 0) + 1 }));
        }
      } catch (cause) {
        // eslint-disable-next-line no-console -- a deliberate log, as before (SV-26)
        console.error("[Sandbox] result not added", cause);
        sayFailed(cause, "Couldn't add the result. Try again.", () => void again(input));
      } finally {
        setPendingAdd(null);
      }
    },
    [ensureBuild, nodes, prompts, showPending, select],
  );
  const onAddResult = useCallback(() => setAddResultOpen(true), []);

  /* CA-16: the Classification Card's data. Its actions send the maker to the tile or the dialog that answers a question. */
  const classificationCard = useClassificationCard({
    buildId,
    build,
    tree,
    title: viewProps.title,
    description: viewProps.description,
    owner: compose.isOwner,
    ensureBuild,
  });
  /* SV-23 P1: the counts the Builds table filters on are the ones shown here, written with the facets once everything they are
     worked from has loaded. */
  const storedCounts = useMemo(() => (build && sessions.buildLoaded ? storedCountsOf(savedSteps, savedGroups, storedWorkstreamsOf(made)) : null), [build, sessions.buildLoaded, savedSteps, savedGroups, made]);
  useStoredBuildCounts({ buildId, build, owner: compose.isOwner, counts: storedCounts });
  /* SW-01 P5: models_used is every model the steps ran on, overrides included, so Builds and the cards find them. */
  const modelsUsed = useMemo(() => (build && sessions.buildLoaded ? modelsRunOn({ steps: savedSteps, groups: savedGroups }, excludedModelsOf(made)) : null), [build, sessions.buildLoaded, savedSteps, savedGroups, made]);
  useStoredModelsUsed({ buildId, owner: compose.isOwner, models: modelsUsed });
  /* CA-20 P5, CL-07: each answer in the Classification window is a step: the classification as it was is written back by Undo. */
  const saveCard = useCallback(
    async (draft: Parameters<typeof classificationCard.onSave>[0]) => {
      const id = await ensureBuild();
      const read = () => queryClient.getQueryData<StoredClassification>(classificationKey(id))?.classification;
      const before = read() ?? classificationCard.stored;
      const result = await classificationCard.onSave(draft);
      const after = read();
      if (result.written && after) {
        const put = (value: typeof before) => async () => {
          await writeClassification(id, value, { shape: shapeFromBuilt(shownValues(value, "built").values) });
          queryClient.setQueryData<StoredClassification>(classificationKey(id), { live: true, classification: value, facets: computeFacets(value) });
          await queryClient.invalidateQueries({ queryKey: composeBuildQueryKey(id) });
        };
        buildHistory.record({ sentence: "Saved the Classification", undo: put(before), redo: put(after) });
      }
      return result;
    },
    [ensureBuild, queryClient, classificationCard, buildHistory],
  );
  const classification = useMemo(
    () => ({
      ...classificationCard,
      onSave: saveCard,
      maker,
      onAddResult,
      onResultCounts: (id: string, counts: boolean) => void buildHistory.track(counts ? "Marked a result" : "Took a result out", () => prompts.setResultMarks(markCounts(nodes.current(), id, counts))),
      onResultMain: (id: string) => void buildHistory.track("Changed the main result", () => prompts.setResultMarks(markMain(resultNodesOf(nodes.current()), id))),
      onResultKind: (id: string, built: string) => void buildHistory.track("Changed a result's kind", () => prompts.setResultMarks([{ id, patch: { built } }])),
      onSelectSource: (id: string) => select(id),
      onAction: (action: "add-code" | "add-run" | "add-cost" | "add-tool", question: { tileId?: string }) => {
        if (action === "add-code") setAddCodeOpen(true);
        else if (action === "add-run") setAddResultOpen(true);
        else if (action === "add-tool") setAddToolOpen(true);
        else if (question.tileId) select(question.tileId);
      },
    }),
    [classificationCard, saveCard, maker, select, onAddResult, buildHistory, prompts, nodes],
  );
  /* CA-25: the Publish checklist's input. The sessions with no app are the ones a maker can still give one; a legacy session cannot be. */
  const appless = useMemo(() => sourceSessionRows.filter((row) => row.tool === NO_APP && !isLegacySession(row.key)).map((row) => ({ key: row.key, number: row.number })), [sourceSessionRows]);
  const tileCount = useMemo(() => allTiles(orderOf(drawn)).length, [drawn]);
  /* UX-03 P3: the sessions the List draws empty are not published, so the build page's session numbers match the List's. A build
     with no tile at all is already stopped by its Prompt item, and its one session is where the first prompt goes: none listed. */
  const emptyToPublish = useMemo(
    () => (tileCount === 0 ? [] : emptySessions.filter((row) => row.key !== FIRST_SESSION_KEY).map((row) => ({ key: row.key, number: row.number }))),
    [tileCount, emptySessions],
  );
  /* UX-01 P1: the boxes with unsent text, each with its session's number. Session 1 before the build exists is the sentinel key. */
  const unsentBoxes = useMemo(() => {
    const numberOf = (key: string): number | undefined => {
      const agent = key.startsWith("agent:") ? steps.find((step) => step.id === key.slice(6)) : null;
      const owner = agent ? groups.find((group) => group.stepNumbers.includes(agent.number)) : null;
      const session = owner ? groupKey(owner) : key;
      return sourceSessionRows.find((row) => row.key === session)?.number ?? (key === FIRST_SESSION_KEY ? 1 : undefined);
    };
    return unsent.entries().flatMap(({ key, text }) => {
      const sessionNumber = numberOf(key);
      return sessionNumber === undefined ? [] : [{ sessionKey: key, sessionNumber, text }];
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unsent.version, unsent.entries, sourceSessionRows, steps, groups]);
  /** The pictures attached to prompts, for the publish check. */
  const attachedPictures = useMemo(() => {
    const visit = (list: readonly Step[]): Attachment[] => list.flatMap((step) => [...(step.attachments ?? []).filter((attachment) => attachment.kind === "picture" && attachment.mediaId), ...visit([...step.children, ...(step.sentWith ?? [])])]);
    return visit(steps);
  }, [steps]);
  /* CS-12: a key in any step, the title, the description, the post or a session stops Publish, with the same masked line as the sheet. */
  const secretBlockers = useMemo(
    () => scanBuildForSecrets({ ...((build ?? {}) as unknown as BuildTexts), title: viewProps.title, outcome: viewProps.description }, tree).map((secret) => ({ line: POSTING_COPY.secretFound(secret), stepId: secret.nodeId })),
    [build, viewProps.title, viewProps.description, tree],
  );
  const checklist = useMemo(
    () =>
      publishChecklist({
        missing,
        title: viewProps.title,
        description: viewProps.description,
        cover: viewProps.cover?.kind ?? null,
        tiles: tileCount,
        blockers: [...(composed?.writing ? [{ line: COMPOSED_COPY.writingBlocker(composed.composedBy ?? null), stepId: null }] : []), ...runtimeFound.blockers, ...secretBlockers],
        threadHold,
        reminders: runtimeFound.reminders,
        appless: appless,
        // Until the database holds the classification, the Card cannot be filled: it is not asked for.
        cardFilled: !classificationCard.live || hasClassification(classificationCard.stored),
        unsent: unsentBoxes,
        empty: emptyToPublish,
      }),
    [missing, viewProps.title, viewProps.description, viewProps.cover?.kind, tileCount, runtimeFound, secretBlockers, composed?.writing, composed?.composedBy, threadHold, appless, classificationCard.live, classificationCard.stored, unsentBoxes, emptyToPublish],
  );
  /* CA-25 P2: what Confirm lists, read when it opens: the post as it stands, and the parts, sessions, tiles and files. */
  const confirmInput = useCallback(
    (): ConfirmInput => {
      const lines = hasClassification(classificationCard.stored) ? cardLines(classificationCard.stored) : null;
      return {
        post: postFacts(thread.readDoc()),
        parts: partsModel?.list.length ?? 1,
        sessions: counts.sessions,
        tiles: tileCount,
        files: sourceFileRows.map((file) => file.name),
        card: lines ? [...new Set([...lines.line1, ...lines.line2, ...(lines.notice ? [lines.notice] : [])])] : [],
      };
    },
    [thread, partsModel, counts.sessions, tileCount, sourceFileRows, classificationCard.stored],
  );
  const showApps = useCallback(
    (keys: readonly string[]) => {
      selection.selectSessions(keys);
      const first = keys.find((key) => document.querySelector(`[data-session-key="${key}"]`));
      if (first) document.querySelector(`[data-session-key="${first}"]`)?.scrollIntoView?.({ block: "center", behavior: scrollBehavior() });
    },
    [selection],
  );
  useEffect(() => {
    if (!ringed) return;
    document.querySelector(`[data-tile-id="${ringed.id}"]`)?.scrollIntoView?.({ block: "center" });
    const timer = window.setTimeout(() => setRinged(null), ADD_FLASH_MS);
    return () => window.clearTimeout(timer);
  }, [ringed]);

  /** CA-12 P7: Add › Tool places a Tool tile at the end of the current session and selects it. */
  const onAddTool = useCallback(
    async ({ note, ...input }: AddToolInput) => {
      const session = await sessionToWrite();
      const id = await prompts.addToolTile({ ...input, session });
      if (id && note) await prompts.setNote(id, note);
      if (id) {
        select(id);
        setRinged((current) => ({ id, n: (current?.n ?? 0) + 1 }));
      }
    },
    [prompts, sessionToWrite, select],
  );

  const download = useCallback(
    async function again(nodeId: string): Promise<void> {
      const node = nodeIn(tree, nodeId);
      const payload = (node?.payload ?? {}) as { media_id?: unknown; url?: unknown };
      try {
        if (typeof payload.media_id === "string" && payload.media_id) {
          const media = await getMediaById(payload.media_id);
          if (!media) throw new Error("media missing");
          window.open(await signedMediaUrl(media, { width: "original" }), "_blank", "noopener");
        } else if (typeof payload.url === "string" && payload.url) {
          window.open(payload.url, "_blank", "noopener");
        }
      } catch (cause) {
        // eslint-disable-next-line no-console -- a deliberate log, as before (SV-26)
        console.error("[Sandbox] download failed", cause);
        sayFailed(cause, "File not downloaded", () => void again(nodeId));
      }
    },
    [tree],
  );

  const addPicture = useCallback(
    async function again(resultId: string, file: File): Promise<void> {
      if (!mediaKindFor(file.type) || file.size > MEDIA_MAX_BYTES) {
        toast.error(`${file.name}: image only`);
        return;
      }
      try {
        const id = await ensureBuild();
        const media = await nodes.run(() => uploadMedia({ buildId: id, file }));
        prompts.setFields(resultId, { media_id: media.id });
      } catch (cause) {
        // eslint-disable-next-line no-console -- a deliberate log, as before (SV-26)
        console.error("[Sandbox] picture not added", cause);
        sayFailed(cause, `Couldn't add ${file.name}. Try again.`, () => void again(resultId, file));
      }
    },
    [ensureBuild, nodes, prompts],
  );

  const setAsCover = useCallback(
    async function again(mediaId: string): Promise<void> {
      try {
        const media = await getMediaById(mediaId);
        if (!media) throw new Error("media missing");
        const response = await fetch(await signedMediaUrl(media, { width: "original" }));
        const blob = await response.blob();
        viewProps.onFiles([new File([blob], media.filename ?? "cover", { type: media.mime ?? blob.type })]);
      } catch (cause) {
        // eslint-disable-next-line no-console -- a deliberate log, as before (SV-26)
        console.error("[Sandbox] cover not set", cause);
        sayFailed(cause, "Couldn't set the cover. Try again.", () => void again(mediaId));
      }
    },
    [viewProps],
  );

  /**
   * CA-12 P5: a finished session added to this draft, every prompt a tile. On a new post the draft (and its Session 1,
   * which the added session then replaces) is made first. The row says "Adding…" until it lands; the new session's head
   * is scrolled to and outlined once.
   */
  const onAddSession = useCallback(
    async function again(importId: string, workstream?: string): Promise<boolean> {
      setAdding((previous) => new Set(previous).add(importId));
      // CA-21 P7: the lane opens as soon as it is pressed; the count is all it needs of the chat to make a place for each prompt.
      const item = libraryRows.find((row) => row.id === importId);
      const head = { tool: item?.appKnown ? item.app : NO_APP, detail: item ? [item.model, item.date].filter(Boolean).join(" · ") : "", date: item?.date ?? "" };
      try {
        await insertSession({ kind: "import", importId, head, count: item?.promptCount ?? 0 }, workstream);
        return true;
      } catch (cause) {
        // eslint-disable-next-line no-console -- a deliberate log, as before (SV-26)
        console.error("[Sandbox] session not added", cause);
        sayFailed(cause, "Couldn't add the session. Try again.", () => void again(importId, workstream));
        return false;
      } finally {
        setAdding((previous) => {
          const next = new Set(previous);
          next.delete(importId);
          return next;
        });
      }
    },
    [libraryRows, insertSession],
  );

  /** SV-05 P3: Retry on a session that came in short: its missing prompts are imported again, and the head's line goes. */
  const onRetryImport = useCallback(
    async function again(key: string): Promise<void> {
      if (!buildId) return;
      try {
        const written = await fillMissingTiles(key, buildId);
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: composeBuildQueryKey(buildId) }),
          queryClient.invalidateQueries({ queryKey: ["build", "listBuildSessions"] }),
          queryClient.invalidateQueries({ queryKey: ["build", "getMadeWith"] }),
        ]);
        setSessionSaid(`Imported ${written} ${written === 1 ? "prompt" : "prompts"}.`);
      } catch (cause) {
        // eslint-disable-next-line no-console -- a deliberate log, as before (SV-26)
        console.error("[Sandbox] prompts not imported", cause);
        sayFailed(cause, "Couldn't import the prompts. Try again.", () => void again(key));
      }
    },
    [buildId, queryClient],
  );

  /**
   * UX-02 P1: a File tile written, inside the node queue: in `place`'s session at its index, else at the end of the session a new tile
   * goes to. The List is told it is an add before the tile is recorded, so it arrives as an add (SV-06). The row's id comes from its
   * insert, so the label follows the insert and comes before anything the List draws from.
   */
  const writeFileTile = useCallback(
    async (buildId: string, fields: { title: string; media_id: string; size?: number | null; mime?: string | null; preview?: readonly string[]; workflow?: ReadWorkflow | null }, place: FilePlace | null): Promise<BuildNode> => {
      const session = await sessionToWrite(place?.session);
      const node = await addFile(buildId, nodes.current(), { ...fields, tile: true, session });
      motion.expect({ kind: "add", keys: [node.id] });
      nodes.record(node.id, node);
      const after = place && session && !isLegacySession(session) ? afterForIndex(topSteps(nodes.current()).map((step) => step.id), topSteps(nodes.current()).filter((step) => step.id !== node.id && (step.payload as { session?: unknown } | null)?.session === session).map((step) => step.id), place.index) : undefined;
      if (after !== undefined) {
        for (const moved of await placeStepAfter(buildId, nodes.current(), node.id, after)) {
          const row = nodes.current().find((entry) => entry.id === moved.id);
          if (row) nodes.record(row.id, { ...rowOf(row), position: moved.position });
        }
      }
      return node;
    },
    [nodes, sessionToWrite, motion],
  );

  /** One file of the build: stored through the media path, then recorded as a file node, behind the other node writes. CA-04 P2: with `parentId`, sent with that step. UX-02 P1: a tile goes to `place` when one is given. */
  const addOneFile = useCallback(
    async function again(file: File, verb: "add" | "attach" = "add", parentId: string | null = null, rows: number | null = null, tile = false, place: FilePlace | null = null, made: { stepId: string; workflow: boolean } | null = null): Promise<BuildNode | null> {
      const decided = fileKindFor(file);
      if ("refused" in decided) {
        toast.error(decided.refused);
        return null;
      }
      if (file.size > MEDIA_MAX_BYTES) {
        toast.error(`${file.name}: ${Math.round(MEDIA_MAX_BYTES / (1024 * 1024))} MB max`);
        return null;
      }
      try {
        const id = await ensureBuild();
        const added: { node: BuildNode | null } = { node: null };
        await nodes.run(async () => {
          // TR-07: a workflow file is read first, and stored without its secrets.
          const workflow = await workflowUpload(file);
          if (made?.workflow && !workflow) {
            toast.error(NOT_A_WORKFLOW(file.name));
            return;
          }
          const kept = workflow?.file ?? file;
          const media = await uploadMedia({ buildId: id, file: kept });
          if (tile && !parentId) {
            added.node = await writeFileTile(id, { title: file.name, media_id: media.id, size: kept.size, mime: file.type || null, preview: await previewOfFile(kept), workflow }, place);
            return;
          }
          // A file attached to a prompt (not sent inside a step) is part of its message, with its size and type for the strip.
          const message = verb === "attach" && !parentId;
          const node = await addFile(id, nodes.current(), { title: file.name, media_id: media.id, parentId, rows, workflow, ...(made ? { madeBy: made.stepId, size: kept.size, mime: file.type || null } : null), ...(message ? { attached: true, size: kept.size, mime: file.type || null } : null) });
          nodes.record(node.id, node);
          added.node = node;
        });
        await queryClient.invalidateQueries({ queryKey: composeBuildQueryKey(id) });
        return added.node;
      } catch (cause) {
        // eslint-disable-next-line no-console -- a deliberate log, as before (SV-26)
        console.error("[Sandbox] file not added", cause);
        sayFailed(cause, `${file.name} not ${verb === "attach" ? "attached" : "added"}`, () => void again(file, verb, parentId, rows, tile, place, made));
        return null;
      }
    },
    [ensureBuild, nodes, queryClient, writeFileTile],
  );

  /**
   * UX-02 P2, P3: a file already in the build (a source file) added as a File step tile: a new tile that holds the same stored file,
   * in `place` (the end of a session from its menu; where it was dropped from Sources). Nothing is uploaded again.
   */
  const addSourceFileTile = useCallback(
    async function again(fileId: string, place: FilePlace | { into: string }): Promise<BuildNode | null> {
      const source = tree.find((node) => node.id === fileId);
      const payload = (source?.payload ?? {}) as Record<string, unknown>;
      if (!source || typeof payload.media_id !== "string") return null;
      const title = typeof payload.title === "string" && payload.title.trim() ? payload.title : "Untitled file";
      try {
        const id = await ensureBuild();
        const added: { node: BuildNode | null } = { node: null };
        await nodes.run(async () => {
          // UX-02 P3: held over the middle of a step that takes files and let go, it is sent with that step, as a dropped file is.
          if ("into" in place) {
            const node = await addFile(id, nodes.current(), { title, media_id: payload.media_id as string, parentId: place.into });
            motion.expect({ kind: "add", keys: [node.id] });
            nodes.record(node.id, node);
            added.node = node;
            return;
          }
          added.node = await writeFileTile(
            id,
            {
              title,
              media_id: payload.media_id as string,
              size: typeof payload.size === "number" ? payload.size : null,
              mime: typeof payload.mime === "string" ? payload.mime : null,
              preview: Array.isArray(payload.preview) ? (payload.preview as string[]) : undefined,
            },
            place,
          );
        });
        await queryClient.invalidateQueries({ queryKey: composeBuildQueryKey(id) });
        if (added.node && !("into" in place)) select(added.node.id);
        return added.node;
      } catch (cause) {
        // eslint-disable-next-line no-console -- a deliberate log, as before (SV-26)
        console.error("[Sandbox] file not added", cause);
        sayFailed(cause, `Couldn't add ${title}. Try again.`, () => void again(fileId, place));
        return null;
      }
    },
    [tree, ensureBuild, nodes, writeFileTile, queryClient, motion, select],
  );

  /** Files onto one prompt: each is added to the build and then listed as that prompt's input, in order. */
  const attach = useCallback(
    (stepId: string, files: File[]) => {
      // At most 20 on one prompt: the files past that are not uploaded, and the maker is told.
      const find = (list: readonly Step[]): Step | undefined => list.reduce<Step | undefined>((found, step) => found ?? (step.id === stepId ? step : find([...step.children, ...(step.sentWith ?? [])])), undefined);
      const held = find(steps)?.attachments ?? [];
      let waiting = held.filter((attachment) => !attachment.mediaId);
      const filling = files.filter((file) => placeholderFor(waiting, file.name)).length;
      const room = Math.max(0, ATTACHMENTS_MAX - held.length) + filling;
      if (files.length > room) toast.error(ATTACHMENT_COPY.tooMany(ATTACHMENTS_MAX));
      const fill = async (file: File): Promise<boolean> => {
        const placeholder = placeholderFor(waiting, file.name);
        if (!placeholder) return false;
        waiting = waiting.filter((attachment) => attachment.id !== placeholder);
        const decided = fileKindFor(file);
        if ("refused" in decided) {
          toast.error(decided.refused);
          return true;
        }
        if (file.size > MEDIA_MAX_BYTES) {
          toast.error(`${file.name}: ${Math.round(MEDIA_MAX_BYTES / (1024 * 1024))} MB max`);
          return true;
        }
        try {
          const id = await ensureBuild();
          const media = await nodes.run(() => uploadMedia({ buildId: id, file }));
          await prompts.replaceAttachmentMedia(placeholder, { id: media.id, size: file.size, mime: file.type || null });
          afterWrite();
        } catch (cause) {
          sayFailed(cause, `${file.name} not attached`, () => undefined);
        }
        return true;
      };
      return attachFiles(stepId, files.slice(0, room), (file) => addOneFile(file, "attach"), (id, use) => {
        prompts.accept(id, use, steps);
        afterWrite();
      }, fill);
    },
    [addOneFile, prompts, steps, afterWrite, ensureBuild, nodes],
  );

  /**
   * CA-05 P10: the file a trained model was trained on, sent with its result: the ratings or the examples. A file that
   * was there goes; a .csv, .json or .jsonl file keeps the number of rows it holds when they can be counted exactly.
   */
  const onTrainedOn = useCallback(
    async (resultId: string, file: File) => {
      const rows = isTestFileName(file.name) && file.size <= TEST_FILE_MAX_BYTES ? countCases(file.name, await file.text().catch(() => "")) : null;
      const added = await addOneFile(file, "attach", resultId, rows);
      if (!added) return;
      const before = (tree.find((candidate) => candidate.id === resultId)?.children ?? []).filter((child) => child.type === FILE_TYPE && child.id !== added.id);
      for (const old of before) prompts.removeInside(old.id);
    },
    [addOneFile, prompts, tree],
  );

  /** A drop on a step's card: a chat export goes to the intake and nothing is attached. */
  const onDropOnStep = useCallback(
    async (stepId: string, files: File[]) => {
      if ((await Promise.all(files.map(isChatExport))).some(Boolean)) {
        navigate("/compose/start");
        return;
      }
      // A file dropped on a prompt is attached to its message, in the order given.
      if (steps.some((step) => step.id === stepId && step.kind === "prompt")) {
        await attach(stepId, files);
        return;
      }
      // CA-04 P2: a file dropped on a step is sent with it: a tile inside that step.
      // CA-05 P7: on a Check, a .csv, .json or .jsonl file is its test cases, with their number when it can be counted exactly.
      const onCheck = steps.some((step) => step.id === stepId && step.kind === "check");
      for (const file of files) {
        const cases = onCheck && isTestFileName(file.name) && file.size <= TEST_FILE_MAX_BYTES ? countCases(file.name, await file.text().catch(() => "")) : null;
        await addOneFile(file, "attach", stepId, cases);
      }
    },
    [addOneFile, navigate, steps, attach],
  );

  /* ── the session setup (CA-04 P4) ── */

  /** The session a setup goes to: the one given, else the current one, saved first when it is an old build's run. */
  const sessionForSetup = useCallback(
    async (key: string | null): Promise<string | null> => {
      const wanted = key ?? currentSession;
      if (wanted && !isLegacySession(wanted)) return wanted;
      if (wanted) return claim(wanted);
      // A build with no session yet starts one, typed here, for its setup.
      const id = await ensureBuild();
      const made = newSessionKey();
      await setSessionMeta(id, made, { tool: null, date: todayDay() });
      setChosenSession(made);
      return made;
    },
    [currentSession, claim, ensureBuild],
  );

  /** A file stored for the setup, or null when it was refused (the maker has been told). */
  const storeSetupFile = useCallback(async (buildId: string, file: File): Promise<string | null> => {
    const decided = fileKindFor(file);
    if ("refused" in decided) {
      toast.error(decided.refused);
      return null;
    }
    if (file.size > MEDIA_MAX_BYTES) {
      toast.error(`${file.name}: ${Math.round(MEDIA_MAX_BYTES / (1024 * 1024))} MB max`);
      return null;
    }
    return (await uploadMedia({ buildId, file })).id;
  }, []);

  /**
   * Files routed to a session's setup when their names say what they are (`routeSetupFiles`); with `all`, every file
   * goes to the setup, the ones no name places as instructions. Resolves with the files that stay the build's own.
   * An .mcp.json and a .claude/settings.json are read, never stored, and a server's secrets never leave this page.
   */
  const addSetup = useCallback(
    async (files: File[], paths: readonly string[] | undefined, { session = null, all = false }: { session?: string | null; all?: boolean } = {}): Promise<File[]> => {
      const dropped: DroppedFile[] = await Promise.all(
        files.map(async (file, at) => {
          const path = paths?.[at] || file.name;
          return { name: file.name, path, text: needsText(path) ? await file.text().catch(() => "") : undefined };
        }),
      );
      const { drafts, rest } = routeSetupFiles(dropped);
      const plan: SetupDraft[] = all ? [...drafts, ...rest.map((at): SetupDraft => ({ kind: "instructions", file: at }))] : drafts;
      const left = all ? [] : rest.map((at) => files[at]);
      if (plan.length === 0) return left;
      try {
        const id = await ensureBuild();
        const key = await sessionForSetup(session);
        if (!key) return left;
        await nodes.run(async () => {
          for (const draft of plan) {
            if (draft.kind === "server") {
              const node = await addSetupServer(id, nodes.current(), key, draft.server);
              nodes.record(node.id, node);
            } else if (draft.kind === "rule") {
              const node = await addSetupRule(id, nodes.current(), key, draft.rule);
              nodes.record(node.id, node);
            } else if (draft.kind === "workflow") {
              // CA-04 P6: kept as written; its prompt, when read plainly, is the session's prompt.
              const file = files[draft.file];
              const node = await addSetupWorkflow(id, nodes.current(), key, { filename: file.name, source: dropped[draft.file].text ?? "", reading: draft.reading });
              nodes.record(node.id, node);
              if (draft.reading.prompt) {
                const prompt = await addWrittenPrompt({ buildId: id, tree: nodes.current(), text: draft.reading.prompt, session: key });
                nodes.record(prompt.id, prompt);
              }
            } else {
              const file = files[draft.file];
              const media = await storeSetupFile(id, file);
              if (!media) continue;
              const node = await addSetupFile(id, nodes.current(), {
                session: key,
                kind: draft.kind,
                title: file.name,
                path: dropped[draft.file].path,
                media_id: media,
                ...(draft.kind === "skill" ? { skill: { name: draft.name, description: draft.description } } : null),
              });
              nodes.record(node.id, node);
              if (draft.kind === "skill") {
                for (const at of draft.files) {
                  const inner = await storeSetupFile(id, files[at]);
                  if (!inner) continue;
                  const child = await addSetupFile(id, nodes.current(), { session: key, kind: "skill", title: files[at].name, path: dropped[at].path, media_id: inner, parentId: node.id });
                  nodes.record(child.id, child);
                }
              }
            }
          }
        });
        await refreshRecord(id);
      } catch (cause) {
        // eslint-disable-next-line no-console -- a deliberate log, as before (SV-26)
        console.error("[Sandbox] setup not added", cause);
        sayFailed(cause, "Couldn't add the setup item. Try again.");
      }
      return left;
    },
    [ensureBuild, sessionForSetup, nodes, storeSetupFile, refreshRecord],
  );

  /** SV-30 P5: a plugin is added by its install line, never by files. */
  const onAddPlugin = useCallback(
    async function again(session: string, plugin: Parameters<typeof addSetupPlugin>[3]): Promise<void> {
      try {
        const id = await ensureBuild();
        const key = await sessionForSetup(session);
        if (!key) return;
        await nodes.run(async () => {
          const node = await addSetupPlugin(id, nodes.current(), key, plugin);
          nodes.record(node.id, node);
        });
        await refreshRecord(id);
      } catch (cause) {
        // eslint-disable-next-line no-console -- a deliberate log, as before (SV-26)
        console.error("[Sandbox] plugin not added", cause);
        sayFailed(cause, "Couldn't add the plugin. Try again.", () => void again(session, plugin));
      }
    },
    [ensureBuild, sessionForSetup, nodes, refreshRecord],
  );

  /** "Add to setup": the picker's next files go to that session's setup. */
  const setupFor = useRef<string | null>(null);
  const pickForSetup = useCallback((key: string) => {
    pickFor.current = null;
    setupFor.current = key;
    picker.current?.click();
  }, []);

  const onNotShared = useCallback(
    function again(id: string): void {
      void nodes
        .run(async () => {
          const node = tree.find((candidate) => candidate.id === id);
          if (!node) return;
          const { children: _children, ...row } = node;
          nodes.record(id, await setNotShared(row, true));
        })
        .catch((cause) => {
          // eslint-disable-next-line no-console -- a deliberate log, as before (SV-26)
          console.error("[Sandbox] not marked", cause);
          sayFailed(cause, "Couldn't keep the item private. Try again.", () => again(id));
        });
    },
    [nodes, tree],
  );

  /** "Setup 2" on a session's head: the session in Details, scrolled to its Setup. */
  const [focusSetup, setFocusSetup] = useState<{ key: string; at: number } | null>(null);
  const onOpenSetup = useCallback((key: string) => {
    select(key);
    setFocusSetup({ key, at: Date.now() });
  }, [select]);

  /**
   * CA-05 P2: a dropped Claude Code result file (the JSON a script run prints) tells what the session cost, the tokens it
   * used and the tokens read from the cache. It is read, never stored, and goes to the current session. Resolves with
   * the files that are not one.
   */
  const takeResultFiles = useCallback(
    async (files: File[]): Promise<File[]> => {
      const rest: File[] = [];
      for (const file of files) {
        const facts = /\.jsonl?$/i.test(file.name) && file.size <= 2 * 1024 * 1024 ? readResultFile(await file.text().catch(() => "")) : null;
        if (!facts) {
          rest.push(file);
          continue;
        }
        try {
          const key = await sessionForSetup(null);
          if (!key) {
            rest.push(file);
            continue;
          }
          const group = groups.find((candidate) => groupKey(candidate) === key);
          const { cost, tokens, cached } = facts;
          const { cost: _c, currency: _u, tokens: _t, cached: _k, ...kept } = group?.extras ?? {};
          await onSessionExtras(key, { ...kept, ...(cost !== undefined ? { cost, currency: "USD" as const } : null), ...(tokens ? { tokens } : null), ...(cached ? { cached } : null) });
        } catch (cause) {
          // eslint-disable-next-line no-console -- a deliberate log, as before (SV-26)
          console.error("[Sandbox] result file not read", cause);
          rest.push(file);
        }
      }
      return rest;
    },
    [groups, onSessionExtras, sessionForSetup],
  );

  /**
   * A drop sorts its files: a chat export goes to the intake, a setup file to the current session's setup, the rest are files of the
   * build. UX-02 P1: dropped on the List (`onList`), the rest are File tiles: at its place, or the end of the current session.
   */
  const onDropFiles = useCallback(
    async (files: File[], paths?: string[], onList?: { place: FilePlace | null }) => {
      if ((await Promise.all(files.map(isChatExport))).some(Boolean)) {
        navigate("/compose/start");
        return;
      }
      const rest = await addSetup(await takeResultFiles(files), paths);
      if (!onList) {
        for (const file of rest) void addOneFile(file);
        return;
      }
      // One after another, so several files keep their order at the place they were dropped.
      for (const [at, file] of rest.entries()) {
        const added = await addOneFile(file, "add", null, null, true, onList.place ? { ...onList.place, index: onList.place.index + at } : null);
        if (added) select(added.id);
      }
    },
    [addOneFile, addSetup, navigate, takeResultFiles, select],
  );

  /** The picker is an explicit choice of files, so nothing is taken for an export; setup files still go to the setup. */
  const onPicked = useCallback(
    async (files: File[], tile = false) => {
      for (const file of await addSetup(await takeResultFiles(files), undefined)) {
        const added = await addOneFile(file, "add", null, null, tile);
        if (added && tile) select(added.id);
      }
    },
    [addOneFile, addSetup, takeResultFiles, select],
  );

  /* CA-14 P5: what the Add items do, in each session's "+ Add step tile" (UX-02 P7: the one way to add a step tile). */
  const addHandlers: AddMenuProps = {
    onAddFile: pickTile,
    onAddPromptFocus,
    onAddTool: () => setAddToolOpen(true),
    onAddResult,
    onAddAgent: () => setAddAgentOpen(true),
    onAddDecision: () => setAddDecisionOpen(true),
    decisionAvailable,
    onAddSystemPrompt: () => setAddSystemPromptOpen(true),
    onAddDataset: () => (setInsideAdd(null), setAddDatasetOpen(true)),
    onAddRetrieval: () => setAddRetrievalOpen(true),
    retrievalAvailable: Boolean(retrievalType?.is_active),
    onAddRepo: () => (setInsideAdd(null), setAddRepoOpen(true)),
    systemPromptAvailable,
    datasetAvailable,
    repoAvailable,
    onAddManual: (kind) => setAddManualOpen(kind ?? true),
    onAddCode: () => (setInsideAdd(null), setAddCodeWhereOpen(true)),
    onAddCodePrompt: () => {
      setCodePlace({ role: "prompt", stepId: null, stepNumber: null });
      setAddCodeOpen(true);
    },
    insideOf: (session) => insideTargetOf({ steps, groups, tree, outputs: groupOutputsByStep, selectedId, session }),
    onAddInside: (key, target) => {
      // A file a step cannot be sent has one place, so nothing is asked.
      if (key === "workflow" || (key === "file" && !canSendInside(tree, target.id, "file"))) return pickFileInside({ stepId: target.id, role: "made", workflow: key === "workflow" });
      setInsideAdd({ key, stepId: target.id });
      if (key === "dataset") setAddDatasetOpen(true);
      if (key === "repo") setAddRepoOpen(true);
    },
    textAvailable: Boolean(textType?.is_active),
    commandAvailable: Boolean(commandType?.is_active),
    onAddCheck: () => setAddCheckOpen(true),
    checkable: canCheck(steps),
    onAddFromLibrary,
    onWarmLibrary: warmLibrary,
    // SV-27 P7: Add › Deployment. Each kind is ready once its node type is live; Front end is `live_app`, live already.
    deploymentLive,
    // UX-02 P6: the Add menu's groups, from the live registry once it is read (the menu never waits for it: it has a fallback).
    nodeCategories: nodeTypeList.length > 0 ? Object.fromEntries(nodeTypeList.map((type) => [type.key, type.category])) : undefined,
    onAddDeployment: setDeploymentOpen,
    onWarmDeployment: warmDeployment,
  };
  /** Choosing a session for the next tile: at once, and a folded session is opened so the tile lands where it can be seen. */
  const aimAt = (key: string) => {
    setChosenSession(key);
    if (collapsedKeys.has(key)) onToggleCollapsed(key, false);
  };
  /* CA-14 P6: the session list, when it is on and there are two sessions to jump between. */
  const jumpItems = useMemo(() => jumpItemsOf(sourceSessionRows), [sourceSessionRows]);
  const headOf = useCallback((key: string) => document.querySelector<HTMLElement>(`[data-session-key="${key}"] [data-testid="session-head"]`), []);
  const inView = useCurrentSession(
    useMemo(() => jumpItems.map((item) => item.key), [jumpItems]),
    headOf,
    viewOptions.sessionList,
  );
  /**
   * SV-07 P3: a jump tab opens the session's part first when it is closed, then the scroll helper brings the head to 24 below the
   * sticky header, and the session is outlined once.
   */
  const onJump = (key: string) => {
    const part = partsModel?.partOf.get(key);
    if (part && storedWorkstreamsOf(made).some((entry) => entry.key === part && entry.collapsed)) flushSync(() => void onPartFold(part, false).catch(() => undefined));
    const head = headOf(key);
    if (!head) return;
    // Focus first: a keyboard focus asks the roving list to show the head ("nearest"), and the jump's scroll must have the last word.
    head.focus({ preventScroll: true });
    const run = scrollToShow(head, { align: "start", hold: true, offset: headerHeight(phone) + JUMP_GAP });
    void run.finished.then(() => {
      const session = head.closest<HTMLElement>("[data-session-key]");
      if (session) outlineOnce(session);
    });
  };
  const sessionList = viewOptions.sessionList && jumpItems.length >= 2 ? <SessionJump items={jumpItems} current={inView} phone={phone} onJump={onJump} /> : null;
  /* The build's sessions, for the selection bar's Move to… (UX-02 P7: the header's Add, which asked for one, is gone). */
  const addTargets = {
    sessions: sourceSessionRows.map((row) => ({ key: row.key, label: [`Session ${row.number} · ${row.tool}`, row.title].filter(Boolean).join(" · ") })),
  };

  /* ── CA-17 P4: the map of sessions ── */
  const mapSettings = makerMapOf(made, posted);
  const mapModel = useMemo(() => sessionMapFor({ groups, steps, files: mapFiles, making: madeShown }), [groups, steps, mapFiles, madeShown]);
  /** The map's selected session: a session's key held in the page's selection (a link to a session selects it too). */
  const mapSelected = selectedId && mapModel.sessions.some((session) => session.key === selectedId) ? selectedId : null;
  const mapActive = Boolean(mapSettings?.on);
  const changeMap = (next: MapSettings) => edits.onMapSettings(next);
  /** "Open in the build": the List, with the session's head in the middle of the window and outlined. */
  const openInBuild = useCallback(
    (key: string) => {
      setLens("list");
      select(key);
      window.setTimeout(() => {
        const el = partElement(registry, refTo({ kind: "session", id: key }));
        if (el) {
          centre(el);
          flashOutline(el);
        }
      }, 60);
    },
    [registry, select],
  );
  const openTileInBuild = useCallback(
    (tileId: string) => {
      setLens("list");
      select(tileId);
      window.setTimeout(() => {
        const el = partElement(registry, refTo({ kind: "node", id: tileId }));
        if (el) {
          centre(el);
          flashOutline(el);
        }
      }, 60);
    },
    [registry, select],
  );
  /* MV-07: the Sessions view is the Map by moments, as the build page draws it, with the build editor's tools on it. */
  const momentView = useMemo(() => stepsViewOf(tree, madeShown), [tree, madeShown]);
  /* MV-08: each Map edit is one step of the build's history, written in the node queue through MV-01's writers: only the key it
     changes (`map_moments`, `map_boxes`, `map_canvas`). A title is the composer's own title edit. A picture's small copy is
     uploaded to the draft's media (`build-media`, as a cover or a step's picture is) and its path kept on the box. */
  const saveMapEdit = useCallback(
    (edit: MapEdit) => {
      if (!buildId) return;
      if (edit.kind === "title") return edits.onTitle(edit.session, edit.title);
      void buildHistory
        .track(edit.sentence, async () => {
          const change = edit.kind === "picture" ? { kind: "box" as const, sentence: edit.sentence, session: edit.session, patch: { ...edit.patch, picture: (await uploadMedia({ buildId, file: edit.file })).path } } : edit;
          await nodes.run(() => patchMaking(buildId, (making) => mapEditPatch(making, change)).then(() => undefined));
          await queryClient.invalidateQueries({ queryKey: composeBuildQueryKey(buildId) });
        })
        .catch((cause) => sayFailed(cause, edit.kind === "picture" ? MAP_EDIT_COPY.pictureFailed : MAP_EDIT_COPY.saveFailed));
    },
    [buildId, edits, buildHistory, nodes, queryClient],
  );
  /* CN-11: the Map selects what the List and Details do. */
  const mapSelection = useMemo(() => ({ selectedId, select }), [selectedId, select]);
  const mapColumn =
    mapSettings && mapActive ? (
      <SessionMapColumn
        model={mapModel}
        shownLine={mapSettings.onBuildPage ? MAP_COPY.shown : MAP_COPY.notShown}
        editor={momentView ? <MomentMap view={momentView} phone={phone} onRead={select} editing onEdit={saveMapEdit} selection={mapSelection} onGo={showWords} /> : null}
        controls={{
          onBuildPage: mapSettings.onBuildPage,
          onToggleBuildPage: (onBuildPage) => changeMap({ ...mapSettings, onBuildPage }),
          onRemove: () => changeMap({ ...mapSettings, on: false }),
        }}
      />
    ) : (
      <NoMap onCreate={() => changeMap({ on: true, direction: "horizontal", onBuildPage: false })} />
    );
  /* SV-27 P10: Sessions or Architecture. The Map stays open to a build with deployment tiles even under two sessions; the choice
     is stored through the making writer (`making.map.view`) and changes at once. The architecture view is its own chunk. */
  const placed = deploymentTiles.length > 0 || steps.some((step) => step.kind === "retrieval" || step.kind === "decision");
  // AG-08: a team's connections are drawn between its agents' boxes, which only the Architecture view has.
  const teamConnected = !placed && steps.some((step) => step.kind === "team" && teamConnections(teamLinksOf(step.teamWork, step.children.filter((child) => child.kind === "agent").map((agent) => agent.id))).length > 0);
  const architectureColumn =
    mapSettings && (placed || teamConnected) ? (
      <Suspense fallback={mapColumn}>
        <MapViews made={made} teamOnly={!placed} sessions={savedGroups.length} tree={tree} direction={mapSettings.direction} sessionsMap={mapColumn} onView={(view) => changeMap({ ...mapSettings, view })} onOpen={select} />
      </Suspense>
    ) : null;
  // MS-05: the canvas takes the panel's width in the Sessions view; the Architecture view keeps the panel beside it.
  const architectureShown = Boolean(architectureColumn) && mapViewOf(made, placed, savedGroups.length) === "architecture";
  const mapPanel = mapSettings && mapActive && architectureShown ? <SessionMapPanel model={mapModel} selected={mapSelected} onOpenInBuild={openInBuild} onOpenTile={openTileInBuild} /> : null;

  /** The handlers Details had, which its tiles' windows now call (CA-18). */
  const detailsHandlers: DetailsHandlers = {
    onSelect: select,
    onOpenPrompt: openPrompt,
    onRename: prompts.rename,
    onModel: prompts.setModel,
    onAddMade: (stepId, name) => void prompts.addMadeFile(stepId, name),
    onRemoveMade: (fileId) => {
      actions.removeFile(fileId);
      afterWrite();
    },
    onAddUse: (id, use) => {
      prompts.accept(id, use, steps);
      afterWrite();
    },
    onAttach: pickForStep,
    onRemoveUse: (id, use) => {
      prompts.removeUse(id, use);
      afterWrite();
    },
    onDecision: (id, input) => {
      prompts.setDecision(id, input);
      afterWrite();
    },
    onRuntime: (id, patch) => {
      prompts.setRuntime(id, patch);
      afterWrite();
    },
    onReadHelpers: (id, read) => {
      const agent = steps.find((step) => step.id === id);
      if (!agent) return;
      // The agent, its tools and its helpers, as found: only what the code wrote out literally.
      prompts.setRuntime(id, { helpers: read.helpers });
      if (read.model || read.tools.length) {
        const have = (agent.toolRefs ?? []).map((ref) => listFacts.names[ref]).filter(Boolean);
        prompts.setAgent(id, { model: read.model ?? agent.model ?? "", harness: agent.harness ? (toolFor(agent.harness)?.id ?? agent.harness) : "deep-agents", tools: [...new Set([...have, ...read.tools])] });
      }
      afterWrite();
    },
    onRunsWhen: (id, runsWhen) => {
      prompts.setRunsWhen(id, steps, runsWhen);
      afterWrite();
    },
    onRuns: (id, runs) => {
      prompts.setRuns(id, runs);
      // CA-04 P6: a pasted `claude -p "…"` keeps its command as written; its quoted text is the session's prompt.
      const said = runs?.how === "script" && runs.detail ? claudePromptOf(runs.detail) : null;
      if (said) {
        const top = steps.find((step) => step.id === id || step.children.some((child) => child.id === id));
        const group = top ? groups.find((candidate) => candidate.stepNumbers.includes(top.number)) : undefined;
        const key = group && groupKind(group) !== "legacy" ? groupKey(group) : null;
        void prompts.addNow({ text: said, tool: null, model: null, session: key });
      }
      afterWrite();
    },
    onManual: (id, fields) => {
      prompts.setManual(id, fields);
      afterWrite();
    },
    onManualPicture: (id, file) => {
      void prompts.setManualPicture(id, file).then(afterWrite);
    },
    onInstructions: (id, text) => {
      prompts.setInstructions(id, text);
      afterWrite();
    },
    onAgentSetup: (id, setup) => {
      prompts.setAgent(id, setup);
      afterWrite();
    },
    onRemoveInside: (id) => {
      actions.removeTile(id);
      afterWrite();
    },
    /* WD-13 Part 3: "Attach code" on a manual step's window opens Add code aimed at that step. */
    onAttachCode: (manualId) => {
      setCodePlace({ role: "manual", stepId: manualId, stepNumber: steps.find((candidate) => candidate.id === manualId)?.number ?? null });
      setAddCodeOpen(true);
    },
    onAddTeamAgents: (teamId, agents, work) => {
      void prompts.addTeamAgentsOf(teamId, agents, work).then(afterWrite);
    },
    onToggleSessionPrompt: (session, row, on) => {
      if (on) {
        const real = sessions.library.find((candidate) => candidate.id === session.key);
        if (real) prompts.add(real.id, row.ordinal);
      } else if (row.stepId) actions.removeTile(row.stepId);
    },
    onRetrySessionPrompts: (key) => sessions.retryPrompts(key),
    onSessionTool: (sessionId, tool) => void sessions.setTool(sessionId, tool),
    onSessionMeta: (key, change) => void onSessionMeta(key, change),
    onSessionGoal: (key, goal) => void onSessionGoal(key, goal),
    onSessionExtras: (key, extras) => void onSessionExtras(key, extras),
    onExtras: (id, patch) => {
      prompts.setExtras(id, patch);
      afterWrite();
    },
    onCheckRuns: prompts.setCheckRuns,
    onCheckCases: prompts.setCheckCases,
    onCheckText: prompts.setCheckText,
    onTried: prompts.setTried,
    onCommandNote: (id, note) => void prompts.setNote(id, note),
    onCodeSource: (id, patch) => void prompts.setCodeSource(id, patch, versionAfter(id)).then(saidVersion),
    onModelRun: prompts.setModelRun,
    onTrainedOn: (id, file) => void onTrainedOn(id, file),
    onAgentNotes: prompts.setAgentNotes,
    onAgentVersion: onKeepVersion,
    onSessionTogether: (key, keys) => void onSessionTogether(key, keys),
    onDownload: (id) => void download(id),
    onFields: prompts.setFields,
    onAddPicture: (id, file) => void addPicture(id, file),
    onUseAsCover: (mediaId) => void setAsCover(mediaId),
    onAddToSetup: pickForSetup,
    onAddPlugin: (key, plugin) => void onAddPlugin(key, plugin),
    onToolConnection: prompts.setConnection,
    onNotShared: onNotShared,
  };

  /* CA-20 P5: what a change was made to, in the screen's words ("Prompt 3", "Session 2"). */
  const whatIs = (id: unknown): string => {
    if (typeof id !== "string") return "the build";
    const isSession = sourceSessionRows.some((row) => row.key === id) || id.startsWith("typed-");
    const named = nameOfTarget(refTo({ kind: isSession ? "session" : "node", id }));
    return named && named !== NOTICE_COPY.noName ? named : "the build";
  };
  /** The tiles' and sessions' handlers, each one a step named after what it changed. Opening, picking and the removals (steps of their own) are left as they are. */
  const detailsStepped = Object.fromEntries(
    Object.entries(detailsHandlers).map(([name, fn]) => [name, typeof fn === "function" && !HANDLERS_THAT_CHANGE_NOTHING.has(name) && !HANDLERS_THAT_REMOVE.has(name) ? (...args: unknown[]) => track(handlerSentence(name, whatIs(args[0])), async () => (fn as (...a: unknown[]) => unknown)(...args)) : fn]),
  ) as unknown as DetailsHandlers;
  /** TR-10 Part 2b: a piece to another place among the pieces of its step, as one step to undo, said with its new number. */
  const movePiece = (id: string, to: number): Promise<unknown> | void => {
    const row = pieceRowOf(steps, groupOutputsByStep, id);
    if (!row || to === row.at || to < 0 || to >= row.ids.length) return;
    const was = numbersNow.get(id) ?? "";
    const now = numbersNow.get(row.ids[to]) ?? "";
    const ids = movedTo(row.ids, id, to);
    const write = async () => (row.home === "nested" ? prompts.nest(id, row.stepId, row.before + to) : row.home === "attached" ? prompts.orderAttachments(row.stepId, ids) : prompts.orderPieces(row.stepId, ids));
    return track(movedStep(was || whatIs(id), to < row.at ? -1 : 1), write).then(() => setSessionSaid(PIECE_ORDER_COPY.said(was, now)));
  };
  /* CA-21 P1: one place that moves a tile, a session or a part by one place. Never a silent refusal: it goes to the next session or part. */
  const moveOne = (id: string, by: -1 | 1): Promise<unknown> | void => {
    const place = pieceRowOf(steps, groupOutputsByStep, id);
    if (place) return canMovePiece(place, by) ? movePiece(id, place.at + by) : undefined;
    const result = moveBy(moveModel, id, by);
    const write = result ? writeOf(moveModel, result.model, id) : null;
    if (!result || !write) return;
    if (write.kind === "session") return edits.onMove(id, by);
    if (write.kind === "part") return edits.onPartMove(id, by);
    const names: MoveNames = {
      tile: whatIs,
      session: (key) => `Session ${groups.find((entry) => groupKey(entry) === key)?.number ?? ""}`.trim(),
      part: (key) => partsModel?.titles.get(key) ?? "that part",
    };
    const sentence = movedStep(whatIs(id), by);
    const said = movedLine(result.move, names);
    if (write.kind === "tile" && write.session) return edits.onMoveTile(id, write.session, { order: write.atEnd, sentence, said, failed: "Couldn't move the step. Try again." });
    if (write.kind === "nested" && write.parent !== undefined && write.index !== undefined) {
      const parent = write.parent;
      const index = write.index;
      return track(sentence, async () => prompts.nest(id, parent, index)).then((done) => (setSessionSaid(said), done));
    }
    return track(sentence, async () => prompts.move(id, by)).then(() => setSessionSaid(said));
  };
  const subagentHome = subagentIn ? windowOrder(steps).find((step) => step.id === subagentIn.id) : undefined;
  const subagentStep = subagentHome ? { id: subagentHome.id, number: subagentHome.number, tool: effectiveSettings({ steps, groups }, subagentHome.id)?.tool ?? null, route: routeOf(subagentHome, { steps, groups, names: listFacts.names }) } : null;
  const stepOf = {
    // F16: a prompt added from the composer says "Prompt added" with Undo (the history's notice, six seconds).
    prompt: (input: Parameters<typeof onAddPrompt>[0]) => track(ADDED.prompt, () => onAddPrompt(input), { notice: COMPOSER_ADDED_COPY.prompt }),
    agent: asStep(ADDED.agent, onAddAgentOrTeam),
    team: asStep(ADDED.agent, onAddTeam),
    decision: asStep(ADDED.decision, onAddDecision),
    manual: asStep(ADDED.manual, onAddManual),
    approval: asStep(ADDED.approval, onAddManual),
    code: asStep(ADDED.code, onAddCode),
    check: asStep(ADDED.check, onAddCheck),
    result: asStep(ADDED.result, onAddResultInput),
    tool: asStep(ADDED.tool, onAddTool),
    sourceTile: (what: string) => asStep(what, onAddSourceTile),
    /* TR-10: a dataset or a repository added inside a step: made, then put in it, as one step to undo. One its answers make a session's setup stays the session's (SW-05). */
    sourceInside: (what: string, stepId: string) =>
      asStep(what, (add: (session: string | null) => Promise<string | null>) =>
        onAddSourceTile(async (session) => {
          const id = await add(session);
          if (id && nestRefusal(nodes.current(), id, stepId) === null) await prompts.nest(id, stepId, Number.POSITIVE_INFINITY);
          return id;
        }),
      ),
    text: asStep(ADDED.text, (stepId: string, input: TextInput) => onAddMade(() => prompts.addText(stepId, input))),
    command: asStep(ADDED.command, onAddCommand),
    fileInside: (files: File[], { stepId, role, workflow }: { stepId: string; role: "sent" | "made"; workflow: boolean }) =>
      track(workflow ? ADDED.workflow : ADDED.file, async () => {
        if (role === "sent") return onDropOnStep(stepId, files);
        for (const file of files) await onAddMade(async () => (await addOneFile(file, "add", null, null, false, null, { stepId, workflow }))?.id ?? null);
      }),
    agentPrompt: asStep(ADDED.promptToAgent, onAddAgentPrompt),
    agentTo: asStep(ADDED.agentToTeam, onAddAgentTo),
    subagent: asStep(ADDED.subagent, prompts.addSubagentTo),
    nest: asStep((id: string) => `Moved ${whatIs(id)}`, onNest),
    /* SW-04a: a file the reader could not place, sent with a step (one move and the flag cleared, one Undo) or left as its own. */
    sendUnplaced: (fileId: string, promptId: string, number: string) =>
      track(`Sent ${whatIs(fileId)} with Step ${number}`, async () => {
        if (await prompts.nest(fileId, promptId, Number.POSITIVE_INFINITY)) await prompts.settleFile(fileId);
        afterWrite();
      }),
    leaveUnplaced: (fileId: string) =>
      track(`Left ${whatIs(fileId)} as its own step`, async () => {
        await prompts.keepOwnStep(fileId);
        afterWrite();
      }),
    /* TR-09 Part 3: a piece whose producing step was not recorded, moved into the step it came from. */
    placeInStep: (id: string, stepId: string, number: string) =>
      track(`Moved ${whatIs(id)} into Step ${number}`, async () => {
        await prompts.placeInStep(id, stepId);
        afterWrite();
      }),
    /* SW-05a Part 1: a choice from the drop menu, one edit with one Undo (`writeDropChoice`). */
    dropChoice: (drop: DropChoiceWrite) =>
      track(drop.sentence, async () => {
        await writeDropChoice(drop, tree, { nest: prompts.nest, makeSetup: prompts.makeSetup });
        afterWrite();
      }),
    move: (id: string, direction: -1 | 1) => moveOne(id, direction),
    session: (importId: string, workstream?: string) => track(`Added Session ${nextSessionNumber()}`, async () => onAddSession(importId, workstream), { notice: true }),
    startSession: asStep(ADDED.session, onStartSession),
    picked: asStep(ADDED.file, onPicked),
    dropped: asStep(ADDED.file, onDropFiles),
    sourceFile: asStep(ADDED.file, addSourceFileTile),
    attach: asStep((id: string) => `Attached a file to ${whatIs(id)}`, attach),
    dropOnStep: asStep((id: string) => `Attached a file to ${whatIs(id)}`, onDropOnStep),
    setup: asStep("Added setup files", addSetup),
  };
  /** TR-10: the step a piece is being added inside, and the harness its command ran in. */
  const insideHome = insideAdd ? steps.find((step) => step.id === insideAdd.stepId) : undefined;
  const insideHarness = insideHome ? (effectiveSettings({ steps, groups }, insideHome.id)?.tool ?? groupOfStep(groups, insideHome)?.tool ?? null) : null;
  /** AG-03: the session a new agent goes into: its approvals are followed, and a file that names no model ran on its. */
  const agentGroup = addAgentOpen && currentSession ? groups.find((group) => groupKey(group) === currentSession) : undefined;
  const agentSession = agentGroup && !agentGroup.implicit ? { number: agentGroup.number, mode: agentGroup.extras?.approval_mode ?? null, harness: agentGroup.tool, model: agentGroup.model } : null;
  /** AG-02: what Add an agent knows of the build, worked out only while it is open: the agents a change can be of, the steps work can go inside, and where each is saved. */
  const agentPaths: AgentPathsData | undefined = addAgentOpen
    ? {
        agents: windowOrder(steps)
          .filter((step) => step.kind === "agent" && !step.subagent)
          .map((step) => ({
            id: step.id,
            label: `${step.number} · ${stepTitle(step)}`,
            current: () => {
              const found = viewOf(step.id);
              return found?.kind === "agent" ? agentCurrent(found) : null;
            },
          })),
        steps: windowOrder(steps)
          .filter((step) => step.number)
          .map((step) => ({
            id: step.id,
            label: `${stepLabel(step.number)} · ${stepTitle(step)}`,
            holds: takesSubagent(tree, step.id),
            tool: effectiveSettings({ steps, groups }, step.id)?.tool ?? null,
            route: routeOf(step, { steps, groups, names: listFacts.names }),
          })),
        sessions: teammateSessions(groups),
        // AG-03: an AGENTS.md is no agent; it goes in as the file it is.
        onAddFile: (file) => void asStep(ADDED.file, () => addOneFile(file, "add", null, null, true))().then((node) => {
          if (!node) return;
          select(node.id);
          afterWrite();
        }),
        onChangeAgent: (id, input, changedIn, run) => {
          const found = viewOf(id);
          if (found?.kind !== "agent") return;
          const writes = agentChangeWrites(found, input, changedIn, detailsStepped, run?.filled);
          select(id);
          const words = run?.words;
          if (writes.length === 0 && !words) return;
          void track(`Saved ${editTitle(found)}`, async () => {
            for (const write of writes) write();
            if (words) await prompts.addNote(id, words);
          });
        },
        onAddInside: (stepId, input) =>
          void stepOf.subagent(stepId, input).then((id) => {
            if (!id) return;
            select(id);
            afterWrite();
          }),
      }
    : undefined;

  /* UX-02 P3: a row of Sources dropped on the List. A file is written through P1's path (or inside the step it was let go over); a
     session through the + path, then put where it was dropped by the same move a dragged session makes, in the same step, so one
     Undo takes it out as the + add's does. Resolves whether it was written. */
  const onAddFromSources = async (add: IncomingAdd): Promise<boolean> => {
    if (add.kind === "add-file") return Boolean(await stepOf.sourceFile(add.fileId, { session: add.session, index: add.index }));
    if (add.kind === "attach-file") return Boolean(await asStep((id: string) => `Attached a file to ${whatIs(id)}`, (into: string) => addSourceFileTile(add.fileId, { into }))(add.into));
    const part = add.part || undefined;
    return track(
      `Added Session ${nextSessionNumber(part)}`,
      async () => {
        const ok = await onAddSession(add.libraryId, part);
        if (ok && add.before) {
          await sessionDrawn(add.libraryId);
          await edits.onDrop(add.libraryId, add.before);
        }
        return ok;
      },
      { notice: true },
    );
  };

  /* UX-01 P1: the two links on an unsent prompt in the Publish checklist (see unsentAction.ts, loaded when one is pressed). */
  const onUnsentAction = useCallback(
    async (key: string, action: "add" | "discard") => {
      const row = sourceSessionRows.find((entry) => entry.key === key);
      const { runUnsentAction } = await import("./unsentAction");
      await runUnsentAction({
        unsent,
        key,
        action,
        tool: row && row.tool !== NO_APP ? row.tool : null,
        track,
        addToAgent: stepOf.agentPrompt,
        sessionFor: async (box) => {
          if (box === FIRST_SESSION_KEY) {
            if (!buildId) await ensureBuild();
            return firstSession.current;
          }
          return isLegacySession(box) ? claim(box) : box;
        },
        write: (input) => prompts.addNow(input),
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [unsent, sourceSessionRows, track, buildId, ensureBuild, firstSession, claim, prompts],
  );

  /* CA-27 P1: Find in build: what it reads is what the List is drawn from. */
  const findTargets = useMemo(() => findTargetsOf({ steps, dividers: dividerRows, emptySessions, outputs: groupOutputsByStep, parts: partsModel ? { parts: partsModel.list } : undefined }), [steps, dividerRows, emptySessions, partsModel, groupOutputsByStep]);
  const isFolded = useCallback((key: string) => collapsedKeys.has(key) || Boolean(partsModel?.list.find((part) => part.view.key === key)?.view.collapsed), [collapsedKeys, partsModel]);
  /* Prompt 23: a phone finds too, from More (its List is always the list). */
  const find = useBuildFind({ targets: findTargets, isFolded, enabled: phone || lens === "list" });

  /* CA-20 P8: the build page's keys. */
  useBuildShortcuts({
    phone,
    history: buildHistory,
    actions,
    selection,
    selectedId,
    tiles: drawn.sessions.flatMap((session) => session.tiles),
    onSelect: select,
    onMove: stepOf.move,
    openHelp: actions.shortcuts.open,
    openFind: find.show,
  });

  /* SW-02 P3: "Sent together" puts the chosen tiles inside the one prompt among them, in one move the history can undo. */
  const sessionOfStep = (step: Step): string | null => {
    const group = groupOfStep(groups, step);
    return group ? groupKey(group) : null;
  };
  const sentTogetherFor = (ids: readonly string[]): (() => void) | null => {
    const plan = sentTogetherOf(steps, ids, sessionOfStep, canNest);
    if (!plan) return null;
    const number = steps.find((step) => step.id === plan.head)?.number ?? "";
    return () =>
      void track(STEP_GROUP_COPY.nowSentWith(number), async () => {
        for (const id of plan.others) if (!(await prompts.nest(id, plan.head, Number.MAX_SAFE_INTEGER))) return;
        selection.clear();
        select(plan.head);
        afterWrite();
      }, { notice: true });
  };
  /* SW-02 P3: "Send separately" in a step's menu: each tile sent with it becomes a step of its own again, in the same order, right after it. */
  const sendSeparately = (id: string) => {
    const step = steps.find((entry) => entry.id === id);
    if (!step?.sentWith?.length) return;
    const after = steps.indexOf(step) + 1;
    const tiles = step.sentWith.map((tile) => tile.id);
    void track(STEP_GROUP_COPY.nowSeparate, async () => {
      for (const [at, tile] of tiles.entries()) if (!(await prompts.nest(tile, null, after + at))) return;
      afterWrite();
    }, { notice: true });
  };

  /* CA-22 P6: the selection bar is held while it falls away (on Esc or Clear selection), with the words it last had. */
  const barProps: SelectionBarProps | null =
    selection.size >= 2
      ? {
          phone,
          count: selection.size,
          holds: { tiles: selection.tiles.size, sessions: selection.sessions.size },
          moveTo: { sessions: addTargets.sessions, parts: (addToParts ?? []).map((part) => ({ key: part.key, label: part.title })) },
          onMoveToSession: (key) => void edits.onMoveTiles([...selection.tiles], key),
          onMoveToPart: (key) => void edits.onMoveSessionsToPart([...selection.sessions], key),
          onDuplicate: selection.tiles.size > 0 ? () => actions.duplicate([...selection.tiles]) : undefined,
          onSentTogether: sentTogetherFor([...selection.tiles]) ?? undefined,
          onGroup: bridge.available() && selection.tiles.size >= 2 ? () => actions.group([...selection.tiles]) : undefined,
          onUngroup: bridge.available() && [...selection.tiles].some((id) => actions.grouped(id)) ? () => actions.ungroup([...selection.tiles].filter((id) => actions.grouped(id))) : undefined,
          onRemove: () => actions.removeSelection(selection.items),
          onClear: selection.clear,
        }
      : null;
  const heldBar = useHeld(barProps, BASE);

  /* Prompt 23: what only the phone editor needs. Built on a phone and nowhere else. */
  const [addRequest, setAddRequest] = useState(0);
  const phoneExtras = useMemo<PhoneEditorExtras | undefined>(() => {
    if (!phone) return undefined;
    const all = flatten(steps);
    const byId = new Map(all.map((step) => [step.id, step]));
    const chosen = selectedId ? byId.get(selectedId) : undefined;
    return {
      onOpenStep: (id: string) => {
        const group = groups.find((entry) => entry.stepNumbers.includes(byId.get(id)?.number ?? ""));
        const key = group ? groupKey(group) : null;
        if (key && collapsedKeys.has(key)) onToggleCollapsed(key, false);
        select(id);
      },
      numberOf: (id: string) => byId.get(id)?.number ?? null,
      stepOf: (id: string) => {
        const step = byId.get(id);
        return step ? { kind: step.kind, title: stepTitle(step) } : null;
      },
      map: {
        sessions: drawn.sessions.flatMap((session, at) => {
          const group = session.key ? groups.find((entry) => groupKey(entry) === session.key) : undefined;
          const tiles = session.tiles.flatMap((id) => {
            const step = byId.get(id);
            return step ? [{ id, number: step.number, kind: step.kind, title: stepTitle(step) }] : [];
          });
          return tiles.length > 0 ? [{ key: session.key ?? `loose-${at}`, number: group?.number ?? 0, steps: tiles }] : [];
        }),
      },
      sources: {
        sessions: sourceSessionRows.map((row) => ({ key: row.key, number: row.number, line: [row.title, row.detail.split(" · ").at(-1)].filter(Boolean).join(" / "), colour: normaliseHex(groups.find((entry) => groupKey(entry) === row.key)?.colour) })),
        files: sourceFileRows.map((file) => ({ id: file.id, name: file.name, note: file.note })),
        onAddTo: (key: string) => {
          aimAt(key);
          setAddRequest((n) => n + 1);
        },
        onPick: pick,
        importHref: "/import",
      },
      moveTo: addTargets.sessions,
      onMoveTiles: (ids: readonly string[], key: string) => void edits.onMoveTiles([...ids], key),
      canGroup: bridge.available(),
      sentTogether: sentTogetherFor,
      onColours: () => referenceActions.setColoursOpen(true),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the handlers are the page's own, read as they stand
  }, [phone, steps, groups, drawn, selectedId, collapsedKeys, sourceSessionRows, sourceFileRows, bridge]);

  /* Prompt 23: a phone arrives with one session open, the one holding the chosen step (the first when none is), so a long build
     starts as a short list of sessions. Only what is shown: nothing is written. */
  const foldedOnArrival = useRef(false);
  useEffect(() => {
    if (!phone || foldedOnArrival.current || !build || drawn.sessions.length === 0) return;
    foldedOnArrival.current = true;
    const keys = foldOnArrival(drawn.sessions, selectedId);
    if (keys.length > 0) setCollapseOverride((previous) => ({ ...Object.fromEntries(keys.map((key) => [key, true])), ...previous }));
  }, [phone, drawn, selectedId, build]);

  /* The Add a session row's props, shared by the List's row and the empty build's "Import from connected chats". */
  const addSessionProps = {
    library: libraryRows,
    hasMore: sessions.libraryHasMore,
    loadingMore: sessions.libraryLoadingMore,
    onMore: sessions.libraryMore,
    adding: adding.size > 0 || startingSession,
    onAdd: (importId: string, part?: string) => void stepOf.session(importId, part),
    onStartNew: (part?: string) => void stepOf.startSession(part),
    parts: addToParts,
  };
  /* CA-24 P2: no sessions and no tiles (a new post's default Session 1 doesn't count): "Add your first session" stands in place
     of the list. Add › Prompt chooses to write one, so it brings the first session's prompt box back. */
  const stillEmpty = steps.length === 0 && shown.length === 0 && emptySessions.every((row) => row.key === FIRST_SESSION_KEY) && promptSession === null && !pendingAdd && !arriving && !ringed;
  /* Once the maker has started the build, the panel does not come back in between (a tile that is written but not read yet is not an empty build). */
  const leftEmpty = useRef(false);
  if (!stillEmpty) leftEmpty.current = true;
  const emptyBuildShown = stillEmpty && !leftEmpty.current;
  /* CA-24 P3: what each panel's own queries say. Retry reads that panel's queries again and no others. Sources and the post draw their own
     failure (their read is theirs); the build's sessions and Details' prompts are read here. The map reads nothing. */
  const detailsFailed = view?.kind === "session" && view.status === "error" ? view.key : null;
  const panels: Partial<Record<PanelName, PanelState>> = {
    Build: { failed: sessions.buildFailed, error: sessions.buildError, onRetry: sessions.retryBuild },
    Details: { failed: detailsFailed !== null, onRetry: () => (detailsFailed ? sessions.retryPrompts(detailsFailed) : undefined) },
  };
  const emptyBuildProps = emptyBuildShown
    ? { phone, fine, available: libraryRows.filter((row) => !row.inThisDraft).length, addSession: addSessionProps, onDropFiles: (files: File[], paths?: string[]) => void stepOf.dropped(files, paths), onPick: pick }
    : null;

  return (
    <BuildLinksProvider making={makingDrawn} build={linkBuild} edits={linkEdits}>
    <BoxTitleSinkContext.Provider value={titleSink}>
    <UnsentContext.Provider value={unsent}>
    <MotionChannelContext.Provider value={motion}>
    <BuildHistoryContext.Provider value={buildHistory}>
      <ReferenceBridgeContext.Provider value={bridge}>
        <BuildActionsContext.Provider value={actions}>
          <BuildSelectionContext.Provider value={selection}>
    <>
      <SeoHead title="Compose" description="Write your build." path="/compose" noIndex />
      <input
        ref={picker}
        type="file"
        multiple
        hidden
        data-testid="sources-file"
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          event.target.value = "";
          const stepId = pickFor.current;
          const setupKey = setupFor.current;
          const inside = pickInside.current;
          pickFor.current = null;
          setupFor.current = null;
          pickInside.current = null;
          if (files.length === 0) return;
          if (inside) void stepOf.fileInside(files, inside);
          else if (setupKey) void stepOf.setup(files, undefined, { session: setupKey, all: true });
          else if (stepId) void stepOf.attach(stepId, files);
          else {
            const tile = tileNext.current;
            tileNext.current = false;
            void stepOf.picked(files, tile);
          }
        }}
      />
      <RemovedKeysProvider buildId={buildId}>
      <BuildConnectionsProvider value={connections}>
      <HelpRequestsProvider requests={helpRequests.data} onShare={shareUpdated}>
      <PartRegistryProvider registry={registry}>
      <GroupLabelsProvider making={makingDrawn} onOpen={referenceActions.openGroup}>
      <DetailsReferencesProvider value={detailsRefs}>
      <CopyChangesProvider tree={nodes.tree} buildId={buildId} parentBuildId={build?.parent_build_id ?? null}>
      {/* UX-02 P3: one drag context round Sources and the List, so a row of Sources can be dropped on the build. */}
      <ComposeDnd phone={phone}>
      <SandboxView
        {...viewProps}
        addMenu={phone ? <AddMenu phone variant="round" openRequest={addRequest} {...addHandlers} /> : <AddMenu phone={false} variant="title" {...addHandlers} />}
        noticeRoom={buildHistory.notice ? NOTICE_ROOM : undefined}
        classification={classification}
        summaryWrittenBy={composed?.descriptionWritten ? { tool: composed.composedBy } : null}
        saveProblem={compose.saveFailure}
        loadError={compose.loadError ?? undefined}
        save={mergeSave(viewProps.save, thread.save, writesFailed ? "error" : "idle", offline ? "offline" : "idle", sessionEnded ? "paused" : "idle")}
        pendingWrites={pending}
        strips={stripsOf(proposals.length > 0 && !detailsBeside ? <ProposalStrip proposal={proposals[0]} onShow={() => setProposalOpen(true)} /> : null)}
        lastSavedAt={latestOf(viewProps.lastSavedAt, thread.lastSavedAt)}
        onRetrySave={onRetrySave}
        onPublish={onPublish}
        onUnpublish={unpublish}
        publishedAt={build?.published_at}
        publish={{ checklist, pictures: attachedPictures, prepare: preparePublish, confirm: confirmInput, onShowApps: showApps, onUnsent: onUnsentAction, onRemoveSession: (key) => void edits.onRemoveSessions([key], "keep") }}
        post={
          <PostTab
            thread={thread}
            phone={phone}
            draft={{ build, title: viewProps.title, maker }}
            references={{
              groups: postRefGroups,
              lookup: allTargets,
              onGo: links.goTo,
              onMentions: links.onMentions,
              history: references.history,
              onEditor: references.setEditor,
              nameOf: nameOfTarget,
              selecting: referenceActions.selecting,
              onSelectingDone: () => referenceActions.setSelecting(null),
            }}
          />
        }
        threadNote={thread.hold}
        find={find}
        viewOptions={{ sessionList: viewOptions.sessionList, sessionCount: jumpItems.length, onChange: setViewOptions, labels: partsModel ? { value: partsModel.labels, onChange: edits.onLabels } : undefined, onColours: () => referenceActions.setColoursOpen(true), fold: foldAll }}
        sessionList={sessionList}
        selectionBar={heldBar.value && !phone ? <SelectionBar {...heldBar.value} leaving={heldBar.leaving} /> : null}
        phoneExtras={phoneExtras}
        summary={steps.length > 1 ? buildSummary(steps) || undefined : undefined}
        map={architectureColumn ?? mapColumn}
        mapPanel={mapPanel}
        selectedKey={selectedId}
        onEditSelected={selectedId ? () => openTile(selectedId) : undefined}
        renderDetails={(plan) => (
          <DetailsPanel phone={phone} view={view} comments={pieceComments} inBuild={inBuild} focusMakes={focusMakes} focusSetup={focusSetup} colour={detailsColour} build={buildFacts} onEdit={selectedId ? () => openTile(selectedId) : undefined} {...detailsStepped} empty={proposalPanel(false) ?? composedPanel} writtenBy={writtenBy} fromOutput={fromOutput} onAddReviewer={addReviewer} onAnswer={answerOutput} plan={plan} />
        )}
        selection={
          <DetailsPanel phone={phone} view={view} comments={pieceComments} inBuild={inBuild} focusMakes={focusMakes} focusSetup={focusSetup} colour={detailsColour} build={buildFacts} onEdit={selectedId ? () => openTile(selectedId) : undefined} {...detailsStepped} empty={proposalPanel(false) ?? composedPanel} writtenBy={writtenBy} fromOutput={fromOutput} onAddReviewer={addReviewer} onAnswer={answerOutput} />
        }
        panels={panels}
        emptyBuild={emptyBuildProps}
        list={
          <>
          <BuildList
            rebuildMarks={rebuild.nodes ?? undefined}
            added={addedSteps}
            onDropPiece={(id, to) => void movePiece(id, to)}
            phone={phone}
            steps={steps}
            costGroups={groups}
            groups={groups}
            dividers={dividerRows}
            emptySessions={emptySessions}
            onPickApp={(key, tool) => void onPickApp(key, tool)}
            names={listFacts.names}
            suggestions={suggestions}
            intoResult={listFacts.intoResult}
            results={listFacts.results}
            selectedId={selectedId}
            onSelect={selection.selectTile}
            onOpenPrompt={openPrompt}
            onEditTile={openTile}
            onOpenBox={openBox}
            onRename={prompts.rename}
            onMove={stepOf.move}
            onRemove={actions.removeTile}
            onAddAgentPrompt={stepOf.agentPrompt}
            onAddAgentTo={(teamId) => void stepOf.agentTo(teamId)}
            onEditTogether={editTogether}
            onAddFromLibrary={onAddFromLibraryTo}
            onAttach={pickForStep}
            onNameMade={onNameMade}
            madeNames={madeByStep}
            outputs={groupOutputsByStep}
            built={builtBySessionKey}
            setupEntries={setupEntriesByKey}
            unsent={unsentByKey}
            onOpenSetupItem={(_key, entry) => (entry.repo ? openTile(entry.id) : setSetupOpen(entry.id))}
            onSendSeparately={sendSeparately}
            onAddSubagent={(id) => setSubagentIn({ id, from: "list" })}
            onDropOnStep={(id, files) => void stepOf.dropOnStep(id, files)}
            onDropFiles={(files, paths, place) => void stepOf.dropped(files, paths, { place })}
            onAddFromSources={onAddFromSources}
            onNest={stepOf.nest}
            onDropChoice={stepOf.dropChoice}
            setupChoiceOf={setupChoiceById}
            onSendUnplaced={(fileId, promptId, number) => void stepOf.sendUnplaced(fileId, promptId, number)}
            onLeaveUnplaced={(fileId) => void stepOf.leaveUnplaced(fileId)}
            makerUnknown={makerUnknownByKey}
            onPlaceInStep={(id, stepId, number) => void stepOf.placeInStep(id, stepId, number)}
            onSetupPrompt={onSetupPrompt}
            canNest={canNest}
            onMoveToSession={edits.onMoveTile}
            onKeepSentWith={(suggestion) => {
              prompts.keepSentWith(suggestion);
              afterWrite();
            }}
            onIgnoreSentWith={prompts.ignoreSentWith}
            onOpenSetup={onOpenSetup}
            mentioned={links.mentioned}
            onBackToPost={links.backToMention}
            onGoTo={(to) => links.goTo(to, null)}
            reveal={links.reveal}
            onColour={onColour}
            fine={fine}
            onAccept={(suggestion) => prompts.accept(suggestion.stepId, suggestion.use, steps)}
            onDismiss={(suggestion) => prompts.dismiss(suggestion.stepId, suggestionKey(suggestion.use))}
            onAddPrompt={stepOf.prompt}
            addToSession={(key) => <AddMenu phone={phone} fixedSession={key} targets={{ onSession: aimAt }} {...addHandlers} />}
            sessionOps={{ onTitle: edits.onTitle, onMove: edits.onMove, onRemove: (key) => actions.askRemoveSessions([key]), onMergeUp: edits.onMergeUp, onMoveToPart: partsModel ? edits.onMoveToPart : undefined, onWithAbove: partsModel ? edits.onWithAbove : undefined, onRetryImport: (key) => void onRetryImport(key) }}
            onDropSession={edits.onDrop}
            parts={
              partsModel
                ? {
                    parts: partsModel.list,
                    withAbove: partsModel.withAbove,
                    onToggle: (key, closed) => void onPartFold(key, closed),
                    onColour: (key, anchor, what, colour) => onColour(refTo({ kind: "workstream", id: key }), anchor, what, colour),
                    ops: { onName: edits.onPartName, onMove: edits.onPartMove, onRemove: edits.onPartRemove, onStartsAfter: edits.onPartStartsAfter },
                  }
                : undefined
            }
            onDropOnWorkstream={partsModel ? edits.onDropOnPart : undefined}
            onDropWorkstream={partsModel ? edits.onDropPart : undefined}
            onAddPart={buildId ? () => void edits.onAddPart() : undefined}
            addingPart={shownParts !== null}
            onSplitHere={edits.onSplitHere}
            promptIn={promptSession}
            said={sessionSaid}
                onAddAsAgent={onAddAsAgent}
            onKeepAsCode={onKeepAsCode}
            inBuild={inBuild}
            addPromptRef={addPromptField}
            addPromptFlash={addPromptFlash}
            pendingAdd={pendingAdd}
            ringedId={ringed?.id ?? inserted?.id ?? null}
            addSession={addSessionProps}
            collapsed={collapsedKeys}
            onToggleCollapsed={onToggleCollapsed}
            find={find.open ? { view: find.view, forced: find.forced, release: find.release } : undefined}
            ringedSession={ringedSession}
            arriving={arriving}
            onArrived={(key, status) => {
              setArriving((current) => (current && current.key === key ? null : current));
              if (status === "written" && arriving && arriving.key === key) {
                /* SW-06b: the number it was given once written, not the one guessed when it was asked for. A click made before every
                   session had loaded guessed from fewer of them, and the page said "Added Session 2" over a session drawn as Session 1. */
                const number = shownGroups(groups).find((group) => groupKey(group) === key)?.number ?? arriving.head.number;
                setSessionSaid(arriving.count > 0 ? `Added Session ${number} with ${arriving.count} ${arriving.count === 1 ? "prompt" : "prompts"}.` : `Added Session ${number}.`);
              }
              if (status === "failed") setSessionSaid(arriving?.kind === "empty" ? "Couldn't make the session. Try again." : "Couldn't add the session. Try again.");
            }}
          />
              {/* SV-27 P7: the Deployment section, after the last part; unnumbered. Its own chunk, fetched only for a build with deployment tiles. */}
              {deploymentTiles.length > 0 ? (
              <Suspense fallback={null}>
              <DeploymentSection
                tiles={deploymentTiles}
                steps={steps}
                sessionNumber={(key) => savedGroups.find((group) => groupKey(group) === key)?.number ?? null}
                selectedId={selectedId}
                phone={phone}
                onOpen={(id) => select(id)}
              />
              </Suspense>
              ) : null}
          {/* SW-11a, CS-09: the steps this rebuild no longer has have no tile; one line names them. */}
          {rebuild.removed.length > 0 ? (
            <p data-testid="rebuild-removed" style={{ ...QUIET_LINE, margin: "8px 0 0" }}>
              {removedLine(rebuild.removed)}
            </p>
          ) : null}
          </>
        }
        sources={
          <div ref={sourcesAnchor} style={{ minWidth: 0 }}>
          <SourcesPanel
            phone={phone}
            fine={fine}
            status={sessions.status}
            onRetry={sessions.retry}
            error={sessions.libraryError}
            sessions={sourceSessionRows}
            files={sourceFileRows}
            library={libraryRows}
            libraryHasMore={sessions.libraryHasMore}
            libraryLoadingMore={sessions.libraryLoadingMore}
            onLibraryMore={sessions.libraryMore}
            arriving={unfinishedRows.arriving}
            didntFinish={unfinishedRows.didntFinish}
            reminders={reminderRows}
            selectedId={selectedId}
            onSelect={select}
            onAddSession={(id, part) => void stepOf.session(id, part)}
            parts={addToParts}
            lastPart={lastPart}
            onDropFiles={(files, paths) => void stepOf.dropped(files, paths)}
            onPick={pick}
            connectHref="/connect"
            onRemoveFile={actions.removeFile}
            onAddFileToSession={(fileId, key) => void stepOf.sourceFile(fileId, { session: key, index: Number.MAX_SAFE_INTEGER })}
          />
          </div>
        }
        missing={[...missing.map((key): SandboxMissingItem => ({ key, label: PUBLISH_WORDS[key] })), ...runtimeIssues.blockers.map((label, at) => ({ key: `runtime-${at}` as const, label }))]}
        counts={counts}
        lens={lens}
        onLens={onLens}
        mapAvailable={mapAvailable}
      />
      </ComposeDnd>
      </CopyChangesProvider>
      </DetailsReferencesProvider>
      </GroupLabelsProvider>
      </PartRegistryProvider>
      </HelpRequestsProvider>
      </BuildConnectionsProvider>
      </RemovedKeysProvider>
      {library ? (
        <Suspense fallback={null}>
          <AddFromLibrary
            open={library.open}
            place={library.place}
            phone={phone}
            onClose={() => setLibrary((current) => (current ? { ...current, open: false } : null))}
            onInsert={(items, place) => void onInsertFromLibrary(items, place)}
          />
        </Suspense>
      ) : null}
      <AddAgentOrTeamDialog
        open={addAgentOpen}
        onOpenChange={onAgentDialog}
        nextNumber={steps.length + 1}
       
        seed={agentSeed}
        inBuild={inBuild}
        paths={agentPaths}
        inherited={{ session: agentSession }}
        teamsAvailable={teamsAvailable}
        onAdd={(input) => void stepOf.agent(input)}
        onAddTeam={(input) => void stepOf.team(input)}
      />
      <AddDecisionDialog
        open={addDecisionOpen}
        onOpenChange={setAddDecisionOpen}
        inBuild={inBuild}
        codeTiles={codeTilesOf(steps)}
        stepChoices={stepChoicesOf(steps)}
        onAddCode={() => {
          setAddDecisionOpen(false);
          setAddCodeOpen(true);
        }}
        onAdd={(input) => void stepOf.decision(input)}
      />
      <AddSystemPromptDialog
        open={addSystemPromptOpen}
        onOpenChange={setAddSystemPromptOpen}
        prompts={flatten(steps).filter((step) => step.kind === "prompt" && !step.summary && !step.id.endsWith(":instructions")).map((step) => ({ id: step.id, label: `${step.number} · ${step.title ?? step.defaultTitle}` }))}
        session={currentSession}
        onAdd={(input) => void stepOf.sourceTile(ADDED.systemPrompt)((session) => prompts.addSystemPromptTile({ ...input, session }))}
      />
      <AddRetrievalDialog open={addRetrievalOpen} onOpenChange={setAddRetrievalOpen} onAdd={(input) => void stepOf.sourceTile(ADDED.retrieval)((session) => prompts.addRetrievalTile({ ...input, session }))} />
      <AddDatasetDialog open={addDatasetOpen} onOpenChange={setAddDatasetOpen} earlier={earlierOutputs} onAdd={(input) => void (insideAdd ? stepOf.sourceInside(ADDED.dataset, insideAdd.stepId) : stepOf.sourceTile(ADDED.dataset))((session) => prompts.addDatasetTile({ ...input, session }))} />
      <AddRepoDialog open={addRepoOpen} onOpenChange={setAddRepoOpen} inBuild={inBuild} onAdd={(input) => void (insideAdd ? stepOf.sourceInside(ADDED.repo, insideAdd.stepId) : stepOf.sourceTile(ADDED.repo))((session) => prompts.addRepoTile({ ...input, session }))} />
      <AddManualStepDialog
        open={Boolean(addManualOpen)}
        onOpenChange={setAddManualOpen}
        after={afterStep ? `${afterStep.number} · ${afterStep.title ?? afterStep.defaultTitle}` : null}
        available={manualAvailable}
        inBuild={inBuild}
        bring={addManualOpen === true ? bringTogetherOptions({ steps, groups, tree }, afterStep?.id ?? null, { session: currentSession, links: buildLinksOf(references.making) }) : undefined}
        approval={addManualOpen === "approval" ? { steps, afterId: afterStep?.id ?? null } : undefined}
        onAdd={(input) => void (input.gate ? stepOf.approval : stepOf.manual)(input)}
      />
      {proposals.length > 0 ? (
        <ModalShell open={proposalOpen && !detailsBeside} onOpenChange={setProposalOpen} title={proposalHeading(proposals[0])} testId="proposal-dialog">
          <div style={phone ? undefined : { overflowY: "auto", padding: 24 }}>{proposalPanel(true)}</div>
        </ModalShell>
      ) : null}
      <LinkMaking ask={linkAsk} onClose={() => setLinkAsk(null)} onSave={(made) => void onMakeLink(made)} adds={{ file: () => setAddCodeWhereOpen(true), setup: () => setAddAgentOpen(true) }} />
      <AddCheckDialog open={addCheckOpen} onOpenChange={(open) => { setAddCheckOpen(open); if (!open) setReviewed(null); }} onAdd={(input) => void stepOf.check(input)} evalChoices={evalChoicesOf(steps, testedStepOf(steps, null))} testsChoices={addCheckOpen ? testsChoicesOf(tree, groups, steps) : []} testsFirst={reviewed?.id ?? testedStepOf(steps, afterStep?.id ?? null)} reviewedBy={reviewed} />
      <AddCodeWhereDialog
        open={addCodeWhereOpen}
        onOpenChange={setAddCodeWhereOpen}
        choices={codeChoices(steps, afterStep?.id ?? null, selectedId, (step) => {
          const found = steps.find((candidate) => candidate.id === step.id);
          return found ? nextNumbersOf(found, groupOutputsByStep) : { sent: "", made: "" };
        })}
        place={CODE_PLACES_COPY.after(null, afterStep?.number ?? null)}
        onContinue={(place) => {
          setCodePlace(place);
          setAddCodeWhereOpen(false);
          setAddCodeOpen(true);
        }}
      />
      {insideHome && (insideAdd?.key === "file" || insideAdd?.key === "code") ? (
        <AddCodeWhereDialog
          open
          onOpenChange={(open) => !open && setInsideAdd(null)}
          eyebrow={insideAdd.key === "file" ? CODE_PLACES_COPY.fileEyebrow : undefined}
          choices={insideChoices(insideAdd.key, insideHome, canSendInside(tree, insideHome.id, insideAdd.key), nextNumbersOf(insideHome, groupOutputsByStep, insideAdd.key === "file" && insideHome.kind === "prompt"))}
          onContinue={(place) => {
            const { key, stepId } = insideAdd;
            setInsideAdd(null);
            if (key === "file") return pickFileInside({ stepId, role: place.role === "sent" ? "sent" : "made", workflow: false });
            setCodePlace(place.role === "manual" && !place.stepId ? { ...place, afterId: stepId } : place);
            setAddCodeOpen(true);
          }}
        />
      ) : null}
      <AddTextDialog
        open={insideAdd?.key === "text" && Boolean(insideHome)}
        onOpenChange={(open) => !open && setInsideAdd(null)}
        plans={insideHome ? plansBefore(madeAsBuilt, nextNumbersOf(insideHome, groupOutputsByStep).made) : []}
        onAdd={(input) => insideHome && void stepOf.text(insideHome.id, input)}
      />
      <AddCommandDialog
        open={insideAdd?.key === "command" && Boolean(insideHome)}
        onOpenChange={(open) => !open && setInsideAdd(null)}
        home={insideHome ? { number: insideHome.number, next: nextNumbersOf(insideHome, groupOutputsByStep).made, harness: toolName(insideHarness) ?? insideHarness, inside: insideHome.kind !== "manual" && insideHome.kind !== "check" } : null}
        onAdd={(who, input) => insideHome && void stepOf.command(insideHome.id, who, { ...input, harness: insideHarness })}
      />
      <AddCodeDialog open={addCodeOpen} onOpenChange={onCodeDialog} inBuild={inBuild} seed={codeSeed} place={codePlace} nextNumber={codePlace?.role === "prompt" ? String(steps.length + 1) : null} onAdd={(input) => void stepOf.code(input)} />
      <AddResultDialog open={addResultOpen} onOpenChange={setAddResultOpen} inBuild={inBuild} onAdd={(input) => void stepOf.result(input)} />
      <AddToolDialog open={addToolOpen} onOpenChange={setAddToolOpen} inBuild={inBuild} onAdd={(input) => void stepOf.tool(input)} />
      <DeploymentDialog
        kind={deploymentOpen}
        onClose={() => setDeploymentOpen(null)}
        steps={steps}
        add={prompts.addDeploymentTile}
        onAdded={(id) => {
          motion.expect({ kind: "add", keys: [id] });
          select(id);
        }}
      />
      <BoxTitleSinkContext.Provider value={editTitles}>
        <TileEditDialog view={editView} handlers={detailsStepped} inBuild={inBuild} steps={steps} groups={groups} names={listFacts.names} outputs={groupOutputsByStep} onNavigate={openTile} openAt={openAt} onClose={() => { setEditId(null); setEditBox(null); setOpenAt(null); }} />
      </BoxTitleSinkContext.Provider>
      <SetupPromptWindow id={promptFor} tree={nodes.tree} onCopy={copySetup} onClose={() => setPromptFor(null)} />
      <MemberCrumbProvider value={links.crumb}>
      <BoxTitleSinkContext.Provider value={promptTitles}>
      <FullPromptWindow
        steps={steps}
        groups={groups}
        names={listFacts.names}
        outputs={groupOutputsByStep}
        openId={openPromptId}
        mode="maker"
        details={promptDetails}
        handlers={detailsStepped}
        onTitle={prompts.rename}
        onChanges={prompts.setChanges}
        onReply={prompts.setReply}
        onReplyKind={prompts.setReplyKind}
        onExtras={prompts.setExtras}
        onText={prompts.setTextOf}
        onAttach={(id, files) => void attach(id, files)}
        onOrderAttachments={prompts.orderAttachments}
        onRemoveAttachment={(id, fileId) => prompts.removeAttachment(fileId, id)}
        onAttachmentExtras={prompts.setExtras}
        onEditPicture={(attachment) => setEditingPicture(attachment)}
        onAddSubagent={(id) => {
          setOpenPromptId(null);
          setSubagentIn({ id, from: "window" });
        }}
        onNavigate={openPrompt}
        onGo={links.goFromWindow}
        onClose={() => {
          setOpenPromptId(null);
          setPromptBox(null);
          links.leaveWindow();
        }}
        fromPost={links.fromPost}
        onBackToPost={links.backToPost}
        onCloseAutoFocus={links.onCloseAutoFocus}
      />
      </BoxTitleSinkContext.Provider>
      <AddSubagentDialog
        into={subagentStep}
        sessions={teammateSessions(groups)}
        onClose={() => {
          if (subagentIn?.from === "window") openPrompt(subagentIn.id);
          setSubagentIn(null);
        }}
        onAdd={(id, input) => void stepOf.subagent(id, input)}
      />
      <PictureEditor
        attachment={editingPicture}
        phone={phone}
        onClose={() => setEditingPicture(null)}
        onSave={async (file) => {
          const picture = editingPicture;
          if (!picture) return false;
          try {
            const id = await ensureBuild();
            return await replacePicture(file, {
              oldMediaId: picture.mediaId,
              upload: async (edited) => {
                const media = await uploadMedia({ buildId: id, file: edited });
                return { id: media.id, bytes: media.bytes, mime: media.mime };
              },
              repoint: (media) => prompts.replaceAttachmentMedia(picture.id, media),
              remove: deleteMedia,
            });
          } catch (cause) {
            sayFailed(cause, "Couldn't save the picture. Try again.", () => undefined);
            return false;
          }
        }}
      />
      {colourPicker}
      <ClashWindow view={twoTabs.clash} busy={twoTabs.busy} onUseOther={twoTabs.useOther} onKeepThis={twoTabs.keepThis} />
      <LeaveWindow open={leaving.open} count={leaving.count} unsent={unsentBoxes.map((box) => box.sessionNumber)} onStay={leaving.stay} onLeave={leaving.leave} />
      <ReferenceNotice notice={buildHistory.notice} onUndo={() => void buildHistory.undo()} onDone={buildHistory.dismiss} phone={phone} />
      {actionDialogs}
      {referenceActions.keepDialog}
      <ReferenceWindows references={references} actions={referenceActions} refGroups={postRefGroups} lookup={allTargets} phone={phone} />
      <EditFileDialog id={writtenEdit} pieces={madeAsBuilt} groups={groups} onClose={() => setWrittenEdit(null)} onSave={(id, input) => { void prompts.setFileOf(id, input, versionAfter(id)).then(saidVersion); afterWrite(); }} />
      <EditCommandDialog id={writtenEdit} pieces={madeAsBuilt} groups={groups} onClose={() => setWrittenEdit(null)} onSave={(id, input) => { prompts.setCommand(id, input); afterWrite(); }} />
      <EditTextDialog id={writtenEdit} pieces={madeAsBuilt} groups={groups} onClose={() => setWrittenEdit(null)} onSave={(id, input) => { prompts.setWritten(id, input); afterWrite(); }} />
      <PartWindow
        tree={nodes.tree}
        steps={steps}
        groups={groups}
        names={listFacts.names}
        outputs={groupOutputsByStep}
        built={madeAsBuilt}
        open={links.openPart ?? (setupOpen ? `node:${setupOpen}` : null)}
        fromPost={links.fromPost}
        onBackToPost={links.backToPost}
        place={links.place}
        onClose={() => (setSetupOpen(null), links.leaveWindow())}
        onGo={(to) => (setSetupOpen(null), links.goFromWindow(to))}
        setupItems={setupItemsShown}
        onEditSetup={(key) => (setSetupOpen(null), onOpenSetup(key))}
        onDownload={(id) => void download(id)}
        onEditPiece={(id) => (setSetupOpen(null), links.closeWindows(), setWrittenEdit(id))}
        onTried={prompts.setTried}
        audience="maker"
        setupCounts={setupCounts}
        onCloseAutoFocus={links.onCloseAutoFocus}
      />
      </MemberCrumbProvider>
    </>
          </BuildSelectionContext.Provider>
        </BuildActionsContext.Provider>
      </ReferenceBridgeContext.Provider>
    </BuildHistoryContext.Provider>
    </MotionChannelContext.Provider>
    </UnsentContext.Provider>
    </BoxTitleSinkContext.Provider>
    </BuildLinksProvider>
  );
}

const NO_IDS: readonly string[] = [];
const NO_STEPS: readonly { id: string; text: string }[] = [];

/** TR-10: said when a file added as a workflow is not one this page can read. */
const NOT_A_WORKFLOW = (name: string) => `${name} has no nodes this page can read. Add it as a file.`;

/** CA-13 rule 4: the Code tiles of a build, for "Called from" and "Read from a Code tile". */
export const codeTilesOf = (steps: readonly Step[]): { id: string; label: string; source: string }[] =>
  steps.flatMap((step) => (step.kind === "code" ? [{ id: step.id, label: step.filename ?? step.title ?? step.defaultTitle, source: step.text }] : []));

/** CA-13 P2: the steps a decision can read the output of. */
export const stepChoicesOf = (steps: readonly Step[]): { id: string; label: string }[] =>
  steps.filter((step) => step.kind !== "decision").map((step) => ({ id: step.id, label: `${step.number} · ${step.title ?? step.defaultTitle}` }));

export default SandboxPage;
