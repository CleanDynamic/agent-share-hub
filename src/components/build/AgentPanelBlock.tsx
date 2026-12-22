/* AG-07: one block of an agent's or a team's panel (Setup, Access, Work, Output), drawn the same in the composer's panel and in the
   build page's window. The host draws the heading, in its own step. What each block says is `agentPanelOf`'s; nothing is decided here. */

import type { ReactNode } from "react";

import { useIsPhone } from "@/components/shell/useMinWidth";
import { TeamSentences } from "./TeamSentences";
import { AGENT_PANEL_COPY, type AgentPanel, type PanelBlock, type PanelRow } from "@/lib/build/agentPanel";
import { VisuallyHidden } from "@/components/brand/VisuallyHidden";
import { t } from "@/lib/theme/tokens";
import { textStep } from "@/lib/theme/type";
import { useKeptOpen } from "@/pages/site/compose/detailsMeasured";
import { TextButton } from "@/pages/site/compose/composeControls";
import { BADGE, BLOCK_PART, LINK_ROW, LIST_NAME, LIST_ROW, PLAIN_LINE, PLAIN_LINES, PROSE, ROW_LABEL, ROW_VALUE, SMALL_HEAD, SOURCED_ROW, SOURCED_VALUE, SOURCE_LINE } from "@/pages/site/compose/detailsRecipes";
import { text } from "@/pages/site/compose/refinedStyles";
import { textLinkBox } from "@/pages/site/compose/tileRecipes";

/** An underlined text link of the panel: "Show the instructions", "Answer". */
export function PanelLink({ onClick, expanded, children }: { onClick: () => void; expanded?: boolean; children: ReactNode }) {
  const phone = useIsPhone();
  return (
    <TextButton target={phone} underline aria-expanded={expanded} onClick={onClick} style={{ ...textLinkBox(phone), ...text(textStep.meta, 500, t.text), textAlign: "left" }}>
      {children}
    </TextButton>
  );
}

/** A label and its value, the source under the value. A label its row above already said is kept for a screen reader only. */
function Rows({ rows }: { rows: readonly PanelRow[] }) {
  if (rows.length === 0) return null;
  return (
    <div role="list">
      {rows.map((row, at) => (
        <div key={`${row.key}:${at}`} role="listitem" data-testid="details-row" data-row={row.label} data-missing={row.missing} style={SOURCED_ROW}>
          <span style={ROW_LABEL}>{at > 0 && rows[at - 1].label === row.label ? <VisuallyHidden>{row.label}</VisuallyHidden> : row.label}</span>
          <span style={SOURCED_VALUE}>
            <span style={row.missing ? { ...ROW_VALUE, color: t.label } : ROW_VALUE}>{row.value}</span>
            {row.source ? (
              <span data-testid="row-source" style={SOURCE_LINE}>
                {row.source}
              </span>
            ) : null}
          </span>
        </div>
      ))}
    </div>
  );
}

function Inside({ inside, onSelect }: { inside: NonNullable<AgentPanel["work"]["inside"]>; onSelect?: (id: string) => void }) {
  return (
    <div style={BLOCK_PART}>
      <h5 style={SMALL_HEAD}>{inside.label}</h5>
      <div role="list" aria-label={inside.label}>
        {inside.items.map((item) => {
          const body = (
            <>
              <span style={BADGE}>{item.number}</span>
              <span style={LIST_NAME}>{item.name}</span>
            </>
          );
          return (
            <div key={item.id} role="listitem">
              {onSelect ? (
                <button type="button" data-testid="details-link" data-hit="" onClick={() => onSelect(item.id)} style={{ ...LIST_ROW, ...LINK_ROW }}>
                  {body}
                </button>
              ) : (
                <div style={LIST_ROW}>{body}</div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Work({ work, onSelect }: { work: AgentPanel["work"]; onSelect?: (id: string) => void }) {
  const [open, toggle] = useKeptOpen("instructions");
  return (
    <>
      <Rows rows={work.rows} />
      {work.happens.length > 0 ? (
        <div style={BLOCK_PART}>
          <h5 style={SMALL_HEAD}>{AGENT_PANEL_COPY.happens}</h5>
          <TeamSentences sentences={work.happens} />
        </div>
      ) : null}
      {work.instructions ? (
        <div style={BLOCK_PART}>
          <PanelLink expanded={open} onClick={toggle}>
            {open ? AGENT_PANEL_COPY.hideInstructions : AGENT_PANEL_COPY.showInstructions}
          </PanelLink>
          {open ? (
            <p data-testid="panel-instructions" style={{ ...PROSE, ...BLOCK_PART }}>
              {work.instructions}
            </p>
          ) : null}
        </div>
      ) : null}
      {work.inside ? <Inside inside={work.inside} onSelect={onSelect} /> : null}
      {work.limits.length > 0 ? (
        <div style={BLOCK_PART}>
          <h5 style={SMALL_HEAD}>{AGENT_PANEL_COPY.limits}</h5>
          <div role="list" aria-label={AGENT_PANEL_COPY.limits} style={PLAIN_LINES}>
            {work.limits.map((limit, at) => (
              <p key={at} role="listitem" style={PLAIN_LINE}>
                {limit}
              </p>
            ))}
          </div>
        </div>
      ) : null}
    </>
  );
}

export interface AgentPanelBlockProps {
  panel: AgentPanel;
  block: PanelBlock;
  /** Open a task or an agent of the team. Absent: they are plain. */
  onSelect?: (id: string) => void;
  /** The builder's: open the window at the question about the output. Absent: no link. */
  onAnswer?: () => void;
  /** AG-05: under the Access lines, the builder's "Add the reviewer as a Check". */
  accessFoot?: ReactNode;
}

export function AgentPanelBlock({ panel, block, onSelect, onAnswer, accessFoot }: AgentPanelBlockProps) {
  switch (block) {
    case "setup":
      return <Rows rows={panel.setup} />;
    case "access":
      return (
        <div data-testid="details-access" style={PLAIN_LINES}>
          {panel.access.map((line, at) => (
            <p key={at} data-missing={line.missing} style={line.missing ? { ...PLAIN_LINE, color: t.label } : PLAIN_LINE}>
              {line.text}
              {line.how ? <span style={text(textStep.meta, 400, t.label)}>{` · ${line.how}`}</span> : null}
            </p>
          ))}
          {accessFoot}
        </div>
      );
    case "work":
      return <Work work={panel.work} onSelect={onSelect} />;
    default:
      return (
        <div data-testid="details-output" style={PLAIN_LINES}>
          <p data-missing={panel.output.missing} style={{ ...PLAIN_LINE, whiteSpace: "pre-wrap", ...(panel.output.missing ? { color: t.label } : null) }}>
            {panel.output.value}
          </p>
          {panel.output.source ? <span data-testid="row-source" style={{ ...SOURCE_LINE, textAlign: "left" }}>{panel.output.source}</span> : null}
          {panel.output.missing && onAnswer ? <PanelLink onClick={onAnswer}>{AGENT_PANEL_COPY.answer}</PanelLink> : null}
        </div>
      );
  }
}
