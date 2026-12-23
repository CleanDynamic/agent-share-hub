/* TR-05 (design/reference/tile-rule/pictures/05-window-command.jpg): what a command's window says, for a command a step asked for and
   for one the builder ran by hand: what it ran against, the command and its place, what it printed, what is missing from that, and its
   facts. Every string it shows from the record is text; none is read as HTML. An exit code has no colour: it says how the process ended
   and nothing about the work. */

import { useState } from "react";

import { useIsPhone } from "@/components/shell/useMinWidth";
import { COMMAND_COPY, commandPlaceOf, foldedOutputOf, outputLinesOf, type CommandFacts } from "@/lib/build/commandFacts";
import { stepLabel, stepTitle, type SessionGroup, type Step } from "@/lib/build/graph";
import { refKindOf } from "@/lib/build/postRefs";
import { kindOfPiece, pieceOf, type EdgeContext } from "@/lib/build/stepEdges";
import { TRIED_COPY, checksToAdd, listedIn } from "@/lib/build/triedWith";
import { space } from "@/lib/theme/space";
import { t } from "@/lib/theme/tokens";
import { FactRow, RecipeButton, TextLink } from "@/pages/site/compose/modalRecipes";

import { LinkPicker } from "./TriedSection";
import { BOX, Goes, Head, InputRows, MissingRows, MoreDetails, PRE, QUIET, RULED, SECTION, SourceRow, WORDS, logLineRows, originalRows, type PieceRef } from "./windowParts";

export interface CommandReaderProps {
  step: Step;
  facts: CommandFacts;
  /** Every step and piece inside one, in drawn order. */
  parts: readonly Step[];
  groups: readonly SessionGroup[];
  outputs?: EdgeContext["outputs"];
  /** The build's steps: the Checks that list this command are among them. */
  steps: readonly Step[];
  maker?: boolean;
  /** TR-08: the builder lists this command on a Check: the Check's id and its whole list. */
  onTried?: (checkId: string, ids: string[]) => void;
  onOpen: (id: string) => void;
}

/** What it ran against: each piece it uses, as the version its step wrote. */
function inputsOf({ step, parts, outputs }: CommandReaderProps): PieceRef[] {
  return step.uses.flatMap((use): PieceRef[] => {
    const made = pieceOf({ outputs }, use.node_id);
    if (made) {
      const maker = parts.find((part) => part.id === made.stepId);
      return [{ id: use.node_id, number: made.piece.number, name: made.piece.name, detail: COMMAND_COPY.versionFrom(kindOfPiece(made.piece), stepLabel(maker?.number ?? made.piece.number.split(".")[0])) }];
    }
    const other = parts.find((part) => part.id === use.node_id);
    return other ? [{ id: other.id, number: other.number, name: stepTitle(other), detail: refKindOf(other) }] : [];
  });
}

/** "Run in the project root. Second of 3 commands in Step 5, in the order the session recorded." TR-10: or "Order set by the builder." */
function placeLine({ step, facts, outputs }: CommandReaderProps): string {
  const ran = facts.where ? COMMAND_COPY.ranIn(facts.where) : null;
  if (!step.madeIn) return ran ?? "";
  const place = facts.ordered ? commandPlaceOf(outputs?.[step.madeIn.id] ?? [], step.id) : null;
  return [ran, place ? (facts.orderedByBuilder ? COMMAND_COPY.placeByBuilder : COMMAND_COPY.place)(place.at, place.of, stepLabel(step.madeIn.number)) : COMMAND_COPY.orderNotRecorded].filter(Boolean).join(" ");
}

