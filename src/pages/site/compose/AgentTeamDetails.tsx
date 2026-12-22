/* SV-28: what Details adds for an agent or a team, in its own chunk (the composer's stays within its budget).

   - AG-07: it all stands behind one link at the end of the panel, with what the tile's window holds beyond the four blocks.
   - Hands off to: each rule, "Writer when the draft is complete", with "A person approves first" when it says so (Part 1).
   - Mentions not matched: an "@" name in its instructions (or the team's) that names no agent of the team, or names two (Part 2).
   - Trust boundary: each crossing that starts at this agent, one line each (Part 6). It describes the build; it blocks nothing.
   Plain rows, the window's own section head and type: no new look. */

import { Fragment, useMemo, useState, type ReactNode } from "react";

import { useIsPhone } from "@/components/shell/useMinWidth";
import { readAgentFile } from "@/lib/agents/agentFiles";
import { AGENT_FILE_COPY, agentFileLabel, agentFileOf } from "@/lib/agents/agentSource";
import { PanelLink } from "@/components/build/AgentPanelBlock";
import { AGENT_PANEL_COPY } from "@/lib/build/agentPanel";
import { VERSION_COPY, agentVersionsOf } from "@/lib/build/agentVersions";
import { buildSteps } from "@/lib/build/graph";
import { mentionsOf, MENTIONS_COPY } from "@/lib/build/mentions";
import { agentLabel, agentsOfTeam, handoffsOf, HANDOFF_COPY, teamOfAgent, type TeamNode } from "@/lib/build/teamFields";
import { crossingDetail, trustBoundaryOf, TRUST_COPY } from "@/lib/build/trustBoundary";
import { copyText } from "@/lib/connect/copyText";
import type { NodeTree } from "@/lib/build/types";
import { windowOrder } from "@/lib/build/windowPlace";
import { t } from "@/lib/theme/tokens";

import { PREVIEW } from "@/lib/theme/truncate";

import { TextButton } from "./composeControls";
import { useKeptOpen } from "./detailsMeasured";
import { SECTION_BREAK } from "./detailsRecipes";
import { text } from "./refinedStyles";
import { textLinkBox } from "./tileRecipes";

import { DM_MONO, textStep } from "@/lib/theme/type";
const flat = (nodes: readonly TeamNode[]): TeamNode[] => nodes.flatMap((node) => [node, ...flat(node.children ?? [])]);
const str = (value: unknown): string => (typeof value === "string" ? value : "");

function Section({ title, testId, lines }: { title: string; testId: string; lines: readonly string[] }) {
  if (lines.length === 0) return null;
  return (
    <section data-testid={testId} aria-label={title} style={{ display: "flex", flexDirection: "column", gap: 4, marginTop: 16, paddingTop: 16, borderTop: `1px solid ${t.hairline}` }}>
      <h3 style={{ ...text(textStep.meta, 500, t.label), margin: 0 }}>{title}</h3>
      {lines.map((line, at) => (
        <p key={at} style={{ ...text(textStep.body, 400, t.text), lineHeight: "22px", margin: 0, overflowWrap: "anywhere" }}>
          {line}
        </p>
      ))}
    </section>
  );
}

