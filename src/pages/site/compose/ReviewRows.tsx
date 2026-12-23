/* AG-04 Part 3: one group of an agent's or a team's review: a short label, the answer, and where it came from at the right. The
   answer opens its question; a missing one reads Not recorded, with Answer. */

import { t } from "@/lib/theme/tokens";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { ANSWER_COPY } from "@/lib/agents/answerSource";

import { Block, BlockHead, FactList, FactRow, REVIEW_ANSWER, REVIEW_LINE, REVIEW_NOTE, TextLink } from "./modalRecipes";
import { PROGRESSION_COPY, type ReviewEntry } from "./progressionModel";

export interface ReviewRowOf extends ReviewEntry {
  /** The question it is of, as its screen is titled. */
  question: string;
  /** The question's first line; the others say their own label too. */
  first: boolean;
  open: () => void;
}

/** The longest label is "Without asking". */
const LABEL_WIDTH = 100;

export function ReviewRows({ label, rows, testId, phone }: { label: string; rows: readonly ReviewRowOf[]; testId: string; phone: boolean }) {
  if (rows.length === 0) return null;
  return (
    <Block label={label} noRule testId="review-group">
      <BlockHead label={label} />
      <FactList>
        {rows.map((row) => (
          <FactRow key={`${row.question}-${row.id}`} label={row.label} keyWidth={LABEL_WIDTH} rowTestId={testId} question={row.question}>
            <div style={REVIEW_LINE}>
              {row.answer === null ? <span style={{ ...REVIEW_ANSWER, color: t.label }}>{ANSWER_COPY.notRecorded}</span> : <AnswerButton label={row.first ? PROGRESSION_COPY.editOne(row.question) : PROGRESSION_COPY.editPart(row.label, row.question)} answer={row.answer} onClick={row.open} />}
              {row.answer === null ? (
                <TextLink phone={phone} aria-label={row.first ? PROGRESSION_COPY.answerOne(row.question) : PROGRESSION_COPY.answerPart(row.label, row.question)} onClick={row.open}>
                  {PROGRESSION_COPY.answer}
                </TextLink>
              ) : row.source ? (
                <span data-testid="review-source" style={{ ...REVIEW_NOTE, flexShrink: 0 }}>
                  {row.source}
                </span>
              ) : null}
            </div>
          </FactRow>
        ))}
      </FactList>
    </Block>
  );
}

/** The answer itself, as plain text that opens its question; underlined under the pointer. */
function AnswerButton({ label, answer, onClick }: { label: string; answer: string; onClick: () => void }) {
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  return (
    <button
      type="button"
      aria-label={label}
      aria-description={answer}
      onClick={onClick}
      {...handlers}
      style={{ ...REVIEW_ANSWER, appearance: "none", background: "none", border: 0, margin: 0, padding: 0, textAlign: "left", cursor: "pointer", ...(state.hovered ? { textDecoration: "underline", textUnderlineOffset: 3 } : null), ...ring(state.focusVisible) }}
    >
      {answer}
    </button>
  );
}
