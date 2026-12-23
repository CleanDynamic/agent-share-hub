/* TR-05 (design/reference/tile-rule/pictures/05-window-command.jpg): what a command's window says, for a command a step asked for and
   for one the builder ran by hand: what it ran against, the command and its place, what it printed, what is missing from that, and its
   facts. Every string it shows from the record is text; none is read as HTML. An exit code has no colour: it says how the process ended
   and nothing about the work. */

import { useState, type CSSProperties, type ReactNode } from "react";

import { Glyph } from "@/components/brand/Glyph";
import { useIsPhone } from "@/components/shell/useMinWidth";
import { COMMAND_COPY, commandPlaceOf, foldedOutputOf, listedInIds, outputLinesOf, type CommandFacts } from "@/lib/build/commandFacts";
import { COMPLETENESS_COPY, secretLines } from "@/lib/build/completeness";
import { groupOfStep, stepLabel, stepTitle, type SessionGroup, type Step } from "@/lib/build/graph";
import { refKindOf, shortDay } from "@/lib/build/postRefs";
import { kindOfPiece, pieceOf, type EdgeContext } from "@/lib/build/stepEdges";
import type { NodeTree } from "@/lib/build/types";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { WELL } from "@/lib/theme/refinedControl";
import { r } from "@/lib/theme/radius";
import { space } from "@/lib/theme/space";
import { t } from "@/lib/theme/tokens";
import { DM_MONO, textStep } from "@/lib/theme/type";
import { FactRow, RecipeButton, SECTION_TITLE, TextLink } from "@/pages/site/compose/modalRecipes";
import { text, tnum } from "@/pages/site/compose/refinedStyles";

/** A value and, when it goes somewhere, the arrow that says so: "Claude Code · Step 5 ›". */
function Goes({ children, label, onOpen, testId }: { children: ReactNode; label: string; onOpen: () => void; testId: string }) {
  const phone = useIsPhone();
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  return (
    <button
      type="button"
      data-testid={testId}
      aria-label={label}
      onClick={onOpen}
      {...handlers}
      style={{ display: "flex", alignItems: "center", gap: space[2], width: "100%", minHeight: phone ? 44 : 24, padding: 0, border: 0, background: "none", textAlign: "left", cursor: "pointer", borderRadius: r.control, ...text(textStep.body, 400, t.text), textDecoration: state.hovered ? "underline" : "none", textUnderlineOffset: 3, ...ring(state.focusVisible) }}
    >
      <span style={{ flexGrow: 1, minWidth: 0, overflowWrap: "anywhere" }}>{children}</span>
      <Glyph name="chev" size={16} color={t.label} />
    </button>
  );
}

function Head({ title, count, action }: { title: string; count?: string | null; action?: ReactNode }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: space[3], minWidth: 0 }}>
      <h3 data-section-head="" style={{ ...SECTION_TITLE, flexGrow: 1, minWidth: 0 }}>
        {title}
        {count ? <span style={{ ...text(textStep.body, 400, t.label), ...tnum, marginLeft: space[2] }}>{`· ${count}`}</span> : null}
      </h3>
      {action}
    </div>
  );
}

const SECTION: CSSProperties = { display: "flex", flexDirection: "column", gap: space[3], minWidth: 0 };
const QUIET: CSSProperties = { ...text(textStep.meta, 400, t.label), lineHeight: "20px", margin: 0, overflowWrap: "anywhere" };
const OUTPUT_LINE = 20;
/** The well every code block has: its edge is drawn, so it stands out from a white window. */
const BOX: CSSProperties = { ...WELL, borderRadius: r.card, boxSizing: "border-box", minWidth: 0 };
const PRE: CSSProperties = { margin: 0, fontFamily: DM_MONO, fontSize: textStep.meta, lineHeight: `${OUTPUT_LINE}px`, color: t.text, tabSize: 2 };

