/* Synth 14: the family of a build, as a tree or as an indented list.

   TREE: generations in rows; each node a 150-wide Card button (radius 12, 10px 12px): the name 13/600 and "@maker" 13 Text
   3. Lines from parent to child in 1.5px `--tree-line`. The reader's draft is a dashed node (1px `--field-edge`, no fill),
   "Your rebuild", under its source, joined by a dashed line. On the lineage page the chosen node is Raised with a 2px Mint
   ring. No lamps and no reproduced counts. The tree scrolls sideways inside its panel when the family is wider than it.

   LIST: the same family indented 16px a generation, each row the name and the maker.

   ON THE LINEAGE PAGE a node is a choice rather than a way out: `onSelect` turns every node into a button.

   PURE. */

import { PageEmpty, PageState } from "@/components/pagestate/PageState";
import { readOf } from "@/components/pagestate/pageStateModel";
import { useState, type CSSProperties, type ReactNode } from "react";
import { Link } from "react-router-dom";

import type { PanelFailure } from "@/components/pagestate/PageState";
import { LoadingRegion, Skeleton } from "@/components/brand/Skeleton";
import { Segmented, type SegmentedItem } from "@/components/brand/Segmented";
import type { PageFit } from "@/components/shell/siteFrameFit";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { r } from "@/lib/theme/radius";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";

import {
  CANVAS_HEIGHT,
  NODE_WIDTH,
  TREE_MAX_NODES,
  familyFact,
  familyRows,
  familyStats,
  layoutFamily,
  type FamilyNodeView,
} from "./rebuildModel";

export type FamilyReading = "tree" | "list";

const READINGS: readonly SegmentedItem<FamilyReading>[] = [
  { value: "tree", label: "Tree" },
  { value: "list", label: "List" },
];

/** The name on a node: 13 / 600. */
const nodeTitle: CSSProperties = {
  fontFamily: FIGTREE,
  fontSize: 13,
  fontWeight: 600,
  lineHeight: "16px",
  color: t.text,
  whiteSpace: "nowrap",
  overflow: "hidden",
  textOverflow: "ellipsis",
};

/** What a node is called: the reader's draft is "Your rebuild". */
const nodeName = (node: FamilyNodeView) => (node.draft ? "Your rebuild" : node.title);

/** G7: the name follows what the node draws, in its order: the name, then the maker. */
function nodeLabel(node: FamilyNodeView): string {
  return node.note ? `${nodeName(node)}, ${node.maker}, ${node.note}` : `${nodeName(node)}, ${node.maker}`;
}

