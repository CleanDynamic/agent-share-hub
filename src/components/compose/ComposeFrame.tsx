// The compose workspace frame: a full-bleed three-panel workspace.
//
// It renders OUTSIDE the application frame. The frame it originally could not
// fit in was NeoScaleShell, whose centre column was a hardcoded 600x775 panel
// inside a 3D card flip; a tray, a node tree and an inspector do not fit in
// that. FlatShell replaced that shell and BG-P17 deleted it, but the decision
// stands on its own terms now: BG-P16 gave the four authoring routes a
// workspace chrome of their own, and this route takes the whole viewport.
//
// The left and centre panels are the tray and the node tree; the right is the
// inspector, which renders the selected node's type schema. The responsive
// decision was made in NS-P07 — single column below 900px, inspector as a
// bottom sheet — and holds unchanged here.
//
// The one DndContext lives at this level because it is the only ancestor the
// tray and the tree share, and a node has to be draggable from one to the other.
// Below 900px the tray moves into a Sheet, which renders through a portal —
// React context still reaches it, so the two panels stay in one drag layer.
//
// The media context is mounted here for the same reason: the upload control in
// the inspector and the file-drop path on the frame itself are the same
// upload, and this is the only ancestor both of them have. dnd-kit drags are
// pointer events, not HTML5 drag-and-drop, so a node being dragged around the
// tree and a file being dragged in from the desktop never meet.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DndContext, DragOverlay } from "@dnd-kit/core";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { matchNodes, rebuildPairsOf, withRebuildPair } from "@/lib/build";
import { RebuildDecisionsContext, type RebuildDecisions } from "./rebuildDecisions";
import type { Build, NodeTree, RequirementKey } from "@/lib/build";
import type { ComposeBuild } from "@/hooks/useComposeBuild";
import { useRebuildDiff } from "@/hooks/useRebuildDiff";
import { MediaProvider, useComposeMedia } from "@/hooks/useComposeMedia";
import { nodeMediaId } from "@/components/build/MediaFigure";
import { ComposeTopBar } from "@/components/compose/ComposeTopBar";
import { CoverStrip } from "@/components/compose/CoverStrip";
import { CompletenessPanel } from "@/components/compose/CompletenessPanel";
import { Inspector } from "@/components/compose/Inspector";
import { LayerStaleNotice } from "@/components/compose/LayerStaleNotice";
import { findNodeInRecord } from "@/components/compose/SchemaForm";
import { CentrePanel } from "@/components/compose/CentrePanel";
import { TrayPanel } from "@/components/compose/TrayPanel";
import { TypePill } from "@/components/compose/TreeNode";
import { useNodeDrag, type NodeDrag } from "@/components/compose/useNodeDrag";
import {
  FONT_STACK,
  GAP_RED,
  TEAL,
  TEXT_PRIMARY,
  hexToRgba,
  labelText,
} from "@/components/build/tokens";
import {
  workspaceCard,
  workspaceGround,
} from "@/components/shell/WorkspaceBar";
import { WaterField } from "@/components/brand/FluidField";
import { t } from "@/lib/theme/tokens";
import { eyebrow } from "@/lib/theme/type";

/** Below this the three rails cannot hold their content, so the workspace
 *  collapses to the centre panel with the other two behind sheets. */
const SINGLE_COLUMN_MAX = 900;

const LEFT_RAIL_WIDTH = 260;
const RIGHT_RAIL_WIDTH = 340;

/** matchMedia rather than a CSS media query: every surface on this route is
 *  styled inline, and an inline style cannot carry a breakpoint. */
