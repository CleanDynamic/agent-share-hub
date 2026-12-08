// One row of the compose tree.
//
// The row is both a draggable — it is the thing being moved — and a droppable,
// because dropping onto a row is what nests a node inside it. Those are two
// separate refs on two nested elements: the outer div receives drops, the drag
// handle inside it starts drags, so grabbing the handle is unambiguous and the
// rest of the row stays clickable for selection.
//
// Everything here is inline style. Tailwind's generated utilities win over
// hand-written classes at build time, so a class would not survive the build.

import { useState } from "react";
import type { CSSProperties } from "react";
import { useDraggable, useDroppable } from "@dnd-kit/core";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { NodeTree, NodeType } from "@/lib/build";
import type { NodeTreatment } from "@/hooks/useRebuildDiff";
import { DECISIONS_COPY, useRebuildDecisions } from "./rebuildDecisions";
import { prefersReducedMotion } from "@/lib/theme/controls";
import { r } from "@/lib/theme/radius";
import { t, tokenAlpha } from "@/lib/theme/tokens";
import { body, data as dataType, eyebrow } from "@/lib/theme/type";
import { CategoryChip } from "@/components/brand/CategoryChip";
import { gapEdge } from "@/components/brand/GapMarker";
import { descendantIds, insideDropId, type NodeDrag } from "./useNodeDrag";
import { feedback } from "@/lib/theme/motion";

/**
 * The chosen row: a low-alpha `--action` ground under an `--action` left edge.
 *
 * It was `rgba(232,87,26,0.08)` — the legacy orange, struck for one dark room
 * and black-on-black in the light one. The same pair now dresses the tray's
 * selected item, so the two panels of the workspace agree about what "this is
 * the row you are editing" looks like.
 */
const SELECTED_BACKGROUND = tokenAlpha("action", 0.1);

/**
 * The row's feedback: 200ms, transform and opacity only, nothing for a creator
 * who asked for less motion. Read at render, so an OS setting changed
 * mid-session takes effect on the next paint.
 */
function rowTransition(): string | undefined {
  return prefersReducedMotion()
    ? undefined
    : "transform 200ms cubic-bezier(.2,.6,.35,1), opacity 200ms cubic-bezier(.2,.6,.35,1)";
}

/**
 * What a rebuild's tree says about each row, as an accent and a small label.
 *
 * INHERITED IS THE QUIET ONE, and that is the whole design. A rebuild opens
 * holding somebody else's work; the creator's own contribution is what they
 * need to see. So the material they arrived with recedes to a grey barely above
 * the background, and only what they have touched carries colour — orange for a
 * part they changed, teal for a part they added, matching what those two
 * colours already mean everywhere else in the application.
 *
 * Inherited has no pill: a label on every unchanged row is noise on the
 * majority of the tree, and its silence is already the answer.
 */
export const REBUILD_TREATMENT: Record<
  "inherited" | "removed" | NodeTreatment["kind"],
  { accent: string; pill: string | null; colour: string }
> = {
  inherited: { accent: t.line, pill: null, colour: t.text2 },
  changed: { accent: t.action, pill: "changed", colour: t.action },
  added: { accent: t.evidence, pill: "new", colour: t.evidence },
  // CS-09: a step that moved reads as a place, a pair that rests on place alone says it is not sure (`t.lit`).
  moved: { accent: t.line, pill: "moved", colour: t.text2 },
  unsure: { accent: t.lit, pill: "not sure", colour: t.lit },
  // SW-03a P1: a tile a suggestion takes out of its step. Listed, as CS-09 lists a removed step.
  removed: { accent: t.line, pill: "taken out", colour: t.text2 },
};

/** The 10px marker a touched row carries. Inline, like everything on this
 *  route: a class would not survive the build. */
function TreatmentPill({ treatment }: { treatment: NodeTreatment | null }) {
  if (!treatment) return null;
  const { pill } = REBUILD_TREATMENT[treatment.kind];
  if (!pill) return null;
  return <MarkPill kind={treatment.kind} words={treatmentWords(treatment)} />;
}

