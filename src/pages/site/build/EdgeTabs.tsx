/* MV-03 — one edge's file tabs (README decision 4; source/EdgeTabs.tsx.txt). The Map and the List draw them with this one
   component. Centred on the tile and sitting on its border: 6px outside it, 10px on it. Up to three side by side; further rows
   stack away from the edge, each overlapping the one before by 3px, the row on the border in front. Pointing at a tab or
   focusing it opens it to the full name and the step it came from or goes to. */

import { useState, type CSSProperties } from "react";

import { linkRow, stepOfTab } from "@/components/build/edgeLink";

import { EDGE_TABS_LAYER, MAX_ROWS, TAB_HEIGHT, TAB_OUTSIDE, TAB_STEP, tabRows, type EdgeTab } from "@/lib/build/edgeStack";
import { t } from "@/lib/theme/tokens";
import { DM_MONO } from "@/lib/theme/type";

import { MOMENT_MAP } from "./momentMapRecipes";

const T = MOMENT_MAP.tab;

export interface EdgeTabsProps {
  tabs: readonly EdgeTab[];
  edge: "top" | "bottom";
  /** How far in from the tile's sides the row may reach. */
  inset?: number;
  /** A click on a tab selects the step it points to. */
  onSelect?: (id: string) => void;
  label?: string;
}

export function EdgeTabs({ tabs, edge, inset = T.inset, onSelect, label }: EdgeTabsProps) {
  const rows = tabRows(tabs);
  const ordered = edge === "top" ? [...rows].reverse() : rows;
  const on = `calc(100% - ${TAB_HEIGHT - TAB_OUTSIDE}px)`;
  return (
    <div
      role="group"
      data-edge-tabs={edge}
      aria-label={label}
      style={{ position: "absolute", ...(edge === "top" ? { bottom: on } : { top: on }), left: inset, right: inset, zIndex: EDGE_TABS_LAYER, display: "flex", flexDirection: "column", alignItems: "center", pointerEvents: "none" }}
    >
      {ordered.map((row, i) => {
        const fromEdge = edge === "top" ? ordered.length - 1 - i : i;
        return (
          <div
            key={row.map((tab) => tab.key).join("|")}
            data-tab-row={fromEdge}
            style={{ display: "flex", gap: T.gap, justifyContent: "center", maxWidth: "100%", marginTop: i === 0 ? 0 : TAB_STEP - TAB_HEIGHT, position: "relative", zIndex: MAX_ROWS - fromEdge }}
          >
            {row.map((tab) => (
              <Tab key={tab.key} tab={tab} onSelect={onSelect} />
            ))}
          </div>
        );
      })}
    </div>
  );
}

/** LC-03 (R5): the tag's own look, used by the tab on an edge and by the chip in running text, so the two cannot differ in size. */
export function tagStyle(ink: string): CSSProperties {
  return {
    display: "inline-flex",
    alignItems: "center",
    gap: 5,
    height: TAB_HEIGHT,
    padding: `0 ${T.pad}px`,
    borderRadius: T.radius,
    background: t.bg,
    boxShadow: `inset 0 0 0 1px ${ink}`,
    fontFamily: DM_MONO,
    fontSize: T.font,
    lineHeight: `${TAB_HEIGHT}px`,
    color: ink,
    whiteSpace: "nowrap",
  };
}

/** LC-03: an output named in running text, as the tag on a tile's edge, inline and the same size. */
/** ST-02: `edge` is its hairline where the page gives it no colour; `cut` ends a long name with an ellipsis at its row's width. */
export function OutputChip({ name, ink, id, edge, cut = false }: { name: string; ink: string; id?: string; edge?: string; cut?: boolean }) {
  return (
    <span
      data-output-chip={id ?? ""}
      data-edge-tag-size=""
      style={{ ...tagStyle(ink), verticalAlign: "middle", margin: "0 1px", ...(edge ? { boxShadow: `inset 0 0 0 1px ${edge}` } : null), ...(cut ? { display: "inline-block", boxSizing: "border-box", minWidth: 0, maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis" } : null) }}
    >
      {name}
    </span>
  );
}

function Tab({ tab, onSelect }: { tab: EdgeTab; onSelect?: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const ink = tab.colour ?? t.text2;
  const full = tab.title ?? (tab.note ? `${tab.name}, ${tab.note}` : tab.name);
  const selects = Boolean(onSelect && tab.open);
  return (
    <button
      type="button"
      data-hit=""
      data-edge-tab={tab.key}
      data-open={open ? "true" : "false"}
      title={full}
      aria-label={full}
      onMouseEnter={(event) => {
        setOpen(true);
        const step = stepOfTab(event.currentTarget);
        if (step) linkRow(step, tab.key, true);
      }}
      onMouseLeave={(event) => {
        setOpen(false);
        const step = stepOfTab(event.currentTarget);
        if (step) linkRow(step, tab.key, false);
      }}
      onFocus={(event) => {
        setOpen(true);
        const step = stepOfTab(event.currentTarget);
        if (step) linkRow(step, tab.key, true);
      }}
      onBlur={(event) => {
        setOpen(false);
        const step = stepOfTab(event.currentTarget);
        if (step) linkRow(step, tab.key, false);
      }}
      onClick={(event) => {
        event.stopPropagation();
        if (selects && tab.open) onSelect?.(tab.open);
      }}
      style={{
        ...tagStyle(ink),
        pointerEvents: "auto",
        cursor: selects ? "pointer" : "default",
        border: "none",
        minWidth: 0,
        maxWidth: open ? "none" : T.nameCut,
        flexShrink: open ? 0 : 1,
        position: "relative",
        zIndex: open ? 5 : undefined,
      }}
    >
      <span style={{ overflow: "hidden", textOverflow: "ellipsis", minWidth: T.nameMin }}>{tab.name}</span>
      {open && tab.note ? <span style={{ color: t.text2, flexShrink: 0 }}>{tab.note}</span> : null}
    </button>
  );
}
