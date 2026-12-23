/* CL-07: the classification as a reader sees it (`design/reference/classification/04-proposed-reader.jpg`): the builder's
   window with nothing to press but the rows that open a list of steps. Opened from a build's page and from a card on Builds.

   It never says that a correction disagrees with the steps (Decision 10), and never asks for an answer again: an old answer
   still reads as it was given. A row with no answer reads its state, "Not recorded", in the quiet colour.

   Loaded when it is first opened (`ClassificationWindowLazy`), so neither page carries the window recipes at rest. */

import { useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";

import { useIsPhone } from "@/components/shell/useMinWidth";
import { answerOf, approvalLabels, oldAnswer } from "@/lib/classify/answers";
import { labelFor } from "@/lib/classify/lines";
import { LIST_LABEL, type List } from "@/lib/classify/taxonomy";
import type { Classification } from "@/lib/classify/types";
import { PageLink } from "@/lib/routing/PageLink";
import { space } from "@/lib/theme/space";
import { t } from "@/lib/theme/tokens";
import { textStep } from "@/lib/theme/type";
import { AnswerRow, CLASSIFICATION_COPY, costDate, costWords, NOTICE_ROWS, REBUILD_ROWS, rowLabel, rowWords, USING_ROWS, WindowSection } from "@/pages/site/compose/ClassificationRows";
import { ModalShell } from "@/pages/site/compose/ModalFrame";
import { bodyStyle, MODAL_PAD, MODAL_WIDTH, ModalInset, RecipeButton, WindowFooter, type WindowNav } from "@/pages/site/compose/modalRecipes";
import { text } from "@/pages/site/compose/refinedStyles";

export const READER_COPY = {
  labelledBy: (handle: string) => `Labelled by @${handle}`,
  suggest: "Suggest an edit",
  techniques: "How it was made, not what the result does.",
} as const;

export interface ClassificationWindowBuild {
  title: string;
  slug: string;
  handle: string | null;
  sessions?: number | null;
  steps?: number | null;
  classification: Classification;
}

export interface ClassificationWindowProps {
  build: ClassificationWindowBuild;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The builds either side, when it was opened from a list of cards. */
  nav?: WindowNav | null;
  /** A step by its id, when the page knows them: a row then opens the steps its answer came from. */
  stepOf?: (id: string) => { label: string; to: string } | null;
}

const count = (n: number | null | undefined, one: string): string | null => (n ? `${n} ${one}${n === 1 ? "" : "s"}` : null);

/** The optional lists a reader sees when they are answered, each under the section it says more about. */
const MADE_WITH: readonly List[] = ["technique", "stack", "method", "where-it-ran"];
const REBUILD_MORE: readonly List[] = ["deployment", "reuse-terms"];
const ABOUT_MORE: readonly List[] = ["app-pattern", "stage", "input", "output"];

/** The words of a row for a reader: today's answer, or the one an older version of the lists took. */
function readerWords(c: Classification, list: List): { words: string; quiet: boolean } {
  const { words, quiet, answer } = rowWords(c, list);
  if (!quiet || answer.state) return { words, quiet };
  const old = list === "review" ? answerOf(c, "oversight").labels : oldAnswer(c, list);
  return old.length > 0 ? { words: old.join(", "), quiet: false } : { words, quiet };
}

export default function ClassificationWindow({ build, open, onOpenChange, nav, stepOf }: ClassificationWindowProps) {
  const phone = useIsPhone();
  const navigate = useNavigate();
  const [openRow, setOpenRow] = useState<string | null>(null);
  const c = build.classification;

  const row = (list: List, lines: string[] = []): ReactNode => {
    const { words, quiet } = readerWords(c, list);
    const answer = answerOf(c, list);
    const steps = quiet || !stepOf ? [] : answer.from.flatMap((id) => stepOf(id) ?? []);
    const mark = answer.source === "corrected" ? CLASSIFICATION_COPY.corrected : answer.source === "derived" && answer.from.length > 0 && !quiet ? CLASSIFICATION_COPY.from(answer.from.length) : null;
    return (
      <AnswerRow
        key={list}
        label={rowLabel(list)}
        words={words}
        quiet={quiet}
        mark={mark}
        lines={quiet ? [] : [...lines, ...(list === "sensitive-use" ? [CLASSIFICATION_COPY.notAssessed] : [])]}
        phone={phone}
        open={openRow === list}
        onOpen={steps.length > 0 ? () => setOpenRow(openRow === list ? null : list) : undefined}
        testId={`row-${list}`}
      >
        <ul aria-label={`Steps: ${LIST_LABEL[list]}`} style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: space[2] }}>
          {steps.map((step) => (
            <li key={step.to} style={{ minWidth: 0 }}>
              <PageLink to={step.to} onClick={() => onOpenChange(false)} style={{ ...text(textStep.meta, 400, t.text2), overflowWrap: "anywhere", textUnderlineOffset: 3 }}>
                {step.label}
              </PageLink>
            </li>
          ))}
        </ul>
      </AnswerRow>
    );
  };
  const answered = (list: List): boolean => !readerWords(c, list).quiet;
  const rows = (lists: readonly List[]) => lists.filter(answered).map((list) => row(list, list === "technique" ? [READER_COPY.techniques] : []));

  const cost = c.declared.cost_estimates[0] ?? null;
  const oldCost = (c.disputes.cost?.values ?? c.derived.cost?.values ?? []).map((id) => labelFor("cost", id));
  const costRow = <AnswerRow key="cost" label={CLASSIFICATION_COPY.cost} words={cost ? costWords(cost) : oldCost.length > 0 ? oldCost.join(", ") : readerWords(c, "cost").words} quiet={!cost && oldCost.length === 0} lines={cost ? [costDate(cost)].filter(Boolean) : []} phone={phone} testId="row-cost" />;

  const summary = [answerOf(c, "built").labels[0], answerOf(c, "field").labels[0], ...approvalLabels(c)].filter(Boolean).join(" · ");
  const place = [build.handle ? `@${build.handle}` : null, count(build.sessions, "session"), count(build.steps, "step")].filter(Boolean).join(" · ");
  const made = rows(MADE_WITH);

  return (
    <ModalShell open={open} onOpenChange={onOpenChange} eyebrow={CLASSIFICATION_COPY.eyebrow(true)} title={build.title} place={place || undefined} nav={nav} width={MODAL_WIDTH.standard} testId="classification-window">
      <ModalInset.Provider value={phone ? 0 : MODAL_PAD}>
        <div data-testid="classification-window-body" data-first-focus="" tabIndex={-1} style={{ ...bodyStyle(phone), outline: "none", padding: `0 0 ${space[6]}px`, display: "flex", flexDirection: "column" }}>
          {summary ? (
            <p data-testid="classification-summary" style={{ ...text(textStep.body, 400, t.label), lineHeight: "22px", margin: 0, padding: `${space[6]}px ${phone ? 0 : MODAL_PAD}px 0`, overflowWrap: "anywhere" }}>
              {summary}
            </p>
          ) : null}
          <WindowSection title={CLASSIFICATION_COPY.about}>
            <div>
              {(["field", "task", "built"] as const).map((list) => row(list))}
              {rows(["use-context", ...ABOUT_MORE])}
            </div>
          </WindowSection>
          {made.length > 0 ? (
            <WindowSection title={CLASSIFICATION_COPY.madeWith}>
              <div>{made}</div>
            </WindowSection>
          ) : null}
          <WindowSection title={CLASSIFICATION_COPY.using}>
            <div>{USING_ROWS.map((list) => row(list))}</div>
          </WindowSection>
          <WindowSection title={CLASSIFICATION_COPY.rebuild}>
            <div>
              {REBUILD_ROWS.map((list) => (list === "cost" ? costRow : row(list)))}
              {rows(REBUILD_MORE)}
            </div>
          </WindowSection>
          <WindowSection title={CLASSIFICATION_COPY.notices}>
            <div>{NOTICE_ROWS.map((list) => row(list))}</div>
          </WindowSection>
        </div>
        <WindowFooter status={build.handle ? READER_COPY.labelledBy(build.handle) : null} statusTestId="classification-labelled-by" phone={phone}>
          <RecipeButton
            phone={phone}
            onClick={() => {
              onOpenChange(false);
              navigate(`/b2/${build.slug}#comments`);
            }}
          >
            {READER_COPY.suggest}
          </RecipeButton>
        </WindowFooter>
      </ModalInset.Provider>
    </ModalShell>
  );
}
