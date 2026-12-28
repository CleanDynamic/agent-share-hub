// SampleSheet: a dataset's sample rows as a table that fills the stage (VW-07). Nothing in it wraps: it scrolls sideways and down, with
// its headings kept over the rows and the row numbers kept beside them. On the phone it runs edge to edge.

import type { CSSProperties } from "react";

import { VisuallyHidden } from "@/components/brand/VisuallyHidden";
import { DATASET, OUTPUT } from "@/components/post/media/viewerRecipe";
import type { DatasetItem } from "@/lib/build/datasetItem";
import { t } from "@/lib/theme/tokens";
import { DM_MONO } from "@/lib/theme/type";

import { useOverflow } from "../stepViewer/StepCard";
import { DATASET_VIEWER_COPY as COPY } from "./datasetViewerCopy";

const D = DATASET;
const RULE = `inset 0 -1px 0 ${t.hairline}`;

export function SampleSheet({ item, phone, live }: { item: DatasetItem; phone: boolean; live: boolean }) {
  // Where every row is in view, a finger moving down is the viewer's own, to close it.
  const { el, over } = useOverflow();
  const cell: CSSProperties = { padding: `${D.cellPaddingY}px ${D.cellPaddingX}px`, whiteSpace: "pre", textAlign: "left", fontWeight: 400, background: t.surface, boxShadow: RULE };
  const head: CSSProperties = { ...cell, padding: `${D.headPaddingY}px ${D.cellPaddingX}px`, color: t.label, position: "sticky", top: 0, zIndex: 1 };
  const number: CSSProperties = { ...cell, padding: `${D.cellPaddingY}px ${D.numberPaddingX}px`, textAlign: "right", color: t.label, position: "sticky", left: 0 };
  const named = item.columns.some((column) => column.name);
  return (
    <div
      ref={el}
      data-viewer-media=""
      data-viewer-scroll="edge"
      {...(live ? { "data-viewer-item-scroll": "" } : null)}
      role="region"
      aria-label={COPY.sample(item.name)}
      tabIndex={live ? 0 : undefined}
      style={{ width: "100%", height: "100%", minHeight: 0, boxSizing: "border-box", overflow: "auto", overscrollBehavior: "contain", touchAction: over ? "pan-x pan-y" : "pan-x", borderRadius: OUTPUT.video.radius, background: t.surface, color: t.text, outlineOffset: 2 }}
    >
      <table data-viewer-rest="" style={{ borderCollapse: "separate", borderSpacing: 0, minWidth: "100%", fontFamily: DM_MONO, fontSize: phone ? D.phoneTextSize : D.textSize, lineHeight: `${D.textLine}px`, fontVariantNumeric: "tabular-nums" }}>
        {named ? (
          <thead>
            <tr>
              <th scope="col" style={{ ...head, padding: `${D.headPaddingY}px ${D.numberPaddingX}px`, left: 0, zIndex: 2 }}>
                <VisuallyHidden>{COPY.row}</VisuallyHidden>
              </th>
              {item.columns.map((column, at) => (
                <th key={at} scope="col" style={{ ...head, textAlign: column.numeric ? "right" : "left" }}>
                  {column.name}
                </th>
              ))}
            </tr>
          </thead>
        ) : null}
        <tbody>
          {item.rows.map((row, at) => (
            <tr key={at}>
              <th scope="row" style={number}>
                {at + 1}
              </th>
              {row.map((value, column) => (
                <td key={column} style={{ ...cell, textAlign: item.columns[column].numeric ? "right" : "left" }}>
                  {value}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