/** What a mark says: the pill's word, a move with where it came from, or that a pair is not sure. */
export function treatmentWords(treatment: NodeTreatment): string {
  if (treatment.kind === "moved") return treatment.fromStep ? `Moved · From Step ${treatment.fromStep}` : `Moved from Step ${treatment.from}`;
  if (treatment.kind === "unsure") return treatment.fromStep ? `Not sure it is the same step · From Step ${treatment.fromStep}` : "Not sure it is the same step";
  return REBUILD_TREATMENT[treatment.kind].pill ?? "";
}

/** CS-09's mark as a small outlined label in the mark's colour: the rebuild tree's rows, and SW-03a's suggested tiles. */
export function MarkPill({ kind, words }: { kind: keyof typeof REBUILD_TREATMENT; words: string }) {
  const { colour } = REBUILD_TREATMENT[kind];

  return (
    <span
      data-testid="rebuild-node-pill"
      style={{
        ...dataType,
        flexShrink: 0,
        fontSize: 10,
        padding: "1px 4px",
        /* --r-chip. Nothing is a pill: the capsule rule was removed with the
           rest of the shape language, and 100px on a badge is off-brand now. */
        borderRadius: r.chip,
        borderWidth: 1,
        borderStyle: "solid",
        borderColor: colour,
        background: "transparent",
        color: colour,
        whiteSpace: "nowrap",
      }}
    >
      {words}
    </span>
  );
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg
      width="10"
      height="10"
      viewBox="0 0 10 10"
      aria-hidden="true"
      style={{
        transform: open ? "rotate(90deg)" : "rotate(0deg)",
        transition: feedback("transform"),
      }}
    >
      <path d="M3 1 L7 5 L3 9" fill="none" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}

function Grip() {
  return (
    <svg width="10" height="14" viewBox="0 0 10 14" aria-hidden="true">
      {[2, 6, 10].map((y) =>
        [2, 7].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.1" fill="currentColor" />)
      )}
    </svg>
  );
}

/**
 * BG-P11: the shared chip, which also takes this off `border-radius: 100` —
 * the capsule the theme dropped by decision. The name stays `TypePill` because
 * four files import it under that name and renaming it is a change of its own.
 *
 * BG-P05's rule is unchanged: the chip is the node's CATEGORY in one of the
 * nine hues rather than `node_types.colour`, falling back to the type key so a
 * node whose registry row has not loaded still resolves, and to --cat-fallback
 * when neither is one of the nine.
 */
export function TypePill({ nodeType, typeKey }: { nodeType?: NodeType; typeKey: string }) {
  return (
    <CategoryChip
      category={nodeType?.category ?? typeKey}
      label={nodeType?.label ?? typeKey}
      style={{ flexShrink: 0 }}
    />
  );
}

const iconButton: CSSProperties = {
  width: 16,
  height: 16,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  flexShrink: 0,
  background: "transparent",
  border: "none",
  padding: 0,
  borderRadius: r.chip,
  color: t.text2,
  fontFamily: "inherit",
  cursor: "pointer",
};

interface TreeNodeProps {
  node: NodeTree;
  typesByKey: Map<string, NodeType>;
  isSelected: boolean;
  isExpanded: boolean;
  onToggle: (id: string) => void;
  onSelect: (id: string) => void;
  drag: NodeDrag;
  /**
   * Draft node id -> what it is against the build this one was forked from.
   *
   * Null on an ordinary draft, which is most of them, and the row then looks
   * exactly as it did before NS-P38. A non-null map means this IS a rebuild, so
   * a node the map does not name is inherited and unchanged rather than
   * untreated — that is the quiet grey, and it has to be said for every row the
   * creator has not touched.
   */
  rebuildNodes?: Map<string, NodeTreatment> | null;
}

