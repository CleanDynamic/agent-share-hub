// StepLinks: Sent with it, Made, Made by and Used in, a label column and the pieces wrapping beside it (ST-02 Part 2, ST-03 Part 2).
//
// A line with nothing in it is not drawn. A piece is the tile's number badge and, for what was sent or made, its chip in the colour the
// page gives that output; a step that made it or uses it is its number alone. Every one is a button: a step moves the viewer to it, a
// piece inside one (6.2) opens its own window above.

import type { CSSProperties } from "react";

import { PICTURE_INK } from "@/components/post/media/shade";
import { STEP } from "@/components/post/media/viewerRecipe";
import { useResolvedTheme } from "@/contexts/ThemeContext";
import type { Step } from "@/lib/build/graph";
import type { TasksGroup } from "@/lib/build/groupTasks";
import { EDGES_COPY, takenOrderOf } from "@/lib/build/stepEdges";
import type { StepViewerLink, StepViewerStep } from "@/lib/build/stepViewer";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { r } from "@/lib/theme/radius";
import { t } from "@/lib/theme/tokens";
import { DM_MONO } from "@/lib/theme/type";
import { OutputChip } from "@/pages/site/build/EdgeTabs";
import { fileInk } from "@/pages/site/compose/canvasRecipes";
import { NumberBadge } from "@/pages/site/compose/tileRecipes";

import { ShowMany, useManyTasks } from "../ManyTasks";
import { STEP_VIEWER_COPY } from "./stepViewerCopy";

const L = STEP.links;

export interface StepLinksProps {
  item: StepViewerStep;
  phone: boolean;
  steps: readonly Step[];
  names: Readonly<Record<string, string>>;
  /** Whether a press has somewhere to go: a tool with no window of its own is words, not a button. */
  canOpen: (link: StepViewerLink) => boolean;
  onGo: (link: StepViewerLink) => void;
  /** LP-12: opens a window by its address: a list of more than ten tasks, in place of a chip for each. */
  onOpen: (to: string) => void;
}

/** A line's label, and the session after a branch. */
const labelStyle = (phone: boolean): CSSProperties => ({ fontFamily: DM_MONO, fontSize: phone ? L.labelPhone : L.labelDesktop, lineHeight: `${L.line}px`, ...(phone ? { color: PICTURE_INK, opacity: 0.64 } : { color: t.label }) });

function Piece({ link, chip, ink, phone, onGo }: { link: StepViewerLink; chip: boolean; ink: string | null; phone: boolean; onGo: (() => void) | null }) {
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  const name = link.session !== undefined ? `${link.name}, ${EDGES_COPY.branch} · ${EDGES_COPY.session(link.session)}` : link.number ? (/\./.test(link.number) ? `${link.number}, ${link.name}` : `Step ${link.number}, ${link.name}`) : link.name;
  const style: CSSProperties = { appearance: "none", border: 0, margin: 0, padding: 0, background: "none", display: "inline-flex", alignItems: "center", gap: L.pieceGap, minWidth: 0, maxWidth: "100%", minHeight: L.line, cursor: "pointer", borderRadius: r.chip, ...ring(state.focusVisible) };
  const face = (
    <>
      {link.number ? <NumberBadge>{link.number}</NumberBadge> : null}
      {chip || !link.number ? <OutputChip name={link.name} ink={ink ?? t.text2} edge={ink ? undefined : t.line} cut /> : null}
      {/* LP-03: a session's branch says which session, as a step's inputs line does. */}
      {link.session === undefined ? null : <span aria-hidden="true" style={{ ...labelStyle(phone), flexShrink: 0 }}>{EDGES_COPY.sessionMark(link.session)}</span>}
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

export function StepLinks({ item, phone, steps, names, canOpen, onGo, onOpen }: StepLinksProps) {
  const many = useManyTasks(item.id);
  const theme = useResolvedTheme();
  const order = takenOrderOf({ steps, names });
  const inkOf = (id: string) => (order.has(id) ? fileInk(order.get(id) as number, theme) : null);
  const lines: { label: string; links: readonly StepViewerLink[]; chip: boolean; many?: readonly TasksGroup[] }[] = [
    { label: STEP_VIEWER_COPY.sentWith, links: item.sentWith.filter((link) => !many.ids.has(link.id)), chip: true, many: many.groups },
    { label: STEP_VIEWER_COPY.made, links: item.made, chip: true },
    { label: STEP_VIEWER_COPY.madeBy, links: item.madeBy ? [item.madeBy] : [], chip: false },
    { label: STEP_VIEWER_COPY.usedIn, links: item.usedIn, chip: false },
  ].filter((line) => line.links.length + (line.many?.length ?? 0) > 0);
  if (lines.length === 0) return null;
  return (
    <dl data-step-links="" style={{ display: "grid", gridTemplateColumns: "max-content minmax(0, 1fr)", columnGap: L.columnGap, rowGap: L.rowGap, margin: 0 }}>
      {lines.map((line) => (
        <div key={line.label} style={{ display: "contents" }}>
          <dt style={labelStyle(phone)}>{line.label}</dt>
          <dd style={{ margin: 0, display: "flex", flexWrap: "wrap", alignItems: "center", gap: L.rowGap, minWidth: 0 }}>
            {line.links.map((link) => (
              <Piece key={link.id} link={link} chip={line.chip} ink={inkOf(link.id)} phone={phone} onGo={canOpen(link) ? () => onGo(link) : null} />
            ))}
            {line.many?.map((group) => <ShowMany key={group.id} group={group} phone={phone} onOpen={onOpen} />)}
          </dd>
        </div>
      ))}
    </dl>
  );
}
