/* LP-07 Part 2: a group an import points to, for the builder to confirm (picture 10). It stands in the details column while nothing is
   selected, one at a time, and in a dialog where the column is not beside the build.

   What was found and why, the members ticked, where their work came together, and the sentences the group will say. Everything can be
   changed first. "Group them" stores it; "Not now" stores nothing but that it was asked, so the same members are not proposed again. */

import { useState, type CSSProperties } from "react";

import { Button } from "@/components/brand/Button";
import type { BuildLink } from "@/lib/build/buildLinks";
import type { Step } from "@/lib/build/graph";
import type { LinkBuild } from "@/lib/build/linkGroups";
import type { LinkPieces } from "@/lib/build/linkPieces";
import { stepWord } from "@/lib/build/linkPieces";
import { stepTitle } from "@/lib/build/graph";
import { confirmedLink, joinFor, leastMembers, PROPOSAL_COPY, withMembers, type LinkProposal } from "@/lib/build/linkProposals";
import { space } from "@/lib/theme/space";

import { BuildSentences } from "./BuildSentences";
import { CheckRows } from "./CheckRows";
import { COLUMN, HEAD_LINE, HEAD_TITLE, PROSE, REFS_PANEL, SECTION_BREAK, SECTION_COUNT, SECTION_LABEL, VALUE } from "./detailsRecipes";
import { RecipeButton, TextLink } from "./modalRecipes";
import { PickMenu } from "./PickMenu";
import { STRIP } from "./saveStrips";

export const PROPOSAL_PANEL_COPY = {
  which: { parallel: "Which sessions?", repeats: "Which steps?", combines: "Which tasks?", other: "Which ones?" },
  where: "Where did you bring their work together?",
  whereReplies: "Where did their replies come together?",
  change: "Change",
  separate: "Their work stayed separate",
  notRecorded: "Not recorded",
  happens: "What happens",
  edit: "Edit any sentence",
  notNow: "Not now",
  group: "Group them",
  show: "Show",
} as const;

/** What the builder confirmed: the group, any sentences they added beside it, and the pieces that hold its design. */
export interface ConfirmedProposal {
  key: string;
  link: BuildLink;
  others: BuildLink[];
  defines: string[];
  adds: string | null;
}

type HeadingKind = keyof typeof PROPOSAL_COPY.heading;
export const proposalHeading = ({ link }: Pick<LinkProposal, "link">): string => PROPOSAL_COPY.heading[link.kind as HeadingKind] ?? PROPOSAL_COPY.heading.other;
const fromLine = (proposal: LinkProposal, at: number, of: number): string => [PROPOSAL_COPY[proposal.from], of > 1 ? PROPOSAL_COPY.place(at, of) : null].filter(Boolean).join(" · ");

const SEPARATE = ":separate";
const NOT_RECORDED = ":not_recorded";
/** Kinds whose members work side by side, so that their work can come together. */
const JOINS: readonly string[] = ["parallel", "each", "combines"];

const CARD: CSSProperties = { ...REFS_PANEL, flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: space[3] };

export interface ProposalPanelProps {
  proposal: LinkProposal;
  /** How many wait, this one first. */
  waiting?: number;
  build: LinkBuild;
  pieces: LinkPieces;
  phone: boolean;
  /** In a dialog, which has its own head. */
  headless?: boolean;
  onGroup: (made: ConfirmedProposal) => void;
  onNotNow: (key: string) => void;
}

