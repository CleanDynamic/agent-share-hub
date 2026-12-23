/* TR-08 (picture 04-window-check): a Check's window: what was checked and what counts as passing, how it was tried, and its facts. */

import { metLine, type CheckFacts, type SessionGroup, type Step } from "@/lib/build/graph";
import { shortDay } from "@/lib/build/postRefs";
import { commandsOf, type CommandRow } from "@/lib/build/triedWith";
import type { EdgeContext } from "@/lib/build/stepEdges";
import { FactRow, RecipeButton } from "@/pages/site/compose/modalRecipes";
import { useMemo } from "react";

import { TriedSection } from "./TriedSection";
import { RULED, WORDS, WindowSection, sessionDayOf } from "./windowParts";

export const CHECK_WINDOW_COPY = {
  check: "Check",
  passing: "Pass criteria",
  onFail: "Failure notes",
  rounds: "Met and total",
  facts: "Facts",
  added: "Added",
  nothing: "Nothing written yet.",
  copy: "Copy check",
  copied: "Check copied",
} as const;

export interface CheckReaderProps {
  step: Step;
  steps: readonly Step[];
  groups: readonly SessionGroup[];
  outputs?: EdgeContext["outputs"];
  maker: boolean;
  onOpen: (id: string) => void;
  onTried?: (ids: string[]) => void;
  onElsewhere?: () => void;
}

/** A Check's rounds, newest first; its own counts when it kept none. */
const roundsOf = (check: CheckFacts | undefined) => (check?.runs?.length ? check.runs : check && check.total !== null && check.passed !== null ? [{ at: check.runAt ?? "", passed: check.passed, total: check.total }] : []);

/** What Copy check copies: the check's words, without its results. */
export const checkWordsOf = (check: CheckFacts | undefined): string => [check?.tested, check?.passing ? `${CHECK_WINDOW_COPY.passing}: ${check.passing}` : null].filter(Boolean).join("\n");

export function CheckReader({ step, steps, groups, outputs, maker, onOpen, onTried, onElsewhere }: CheckReaderProps) {
  const check = step.check;
  const rounds = roundsOf(check);
  const day = sessionDayOf(step, groups);
  const commands = useMemo<CommandRow[]>(() => commandsOf(steps, outputs, groups), [steps, outputs, groups]);
  return (
    <>
      <WindowSection title={CHECK_WINDOW_COPY.check} testId="check-section">
        <p style={WORDS}>{check?.tested || CHECK_WINDOW_COPY.nothing}</p>
        {check?.passing || check?.onFail || rounds.length > 0 ? (
          <dl style={RULED}>
            {check?.passing ? <FactRow first label={CHECK_WINDOW_COPY.passing}>{check.passing}</FactRow> : null}
            {check?.onFail ? <FactRow label={CHECK_WINDOW_COPY.onFail}>{check.onFail}</FactRow> : null}
            {rounds.length > 0 ? (
              <FactRow label={CHECK_WINDOW_COPY.rounds}>
                {rounds.map((round, at) => <span key={at} style={{ display: "block" }}>{[shortDay(round.at), metLine(round.passed, round.total)].filter(Boolean).join(" · ")}</span>)}
              </FactRow>
            ) : null}
          </dl>
        ) : null}
      </WindowSection>
      <TriedSection tried={check?.tried} commands={commands} maker={maker} onOpen={onOpen} onChange={onTried} onElsewhere={onElsewhere} />
      {day ? (
        <WindowSection title={CHECK_WINDOW_COPY.facts} testId="check-facts">
          <dl style={RULED}>
            <FactRow first label={CHECK_WINDOW_COPY.added}>{day}</FactRow>
          </dl>
        </WindowSection>
      ) : null}
    </>
  );
}

export function CheckActions({ step, phone, copy }: { step: Step; phone: boolean; copy: (words: string, done: string) => void }) {
  const words = checkWordsOf(step.check);
  return words ? (
    <RecipeButton variant="primary" phone={phone} data-testid="check-copy" onClick={() => copy(words, CHECK_WINDOW_COPY.copied)}>
      {CHECK_WINDOW_COPY.copy}
    </RecipeButton>
  ) : null;
}