/** AG-03: the file an agent was read from; its text under "More detail", with its instructions and its whole setup to copy as they were written. */
function SourceFile({ payload }: { payload: unknown }) {
  const [open, toggle] = useKeptOpen("file");
  const [copied, setCopied] = useState<"instructions" | "setup" | "failed" | null>(null);
  const phone = useIsPhone();
  const file = agentFileOf(payload);
  if (!file) return null;
  const link = { ...textLinkBox(phone), ...text(textStep.meta, 500, t.text2) };
  const copy = async (what: "instructions" | "setup", words: string) => setCopied((await copyText(words)) ? what : "failed");
  const instructions = file.text ? readAgentFile(file.text, { path: file.path, as: file.format }).read?.instructions : undefined;
  return (
    <section data-testid="details-source" aria-label={AGENT_FILE_COPY.file} style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 4, marginTop: 16, paddingTop: 16, borderTop: `1px solid ${t.hairline}`, minWidth: 0 }}>
      <h3 style={{ ...text(textStep.meta, 500, t.label), margin: 0 }}>{AGENT_FILE_COPY.file}</h3>
      <p style={{ ...text(textStep.body, 400, t.text), lineHeight: "22px", margin: 0, overflowWrap: "anywhere" }}>{agentFileLabel(file)}</p>
      {file.text ? (
        <TextButton target={phone} aria-expanded={open} onClick={toggle} style={link}>
          {open ? AGENT_FILE_COPY.less : AGENT_FILE_COPY.more}
        </TextButton>
      ) : null}
      {open && file.text ? (
        <>
          <pre data-testid="details-source-text" tabIndex={0} aria-label={agentFileLabel(file)} style={{ ...text(textStep.meta, 400, t.text2), fontFamily: DM_MONO, whiteSpace: "pre-wrap", overflowWrap: "anywhere", margin: 0, maxHeight: 320, overflowY: "auto", alignSelf: "stretch" }}>
            {file.text}
          </pre>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
            {instructions ? (
              <TextButton target={phone} underline onClick={() => void copy("instructions", instructions)} style={link}>
                {copied === "instructions" ? AGENT_FILE_COPY.copied : AGENT_FILE_COPY.copyInstructions}
              </TextButton>
            ) : null}
            <TextButton target={phone} underline onClick={() => void copy("setup", file.text as string)} style={link}>
              {copied === "setup" ? AGENT_FILE_COPY.copied : AGENT_FILE_COPY.copySetup}
            </TextButton>
          </div>
          {copied === "failed" ? <span role="status" style={text(textStep.meta, 400, t.label)}>{AGENT_FILE_COPY.notCopied}</span> : null}
        </>
      ) : null}
    </section>
  );
}

/** AG-01: an agent's earlier setups: each with the step that changed it, which opens that step, and what it said. */
function PreviousVersions({ payload, tree, onSelect }: { payload: unknown; tree: readonly NodeTree[]; onSelect?: (id: string) => void }) {
  const phone = useIsPhone();
  const { previous, more } = agentVersionsOf(payload);
  const numberOf = useMemo(() => new Map(windowOrder(buildSteps(tree)).map((step) => [step.id, step.number] as const)), [tree]);
  if (previous.length === 0 && more === 0) return null;
  return (
    <section data-testid="details-versions" aria-label={VERSION_COPY.heading} style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 8, marginTop: 16, paddingTop: 16, borderTop: `1px solid ${t.hairline}` }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 12, minWidth: 0 }}>
          <h3 style={{ ...text(textStep.meta, 500, t.label), margin: 0 }}>{VERSION_COPY.heading}</h3>
          {previous.map((entry) => {
            const number = entry.changedIn ? numberOf.get(entry.changedIn) : undefined;
            const said = str(entry.setup.system_prompt).trim();
            const line = number ? VERSION_COPY.until(entry.version, number) : `${VERSION_COPY.short(entry.version)} · ${VERSION_COPY.noStep}`;
            return (
              <div key={entry.version} data-testid="details-version" style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 4, minWidth: 0 }}>
                {number && onSelect ? (
                  <TextButton target={phone} underline onClick={() => entry.changedIn && onSelect(entry.changedIn)} style={{ ...textLinkBox(phone), ...text(textStep.body, 500, t.text) }}>
                    {line}
                  </TextButton>
                ) : (
                  <span style={text(textStep.body, 500, t.text)}>{line}</span>
                )}
                <p style={{ ...text(textStep.body, 400, said ? t.text2 : t.label), ...PREVIEW, lineHeight: "22px", margin: 0, overflowWrap: "anywhere" }}>{said || VERSION_COPY.noInstructions}</p>
              </div>
            );
          })}
          {more > 0 ? <span data-testid="details-versions-more" style={text(textStep.meta, 400, t.label)}>{VERSION_COPY.older(more)}</span> : null}
        </div>
    </section>
  );
}

