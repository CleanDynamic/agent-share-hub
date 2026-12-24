/* TR-06 (design/reference/tile-rule/pictures/06-window-plan.jpg): what the window of a text a step brought back says, and of a plan: what
   the step had, the words and the items in order, the states the source recorded for them, the plans before and after it, and its facts.
   Its words are text, never read as HTML. A state is the source's own word: it has no tick, no colour and no total. */

import { useIsPhone } from "@/components/shell/useMinWidth";
import { COMMAND_COPY } from "@/lib/build/commandFacts";
import { stepLabel, type SessionGroup, type Step } from "@/lib/build/graph";
import { EDGES_COPY, stepEdgesOf, type EdgeContext } from "@/lib/build/stepEdges";
import { isMissing } from "@/lib/build/completeness";
import { TEXT_COPY, approachOf, changeWords, copyAsFresh, copyAsRecorded, type PlanLink, type TextFacts } from "@/lib/build/textFacts";
import { FactRow, RecipeButton } from "@/pages/site/compose/modalRecipes";

import { Goes, InputRows, MissingRows, MoreDetails, NUMBER_CHIP, PIECE_GRID, PieceRow, QUIET, RULED, SourceRow, WORDS, WindowSection, logLineRows, originalRows, type PieceRef } from "./windowParts";

export interface TextReaderProps {
  step: Step;
  facts: TextFacts;
  steps: readonly Step[];
  /** Every step and piece inside one, in drawn order. */
  parts: readonly Step[];
  groups: readonly SessionGroup[];
  names?: Readonly<Record<string, string>>;
  outputs?: EdgeContext["outputs"];
  /** The builder's own page: states they typed are said to be theirs. */
  maker?: boolean;
  onOpen: (id: string) => void;
}

/** What a piece came back from: what it says it used itself, else what its step had. Its own window and its step's say the same rows. */
export function pieceInputsOf(step: Step, { steps, parts, groups, names, outputs }: { steps: readonly Step[]; parts: readonly Step[]; groups?: readonly SessionGroup[]; names?: Readonly<Record<string, string>>; outputs?: EdgeContext["outputs"] }): PieceRef[] {
  const of = step.uses.length > 0 || !step.madeIn ? step : parts.find((part) => part.id === step.madeIn?.id);
  return of ? stepEdgesOf(of, { steps, names: names ?? {}, outputs, groups }).inputs.map((row) => ({ id: row.id, number: row.number, name: row.name, detail: [row.kind, row.session === undefined ? null : EDGES_COPY.session(row.session)].filter(Boolean).join(" · ") })) : [];
}

const linkRow = (link: PlanLink, words: string): PieceRef => ({ id: link.id, number: link.number, name: link.name, detail: [stepLabel(link.step), words].join(" · ") });

export function TextReader(props: TextReaderProps) {
  const { step, facts, groups, maker = false, onOpen } = props;
  const { plan } = facts;
  const holder = step.madeIn ?? null;
  const links = step.planLinks;
  const words = approachOf(facts);
  const stated = (plan?.items ?? []).flatMap((item, at) => (item.state ? [{ at: at + 1, state: item.state }] : []));
  const revisions = [...(links?.revises ? [linkRow(links.revises, TEXT_COPY.earlierPlan(changeWords(links.revises.change)))] : []), ...(links?.revisedIn ?? []).map((link) => linkRow(link, changeWords(link.change)))];
  return (
    <>
      <InputRows testId="text-input" inputs={pieceInputsOf(step, props)} onOpen={onOpen} />
      <WindowSection testId="text-section" title={plan ? TEXT_COPY.plan : TEXT_COPY.text} count={plan && plan.items.length > 0 ? TEXT_COPY.items(plan.items.length) : null}>
        {words || !plan ? <p data-testid="part-text" style={words ? WORDS : QUIET}>{words || TEXT_COPY.noText}</p> : null}
        {plan ? (
          plan.items.length > 0 ? (
            <ol data-testid="plan-items" style={{ listStyle: "none", margin: 0, padding: 0 }}>
              {plan.items.map((item, at) => (
                <li key={at} style={PIECE_GRID}>
                  <span style={{ ...NUMBER_CHIP, minWidth: 24, boxSizing: "border-box" }}>{at + 1}</span>
                  <span style={{ ...WORDS, lineHeight: "20px" }}>{item.text}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p style={QUIET}>{TEXT_COPY.noItems}</p>
          )
        ) : null}
        {isMissing(facts.missing) ? <MissingRows testId="text-missing" missing={facts.missing} folded={0} kept={null} /> : null}
      </WindowSection>
      {plan && stated.length > 0 ? (
        <WindowSection testId="plan-states" title={TEXT_COPY.states}>
          <dl style={RULED}>
            {stated.map((row, i) => (
              <FactRow key={row.at} first={i === 0} label={TEXT_COPY.item(row.at)}>{row.state}</FactRow>
            ))}
          </dl>
          <p data-testid="plan-states-source" style={QUIET}>{plan.statesByBuilder ? TEXT_COPY.statesSaid(maker) : TEXT_COPY.statesSource(plan.statesFrom, plan.statesAt)}</p>
        </WindowSection>
      ) : null}
      {revisions.length > 0 ? (
        <WindowSection testId="plan-revisions" title={TEXT_COPY.revisions} count={String(revisions.length)}>
          <div>
            {revisions.map((row) => (
              <PieceRow key={row.id} testId="plan-revision" piece={row} onOpen={onOpen} />
            ))}
          </div>
        </WindowSection>
      ) : null}
      <WindowSection testId="text-facts" title={TEXT_COPY.facts}>
        <dl style={RULED}>
          <FactRow first label={TEXT_COPY.kind} testId="text-kind">{plan ? (plan.kind ? TEXT_COPY.kinds[plan.kind] : TEXT_COPY.plan) : TEXT_COPY.text}</FactRow>
          {holder ? (
            <FactRow label={TEXT_COPY.cameBackFrom} testId="text-came-from">
              <Goes testId="text-came-open" label={COMMAND_COPY.opens(stepLabel(holder.number))} onOpen={() => onOpen(holder.id)}>{stepLabel(holder.number)}</Goes>
            </FactRow>
          ) : null}
          <SourceRow step={step} groups={groups} testId="text-source" />
        </dl>
        <MoreDetails testId="text-details" rows={[...originalRows(step), ...logLineRows(facts.logLine)]} />
      </WindowSection>
    </>
  );
}

/** The window's copies: a plan as it was recorded, or its items as a checklist nobody has started; a text, its words. */
export function TextActions({ facts, copy }: { facts: TextFacts; copy: (words: string, done: string) => void }) {
  const phone = useIsPhone();
  if (!facts.plan)
    return (
      <RecipeButton variant="primary" phone={phone} data-testid="text-copy" onClick={() => copy(facts.text, TEXT_COPY.copiedText)}>
        {TEXT_COPY.copyText}
      </RecipeButton>
    );
  return (
    <>
      <RecipeButton variant={facts.plan.items.length > 0 ? "secondary" : "primary"} phone={phone} data-testid="plan-copy-recorded" onClick={() => copy(copyAsRecorded(facts), TEXT_COPY.copiedRecorded)}>
        {TEXT_COPY.copyRecorded}
      </RecipeButton>
      {facts.plan.items.length > 0 ? (
        <RecipeButton variant="primary" phone={phone} data-testid="plan-copy-fresh" onClick={() => copy(copyAsFresh(facts), TEXT_COPY.copiedFresh)}>
          {TEXT_COPY.copyFresh}
        </RecipeButton>
      ) : null}
    </>
  );
}
