/* SW-06 Part 1: the progression window. One question per screen, then a review.

   It is the step window it replaces, as it looks today: the dialog primitive on a computer, `FullPromptWindow`'s step sheet on a
   phone, the header, body and footer from `modalRecipes.tsx`, and the fields each question draws (the window's own `Field`s and
   controls). Nothing here paints or sizes anything itself.

   - Head: the eyebrow "Session 2 · Question 3 of 7" in the subtitle recipe, the question as the window's title, one line of help
     under it when the question has one, and under the head the import bar's recipe filled to the questions passed.
   - Body: the question's own controls. It keeps the height of the tallest screen it has shown, so the footer does not jump; the
     window's width never changes.
   - Footer: Back (Cancel on the first screen) at the left; Skip and Next at the right, Next the one primary. Skip puts the screen
     back as it was when it opened (`snapshot`, `restore`), so it stores nothing and the review says Not recorded. A required
     question has no Skip, and Next waits for its answer. On the last question Next reads Review.
   - Review: one row per question, its answer (or Not recorded in `--label`, and what the answer came from after it), each with
     Edit, which opens that question and comes back here on Next. Then whatever the window keeps under More detail. Save is the
     primary.
   - Keyboard: Enter is Next, except in a text box of several lines and on a control that takes Enter itself. On every screen
     change focus goes to the question, and the live region reads "Question 3 of 7, Where did it work?". Escape, Close or a click
     outside with answers not saved asks "Discard your answers?" in the footer, with Discard and Keep going; never a second
     window. With nothing to lose it closes.

   The model (which questions are asked, the next and previous screen, where it opens, the count and the review's rows) is
   `progressionModel.ts`. Which window saves what is the caller's: `onSave` runs its own save function, with its own keys. */

import * as Dialog from "@radix-ui/react-dialog";
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

import { LiveRegion, useAnnouncer } from "@/components/brand/LiveRegion";
import { useKeyboardInset } from "@/components/phone/useKeyboardInset";
import { useIsPhone } from "@/components/shell/useMinWidth";
import { useWindowFocus } from "@/lib/focus/windowFocus";

import {
  EYEBROW_LINE,
  FOOT_NOTE,
  FOOT_SIDE,
  FOOT_SPLIT,
  HEADER_ICONS,
  HEADER_TEXT,
  Hint,
  IconSquare,
  LAYER,
  MODAL_PAD,
  MODAL_WIDTH,
  ModalInset,
  PROGRESS_TRACK,
  REVIEW_ANSWER,
  REVIEW_LINE,
  REVIEW_NOTE,
  RecipeButton,
  Row,
  TITLE,
  TextLink,
  footAtSheetEnd,
  keptHeight,
  progressFill,
  progressionHeader,
  progressRow,
  scrimAt,
  stepSheetStyle,
  windowColumn,
  windowPlacement,
} from "./modalRecipes";
import { OptionalSection } from "./OptionalSection";
import { PROGRESSION_COPY, REVIEW, canGoOn, nextScreen, positionOf, previousScreen, reviewRows, shareDone, startScreen, type ProgressionQuestion } from "./progressionModel";

/** A question as the window draws it: the model's question, its controls, and its answer as the review says it. */
export interface ProgressionScreen<A> extends ProgressionQuestion<A> {
  /** The question's controls. */
  render: () => ReactNode;
  /** Its answer as one line for the review; null when nothing was recorded. */
  answer: string | null;
  /** What the answer came from ("From the import"), said after it on the review; null when the builder gave it here. */
  source?: string | null;
  /** For a required question: whether it holds an answer. Absent: it does when `answer` is not null. */
  answered?: boolean;
}

export interface ProgressionWindowProps<A, S> {
  /** What the window is about, before the count: "Session 2". */
  where: string;
  /** Each question, in order. */
  questions: readonly ProgressionScreen<A>[];
  /** The answers so far, for questions that are asked only after an earlier answer. */
  answers: A;
  /** The step already holds answers, or came from an import: open on the review. */
  held: boolean;
  /** A dev page's screen to open on: a question's id or "review". */
  start?: string | null;
  /** What the review keeps folded under More detail, as `OptionalField`s; null when there is nothing else. */
  more?: ReactNode;
  /** The words of that fold. */
  moreLabel?: string;
  /** What a screen holds when it opens, and how to put it back (Skip). */
  snapshot: () => S;
  restore: (held: S) => void;
  /** Whether any answer is waiting to be saved. */
  isDirty: () => boolean;
  onSave: () => void;
  /** Closes the window and writes nothing. */
  onClose: () => void;
  testId: string;
}