/** One part of what stands behind the link: its name, as the link says it, and what it draws. */
export interface MorePart {
  name: string;
  node: ReactNode;
}

/** AG-07: everything an agent or a team says beyond its four blocks, behind one link that names it. `rest` is what its window's
    sections still hold; `last` closes it (colour and linked text). What this file works out sits between the two. */
export function AgentTeamDetails({ id, kind, tree, onSelect, rest = [], last = [] }: { id: string; kind: "agent" | "team"; tree: readonly NodeTree[]; onSelect?: (id: string) => void; rest?: readonly MorePart[]; last?: readonly MorePart[] }) {
  const [open, toggle] = useKeptOpen("more");
  const all = flat(tree as readonly TeamNode[]);
  const self = all.find((node) => node.id === id);
  const team = !self ? null : kind === "team" ? self : teamOfAgent(tree, id);
  const members = team ? agentsOfTeam(tree, team.id) : [];
  const roster = members.map((member) => ({ id: member.id, role: str((member.payload as Record<string, unknown> | undefined)?.role), title: member.title ?? null }));
  const instructions = str((self?.payload as Record<string, unknown> | undefined)?.system_prompt);
  const unmatched = team ? mentionsOf(instructions, roster).unmatched.map((mention) => (mention.ambiguous ? `${mention.text} (${MENTIONS_COPY.ambiguous})` : mention.text)) : [];
  const handoffs = self && kind === "agent" ? handoffsOf(self.payload).map((rule) => `${agentLabel(members.find((member) => member.id === rule.to))} when ${rule.when}${rule.needs_approval ? ` · ${HANDOFF_COPY.approval}` : ""}`) : [];
  const crossings = self && kind === "agent" ? trustBoundaryOf({ tree: tree as readonly TeamNode[] }).filter((crossing) => crossing.from === id).map((crossing) => crossingDetail(crossing, tree as readonly TeamNode[])) : [];
  const versions = self && kind === "agent" ? agentVersionsOf(self.payload) : null;
  const parts: MorePart[] = [
    ...rest,
    ...(handoffs.length > 0 ? [{ name: HANDOFF_COPY.label, node: <Section title={HANDOFF_COPY.label} testId="details-handoffs" lines={handoffs} /> }] : []),
    ...(unmatched.length > 0 ? [{ name: MENTIONS_COPY.notMatched, node: <Section title={MENTIONS_COPY.notMatched} testId="details-mentions" lines={unmatched} /> }] : []),
    ...(crossings.length > 0 ? [{ name: TRUST_COPY.head, node: <Section title={TRUST_COPY.head} testId="details-trust" lines={crossings} /> }] : []),
    ...(self && kind === "agent" && agentFileOf(self.payload) ? [{ name: AGENT_FILE_COPY.file, node: <SourceFile payload={self.payload} /> }] : []),
    ...(self && versions && (versions.previous.length > 0 || versions.more > 0) ? [{ name: VERSION_COPY.heading, node: <PreviousVersions payload={self.payload} tree={tree} onSelect={onSelect} /> }] : []),
    ...last,
  ];
  if (parts.length === 0) return null;
  return (
    <div data-testid="details-more" style={SECTION_BREAK}>
      <PanelLink expanded={open} onClick={toggle}>
        {open ? AGENT_PANEL_COPY.less : AGENT_PANEL_COPY.more(parts.map((part) => part.name))}
      </PanelLink>
      {open ? parts.map((part) => <Fragment key={part.name}>{part.node}</Fragment>) : null}
    </div>
  );
}

export default AgentTeamDetails;
