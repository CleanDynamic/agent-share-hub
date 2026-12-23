/* CL-07: the classification as a reader sees it (`design/reference/classification/04-proposed-reader.jpg`): the builder's
   window with nothing to press but the rows that open a list of steps. Opened from a build's page and from a card on Builds.

   It never says that a correction disagrees with the steps (Decision 10), and never asks for an answer again: an old answer
   still reads as it was given. A row with no answer reads its state, "Not recorded", in the quiet colour.

   Loaded when it is first opened (`ClassificationWindowLazy`), so neither page carries the window recipes at rest. */

import { useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";

import { useIsPhone } from "@/components/shell/useMinWidth";
import { answerOf, approvalLabels } from "@/lib/classify/answers";
import { CLASSIFICATION_COPY, readerSections, type ReaderRow } from "@/lib/classify/reader";
import type { Classification } from "@/lib/classify/types";
import { PageLink } from "@/lib/routing/PageLink";
import { space } from "@/lib/theme/space";
import { t } from "@/lib/theme/tokens";
import { textStep } from "@/lib/theme/type";
import { AnswerRow, WindowSection } from "@/pages/site/compose/ClassificationRows";
import { ModalShell } from "@/pages/site/compose/ModalFrame";
import { bodyStyle, MODAL_PAD, MODAL_WIDTH, ModalInset, RecipeButton, WindowFooter, type WindowNav } from "@/pages/site/compose/modalRecipes";
import { text } from "@/pages/site/compose/refinedStyles";

export const READER_COPY = {
  labelledBy: (handle: string) => `Labelled by @${handle}`,
  suggest: "Suggest an edit",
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

export default function ClassificationWindow({ build, open, onOpenChange, nav, stepOf }: ClassificationWindowProps) {
  const phone = useIsPhone();
  const navigate = useNavigate();
  const [openRow, setOpenRow] = useState<string | null>(null);
  const c = build.classification;

  const row = (entry: ReaderRow): ReactNode => {
    const steps = stepOf ? entry.from.flatMap((id) => stepOf(id) ?? []) : [];
    return (
      <AnswerRow
        key={entry.list}
        label={entry.label}
        words={entry.words}
        quiet={entry.quiet}
        mark={entry.mark}
        lines={entry.lines}
        phone={phone}
        open={openRow === entry.list}
        onOpen={steps.length > 0 ? () => setOpenRow(openRow === entry.list ? null : entry.list) : undefined}
        testId={`row-${entry.list}`}
      >
        <ul aria-label={`Steps: ${entry.label}`} style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: space[2] }}>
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

  const summary = [answerOf(c, "built").labels[0], answerOf(c, "field").labels[0], ...approvalLabels(c)].filter(Boolean).join(" · ");
  const place = [build.handle ? `@${build.handle}` : null, count(build.sessions, "session"), count(build.steps, "step")].filter(Boolean).join(" · ");

  return (
    <ModalShell open={open} onOpenChange={onOpenChange} eyebrow={CLASSIFICATION_COPY.eyebrow(true)} title={build.title} place={place || undefined} nav={nav} width={MODAL_WIDTH.standard} testId="classification-window">
      <ModalInset.Provider value={phone ? 0 : MODAL_PAD}>
        <div data-testid="classification-window-body" data-first-focus="" tabIndex={-1} style={{ ...bodyStyle(phone), outline: "none", padding: `0 0 ${space[6]}px`, display: "flex", flexDirection: "column" }}>
          {summary ? (
            <p data-testid="classification-summary" style={{ ...text(textStep.body, 400, t.label), lineHeight: "22px", margin: 0, padding: `${space[6]}px ${phone ? 0 : MODAL_PAD}px 0`, overflowWrap: "anywhere" }}>
              {summary}
            </p>
          ) : null}
          {readerSections(c).map((section) => (
            <WindowSection key={section.id} title={section.title}>
              <div>{section.rows.map(row)}</div>
            </WindowSection>
          ))}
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
