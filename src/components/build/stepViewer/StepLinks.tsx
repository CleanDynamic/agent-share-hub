// StepLinks: Sent with it, Made, Came back from and Used in, as the panel's rows (ST-03 Part 2, VW-01).
//
// A row with nothing in it is not drawn. A piece is its number badge and, for what was sent or made, its name; a step that made it or
// uses it is its number alone. Every one is a button: a step moves the viewer to it, a piece inside one (6.2) opens its own window
// above.

import type { CSSProperties } from "react";

import type { ViewerRow } from "@/components/post/media/viewerItem";
import { PANEL } from "@/components/post/media/viewerRecipe";
import { EDGES_COPY } from "@/lib/build/stepEdges";
import type { StepViewerLink, StepViewerStep } from "@/lib/build/stepViewer";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { r } from "@/lib/theme/radius";
import { t } from "@/lib/theme/tokens";
import { DM_MONO, FIGTREE } from "@/lib/theme/type";
import { NumberBadge } from "@/pages/site/compose/tileRecipes";

import type { useLinksHeld } from "../DefinedLinks";
import { ShowMany, manyTasksOf } from "../ManyTasks";
import { STEP_VIEWER_COPY } from "./stepViewerCopy";

const L = PANEL.rows;

export interface StepRowsArgs {
  /** `useLinksHeld`'s: the groups a step holds. */
  groups: ReturnType<typeof useLinksHeld>["groups"];
  /** Whether a press has somewhere to go: a tool with no window of its own is words, not a button. */
  canOpen: (link: StepViewerLink) => boolean;
  onGo: (link: StepViewerLink) => void;
  /** LP-12: opens a window by its address: a list of more than ten tasks, in place of a piece for each. */
  onOpen: (to: string) => void;
}

/** VW-05: the code viewer's rows name steps with it too. */
export function StepPiece({ link, named, onGo }: { link: StepViewerLink; named: boolean; onGo: (() => void) | null }) {
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  const name = link.session !== undefined ? `${link.name}, ${EDGES_COPY.branch} · ${EDGES_COPY.session(link.session)}` : link.number ? (/\./.test(link.number) ? `${link.number}, ${link.name}` : `Step ${link.number}, ${link.name}`) : link.name;
  const style: CSSProperties = { appearance: "none", border: 0, margin: 0, padding: 0, background: "none", display: "inline-flex", alignItems: "center", gap: L.pieceGap, minWidth: 0, maxWidth: "100%", minHeight: L.labelLine, cursor: "pointer", borderRadius: r.chip, fontFamily: FIGTREE, fontSize: L.valueSize, lineHeight: `${L.valueLine}px`, color: t.text, textAlign: "left", ...ring(state.focusVisible) };
  const face = (
    <>
      {link.number ? <NumberBadge>{link.number}</NumberBadge> : null}
      {named || !link.number ? <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{link.name}</span> : null}
      {/* LP-03: a session's branch says which session, as a step's inputs line does. */}
      {link.session === undefined ? null : <span aria-hidden="true" style={{ flexShrink: 0, fontFamily: DM_MONO, fontSize: L.labelSize, color: t.label }}>{EDGES_COPY.sessionMark(link.session)}</span>}
    </>
  );
  if (!onGo)
    return (
      <span data-step-piece={link.id} title={name} style={{ ...style, cursor: "default" }}>
        {face}
      </span>
    );
  return (
    <button type="button" data-step-piece={link.id} data-hit="" title={name} aria-label={name} onClick={onGo} {...handlers} style={style}>
      {face}
    </button>
  );
}

export function stepRowsOf(item: StepViewerStep, { groups, canOpen, onGo, onOpen }: StepRowsArgs): ViewerRow[] {
  const many = manyTasksOf(groups, item.id);
  return [
    { label: STEP_VIEWER_COPY.sentWith, links: item.sentWith.filter((link) => !many.ids.has(link.id)), named: true, many: many.groups },
    { label: STEP_VIEWER_COPY.made, links: item.made, named: true, many: [] },
    { label: STEP_VIEWER_COPY.madeBy, links: item.madeBy ? [item.madeBy] : [], named: false, many: [] },
    { label: STEP_VIEWER_COPY.usedIn, links: item.usedIn, named: false, many: [] },
  ]
    .filter((row) => row.links.length + row.many.length > 0)
    .map((row) => ({
      label: row.label,
      value: (
        <>
          {row.links.map((link) => (
            <StepPiece key={link.id} link={link} named={row.named} onGo={canOpen(link) ? () => onGo(link) : null} />
          ))}
          {row.many.map((group) => (
            <ShowMany key={group.id} group={group} phone={false} onOpen={onOpen} />
          ))}
        </>
      ),
    }));
}