function useIsSingleColumn(): boolean {
  const [isSingleColumn, setIsSingleColumn] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia(`(max-width: ${SINGLE_COLUMN_MAX - 1}px)`).matches
  );

  useEffect(() => {
    const query = window.matchMedia(`(max-width: ${SINGLE_COLUMN_MAX - 1}px)`);
    const onChange = (event: MediaQueryListEvent) => setIsSingleColumn(event.matches);
    setIsSingleColumn(query.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  return isSingleColumn;
}

interface PanelProps {
  compose: ComposeBuild;
  drag: NodeDrag;
}

/**
 * How many nodes an import just wrote, for the tray's arrival banner.
 *
 * Threaded from the route rather than read here: it arrives in router state
 * from /import or /compose/new (NS-P34), and the frame is the one place that
 * already hands the tray its props.
 */
interface ArrivalProps {
  justArrived?: number;
}

function LeftPanelContent({ compose, drag, justArrived }: PanelProps & ArrivalProps) {
  return (
    <TrayPanel
      tray={compose.tray}
      nodeTypes={compose.nodeTypes}
      selectedNodeId={compose.selectedNodeId}
      onSelect={compose.setSelectedNodeId}
      drag={drag}
      justArrived={justArrived}
    />
  );
}

/**
 * What follows the cursor during a drag.
 *
 * It carries the refusal too, so a drop that would go four levels deep says so
 * while the creator is still holding the node rather than only after they have
 * let go of it.
 */
function DragGhost({ compose, drag }: PanelProps) {
  const node = drag.activeNode;
  if (!node) return null;
  const nodeType = compose.nodeTypes.find((type) => type.key === node.type);

  return (
    <div
      style={{
        ...workspaceCard,
        display: "flex",
        flexDirection: "column",
        gap: 6,
        padding: "8px 12px",
        background: "var(--recess)",
        boxShadow: "var(--elev-raised)",
        fontFamily: FONT_STACK,
        cursor: "grabbing",
        maxWidth: 320,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <TypePill nodeType={nodeType} typeKey={node.type} />
        <span
          style={{
            fontSize: 13,
            fontWeight: 300,
            color: TEXT_PRIMARY,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {node.title || `Untitled ${nodeType?.label ?? node.type}`}
        </span>
      </div>
      {drag.hoverRejection ? (
        <span style={{ ...labelText, fontSize: 11, color: GAP_RED }}>
          {drag.hoverRejection}
        </span>
      ) : null}
    </div>
  );
}

/**
 * The inspector, the checklist beneath it, and the staleness line beneath that.
 *
 * One component so the set travels together into the bottom sheet below the
 * breakpoint: a creator on a narrow screen gets the same panels in the same
 * order, rather than a checklist that only exists on a wide one.
 *
 * The checklist adds a node through the tree's own add — the same call the
 * "+ Add node" menu makes — so a node it creates lands at the selected level
 * and is selected, exactly as one added by hand would be.
 */
function RightPanelContent({
  compose,
  drag,
  buildId,
  build,
}: PanelProps & { buildId: string; build: Build }) {
  return (
    <>
      <Inspector
        buildId={buildId}
        compose={compose}
        // The tree's delete, not a second one: it is the path that closes the
        // position gap the removed node leaves behind.
        onDelete={drag.removeNode}
      />
      <CompletenessPanel
        build={build}
        completeness={compose.completeness}
        tree={compose.tree}
        nodeTypes={compose.nodeTypes}
        onPatch={compose.patchBuild}
        onSelectNode={compose.setSelectedNodeId}
        onAddNode={drag.addNode}
      />
      {/* Last in the rail and quiet by design: it is a question about text a
          reader may be seeing, not a step in making the build. */}
      <LayerStaleNotice build={build} tree={compose.tree} />
    </>
  );
}

/** True when what is being dragged came from outside the browser. */
function carriesFiles(event: React.DragEvent): boolean {
  return Array.from(event.dataTransfer?.types ?? []).includes("Files");
}

/**
 * What a file dragged over the workspace is told will happen to it.
 *
 * Its own element rather than a treatment on the frame: nothing that already
 * lays this page out is touched, and the overlay takes no pointer events, so
 * the drop still lands on whatever is underneath it.
 */
function FileDropOverlay({ uploading }: { uploading: boolean }) {
  return (
    <div
      data-visual-slot="compose-file-drop"
      aria-hidden={!uploading}
      role={uploading ? "status" : undefined}
      style={{
        position: "absolute",
        inset: 0,
        pointerEvents: "none",
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "center",
        padding: 24,
        border: uploading ? "none" : `2px dashed ${hexToRgba(TEAL, 0.5)}`,
        background: uploading ? "transparent" : hexToRgba(TEAL, 0.04),
        zIndex: 5,
      }}
    >
      {uploading ? null : <WaterField />}
      <span
        style={{
          position: "relative",
          ...labelText,
          color: TEAL,
          background: "var(--recess)",
          border: `1px solid ${hexToRgba(TEAL, 0.3)}`,
          borderRadius: 999,
          padding: "7px 14px",
        }}
      >
        {uploading ? "Uploading to the tray…" : "Drop to add to the tray"}
      </span>
    </div>
  );
}

interface ComposeFrameProps {
  /** Narrowed by the route: the frame is only reached for a loaded, owned build. */
  build: Build;
  compose: ComposeBuild;
  /** Nodes a Build File import just wrote. Absent on every other way in. */
  justArrived?: number;
  /**
   * The creator arrived through /rebuild/:slug, this moment, rather than
   * reopening a draft they already had.
   *
   * It changes one thing: what has the creator's attention on the first frame.
   * A rebuild opens onto a tree that is already full of somebody else's work,
   * so the first inherited node is selected and the inspector opens on it —
   * there is nothing to say about an empty tray on a build that arrived with
   * everything placed.
   */
  fromRebuild?: boolean;
  /** CS-09: a step of the copy to open on in place of the first one. Ignored when the tree has no such step. */
  focusNodeId?: string | null;
}

/**
 * The workspace, inside the media context.
 *
 * Split from ComposeFrame only so the frame's own file-drop handlers can use
 * the context the frame mounts — a provider cannot be consumed by the
 * component that renders it.
 */
function ComposeWorkspace({
  build,
  compose,
  justArrived,
  fromRebuild,
  focusNodeId,
}: ComposeFrameProps) {
  const isSingleColumn = useIsSingleColumn();
  const media = useComposeMedia();
  // What this draft changed about the build it was forked from, recomputed on
  // the save cycle rather than on the keystroke. One answer, read by the top
  // bar's count and by every row of the tree.
  const rebuild = useRebuildDiff(compose);
  const drag = useNodeDrag({
    buildId: build.id,
    tree: compose.tree,
    tray: compose.tray,
    selectedNodeId: compose.selectedNodeId,
    onSelect: compose.setSelectedNodeId,
  });
  /* CS-09b: Restore copies a removed step back from the source, under the draft's step that stands where its parent stood. */
  const restoreRemoved = useCallback(
    (sourceNodeId: string) => {
      const source = rebuild.source;
      if (!source) return;
      const find = (nodes: NodeTree[]): NodeTree | null => {
        for (const node of nodes) {
          if (node.id === sourceNodeId) return node;
          const inside = find(node.children);
          if (inside) return inside;
        }
        return null;
      };
      const node = find(source.tree);
      if (!node) return;
      const pairs = matchNodes(source.tree, compose.tree, rebuildPairsOf((build as { making?: unknown }).making));
      drag.restoreNode(node, node.parent_id ? (pairs.draftBySource.get(node.parent_id) ?? null) : null, (restoredId) => {
        // A source step with no carried identity could not be found again by the matcher, so the pairing is written down.
        compose.patchBuild({ making: withRebuildPair((build as { making?: unknown }).making, restoredId, node.id) } as never);
      });
    },
    [rebuild.source, compose.tree, build, drag]
  );
  const decisions = useMemo<RebuildDecisions>(() => {
    const write = (draftNodeId: string, decision: string | null) =>
      compose.patchBuild({ making: withRebuildPair((build as { making?: unknown }).making, draftNodeId, decision) } as never);
    return { pair: (draftNodeId, sourceNodeId) => write(draftNodeId, sourceNodeId), keepNew: (draftNodeId) => write(draftNodeId, null) };
  }, [compose, build]);
  const [trayOpen, setTrayOpen] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(false);

  /**
   * A row in the publish sheet's checklist, resolved by the panel that already
   * knows what each requirement needs.
   *
   * CompletenessPanel's rows have opened the right field, selected the right
   * node or created a missing one since NS-P17. Reproducing that decision in
   * the sheet would be a second copy of it, free to drift; pressing the row is
   * the same act a creator would perform by hand. Below the breakpoint the
   * panel lives inside the inspector sheet, so that has to be open first.
   */
  const focusRequirement = useCallback(
    (key: RequirementKey) => {
      if (isSingleColumn) setInspectorOpen(true);

      /**
       * Not on this frame, and not always on the next one either.
       *
       * On a wide screen the panel is already mounted and the first attempt
       * lands. Below the breakpoint it lives inside the inspector sheet, which
       * has only just been asked to open and animates in — so this looks again
       * for a few frames rather than giving up on the first miss. Bounded, so
       * a requirement whose row genuinely is not rendered stops rather than
       * spinning.
       */
      let framesLeft = 12;
      const find = () => {
        const row = document.querySelector<HTMLButtonElement>(
          `[data-requirement="${key}"]`
        );
        if (!row) {
          framesLeft -= 1;
          if (framesLeft > 0) window.requestAnimationFrame(find);
          return;
        }
        if (typeof row.scrollIntoView === "function") {
          row.scrollIntoView({ block: "center" });
        }
        row.click();
      };
      window.requestAnimationFrame(find);
    },
    [isSingleColumn]
  );

  /** Whether the selected node could be the hero. See HeroControl. */
  const heroEligible = useMemo(() => {
    if (!compose.selectedNodeId) return false;
    const node = findNodeInRecord(
      { tree: compose.tree, tray: compose.tray },
      compose.selectedNodeId
    );
    if (!node) return false;
    if (node.type === "live_app") return true;
    return Boolean(media?.resolveMedia(nodeMediaId(node)));
  }, [compose.selectedNodeId, compose.tray, compose.tree, media]);

  /**
   * A file dragged in from outside, over the workspace but not over a field.
   *
   * The depth counter is what makes dragleave trustworthy: crossing from the
   * frame onto a panel inside it fires leave then enter, and a boolean would
   * flicker off on every internal boundary.
   */
  const [fileOver, setFileOver] = useState(false);
  const fileDepth = useRef(0);

  const onFileDragEnter = useCallback((event: React.DragEvent) => {
    if (!carriesFiles(event)) return;
    fileDepth.current += 1;
    setFileOver(true);
  }, []);

  const onFileDragOver = useCallback((event: React.DragEvent) => {
    if (!carriesFiles(event)) return;
    // Without this the browser refuses the drop and opens the file instead.
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
  }, []);

  const onFileDragLeave = useCallback((event: React.DragEvent) => {
    if (!carriesFiles(event)) return;
    fileDepth.current = Math.max(0, fileDepth.current - 1);
    if (fileDepth.current === 0) setFileOver(false);
  }, []);

  const onFileDrop = useCallback(
    (event: React.DragEvent) => {
      if (!carriesFiles(event)) return;
      // A drop on a media field stops propagating before it reaches here, so
      // anything that arrives was dropped on empty space.
      event.preventDefault();
      fileDepth.current = 0;
      setFileOver(false);
      const files = Array.from(event.dataTransfer.files ?? []);
      if (files.length > 0) void media?.uploadToTray(files);
    },
    [media]
  );

  /**
   * The first inherited node, once, on arrival from /rebuild/:slug.
   *
   * A ref rather than a dependency on the selection, so a creator who then
   * clicks away — or deliberately clears the selection — is not dragged back to
   * the top of the tree by a later render. It fires on the first frame the tree
   * has anything in it, which on a fork is the first frame the record loads.
   */
  const focusedFirstRef = useRef(false);
  const selectNode = compose.setSelectedNodeId;
  const firstNodeId = compose.tree[0]?.id ?? null;
  const hasNode = (nodes: NodeTree[], id: string): boolean => nodes.some((node) => node.id === id || hasNode(node.children, id));
  const startNodeId = focusNodeId && hasNode(compose.tree, focusNodeId) ? focusNodeId : firstNodeId;

  useEffect(() => {
    if (!fromRebuild || focusedFirstRef.current || !startNodeId) return;
    focusedFirstRef.current = true;
    selectNode(startNodeId);
  }, [startNodeId, fromRebuild, selectNode]);

  // Widening past the breakpoint puts both panels back on screen, so a sheet
  // left open would be a second copy of a panel already visible.
  useEffect(() => {
    if (!isSingleColumn) {
      setTrayOpen(false);
      setInspectorOpen(false);
    }
  }, [isSingleColumn]);

  const railScroll: React.CSSProperties = { overflowY: "auto", overflowX: "hidden" };

  return (
    <RebuildDecisionsContext.Provider value={fromRebuild ? decisions : null}>
    <DndContext
      sensors={drag.sensors}
      collisionDetection={drag.collisionDetection}
      onDragStart={drag.onDragStart}
      onDragOver={drag.onDragOver}
      onDragCancel={drag.onDragCancel}
      onDragEnd={drag.onDragEnd}
    >
      <div
        data-visual-slot="compose-frame"
        onDragEnter={onFileDragEnter}
        onDragOver={onFileDragOver}
        onDragLeave={onFileDragLeave}
        onDrop={onFileDrop}
        style={{
          position: "fixed",
          inset: 0,
          /* BG-P16 — THE WORKSPACE GROUND. `--bg`, flat, no glass. See the rule
             at the top of WorkspaceBar.tsx: reading surfaces have glass and
             depth, working surfaces do not, because in a workspace the content
             is figure and the chrome has to recede behind it. This was the
             hard-coded #08080C void, which was neither theme's ground and went
             black on Noon. */
          ...workspaceGround,
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          // Its own stacking context, so nothing inside the workspace can escape
          // it and nothing outside it paints through.
          isolation: "isolate",
        }}
      >
        <ComposeTopBar
          build={build}
          selectedNodeId={compose.selectedNodeId}
          heroEligible={heroEligible}
          isSaving={compose.isSaving}
          lastSavedAt={compose.lastSavedAt}
          saveError={compose.saveError}
          onPatch={compose.patchBuild}
          tree={compose.tree}
          nodeTypes={compose.nodeTypes}
          completeness={compose.completeness}
          onPublish={compose.publish}
          isPublishing={compose.isPublishing}
          publishError={compose.publishError}
          onOpenTray={isSingleColumn ? () => setTrayOpen(true) : undefined}
          onOpenInspector={isSingleColumn ? () => setInspectorOpen(true) : undefined}
          onFocusRequirement={focusRequirement}
          onFocusStep={compose.setSelectedNodeId}
          rebuild={rebuild}
        />

        {/* A NEW element between the bar and the panels. The row below is
            flex:1, so it absorbs whatever height this takes and nothing that
            already lays the workspace out changes. */}
        <CoverStrip
          build={build}
          onPatch={compose.patchBuild}
          stacked={isSingleColumn}
        />

        <div style={{ flex: 1, display: "flex", minHeight: 0 }}>
          {!isSingleColumn && (
            <aside
              data-visual-slot="compose-left"
              aria-label="Tray"
              style={{
                /* A panel on the workspace ground: flat `--recess`, one `--line`
                   hairline, no blur. Structurally identical to the blurred
                   version it replaces — one 1px edge, same box. */
                backgroundColor: t.recess,
                borderRightWidth: 1,
                borderRightStyle: "solid",
                borderRightColor: t.line,
                width: LEFT_RAIL_WIDTH,
                flexShrink: 0,
                ...railScroll,
              }}
            >
              <LeftPanelContent compose={compose} drag={drag} justArrived={justArrived} />
            </aside>
          )}

          <section
            data-visual-slot="compose-centre"
            aria-label="Anatomy and sequence"
            style={{ flex: 1, minWidth: 0, ...railScroll }}
          >
            <CentrePanel
              buildId={build.id}
              compose={compose}
              drag={drag}
              rebuildNodes={rebuild.nodes}
              rebuildRemoved={rebuild.removed}
              onRestore={restoreRemoved}
            />
          </section>

          {!isSingleColumn && (
            <aside
              data-visual-slot="compose-right"
              aria-label="Inspector"
              style={{
                backgroundColor: t.recess,
                borderLeftWidth: 1,
                borderLeftStyle: "solid",
                borderLeftColor: t.line,
                width: RIGHT_RAIL_WIDTH,
                flexShrink: 0,
                ...railScroll,
              }}
            >
              <RightPanelContent
                compose={compose}
                drag={drag}
                buildId={build.id}
                build={build}
              />
            </aside>
          )}
        </div>

        {(fileOver || media?.isUploadingToTray) && (
          <FileDropOverlay uploading={Boolean(media?.isUploadingToTray)} />
        )}

        {isSingleColumn && (
          <>
            <Sheet open={trayOpen} onOpenChange={setTrayOpen}>
              <SheetContent
                side="left"
                data-visual-slot="modal-surface"
                style={{ ...workspaceGround, backgroundColor: t.recess }}
              >
                <SheetTitle style={{ ...eyebrow, color: t.text2 }}>Tray</SheetTitle>
                <LeftPanelContent compose={compose} drag={drag} justArrived={justArrived} />
              </SheetContent>
            </Sheet>

            <Sheet open={inspectorOpen} onOpenChange={setInspectorOpen}>
              <SheetContent
                side="bottom"
                data-visual-slot="modal-surface"
                style={{
                  ...workspaceGround,
                  backgroundColor: t.recess,
                  maxHeight: "70vh",
                  overflowY: "auto",
                }}
              >
                <SheetTitle style={{ ...eyebrow, color: t.text2 }}>Inspector</SheetTitle>
                <RightPanelContent
                  compose={compose}
                  drag={drag}
                  buildId={build.id}
                  build={build}
                />
              </SheetContent>
            </Sheet>
          </>
        )}
      </div>

      {/* The ghost follows the cursor rather than the row itself, so a node
          dragged out of a scrolled rail is not clipped by it. */}
      <DragOverlay dropAnimation={null}>
        <DragGhost compose={compose} drag={drag} />
      </DragOverlay>
    </DndContext>
    </RebuildDecisionsContext.Provider>
  );
}

/**
 * The workspace frame.
 *
 * Everything below it — the panels, the inspector's upload control, the drop
 * path on the frame itself — reads the build's media from one query held here.
 */
export function ComposeFrame({
  build,
  compose,
  justArrived,
  fromRebuild,
  focusNodeId,
}: ComposeFrameProps) {
  return (
    <MediaProvider buildId={build.id} nodeId={compose.selectedNodeId}>
      <ComposeWorkspace
        build={build}
        compose={compose}
        justArrived={justArrived}
        fromRebuild={fromRebuild}
        focusNodeId={focusNodeId}
      />
    </MediaProvider>
  );
}