export function TreeNode({
  node,
  typesByKey,
  isSelected,
  isExpanded,
  onToggle,
  onSelect,
  drag,
  rebuildNodes,
}: TreeNodeProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const nodeType = typesByKey.get(node.type);
  const hasChildren = node.children.length > 0;
  const descendants = descendantIds(node).length;

  const { attributes, listeners, setNodeRef: setDragRef, isDragging } = useDraggable({
    id: node.id,
  });
  const { setNodeRef: setDropRef } = useDroppable({ id: insideDropId(node.id) });

  const isNestTarget =
    drag.overTarget?.kind === "inside" && drag.overTarget.nodeId === node.id;
  const nestRefused = isNestTarget && drag.hoverRejection !== null;

  const treatment: NodeTreatment | null = rebuildNodes ? (rebuildNodes.get(node.id) ?? null) : null;
  const decisions = useRebuildDecisions();
  const treatmentKey = rebuildNodes ? (treatment?.kind ?? "inherited") : null;


  // The selected treatment wins over the gap treatment: a creator who has just
  // clicked a row needs to see which row that was more than they need the flag.
  // Both still win over the rebuild treatment, which takes the slot that was
  // transparent before it — the diff is context for the work, and neither
  // "this is the row you are editing" nor "this one is a hole" gives way to it.
  const accent = isSelected
    ? t.action
    : node.is_gap
      ? t.catBreakage
      : treatmentKey
        ? REBUILD_TREATMENT[treatmentKey].accent
        : "transparent";

  /* A GAP'S EDGE IS DASHED, and that is the whole difference between a hole and
     a fault. It is GapMarker's `gapEdge("row")` rather than a dash written out
     here, so the composer, the public part list and the card cannot drift to
     three different dashes — the same reason NodeCard takes it. Selected still
     wins: a creator who has just clicked a row needs to see which row that was,
     and a selected gap keeps its category chip saying what kind of hole it is.

     THE LEFT CORNERS GO SQUARE WHENEVER AN ACCENT SHOWS, and that is a fix
     rather than a liberty. `--r-control` is 12px and a tree row is about 30px
     tall, so a rounded left edge leaves roughly six straight pixels between two
     curves — a solid rule survives that, but a DASHED one lands its dashes on
     the curve and renders as a small broken parenthesis floating beside the
     row. Squaring the two corners the accent runs down turns it back into an
     edge; every other corner keeps the scale. A row with no accent is rounded
     all the way round, as before. */
  const gapAccent = !isSelected && node.is_gap;
  const accented = accent !== "transparent";

  const rowStyle: CSSProperties = {
    display: "flex",
    alignItems: "center",
    gap: 6,
    padding: "4px 7px 4px 6px",
    /* A row is a row: --r-control. The ground is --bg, so the tree reads as the
       working surface it is rather than as a stack of cards. */
    borderRadius: r.control,
    borderTopLeftRadius: accented ? 0 : r.control,
    borderBottomLeftRadius: accented ? 0 : r.control,
    /* LONGHANDS, NOT `borderLeft`. A CSS shorthand whose value contains a
       `var()` is dropped wholesale by jsdom's parser, so the accent that says
       "selected" or "unsolved" would be invisible to every unit test even though
       a browser paints it — which is how an untested repaint slips through.
       WorkspaceBar, controls.ts and GapMarker take the same position. */
    ...(gapAccent
      ? gapEdge("row")
      : { borderLeftWidth: 2, borderLeftStyle: "solid" as const, borderLeftColor: accent }),
    background: isSelected
      ? SELECTED_BACKGROUND
      : isNestTarget
        ? tokenAlpha(nestRefused ? "cat-breakage" : "action", 0.1)
        : "transparent",
    outlineWidth: isNestTarget ? 1 : 0,
    outlineStyle: isNestTarget ? "dashed" : "none",
    outlineColor: nestRefused ? t.catBreakage : t.action,
    outlineOffset: -1,
    /* 0.6, not 0.4: the row being dragged still has to be readable, because it
       is the thing the creator is aiming. */
    opacity: isDragging ? 0.6 : 1,
    transition: rowTransition(),
  };

  const deleteNode = () => drag.removeNode(node.id);

  return (
    <>
      <div
        ref={setDropRef}
        style={rowStyle}
        data-node-id={node.id}
        data-rebuild={treatmentKey ?? undefined}
      >
        <button
          type="button"
          ref={setDragRef}
          {...listeners}
          {...attributes}
          aria-label={`Drag ${node.title || node.type}`}
          style={{ ...iconButton, cursor: "grab", touchAction: "none" }}
        >
          <Grip />
        </button>

        {hasChildren ? (
          <button
            type="button"
            onClick={() => onToggle(node.id)}
            aria-label={isExpanded ? "Collapse" : "Expand"}
            style={{ ...iconButton, color: t.text2 }}
          >
            <Chevron open={isExpanded} />
          </button>
        ) : (
          <span style={{ width: 20, flexShrink: 0 }} aria-hidden="true" />
        )}

        <button
          type="button"
          onClick={() => onSelect(node.id)}
          style={{
            flex: 1,
            minWidth: 0,
            display: "flex",
            alignItems: "center",
            gap: 6,
            background: "transparent",
            border: "none",
            padding: 0,
            textAlign: "left",
            fontFamily: "inherit",
            cursor: "pointer",
          }}
        >
          <TypePill nodeType={nodeType} typeKey={node.type} />
          <span
            style={{
              ...body,
              fontSize: 12,
              fontWeight: 400,
              color: node.title ? t.text : t.text2,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {node.title || `Untitled ${nodeType?.label ?? node.type}`}
          </span>
        </button>


        {treatment ? <TreatmentPill treatment={treatment} /> : null}
        {treatment?.kind === "unsure" && decisions ? (
          <span data-testid="rebuild-decisions" role="group" aria-label={DECISIONS_COPY.unsure(treatment.sourceTitle)} style={{ display: "inline-flex", gap: 6, flexShrink: 0 }}>
            {[
              { key: "pair", label: DECISIONS_COPY.pair, run: () => decisions.pair(node.id, treatment.sourceNodeId) },
              { key: "new", label: DECISIONS_COPY.keepNew, run: () => decisions.keepNew(node.id) },
            ].map((action) => (
              <button
                key={action.key}
                type="button"
                data-testid={`rebuild-${action.key}`}
                onClick={(event) => {
                  event.stopPropagation();
                  action.run();
                }}
                style={{ background: "none", border: 0, padding: 0, font: "inherit", fontSize: 11, color: t.lit, textDecoration: "underline", cursor: "pointer" }}
              >
                {action.label}
              </button>
            ))}
          </span>
        ) : null}

        <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label={`Actions for ${node.title || node.type}`}
              style={{ ...iconButton, color: t.text2, fontSize: 13, lineHeight: 1 }}
            >
              ⋯
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            data-visual-slot="modal-surface"
            style={{ fontFamily: "inherit" }}
          >
            <DropdownMenuItem
              onSelect={() => drag.moveToTray(node.id)}
              style={{ ...body, fontSize: 12, color: t.text, cursor: "pointer" }}
            >
              Move to tray
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() => {
                // A leaf goes straight away; anything with descendants asks
                // first, because the cascade takes them all.
                if (descendants > 0) setConfirmOpen(true);
                else deleteNode();
              }}
              style={{ ...body, fontSize: 12, color: t.catBreakage, cursor: "pointer" }}
            >
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent data-visual-slot="modal-surface" style={{ fontFamily: "inherit" }}>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Delete “{node.title || node.type}” and everything under it?
            </AlertDialogTitle>
            <AlertDialogDescription>
              This node has {descendants === 1 ? "1 node" : `${descendants} nodes`} nested
              under it. Deleting it removes{" "}
              {descendants === 1 ? "both of them" : `all ${descendants + 1} of them`}. This
              cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep them</AlertDialogCancel>
            {/* --on-action is the measured ink for a filled control; "#fff" was
                a guess that happened to pass on one ground. */}
            <AlertDialogAction
              onClick={deleteNode}
              style={{ background: t.catBreakage, color: t.onAction }}
            >
              Delete {descendants + 1} nodes
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
