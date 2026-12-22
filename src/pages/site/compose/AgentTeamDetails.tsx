/* SV-28: what Details adds for an agent or a team, in its own chunk (the composer's stays within its budget).

   - Access: what an agent could reach and do, and "Add the reviewer as a Check" when a model reviews its work (AG-05).
   - Hands off to: each rule, "Writer when the draft is complete", with "A person approves first" when it says so (Part 1).
   - Mentions not matched: an "@" name in its instructions (or the team's) that names no agent of the team, or names two (Part 2).
   - Trust boundary: each crossing that starts at this agent, one line each (Part 6). It describes the build; it blocks nothing.
   Plain rows, the window's own section head and type: no new look. */

import { useMemo, useState } from "react";

import { useIsPhone } from "@/components/shell/useMinWidth";
import { readAgentFile } from "@/lib/agents/agentFiles";
import { AGENT_FILE_COPY, agentFileLabel, agentFileOf } from "@/lib/agents/agentSource";
import { ACCESS_COPY, accessLinesOf, offersReviewer, type SessionReach } from "@/lib/build/accessLines";
import { agentFieldsOf } from "@/lib/build/agentFields";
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

/** AG-05: what it could reach and do, one plain line for each answer; the ones nobody gave are muted. */
function AccessSection({ self, nodes, session, onAddReviewer }: { self: TeamNode; nodes: readonly TeamNode[]; session?: SessionReach | null; onAddReviewer?: (agentId: string, model: string | null) => void }) {
  const phone = useIsPhone();
  const lines = accessLinesOf({ payload: self.payload, session, nodes });
  return (
    <section data-testid="details-access" aria-label={ACCESS_COPY.heading} style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 4, marginTop: 16, paddingTop: 16, borderTop: `1px solid ${t.hairline}` }}>
      <h3 style={{ ...text(textStep.meta, 500, t.label), margin: 0 }}>{ACCESS_COPY.heading}</h3>
      {lines.map((line, at) => (
        <p key={at} data-missing={line.missing} style={{ ...text(textStep.body, 400, line.missing ? t.label : t.text), lineHeight: "22px", margin: 0, overflowWrap: "anywhere" }}>
          {line.text}
          {line.how ? <span style={text(textStep.meta, 400, t.label)}>{` · ${line.how}`}</span> : null}
        </p>
      ))}
      {onAddReviewer && offersReviewer(self.id, self.payload, nodes) ? (
        <TextButton target={phone} underline onClick={() => onAddReviewer(self.id, agentFieldsOf(self.payload).reviewerModel ?? null)} style={{ ...textLinkBox(phone), ...text(textStep.meta, 500, t.text2) }}>
          {ACCESS_COPY.addReviewer}
        </TextButton>
      ) : null}
    </section>
  );
}

/** AG-03: the file an agent was read from; its text under "More detail", with its instructions and its whole setup to copy as they were written. */
function SourceFile({ payload }: { payload: unknown }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState<"instructions" | "setup" | "failed" | null>(null);
  const phone = useIsPhone();
  const file = agentFileOf(payload);
  if (!file) return null;
  const link = { ...textLinkBox(phone), ...text(textStep.meta, 500, t.text2) };
  const copy = async (what: "instructions" | "setup", words: string) => setCopied((await copyText(words)) ? what : "failed");
  const instructions = file.text ? readAgentFile(file.text, { path: file.path, as: file.format }).read?.instructions : undefined;
  return (
    <section data-testid="details-source" aria-label={AGENT_FILE_COPY.source} style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 4, marginTop: 16, paddingTop: 16, borderTop: `1px solid ${t.hairline}`, minWidth: 0 }}>
      <h3 style={{ ...text(textStep.meta, 500, t.label), margin: 0 }}>{AGENT_FILE_COPY.source}</h3>
      <p style={{ ...text(textStep.body, 400, t.text), lineHeight: "22px", margin: 0, overflowWrap: "anywhere" }}>{agentFileLabel(file)}</p>
      {file.text ? (
        <TextButton target={phone} aria-expanded={open} onClick={() => setOpen((now) => !now)} style={link}>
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

/** AG-01: an agent's earlier setups, under "More detail": each with the step that changed it, which opens that step, and what it said. */
function PreviousVersions({ payload, tree, onSelect }: { payload: unknown; tree: readonly NodeTree[]; onSelect?: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const phone = useIsPhone();
  const { previous, more } = agentVersionsOf(payload);
  const numberOf = useMemo(() => new Map(open ? windowOrder(buildSteps(tree)).map((step) => [step.id, step.number] as const) : []), [open, tree]);
  if (previous.length === 0 && more === 0) return null;
  return (
    <section data-testid="details-versions" aria-label={VERSION_COPY.more} style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 8, marginTop: 16, paddingTop: 16, borderTop: `1px solid ${t.hairline}` }}>
      <TextButton target={phone} aria-expanded={open} onClick={() => setOpen((now) => !now)} style={{ ...textLinkBox(phone), ...text(textStep.meta, 500, t.text2) }}>
        {open ? VERSION_COPY.less : VERSION_COPY.more}
      </TextButton>
      {open ? (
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
      ) : null}
    </section>
  );
}

export function AgentTeamDetails({ id, kind, tree, session, onSelect, onAddReviewer }: { id: string; kind: "agent" | "team"; tree: readonly NodeTree[]; session?: SessionReach | null; onAddReviewer?: (agentId: string, model: string | null) => void; onSelect?: (id: string) => void }) {
  const all = flat(tree as readonly TeamNode[]);
  const self = all.find((node) => node.id === id);
  if (!self) return null;
  const team = kind === "team" ? self : teamOfAgent(tree, id);
  const members = team ? agentsOfTeam(tree, team.id) : [];
  const roster = members.map((member) => ({ id: member.id, role: str((member.payload as Record<string, unknown> | undefined)?.role), title: member.title ?? null }));
  const instructions = str((self.payload as Record<string, unknown> | undefined)?.system_prompt);
  const unmatched = team ? mentionsOf(instructions, roster).unmatched.map((mention) => (mention.ambiguous ? `${mention.text} (${MENTIONS_COPY.ambiguous})` : mention.text)) : [];
  const handoffs = kind === "agent" ? handoffsOf(self.payload).map((rule) => `${agentLabel(members.find((member) => member.id === rule.to))} when ${rule.when}${rule.needs_approval ? ` · ${HANDOFF_COPY.approval}` : ""}`) : [];
  const crossings = kind === "agent" ? trustBoundaryOf({ tree: tree as readonly TeamNode[] }).filter((crossing) => crossing.from === id).map((crossing) => crossingDetail(crossing, tree as readonly TeamNode[])) : [];
  return (
    <>
      {kind === "agent" ? <AccessSection self={self} nodes={all} session={session} onAddReviewer={onAddReviewer} /> : null}
      <Section title={HANDOFF_COPY.label} testId="details-handoffs" lines={handoffs} />
      <Section title={MENTIONS_COPY.notMatched} testId="details-mentions" lines={unmatched} />
      <Section title={TRUST_COPY.head} testId="details-trust" lines={crossings} />
      {kind === "agent" ? <SourceFile key={`${id}-source`} payload={self.payload} /> : null}
      {kind === "agent" ? <PreviousVersions key={id} payload={self.payload} tree={tree} onSelect={onSelect} /> : null}
    </>
  );
}

export default AgentTeamDetails;