/** CN-02 H25: the meta line under the maker, cloned from it: what the branch changed. */
const noteLine: CSSProperties = { display: "block", fontFamily: FIGTREE, fontSize: 13, lineHeight: "16px", color: t.label, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" };

/* ── one node, as a link or as a choice ── */

function NodeTarget({
  node,
  style,
  onSelect,
  selected,
  children,
}: {
  node: FamilyNodeView;
  style: CSSProperties;
  onSelect?: (id: string) => void;
  selected?: boolean;
  /** Kept for callers. */
  list?: boolean;
  children: ReactNode;
}) {
  const { state, handlers } = useInteractive<HTMLAnchorElement & HTMLButtonElement>();
  const common = {
    "data-testid": "family-node",
    "data-node-id": node.id,
    "data-draft": node.draft ? "" : undefined,
    "aria-label": nodeLabel(node),
    "aria-current": node.current ? ("page" as const) : undefined,
    ...handlers,
  };
  if (onSelect) {
    return (
      <button
        type="button"
        {...common}
        aria-pressed={Boolean(selected)}
        onClick={() => onSelect(node.id)}
        style={{ ...style, cursor: "pointer", textAlign: "left", font: "inherit", color: t.text, ...ring(state.focusVisible) }}
      >
        {children}
      </button>
    );
  }
  return (
    <Link to={node.to} {...common} style={{ ...style, textDecoration: "none", color: t.text, ...ring(state.focusVisible) }}>
      {children}
    </Link>
  );
}

/** How a node is painted: the draft dashed with no fill; the chosen node Raised with a 2px Mint ring; the rest Card. */
function paint(node: FamilyNodeView, selected: boolean): CSSProperties {
  if (node.draft) return { background: "transparent", border: `1px dashed ${t.fieldEdge}` };
  if (selected) return { background: t.control, border: "1px solid transparent", boxShadow: `0 0 0 2px ${t.brandAccent}` };
  return { background: t.treeNode, border: "1px solid transparent" };
}

/* ── the tree ── */

function TreeNode({
  node,
  x,
  y,
  onSelect,
  selected,
}: {
  node: FamilyNodeView;
  x: number;
  y: number;
  onSelect?: (id: string) => void;
  selected: boolean;
}) {
  return (
    <NodeTarget
      node={node}
      onSelect={onSelect}
      selected={selected}
      style={{
        position: "absolute",
        left: x,
        top: y,
        width: NODE_WIDTH,
        padding: "10px 12px",
        borderRadius: 12,
        ...paint(node, selected),
        boxSizing: "border-box",
        display: "block",
      }}
    >
      <span style={{ ...nodeTitle, display: "block" }}>{nodeName(node)}</span>
      {/* G7: the space keeps the words apart in the text a voice-control user matches the name against. */}{" "}
      <span style={{ display: "block", fontFamily: FIGTREE, fontSize: 13, lineHeight: "16px", color: t.label, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{node.maker}</span>
      {node.note ? (
        <>
          {" "}
          <span data-testid="family-node-note" style={noteLine}>{node.note}</span>
        </>
      ) : null}
    </NodeTarget>
  );
}

export function FamilyTree({
  root,
  fit = "content",
  selectedId = null,
  onSelect,
}: {
  root: FamilyNodeView;
  fit?: PageFit;
  selectedId?: string | null;
  onSelect?: (id: string) => void;
}) {
  const layout = layoutFamily(root);
  const drafts = new Set(familyRows(root).filter((row) => row.node.draft).map((row) => row.node.id));
  const height = fit === "board" ? CANVAS_HEIGHT : Math.max(CANVAS_HEIGHT, layout.height);
  return (
    <div
      data-testid="family-tree"
      role="group"
      aria-label="The family, as a tree"
      style={{ position: "relative", height, marginTop: 16, overflowX: "auto", overflowY: "hidden", padding: "4px 0" }}
    >
      <div style={{ position: "relative", width: layout.width, height, margin: "0 auto" }}>
        <svg width={layout.width} height={height} viewBox={`0 0 ${layout.width} ${height}`} aria-hidden="true" style={{ position: "absolute", inset: 0 }}>
          {layout.links.map((link) => (
            <path key={link.key} d={link.d} fill="none" stroke={t.treeLine} strokeWidth={1.5} strokeDasharray={drafts.has(link.key.split(">")[1]) ? "4 4" : undefined} />
          ))}
        </svg>
        {layout.nodes.map(({ node, x, y }) => (
          <TreeNode key={node.id} node={node} x={x} y={y} onSelect={onSelect} selected={node.id === selectedId} />
        ))}
      </div>
    </div>
  );
}

/* ── the list ── */

export function FamilyList({
  root,
  phone = false,
  selectedId = null,
  onSelect,
}: {
  root: FamilyNodeView;
  phone?: boolean;
  selectedId?: string | null;
  onSelect?: (id: string) => void;
}) {
  return (
    <ol data-testid="family-list" aria-label="The family, oldest first" style={{ listStyle: "none", margin: phone ? "8px 0 0" : "12px 0 0", padding: 0 }}>
      {familyRows(root).map(({ node, depth }) => {
        const selected = node.id === selectedId;
        return (
          <li key={node.id} data-depth={depth} style={{ position: "relative" }}>
            <NodeTarget
              node={node}
              onSelect={onSelect}
              selected={selected}
              style={{
                display: "flex",
                flexDirection: "column",
                justifyContent: "center",
                minHeight: 48,
                width: "100%",
                margin: "2px 0",
                padding: `6px 12px 6px ${12 + 16 * depth}px`,
                borderRadius: 12,
                ...paint(node, selected),
                boxSizing: "border-box",
              }}
            >
              <span style={{ ...nodeTitle, display: "block" }}>{nodeName(node)}</span>{" "}
              <span style={{ fontFamily: FIGTREE, fontSize: 13, lineHeight: "16px", color: t.label }}>{node.maker}</span>
              {node.note ? (
                <>
                  {" "}
                  <span data-testid="family-node-note" style={noteLine}>{node.note}</span>
                </>
              ) : null}
            </NodeTarget>
          </li>
        );
      })}
    </ol>
  );
}

/* ── the panel ── */

export interface FamilyPanelProps {
  root: FamilyNodeView | null;
  fit?: PageFit;
  phone?: boolean;
  /** The lineage page: a node is a choice. */
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  /** Kept for callers. */
  fill?: boolean;
  /** The family is on its way: the head stays, the tree's canvas (or the list's rows) is bones. */
  loading?: boolean;
  /** The family could not be read: said in the panel, with a retry. */
  failure?: PanelFailure;
  /** The page's h1 is this panel's fact (rebuild, lineage); 2 where something else is the page's heading. */
  headingLevel?: 1 | 2;
  /** A quiet line above the heading (the lineage page's link back to its build). */
  above?: ReactNode;
  /** Force a reading: the lineage page on a phone reads the family as a list. */
  reading?: FamilyReading;
}

/** The family before it has arrived. */
function FamilySkeleton({ phone }: { phone: boolean }) {
  return (
    <LoadingRegion what="the family" data-testid="family-loading" style={{ marginTop: 16 }}>
      {phone ? (
        Array.from({ length: 6 }, (_, i) => <Skeleton key={i} height={44} radius={12} style={{ marginBottom: 4 }} />)
      ) : (
        <Skeleton height={CANVAS_HEIGHT} radius={12} />
      )}
    </LoadingRegion>
  );
}

const heading: CSSProperties = { margin: 0, fontFamily: FIGTREE, fontSize: 20, fontWeight: 600, lineHeight: "24px", color: t.text };

export function FamilyPanel({ root, fit = "content", phone = false, selectedId = null, onSelect, loading = false, failure, headingLevel = 2, above, reading: forced }: FamilyPanelProps) {
  const { builds } = familyStats(root);
  const [chosen, setReading] = useState<FamilyReading>(builds > TREE_MAX_NODES ? "list" : "tree");
  const reading = forced ?? chosen;
  const Heading = headingLevel === 1 ? "h1" : "h2";
  /* G25: the count only once the family has loaded. */
  const title = root && !loading && !failure ? familyFact(root) : "The family";
  /* A build nobody has rebuilt is a family of one: nothing to draw, and a line saying so. */
  const lone = Boolean(root) && builds <= 1;

  return (
    <div data-testid="family-panel">
      {above}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, minHeight: 32 }}>
        <Heading style={heading}>{title}</Heading>
        {lone || loading || failure || phone || forced ? null : (
          <Segmented<FamilyReading> items={READINGS} value={reading} onChange={setReading} size={32} fontSize={13} label="Read the family as" />
        )}
      </div>
      {failure ? (
        <PageState read={readOf("error", undefined, failure.onRetry, failure.error)} thing="this family" region="The family" skeleton={null} style={{ paddingTop: 9 }}>
          {() => null}
        </PageState>
      ) : loading ? (
        <FamilySkeleton phone={phone} />
      ) : root && lone ? (
        <PageEmpty line="This build has no rebuilds yet." testId="family-empty" />
      ) : root ? (
        reading === "tree" ? (
          <FamilyTree root={root} fit={fit} selectedId={selectedId} onSelect={onSelect} />
        ) : (
          <FamilyList root={root} phone={phone} selectedId={selectedId} onSelect={onSelect} />
        )
      ) : null}
    </div>
  );
}

export default FamilyPanel;
