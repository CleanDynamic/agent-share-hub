/* TR-07 Part 3: a workflow's graph, drawn from the edges the file holds and no others. Nodes stand in rows, each under what leads to it.
   A link to the next row goes straight down; any other (a jump, or a loop back up) goes round the right side, so none passes behind a
   node it does not touch. It is a picture: the node list says the same in words. */

import { useId, type CSSProperties } from "react";

import { WORKFLOW_COPY, graphPlacesOf, type WorkflowEdgeFact, type WorkflowFacts } from "@/lib/build/workflowFacts";
import { t } from "@/lib/theme/tokens";
import { DM_MONO, FIGTREE, textStep } from "@/lib/theme/type";

import { BOX, QUIET } from "./windowParts";

const G = { width: 168, height: 40, across: 24, down: 48, pad: 16, lane: 14 } as const;
const NAME_MAX = 19;
const short = (words: string): string => (words.length > NAME_MAX ? `${words.slice(0, NAME_MAX - 1).trimEnd()}…` : words);
const WORDS: CSSProperties = { fontFamily: FIGTREE, fontSize: textStep.meta, fill: t.text };

export function WorkflowGraph({ facts }: { facts: Pick<WorkflowFacts, "nodes" | "edges"> }) {
  const arrow = useId();
  if (facts.edges.length === 0) return <p style={QUIET}>{WORKFLOW_COPY.noEdges}</p>;
  const places = graphPlacesOf(facts.nodes.length, facts.edges);
  const of = (at: number) => places[at - 1];
  const left = (at: number) => G.pad + of(at).column * (G.width + G.across);
  const top = (at: number) => G.pad + of(at).row * (G.height + G.down);
  const inner = G.pad + (Math.max(...places.map((place) => place.column)) + 1) * (G.width + G.across) - G.across;
  const near = (edge: WorkflowEdgeFact) => of(edge.to).row === of(edge.from).row + 1;
  const far = facts.edges.filter((edge) => !near(edge));
  const width = inner + (far.length > 0 ? G.lane * (far.length + 1) : 0) + G.pad;
  const height = G.pad * 2 + (Math.max(...places.map((place) => place.row)) + 1) * (G.height + G.down) - G.down + (far.some((edge) => of(edge.from).row === Math.max(...places.map((place) => place.row))) ? G.pad : 0);

  const lineOf = (edge: WorkflowEdgeFact) => {
    const from = { x: left(edge.from) + G.width / 2, y: top(edge.from) + G.height };
    const to = { x: left(edge.to) + G.width / 2, y: top(edge.to) };
    if (near(edge)) {
      const bend = G.down / 2;
      return { d: `M${from.x} ${from.y}C${from.x} ${from.y + bend} ${to.x} ${to.y - bend} ${to.x} ${to.y}`, label: { x: to.x + 8, y: to.y - 10 } };
    }
    const lane = inner + G.lane * (far.indexOf(edge) + 1);
    const start = { x: from.x + 12, y: from.y + 12 };
    return { d: `M${start.x} ${from.y}V${start.y}H${lane}V${to.y - 12}H${to.x + 12}V${to.y}`, label: { x: start.x + 6, y: start.y + 14 } };
  };

  return (
    <div data-testid="workflow-graph" tabIndex={0} role="region" aria-label={WORKFLOW_COPY.views.graph} style={{ ...BOX, overflowX: "auto" }}>
      <svg role="img" aria-label={WORKFLOW_COPY.graph(facts.nodes.length, facts.edges.length)} width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ display: "block" }}>
        <defs>
          <marker id={arrow} viewBox="0 0 8 8" refX={7} refY={4} markerWidth={8} markerHeight={8} orient="auto">
            <path d="M1 1 7 4 1 7" fill="none" style={{ stroke: t.label }} />
          </marker>
        </defs>
        {facts.edges.map((edge, at) => {
          const line = lineOf(edge);
          return (
            <g key={at} data-testid="workflow-edge">
              <path d={line.d} fill="none" markerEnd={`url(#${arrow})`} style={{ stroke: t.label, strokeWidth: 1.25 }} />
              {edge.label ? <text x={line.label.x} y={line.label.y} style={{ ...WORDS, fill: t.text2 }}>{edge.label}</text> : null}
            </g>
          );
        })}
        {facts.nodes.map((node) => (
          <g key={node.key}>
            <title>{node.name}</title>
            <rect x={left(node.at)} y={top(node.at)} width={G.width} height={G.height} rx={8} style={{ fill: t.control, stroke: t.hairline }} />
            <text x={left(node.at) + 10} y={top(node.at) + 24.5} style={{ ...WORDS, fontFamily: DM_MONO, fill: t.text2 }}>{node.at}</text>
            <text x={left(node.at) + 32} y={top(node.at) + 24.5} style={WORDS}>{short(node.name)}</text>
          </g>
        ))}
      </svg>
    </div>
  );
}