/** One thing the command ran against: its number, its name, and which version of it. */
function InputRow({ input, onOpen }: { input: CommandInput; onOpen: (id: string) => void }) {
  const phone = useIsPhone();
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  return (
    <button
      type="button"
      data-testid="command-input"
      onClick={() => onOpen(input.id)}
      {...handlers}
      style={{ display: "grid", gridTemplateColumns: "auto minmax(0, 1fr)", columnGap: space[3], alignItems: "start", width: "100%", minHeight: phone ? 48 : 44, padding: `${space[2]}px 0`, border: 0, borderTop: `1px solid ${t.hairline}`, background: "none", textAlign: "left", cursor: "pointer", ...ring(state.focusVisible) }}
    >
      <span style={{ ...tnum, fontFamily: DM_MONO, fontSize: textStep.meta, lineHeight: "20px", color: t.text2, background: t.control, borderRadius: r.control, padding: `0 ${space[2]}px` }}>{input.number}</span>
      <span style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
        <span style={{ ...text(textStep.body, 400, t.text), lineHeight: "20px", overflowWrap: "anywhere", textDecoration: state.hovered ? "underline" : "none", textUnderlineOffset: 3 }}>{input.name}</span>
        <span style={QUIET}>{input.detail}</span>
      </span>
    </button>
  );
}

interface CommandInput {
  id: string;
  number: string;
  name: string;
  detail: string;
}

export interface CommandReaderProps {
  step: Step;
  facts: CommandFacts;
  /** Every step and piece inside one, in drawn order. */
  parts: readonly Step[];
  groups: readonly SessionGroup[];
  outputs?: EdgeContext["outputs"];
  tree?: readonly NodeTree[];
  onOpen: (id: string) => void;
}

/** What it ran against: each piece it uses, as the version its step wrote. */
function inputsOf({ step, parts, outputs }: CommandReaderProps): CommandInput[] {
  return step.uses.flatMap((use): CommandInput[] => {
    const made = pieceOf({ outputs }, use.node_id);
    if (made) {
      const maker = parts.find((part) => part.id === made.stepId);
      return [{ id: use.node_id, number: made.piece.number, name: made.piece.name, detail: COMMAND_COPY.versionFrom(kindOfPiece(made.piece), stepLabel(maker?.number ?? made.piece.number.split(".")[0])) }];
    }
    const other = parts.find((part) => part.id === use.node_id);
    return other ? [{ id: other.id, number: other.number, name: stepTitle(other), detail: refKindOf(other) }] : [];
  });
}

/** "Run in the project root. Second of 3 commands in Step 5, in the order the session recorded." */
function placeLine({ step, facts, outputs }: CommandReaderProps): string {
  const ran = facts.where ? COMMAND_COPY.ranIn(facts.where) : null;
  if (!step.madeIn) return ran ?? "";
  const place = facts.ordered ? commandPlaceOf(outputs?.[step.madeIn.id] ?? [], step.id) : null;
  return [ran, place ? COMMAND_COPY.place(place.at, place.of, stepLabel(step.madeIn.number)) : COMMAND_COPY.orderNotRecorded].filter(Boolean).join(" ");
}