/** A control that takes Enter itself, or a text box of several lines: Enter there is not Next. */
const OWN_ENTER = 'textarea, button, a[href], select, [contenteditable="true"], [role="combobox"], [role="listbox"], [role="option"], [role="menu"], [role="menuitem"], [role="menuitemradio"], [aria-expanded="true"]';

export function ProgressionWindow<A, S>({ where, questions, answers, held, start, more, moreLabel, snapshot, restore, isDirty, onSave, onClose, testId }: ProgressionWindowProps<A, S>) {
  const phone = useIsPhone();
  const keyboard = useKeyboardInset();
  const [screen, setScreen] = useState(() => startScreen(questions, answers, held, start));
  /** The screen was opened from the review's Edit: Next goes back there. */
  const [fromReview, setFromReview] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [said, say] = useAnnouncer();
  const title = useRef<HTMLHeadingElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const keep = useRef<HTMLButtonElement>(null);
  const [tallest, setTallest] = useState(0);
  const focus = useWindowFocus(true);

  /** The latest of the caller's functions, so an effect reads what the screen holds now. */
  const latest = useRef({ snapshot, restore, isDirty });
  latest.current = { snapshot, restore, isDirty };
  /** What the screen held when it opened, for Skip. */
  const opened = useRef<S | null>(null);

  const question = screen === REVIEW ? undefined : questions.find((candidate) => candidate.id === screen);
  const { at, total } = positionOf(questions, answers, screen);
  const last = screen !== REVIEW && nextScreen(questions, answers, screen) === REVIEW;
  const answered = question ? (question.answered ?? question.answer !== null) : true;
  const heading = question ? question.title : PROGRESSION_COPY.review;
  const eyebrow = question ? PROGRESSION_COPY.counter(where, at, total) : `${where} · ${PROGRESSION_COPY.review}`;

  // Each screen: what it holds as it opens, focus on the question, and the live region says where the builder is.
  const first = useRef(true);
  useEffect(() => {
    opened.current = screen === REVIEW ? null : latest.current.snapshot();
    title.current?.focus();
    if (first.current) {
      first.current = false;
      return;
    }
    say(question ? PROGRESSION_COPY.live(at, total, question.title) : PROGRESSION_COPY.reviewLive);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen]);

  // The body keeps the height of the tallest screen it has shown.
  useLayoutEffect(() => {
    const height = body.current?.scrollHeight ?? 0;
    if (height > tallest) setTallest(height);
  });

  useEffect(() => {
    if (confirming) keep.current?.focus();
  }, [confirming]);

  /** A field saves when it is left: leave it, so what it holds is written before the screen changes. */
  const leaveField = () => {
    const active = document.activeElement;
    if (active instanceof HTMLElement && body.current?.contains(active)) active.blur();
  };
  const go = (to: string, edit = false) => {
    setConfirming(false);
    setFromReview(edit);
    setScreen(to);
  };
  const next = () => {
    leaveField();
    if (!canGoOn(question, answered)) return;
    go(nextScreen(questions, answers, screen, fromReview));
  };
  const back = () => {
    leaveField();
    const before = previousScreen(questions, answers, screen);
    if (fromReview) go(REVIEW);
    else if (before) go(before);
    else requestClose();
  };
  const skip = () => {
    leaveField();
    if (opened.current !== null) latest.current.restore(opened.current);
    go(nextScreen(questions, answers, screen, fromReview));
  };
  const requestClose = () => {
    if (latest.current.isDirty()) setConfirming(true);
    else onClose();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Enter" || event.defaultPrevented || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey || event.nativeEvent.isComposing) return;
    if (!question || confirming) return;
    const target = event.target as HTMLElement;
    if (target.closest(OWN_ENTER)) return;
    event.preventDefault();
    next();
  };

  const rows = reviewRows(
    questions,
    answers,
    (id) => questions.find((candidate) => candidate.id === id)?.answer ?? null,
    (id) => questions.find((candidate) => candidate.id === id)?.source ?? null,
  );

  const head = (
    <div data-testid="modal-header" style={progressionHeader(phone)}>
      <div style={HEADER_TEXT}>
        <p data-testid="progression-eyebrow" style={EYEBROW_LINE}>
          {eyebrow}
        </p>
        <Dialog.Title ref={title} tabIndex={-1} data-testid="progression-title" style={TITLE}>
          {heading}
        </Dialog.Title>
        {question?.help ? <Hint testId="progression-help">{question.help}</Hint> : null}
      </div>
      <div style={HEADER_ICONS}>
        <IconSquare glyph="x" label={`${PROGRESSION_COPY.close} ${where}`} phone={phone} onClick={requestClose} />
      </div>
    </div>
  );

  const bar = (
    <div style={progressRow(phone)}>
      <div role="progressbar" aria-label={eyebrow} aria-valuemin={0} aria-valuemax={total} aria-valuenow={screen === REVIEW ? total : at - 1} style={PROGRESS_TRACK}>
        <div data-testid="progression-bar-fill" style={progressFill(shareDone(questions, answers, screen))} />
      </div>
    </div>
  );

  const review = (
    <div data-testid="progression-review">
      {rows.map((row, index) => (
        <Row key={row.id} id={`progression-${row.id}`} label={row.title} phone={phone} noRule={index === 0} testId="review-row">
          <div style={REVIEW_LINE}>
            <span style={REVIEW_ANSWER}>
              {row.answer ?? <span style={REVIEW_NOTE}>{PROGRESSION_COPY.notRecorded}</span>}
              {row.answer && row.source ? <span style={REVIEW_NOTE}>{` · ${row.source}`}</span> : null}
            </span>
            <TextLink phone={phone} aria-label={PROGRESSION_COPY.editOne(row.title)} onClick={() => go(row.id, true)}>
              {PROGRESSION_COPY.edit}
            </TextLink>
          </div>
        </Row>
      ))}
      {more ? (
        <OptionalSection heading={moreLabel} folded>
          {more}
        </OptionalSection>
      ) : null}
    </div>
  );

  const footer = (
    <div data-testid="modal-footer" style={footAtSheetEnd(phone)}>
      {confirming ? (
        <>
          <span data-testid="progression-discard" role="status" style={FOOT_NOTE}>
            {PROGRESSION_COPY.discard}
          </span>
          <RecipeButton small phone={phone} onClick={onClose}>
            {PROGRESSION_COPY.discardYes}
          </RecipeButton>
          <RecipeButton ref={keep} variant="primary" small phone={phone} onClick={() => setConfirming(false)}>
            {PROGRESSION_COPY.keepGoing}
          </RecipeButton>
        </>
      ) : (
        <div style={FOOT_SPLIT}>
          <RecipeButton variant="ghost" small phone={phone} data-testid="progression-back" onClick={back}>
            {screen !== REVIEW && !fromReview && previousScreen(questions, answers, screen) === null ? PROGRESSION_COPY.cancel : PROGRESSION_COPY.back}
          </RecipeButton>
          <div style={FOOT_SIDE}>
            {question && !question.required ? (
              <RecipeButton small phone={phone} data-testid="progression-skip" onClick={skip}>
                {PROGRESSION_COPY.skip}
              </RecipeButton>
            ) : null}
            {question ? (
              <RecipeButton variant="primary" small phone={phone} data-testid="progression-next" disabled={!canGoOn(question, answered)} onClick={next}>
                {last || fromReview ? PROGRESSION_COPY.review : PROGRESSION_COPY.next}
              </RecipeButton>
            ) : (
              <RecipeButton variant="primary" small phone={phone} data-testid="progression-save" onClick={onSave}>
                {PROGRESSION_COPY.save}
              </RecipeButton>
            )}
          </div>
        </div>
      )}
    </div>
  );

  const content = (
    <div onKeyDown={onKeyDown} style={windowColumn(phone)}>
      <LiveRegion message={said} />
      {head}
      {bar}
      <ModalInset.Provider value={phone ? 0 : MODAL_PAD}>
        <div ref={body} data-testid="modal-body" data-screen={screen} style={keptHeight(phone, tallest)}>
          {question ? <div key={question.id}>{question.render()}</div> : review}
        </div>
      </ModalInset.Provider>
      {footer}
    </div>
  );

  return (
    <Dialog.Root open onOpenChange={(open) => !open && requestClose()}>
      <Dialog.Portal>
        <Dialog.Overlay data-motion="scrim" style={scrimAt(LAYER.window)} />
        <Dialog.Content
          data-testid={testId}
          aria-describedby={undefined}
          // Focus goes to the question (the effect above), not the first control.
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            title.current?.focus();
          }}
          onCloseAutoFocus={focus.onCloseAutoFocus}
          onEscapeKeyDown={(event) => {
            event.preventDefault();
            requestClose();
          }}
          onPointerDownOutside={(event) => {
            event.preventDefault();
            requestClose();
          }}
          data-motion={phone ? "sheet" : undefined}
          style={phone ? stepSheetStyle(keyboard, LAYER.window) : windowPlacement(MODAL_WIDTH.standard, LAYER.window)}
        >
          {content}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export default ProgressionWindow;