export function CommandReader(props: CommandReaderProps) {
  const { step, facts, parts, groups, steps, maker, onTried, onOpen } = props;
  const phone = useIsPhone();
  const [all, setAll] = useState(false);
  const inputs = inputsOf(props);
  const place = placeLine(props);
  const total = facts.output ? outputLinesOf(facts.output).length : 0;
  const recorded = Math.max(total, facts.outputLines ?? 0);
  const output = facts.output ? foldedOutputOf(facts.output) : null;
  const folded = output && !all ? output.folded : 0;
  const { cut, secrets } = facts.missing;
  const holder = step.madeIn ?? null;
  const checks = listedIn(steps, step.id, maker);
  const addTo = onTried ? checksToAdd(steps, step.id) : [];
  const by = facts.byHand ? COMMAND_COPY.builder : facts.harness;
  return (
    <>
      <InputRows testId="command-input" inputs={inputs} onOpen={onOpen} />
      <section data-testid="command-section" style={SECTION}>
        <Head title={COMMAND_COPY.command} />
        <pre data-testid="part-text" tabIndex={0} aria-label={COMMAND_COPY.command} style={{ ...BOX, ...PRE, padding: `${space[3]}px ${space[4]}px`, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
          {facts.line}
        </pre>
        {place ? <p data-testid="command-place" style={QUIET}>{place}</p> : null}
        {facts.byHand && step.kind === "manual" && step.text.trim() && step.text.trim() !== facts.line ? <p data-testid="command-note" style={WORDS}>{step.text.trim()}</p> : null}
        {facts.note ? <p data-testid="command-note" style={WORDS}>{facts.note}</p> : null}
      </section>
      <section data-testid="command-output-section" style={SECTION}>
        <Head
          title={COMMAND_COPY.output}
          count={recorded > 0 ? COMMAND_COPY.lines(recorded) : null}
          action={output && output.folded > 0 ? <TextLink phone={phone} aria-expanded={all} onClick={() => setAll((was) => !was)}>{all ? COMMAND_COPY.showLess : COMMAND_COPY.showAll}</TextLink> : null}
        />
        {output ? (
          <div data-testid="command-output" role="region" tabIndex={0} aria-label={COMMAND_COPY.output} style={{ ...BOX, padding: `${space[3]}px ${space[4]}px`, overflowX: "auto" }}>
            <pre style={PRE}>{(all ? outputLinesOf(facts.output ?? "") : output.head).join("\n")}</pre>
            {folded > 0 ? (
              <p data-testid="command-folded" style={{ ...QUIET, padding: `${space[1]}px 0`, margin: `${space[1]}px 0`, borderTop: `1px dashed ${t.segOnBorder}`, borderBottom: `1px dashed ${t.segOnBorder}` }}>{COMMAND_COPY.folded(folded)}</p>
            ) : null}
            {folded > 0 ? <pre style={PRE}>{output.tail.join("\n")}</pre> : null}
          </div>
        ) : (
          <p style={QUIET}>{COMMAND_COPY.noOutput}</p>
        )}
        {output || cut || secrets.length > 0 ? <MissingRows missing={facts.missing} folded={folded} kept={{ here: total, recorded }} /> : null}
      </section>
      <section data-testid="command-facts" style={SECTION}>
        <Head title={COMMAND_COPY.facts} />
        <dl style={RULED}>
          {by || holder ? (
            <FactRow first label={COMMAND_COPY.requestedBy} testId="command-requested-by">
              {holder && !facts.byHand ? (
                <Goes testId="command-requested-open" label={COMMAND_COPY.opens(stepLabel(holder.number))} onOpen={() => onOpen(holder.id)}>
                  {[by, stepLabel(holder.number)].filter(Boolean).join(" · ")}
                </Goes>
              ) : (
                <>
                  {by}
                  {facts.byHand ? <span style={{ ...QUIET, display: "block" }}>{COMMAND_COPY.byHand}</span> : null}
                </>
              )}
            </FactRow>
          ) : null}
          {facts.where ? <FactRow label={COMMAND_COPY.where} testId="command-where">{facts.where}</FactRow> : null}
          <FactRow label={COMMAND_COPY.end} testId="command-end">{facts.exitCode === null && facts.end === COMMAND_COPY.endNotRecorded ? COMMAND_COPY.notRecorded : facts.end}</FactRow>
          <FactRow label={COMMAND_COPY.duration} testId="command-duration">{facts.time ?? COMMAND_COPY.notRecorded}</FactRow>
          {checks.map((check, at) => (
            <FactRow key={check.id} label={at === 0 ? COMMAND_COPY.listedIn : ""} testId="command-listed-in">
              <Goes testId="command-listed-open" label={COMMAND_COPY.opens(stepLabel(check.number))} onOpen={() => onOpen(check.id)}>
                {[stepLabel(check.number), refKindOf(check)].join(" · ")}
              </Goes>
            </FactRow>
          ))}
          {onTried && addTo.length > 0 ? (
            <FactRow label={checks.length === 0 ? COMMAND_COPY.listedIn : ""} testId="command-list-in">
              <LinkPicker label={TRIED_COPY.addToCheck} find={TRIED_COPY.findCheck} rows={addTo.map((check) => ({ id: check.id, number: check.number, name: stepTitle(check), line: refKindOf(check) }))} onPick={(id) => onTried(id, [...(addTo.find((check) => check.id === id)?.check?.tried?.ids ?? []), step.id])} />
            </FactRow>
          ) : null}
          <SourceRow step={step} groups={groups} testId="command-source" />
        </dl>
        <MoreDetails testId="command-details" rows={[...originalRows(step), ...(facts.shell ? [{ label: COMMAND_COPY.shell, value: facts.shell }] : []), ...logLineRows(facts.logLine)]} />
      </section>
    </>
  );
}

/** The window's two actions: what it printed, when anything was recorded, and the command itself. */
export function CommandActions({ facts, phone, copy }: { facts: CommandFacts; phone: boolean; copy: (words: string, done: string) => void }) {
  return (
    <>
      {facts.output ? (
        <RecipeButton phone={phone} data-testid="command-copy-output" onClick={() => copy(facts.output ?? "", COMMAND_COPY.copiedOutput)}>
          {COMMAND_COPY.copyOutput}
        </RecipeButton>
      ) : null}
      <RecipeButton variant="primary" phone={phone} data-testid="command-copy" onClick={() => copy(facts.line, COMMAND_COPY.copiedCommand)}>
        {COMMAND_COPY.copyCommand}
      </RecipeButton>
    </>
  );
}