export function CommandReader(props: CommandReaderProps) {
  const { step, facts, parts, groups, tree, onOpen } = props;
  const phone = useIsPhone();
  const [all, setAll] = useState(false);
  const [more, setMore] = useState(false);
  const inputs = inputsOf(props);
  const place = placeLine(props);
  const total = facts.output ? outputLinesOf(facts.output).length : 0;
  const recorded = Math.max(total, facts.outputLines ?? 0);
  const output = facts.output ? foldedOutputOf(facts.output) : null;
  const folded = output && !all ? output.folded : 0;
  const secrets = secretLines(facts.missing);
  const cut = facts.missing.cut;
  const holder = step.madeIn ?? null;
  const group = groupOfStep(groups, holder ? { number: holder.number, sessionId: step.sessionId } : step);
  const checks = listedInIds(tree ? flat(tree) : [], step.id).flatMap((id) => parts.filter((part) => part.id === id));
  const by = facts.byHand ? COMMAND_COPY.builder : facts.harness;
  const day = group ? shortDay(group.startedAt) : "";
  const details: { label: string; value: string }[] = [
    ...(facts.shell ? [{ label: COMMAND_COPY.shell, value: facts.shell }] : []),
    ...(facts.logLine !== null ? [{ label: COMMAND_COPY.logLine, value: facts.logLine.toLocaleString("en-GB") }] : []),
  ];
  return (
    <>
      {inputs.length > 0 ? (
        <section data-testid="command-inputs" style={SECTION}>
          <Head title={COMMAND_COPY.inputs} count={String(inputs.length)} />
          <div>
            {inputs.map((input) => (
              <InputRow key={input.id} input={input} onOpen={onOpen} />
            ))}
          </div>
        </section>
      ) : null}
      <section data-testid="command-section" style={SECTION}>
        <Head title={COMMAND_COPY.command} />
        <pre data-testid="part-text" tabIndex={0} aria-label={COMMAND_COPY.command} style={{ ...BOX, ...PRE, padding: `${space[3]}px ${space[4]}px`, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
          {facts.line}
        </pre>
        {place ? <p data-testid="command-place" style={QUIET}>{place}</p> : null}
        {facts.byHand && step.kind === "manual" && step.text.trim() && step.text.trim() !== facts.line ? <p data-testid="command-note" style={{ ...text(textStep.body, 400, t.text), lineHeight: "23px", margin: 0, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{step.text.trim()}</p> : null}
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
        {output || cut || secrets.length > 0 ? (
          <dl data-testid="command-missing" style={{ margin: 0, borderTop: `1px solid ${t.hairline}` }}>
            <FactRow first label={COMPLETENESS_COPY.folded} testId="missing-folded">
              {folded > 0 ? COMPLETENESS_COPY.lines(folded) : COMPLETENESS_COPY.none}
              {/* A record may say more lines than its text holds: then only what is here is said to be kept. */}
              {total > 0 ? <span style={{ ...QUIET, display: "block" }}>{recorded > total ? COMPLETENESS_COPY.someKept(total, recorded) : COMPLETENESS_COPY.allKept(total)}</span> : null}
            </FactRow>
            <FactRow label={COMPLETENESS_COPY.cut} testId="missing-cut">
              {cut ? (cut.lines === null ? COMPLETENESS_COPY.howMuchNotKnown : COMPLETENESS_COPY.lines(cut.lines)) : facts.missing.unknown ? COMPLETENESS_COPY.notRecorded : COMPLETENESS_COPY.none}
            </FactRow>
            <FactRow label={COMPLETENESS_COPY.secrets} testId="missing-secrets">
              {secrets.length > 0 ? secrets.map((line) => <span key={line} style={{ display: "block" }}>{line}</span>) : COMPLETENESS_COPY.noneFound}
            </FactRow>
          </dl>
        ) : null}
      </section>
      <section data-testid="command-facts" style={SECTION}>
        <Head title={COMMAND_COPY.facts} />
        <dl style={{ margin: 0, borderTop: `1px solid ${t.hairline}` }}>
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
          {facts.imported ? (
            <FactRow label={COMMAND_COPY.source} testId="command-source">
              {COMMAND_COPY.imported}
              <span style={{ ...QUIET, display: "block" }}>{COMMAND_COPY.sessionLog(day)}</span>
            </FactRow>
          ) : null}
        </dl>
        {details.length > 0 ? (
          <>
            <div>
              <TextLink phone={phone} aria-expanded={more} onClick={() => setMore((was) => !was)}>{more ? COMMAND_COPY.hideDetails : COMMAND_COPY.moreDetails}</TextLink>
            </div>
            {more ? (
              <dl data-testid="command-details" style={{ margin: 0 }}>
                {details.map((row) => (
                  <FactRow key={row.label} label={row.label}>{row.value}</FactRow>
                ))}
              </dl>
            ) : null}
          </>
        ) : null}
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

const flat = (nodes: readonly NodeTree[]): NodeTree[] => nodes.flatMap((node) => [node, ...flat(node.children ?? [])]);