export function ProposalPanel({ proposal, waiting = 1, build, pieces, phone, headless = false, onGroup, onNotNow }: ProposalPanelProps) {
  const [link, setLink] = useState<BuildLink>(proposal.link);
  const [others, setOthers] = useState<readonly BuildLink[]>([]);
  const [chosen, setChosen] = useState<readonly string[]>(() => proposal.rows.map((row) => row.id));
  /** Until the builder says where, it is worked out from the members left. */
  const [placed, setPlaced] = useState(false);
  const [changing, setChanging] = useState(false);
  const { kind } = link;
  const steps = build.steps;
  const enough = proposal.rows.length === 0 || chosen.length >= leastMembers(kind);

  const pick = (ids: string[]) => {
    setChosen(ids);
    const next = withMembers({ ...link, parts: proposal.link.parts }, new Set(ids), proposal.rows);
    setLink(kind === "parallel" && !placed && !proposal.adds ? { ...next, ...joinFor(ids, build) } : next);
  };
  const change = (next: BuildLink) => {
    if (next.id !== link.id) return setOthers((now) => (now.some((one) => one.id === next.id) ? now.map((one) => (one.id === next.id ? next : one)) : [...now, next]));
    // The sentence and the ticks say the same members.
    const ids = next.parts.flatMap((part) => ("node" in part ? [part.node] : "key" in part ? [part.key] : []));
    if (proposal.rows.length > 0) setChosen(ids);
    setLink(next);
  };
  const place = (value: string) => {
    setLink({ ...link, joinedIn: value === SEPARATE ? "not_applicable" : value === NOT_RECORDED ? "not_recorded" : { node: value } });
    setPlaced(true);
    setChanging(false);
  };

  const joined = typeof link.joinedIn === "object" ? pieces.piece(link.joinedIn.node) : null;
  const where = joined ? `${stepWord(joined.number)} · ${joined.made?.name ?? stepTitle(joined.step as Step)}` : link.joinedIn === "not_applicable" ? PROPOSAL_PANEL_COPY.separate : PROPOSAL_PANEL_COPY.notRecorded;
  const whereAsked = kind === "parallel" ? PROPOSAL_PANEL_COPY.where : PROPOSAL_PANEL_COPY.whereReplies;
  const options = [
    ...(joined && !steps.some((step) => step.id === joined.id) ? [{ value: joined.id, label: where }] : []),
    ...steps.map((step) => ({ value: step.id, label: `${stepWord(step.number)} · ${stepTitle(step)}` })),
    ...(kind === "parallel" ? [{ value: SEPARATE, label: PROPOSAL_PANEL_COPY.separate }] : []),
    { value: NOT_RECORDED, label: PROPOSAL_PANEL_COPY.notRecorded },
  ];
  const which = PROPOSAL_PANEL_COPY.which[kind as keyof typeof PROPOSAL_PANEL_COPY.which] ?? PROPOSAL_PANEL_COPY.which.other;

  return (
    <section data-testid="proposal-panel" data-kind={kind} aria-label={proposalHeading(proposal)} style={COLUMN}>
      {headless ? <p style={{ ...HEAD_LINE, marginBottom: space[4] }}>{fromLine(proposal, 1, waiting)}</p> : (
        <header>
          <h3 style={HEAD_TITLE}>{proposalHeading(proposal)}</h3>
          <p style={{ ...HEAD_LINE, marginTop: space[1] }}>{fromLine(proposal, 1, waiting)}</p>
        </header>
      )}

      <div data-testid="proposal-found" style={headless ? undefined : SECTION_BREAK}>
        {proposal.rows.length > 0 ? <h4 style={SECTION_LABEL}>{which}</h4> : null}
        <p data-testid="proposal-why" style={proposal.rows.length > 0 ? SECTION_COUNT : PROSE}>{proposal.why}</p>
        {proposal.rows.length > 0 ? (
          <div style={{ marginTop: space[2] }}>
            <CheckRows label={which} rows={proposal.rows} chosen={chosen} onChange={pick} phone={phone} />
          </div>
        ) : null}
      </div>

      {JOINS.includes(kind) ? (
        <div data-testid="proposal-where" style={SECTION_BREAK}>
          <h4 style={SECTION_LABEL}>{whereAsked}</h4>
          <div style={VALUE}>
            {changing ? (
              <PickMenu label={whereAsked} options={options} value={joined?.id ?? (link.joinedIn === "not_applicable" ? SEPARATE : NOT_RECORDED)} onChange={place} phone={phone} field />
            ) : (
              <div style={CARD}>
                <span style={{ ...PROSE, minWidth: 0 }}>{where}</span>
                <TextLink phone={phone} aria-label={`${PROPOSAL_PANEL_COPY.change}: ${whereAsked}`} onClick={() => setChanging(true)}>{PROPOSAL_PANEL_COPY.change}</TextLink>
              </div>
            )}
          </div>
        </div>
      ) : null}

      <div data-testid="proposal-sentences" style={SECTION_BREAK}>
        <h4 style={SECTION_LABEL}>{PROPOSAL_PANEL_COPY.happens}</h4>
        <p style={SECTION_COUNT}>{PROPOSAL_PANEL_COPY.edit}</p>
        <div style={VALUE}>
          <BuildSentences
            links={[link, ...others]}
            from={{ pieces, sessions: build.groups ?? [], steps }}
            about={link.parts}
            phone={phone}
            onChange={change}
            // Without its own sentence there is no group to make.
            onRemove={(id) => (id === link.id ? onNotNow(proposal.key) : setOthers((now) => now.filter((one) => one.id !== id)))}
          />
        </div>
      </div>

      <div style={{ display: "flex", justifyContent: "flex-end", flexWrap: "wrap", gap: space[2], marginTop: space[6] }}>
        <Button variant="secondary" onClick={() => onNotNow(proposal.key)}>{PROPOSAL_PANEL_COPY.notNow}</Button>
        <Button disabled={!enough} onClick={() => onGroup({ key: proposal.key, link: confirmedLink(link, proposal.link, pieces), others: [...others], defines: proposal.defines, adds: proposal.adds })}>{PROPOSAL_PANEL_COPY.group}</Button>
      </div>
    </section>
  );
}

/** Where the details column is not beside the build: one line above the steps that opens the proposal. */
export function ProposalStrip({ proposal, onShow }: { proposal: LinkProposal; onShow: () => void }) {
  return (
    <div role="status" data-testid="proposal-strip" style={STRIP}>
      <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>{`${proposalHeading(proposal)} · ${PROPOSAL_COPY[proposal.from]}`}</span>
      <RecipeButton small data-testid="proposal-show" style={{ marginLeft: "auto" }} onClick={onShow}>{PROPOSAL_PANEL_COPY.show}</RecipeButton>
    </div>
  );
}
