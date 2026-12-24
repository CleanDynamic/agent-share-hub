/* SW-06 Part 1: the progression window. One question per screen, then a review.

   It is the step window it replaces, as it looks today: the dialog primitive on a computer, `FullPromptWindow`'s step sheet on a
   phone, the header, body and footer from `modalRecipes.tsx`, and the fields each question draws (the window's own `Field`s and
   controls). Nothing here paints or sizes anything itself.

   - Head (WD-01, `WindowHeader`): the eyebrow "4 · Tool · Question 3 of 7" with previous, next (editing a tile that has
     neighbours) and close; the question as the window's title at 20/500, one line of help under it when the question has one;
     the place line; and under the head the import bar's recipe filled to the questions passed.
   - Body: the question's own controls. It keeps the height of the tallest screen it has shown, so the footer does not jump; the
     window's width never changes.
   - Footer: Back at the left (none on the first screen: Escape and the close square close it, WD-01); Skip and Next at the right.
     Only a step being added has a filled button, its Save (WD-01, Decision 4). Skip puts the screen
     back as it was when it opened (`snapshot`, `restore`), so it stores nothing and the review says Not recorded. A required
     question has no Skip, and Next waits for its answer. On the last question Next reads Review.
   - Review: one row per question, its answer (or Not recorded in `--label`, and what the answer came from after it), each with
     Edit, which opens that question and comes back here on Next. Then whatever the window keeps under More detail. Save is the
     primary.
   - Keyboard: Enter is Next, except in a text box of several lines and on a control that takes Enter itself. On every screen
     change focus goes to the question, and the live region reads "Question 3 of 7, Where did it work?". Escape, Close or a click
     outside with answers not saved asks "Discard your answers?" in the footer, with Discard and Keep going; never a second
     window. With nothing to lose it closes.

   - Describe it (SW-09): with `describe` given, the flag on (`describeItOn`) and a step being added (never `held`), an optional
     first screen: one text box on the notepad layer, the privacy line, "Answer the questions instead" (question 1) and "Fill in
     from this" (the primary, disabled while it waits). Then what was found, as review rows with "From your description", and the
     required questions still to answer; Next goes through those only, then the review. A failure is one line under the text box
     and the questions stay open as usual. The description itself is the caller's (`describe.text`), saved as the step's note.

   The model (which questions are asked, the next and previous screen, where it opens, the count and the review's rows) is
   `progressionModel.ts`. Which window saves what is the caller's: `onSave` runs its own save function, with its own keys. */

import { GrowArea } from "./growingArea";
import * as Dialog from "@radix-ui/react-dialog";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

import { LiveRegion, useAnnouncer } from "@/components/brand/LiveRegion";
import { KEY_REMOVED_LINE } from "@/lib/build/decisionImport";
import { DESCRIBE_IT_COPY, DESCRIBE_TEXT_MAX, describeItOn, preparedDescription, type DescribeCall, type DescribeKind, type Found } from "@/lib/build/describeIt";
import { describeStepCall } from "@/lib/build/describeCall";
import { useKeyboardInset } from "@/components/phone/useKeyboardInset";
import { useIsPhone } from "@/components/shell/useMinWidth";
import { useWindowFocus } from "@/lib/focus/windowFocus";

import {
  Alert,
  BlockHead,
  FOOT_NOTE,
  FOOT_SIDE,
  FOOT_SPLIT,
  Hint,
  LAYER,
  MODAL_PAD,
  MODAL_WIDTH,
  ModalInset,
  PROGRESS_TRACK,
  Block,
  REVIEW_ANSWER,
  REVIEW_LINE,
  REVIEW_NOTE,
  RecipeButton,
  Row,
  StatusLine,
  TITLE,
  TextLink,
  WindowHeader,
  areaStyle,
  describeNoteRow,
  footAtSheetEnd,
  keptHeight,
  progressFill,
  progressRow,
  scrimAt,
  stepSheetStyle,
  windowColumn,
  windowPlacement,
  type WindowNav,
} from "./modalRecipes";
import { OptionalSection } from "./OptionalSection";
import { HideButton, HiddenRow, HideScope, HideSection, useHideControl } from "./HideOptional";
import type { OptionalSectionSpec } from "@/lib/build/optionalSections";
import { KEY_TEXT_LAYER } from "./tileRecipes";
import { PROGRESSION_COPY, REVIEW, REVIEW_GROUPS, REVIEW_GROUP_LABEL, canGoOn, nextScreen, positionOf, previousScreen, reviewRows, shareDone, shownQuestions, startScreen, type ProgressionQuestion, type ReviewEntry } from "./progressionModel";
import { ReviewRows, type ReviewRowOf } from "./ReviewRows";

/** A question as the window draws it: the model's question, its controls, and its answer as the review says it. */
export interface ProgressionScreen<A> extends ProgressionQuestion<A> {
  /** The question's controls. */
  render: () => ReactNode;
  /** Its answer as one line for the review; null when nothing was recorded. */
  answer: string | null;
  /** LP-06: the answer is several lines (a loop's When, Then, Continue and Stop), and the review keeps them apart. */
  answerLines?: boolean;
  /** What the answer came from ("From the import"), said after it on the review; null when the builder gave it here. */
  source?: string | null;
  /** AG-04: its lines in a grouped review. An aside's are under More detail; one in `grouped` is in its group all the same. */
  rows?: readonly ReviewEntry[];
  grouped?: boolean;
  /** For a required question: whether it holds an answer. Absent: it does when `answer` is not null. */
  answered?: boolean;
  /** RT-03: a screen opened from inside the question (Add a tool's "Which MCP server?"): Back runs this, even on the first screen. */
  back?: () => void;
  /** RT-03: the eyebrow says only where the window is, without "Question n of m" (a pasted config, which ends the window). */
  uncounted?: boolean;
  /** RT-03: the screen's own primary in place of Skip and Next ("Add 3"). AG-03: with `queue`, it goes through those questions in order, then the review. LP-06: with `saves`, it saves the window, so it is filled as Save is. */
  primary?: { label: string; onClick?: () => void; disabled?: boolean; queue?: readonly string[]; saves?: boolean };
  /** AG-03: line 1 while this screen shows, in place of where the window is ("Add an agent · An agent I made"). */
  eyebrow?: string;
}

/** SW-09: what a progression gives Describe it. */
export interface DescribeIt {
  kind: DescribeKind;
  /** The description as typed: the caller keeps it, and saves it as the step's note. */
  text: string;
  onText: (text: string) => void;
  /** Put found answers into the window's own controls; returns the ids of the questions it answered. */
  apply: (found: Found) => string[];
  /** The call to make: `describe-step` unless a dev page or a test passes another. */
  call?: DescribeCall;
}

/** The two screens Describe it adds before the questions. */
export const DESCRIBE = "describe";
export const FOUND = "found";

export interface ProgressionWindowProps<A, S> {
  /** What the window is about, before the count: "Session 2". */
  where: string;
  /** WD-01: line 1 before the count when it is not `where` ("4 · Tool"). */
  eyebrow?: string;
  /** WD-01: line 3, the rest of the place line. */
  place?: string;
  /** WD-01: previous and next, editing a tile that has neighbours. Leaving with answers not saved asks first, as closing does. */
  nav?: WindowNav | null;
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
  /** SW-09: Describe it, shown only when the flag is on and the step is being added. */
  describe?: DescribeIt;
  /** WD-10: what the questions hidden in the review are kept under for the visit: the tile's id. Absent: for this window only. */
  scopeKey?: string | null;
  /** RT-03: the window's layer: a window opened from inside another (Another model) sits over any window (`LAYER.confirm`). */
  layer?: number;
  /** AG-04: the review lists each question's `rows` under Setup, Work, Access and Output. */
  grouped?: boolean;
  /** AG-04: a muted line at the end of the review. */
  note?: string | null;
}

/** A control that takes Enter itself, or a text box of several lines: Enter there is not Next. */
const OWN_ENTER = 'textarea, button, a[href], select, [contenteditable="true"], [role="combobox"], [role="listbox"], [role="option"], [role="menu"], [role="menuitem"], [role="menuitemradio"], [aria-expanded="true"]';

export function ProgressionWindow<A, S>({ where, eyebrow: lead, place, nav, questions, answers, held, start, more, moreLabel, snapshot, restore, isDirty, onSave, onClose, testId, describe, scopeKey, layer = LAYER.window, grouped = false, note }: ProgressionWindowProps<A, S>) {
  const phone = useIsPhone();
  const keyboard = useKeyboardInset();
  /** SW-09: Describe it is offered once, on a step being added, with the flag on. */
  const [describing] = useState(() => Boolean(describe) && !held && describeItOn() && (!start || start === DESCRIBE));
  const [screen, setScreen] = useState(() => (describing ? DESCRIBE : startScreen(questions, answers, held, start)));
  /** The questions the description answered, and each one's answer then: changed by the builder, it is theirs. */
  const [filled, setFilled] = useState<ReadonlyMap<string, string | null>>(new Map());
  /** After what was found: the required questions still to answer, gone through in order, then the review. */
  const [queue, setQueue] = useState<readonly string[] | null>(null);
  /** The screen the queue was started from: Back from its first question goes there. */
  const [queueFrom, setQueueFrom] = useState<string>(FOUND);
  const [waiting, setWaiting] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [keyRemoved, setKeyRemoved] = useState(false);
  /** The questions what was found lists, in the order they are asked. */
  const [foundIds, setFoundIds] = useState<string[]>([]);
  /** The screen was opened from the review's Edit: Next goes back there. */
  const [fromReview, setFromReview] = useState(false);
  const [confirming, setConfirming] = useState(false);
  /* WD-10: a question hidden in the review is skipped when the progression is walked again, and the counter counts what is left. */
  const [hiddenQs, setHiddenQs] = useState<ReadonlySet<string>>(new Set());
  const live = useMemo(() => questions.map((candidate) => (hiddenQs.has(candidate.id) ? { ...candidate, shownWhen: () => false } : candidate)), [questions, hiddenQs]);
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
  const { at, total } = positionOf(live, answers, screen);
  const onDescribe = screen === DESCRIBE || screen === FOUND;
  const queued = queue && question ? queue.indexOf(question.id) : -1;
  // AG-02: a screen that picks the questions is never the last: some always follow.
  /** AG-09: a queued question that waits for an answer is passed over until it is asked. */
  const askedNow = new Set(shownQuestions(live, answers).map((candidate) => candidate.id));
  const queuedNext = queue?.slice(queued + 1).find((id) => askedNow.has(id));
  const queuedBefore = queued > 0 ? queue?.slice(0, queued).reverse().find((id) => askedNow.has(id)) : undefined;
  const last = screen !== REVIEW && !onDescribe && !question?.lead && (queued >= 0 ? !queuedNext : nextScreen(live, answers, screen) === REVIEW);
  const answered = question ? (question.answered ?? question.answer !== null) : true;
  // WD-01: a tile's review, editing it, is titled by its name ("Gmail"), "Review" said on line 1.
  const heading = question ? question.title : screen === DESCRIBE ? DESCRIBE_IT_COPY.title : screen === FOUND ? DESCRIBE_IT_COPY.foundTitle : lead ? where : PROGRESSION_COPY.review;
  const base = lead ?? where;
  const eyebrow = question?.eyebrow ? question.eyebrow : question ? (question.uncounted || question.lead || question.aside ? base : PROGRESSION_COPY.counter(base, at, total)) : onDescribe ? DESCRIBE_IT_COPY.eyebrow(base) : `${base} · ${PROGRESSION_COPY.review}`;
  /** What an answer came from: the caller's own word, else the description's while the answer is the one it gave. */
  const sourceOf = (candidate: ProgressionScreen<A>): string | null =>
    candidate.source ?? (filled.has(candidate.id) && filled.get(candidate.id) === candidate.answer ? PROGRESSION_COPY.fromDescription : null);

  // Each screen: what it holds as it opens, focus on the question, and the live region says where the builder is.
  const first = useRef(true);
  useEffect(() => {
    opened.current = screen === REVIEW ? null : latest.current.snapshot();
    title.current?.focus();
    if (first.current) {
      first.current = false;
      return;
    }
    say(question?.lead || question?.aside ? question.title : question ? PROGRESSION_COPY.live(at, total, question.title) : screen === DESCRIBE ? DESCRIBE_IT_COPY.title : screen === FOUND ? DESCRIBE_IT_COPY.foundLive : PROGRESSION_COPY.reviewLive);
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
    if (to === REVIEW || to === DESCRIBE) setQueue(null);
    setScreen(to);
  };
  /** After `screen`: the next queued question when going through what the description left, else the model's next screen. */
  const after = (): string => {
    if (queue && !fromReview && queued >= 0) return queuedNext ?? REVIEW;
    return nextScreen(live, answers, screen, fromReview);
  };
  const next = () => {
    leaveField();
    if (!canGoOn(question, answered)) return;
    go(after());
  };
  const back = () => {
    leaveField();
    if (question?.back) {
      question.back();
      return;
    }
    const before = previousScreen(live, answers, screen);
    if (fromReview) go(REVIEW);
    else if (queue && queued >= 0) go(queuedBefore ?? queueFrom);
    else if (before) go(before);
    else if (describing) go(DESCRIBE);
    else requestClose();
  };
  /** WD-01: the first screen has no Back: nothing comes before it. */
  const firstScreen = !question?.back && screen !== REVIEW && !fromReview && !describing && !(queue && queued >= 0) && previousScreen(live, answers, screen) === null;
  const skip = () => {
    leaveField();
    if (opened.current !== null) latest.current.restore(opened.current);
    go(after());
  };
  /** WD-01: where Discard goes: closed, or to the neighbour previous or next asked for. */
  const leaving = useRef<(() => void) | null>(null);
  const requestClose = (then: (() => void) | null = null) => {
    leaving.current = then;
    if (latest.current.isDirty() || (describing && (describe?.text.trim() ?? "") !== "")) setConfirming(true);
    else (then ?? onClose)();
  };
  const leaveTo = (go: (() => void) | undefined) => go && requestClose(go);

  /* SW-09: the description, sent. Keys come out first (`removeKeys`); what comes back is checked twice and put into the controls. */
  const latestDescribe = useRef(describe);
  latestDescribe.current = describe;
  /** Set once found answers are in the controls: the screen the builder sees next is what was found. */
  const pendingFound = useRef<string[] | null>(null);
  const fill = async () => {
    const given = latestDescribe.current;
    if (!given || waiting) return;
    const { text, removed } = preparedDescription(given.text);
    setKeyRemoved(removed);
    // The box is saved as the step's note: a key taken out of what is sent comes out of the box too.
    if (removed) given.onText(text);
    if (!text) return;
    setProblem(null);
    setWaiting(true);
    const outcome = await (given.call ?? describeStepCall)(given.kind, text);
    setWaiting(false);
    if (!outcome.ok || !outcome.found) {
      setProblem(outcome.line ?? DESCRIBE_IT_COPY.failed);
      return;
    }
    const ids = latestDescribe.current?.apply(outcome.found) ?? [];
    if (ids.length === 0) {
      setProblem(DESCRIBE_IT_COPY.nothingFound);
      return;
    }
    pendingFound.current = ids;
    setFoundIds(ids);
    go(FOUND);
  };
  // Once the controls hold the found answers, note each answer as the description gave it.
  useEffect(() => {
    const ids = pendingFound.current;
    if (screen !== FOUND || !ids) return;
    pendingFound.current = null;
    setFilled(new Map(ids.map((id) => [id, questions.find((candidate) => candidate.id === id)?.answer ?? null])));
  });
  /** The required questions asked that hold no answer yet, in order. */
  const stillToAnswer = shownQuestions(live, answers).filter((candidate) => {
    const full = questions.find((one) => one.id === candidate.id);
    return Boolean(full?.required) && !(full?.answered ?? full?.answer !== null);
  });
  const goThrough = (ids: readonly string[], from: string) => {
    const opens = ids.find((id) => askedNow.has(id));
    leaveField();
    setConfirming(false);
    setFromReview(false);
    setQueue(ids.length > 0 ? ids : null);
    setQueueFrom(from);
    setScreen(opens ?? REVIEW);
  };
  const fromFound = () => goThrough(stillToAnswer.map((candidate) => candidate.id), FOUND);
  /** A screen's own primary: what it does, or the questions it leads to. */
  const press = (primary: NonNullable<ProgressionScreen<A>["primary"]>) => {
    if (primary.queue) goThrough(primary.queue, screen);
    else primary.onClick?.();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Enter" || event.defaultPrevented || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey || event.nativeEvent.isComposing) return;
    if (!question || confirming) return;
    const target = event.target as HTMLElement;
    if (target.closest(OWN_ENTER)) return;
    event.preventDefault();
    if (question.primary) {
      if (!question.primary.disabled) press(question.primary);
    } else next();
  };

  const rows = reviewRows(
    questions,
    answers,
    (id) => questions.find((candidate) => candidate.id === id)?.answer ?? null,
    (id) => {
      const candidate = questions.find((one) => one.id === id);
      return candidate ? sourceOf(candidate) : null;
    },
  );

  const head = (
    <WindowHeader
      phone={phone}
      eyebrow={eyebrow}
      eyebrowTestId="progression-eyebrow"
      title={
        <>
          {/* Focus lands on the question for screen readers; the title is not a control, so it draws no outline (as PartWindow's heading). */}
          <Dialog.Title ref={title} tabIndex={-1} data-testid="progression-title" style={{ ...TITLE, outline: "none" }}>
            {heading}
          </Dialog.Title>
          {question?.help ? <Hint testId="progression-help">{question.help}</Hint> : null}
        </>
      }
      place={place}
      nav={nav ? { previous: nav.previous ? { ...nav.previous, go: () => leaveTo(nav.previous?.go) } : null, next: nav.next ? { ...nav.next, go: () => leaveTo(nav.next?.go) } : null } : null}
      onClose={() => requestClose()}
      closeLabel={`${PROGRESSION_COPY.close} ${where}`}
    />
  );

  const bar = (
    <div style={progressRow(phone)}>
      <div role="progressbar" aria-label={eyebrow} aria-valuemin={0} aria-valuemax={total} aria-valuenow={screen === REVIEW ? total : at - 1} style={PROGRESS_TRACK}>
        <div data-testid="progression-bar-fill" style={progressFill(shareDone(live, answers, screen))} />
      </div>
    </div>
  );

  /* WD-10: each question the review lists is a section. A required one can't be hidden; an optional one that holds an answer can't
     either; an empty optional one has Hide. What `more` brings (OptionalFields) joins the same list. */
  const reviewSections: OptionalSectionSpec[] = shownQuestions(questions, answers).filter((candidate) => !candidate.lead).map((candidate) => ({ id: candidate.id, name: candidate.title, needed: Boolean(questions.find((one) => one.id === candidate.id)?.required) }));
  /** AG-02: what the path did not ask, under More detail: each with its answer and Edit, on a screen of its own. */
  const asides = questions.filter((candidate) => candidate.aside && (!candidate.shownWhen || candidate.shownWhen(answers)));
  const reviewHeld: Record<string, boolean> = Object.fromEntries(rows.map((row) => [row.id, row.answer !== null]));
  /** AG-04: every line of these questions, with the question it opens; a source the description gave is said as that. */
  const linesOf = (from: readonly ProgressionScreen<A>[]): ReviewRowOf[] =>
    from.flatMap((candidate) =>
      (candidate.rows ?? []).map((row, at) => ({ ...row, first: at === 0, question: candidate.title, source: row.answer !== null && filled.has(candidate.id) && filled.get(candidate.id) === candidate.answer ? PROGRESSION_COPY.fromDescription : row.source, open: () => go(candidate.id, true) })),
    );
  const askedScreens = questions.filter((candidate) => !candidate.lead && (candidate.grouped || !candidate.aside) && (!candidate.shownWhen || candidate.shownWhen(answers)));
  const askedLines = linesOf([...askedScreens.filter((candidate) => candidate.aside), ...askedScreens.filter((candidate) => !candidate.aside)]);
  const groupedReview = (
    <HideScope sections={[]} values={{}} scopeKey={scopeKey}>
      <div data-testid="progression-review" style={{ display: "flex", flexDirection: "column" }}>
        {REVIEW_GROUPS.map((group) => (
          <ReviewRows key={group} label={REVIEW_GROUP_LABEL[group]} rows={askedLines.filter((row) => row.group === group)} testId="review-row" phone={phone} />
        ))}
        <ReviewRows label={moreLabel ?? PROGRESSION_COPY.review} rows={linesOf(asides.filter((aside) => !aside.grouped))} testId="aside-row" phone={phone} />
        {note ? (
          <Block noRule>
            <Hint testId="review-note">{note}</Hint>
          </Block>
        ) : null}
        {more ? <OptionalSection heading={moreLabel}>{more}</OptionalSection> : null}
        <HideButton />
        <HiddenRow />
      </div>
    </HideScope>
  );
  const review = (
    <HideScope sections={reviewSections} values={reviewHeld} scopeKey={scopeKey} onHidden={setHiddenQs}>
      <div data-testid="progression-review" style={{ display: "flex", flexDirection: "column" }}>
        {rows.map((row, index) => (
          <HideSection key={row.id} id={row.id} inline>
            <Row id={`progression-${row.id}`} label={row.title} phone={phone} noRule={index === 0} testId="review-row">
              <div style={REVIEW_LINE}>
                <span style={questions.find((one) => one.id === row.id)?.answerLines ? { ...REVIEW_ANSWER, whiteSpace: "pre-line" } : REVIEW_ANSWER}>
                  {row.answer ?? <span style={REVIEW_NOTE}>{PROGRESSION_COPY.notRecorded}</span>}
                  {row.answer && row.source ? <span style={REVIEW_NOTE}>{` · ${row.source}`}</span> : null}
                </span>
                <ReviewHide />
                <TextLink phone={phone} aria-label={PROGRESSION_COPY.editOne(row.title)} onClick={() => go(row.id, true)}>
                  {PROGRESSION_COPY.edit}
                </TextLink>
              </div>
            </Row>
          </HideSection>
        ))}
        {asides.length > 0 ? (
          /* The review orders its rows with CSS `order` (HideOptional): these come after every question asked, before what is hidden. */
          <div data-testid="progression-asides" style={{ order: 500_000 }}>
            <Block>
              <BlockHead label={moreLabel ?? PROGRESSION_COPY.review} />
            </Block>
            {asides.map((aside) => (
              <Row key={aside.id} id={`progression-${aside.id}`} label={aside.title} phone={phone} noRule testId="aside-row">
                <div style={REVIEW_LINE}>
                  <span style={REVIEW_ANSWER}>{aside.answer ?? <span style={REVIEW_NOTE}>{PROGRESSION_COPY.notRecorded}</span>}</span>
                  <TextLink phone={phone} aria-label={PROGRESSION_COPY.editOne(aside.title)} onClick={() => go(aside.id, true)}>
                    {PROGRESSION_COPY.edit}
                  </TextLink>
                </div>
              </Row>
            ))}
          </div>
        ) : null}
        {more ? <OptionalSection heading={moreLabel}>{more}</OptionalSection> : null}
        <HideButton />
        <HiddenRow />
      </div>
    </HideScope>
  );

  /* SW-09: Describe it. One text box on the notepad layer; under it, what the window says about it. */
  const describeScreen = describe ? (
    <div data-testid="describe-it">
      <Block label={DESCRIBE_IT_COPY.box} noRule>
        <div style={{ ...KEY_TEXT_LAYER(phone), marginLeft: 0 }}>
          <GrowArea
            id={`${testId}-describe`}
            rows={phone ? 5 : 6}
            aria-label={DESCRIBE_IT_COPY.box}
            data-testid="describe-text"
            value={describe.text}
            maxLength={DESCRIBE_TEXT_MAX}
            onChange={(event) => {
              setProblem(null);
              describe.onText(event.target.value);
            }}
            style={areaStyle(phone, phone ? 5 : 6)}
          />
        </div>
        {problem ? <Alert>{problem}</Alert> : null}
        {keyRemoved ? <StatusLine>{KEY_REMOVED_LINE}</StatusLine> : null}
      </Block>
    </div>
  ) : null;

  /** What was found: each answer as a review row with Edit, then the required questions still to answer. */
  const foundScreen = (
    <div data-testid="describe-found">
      {questions
        .filter((candidate) => foundIds.includes(candidate.id) && candidate.answer !== null)
        .map((candidate, index) => (
          <Row key={candidate.id} id={`found-${candidate.id}`} label={candidate.title} phone={phone} noRule={index === 0} testId="found-row">
            <div style={REVIEW_LINE}>
              <span style={REVIEW_ANSWER}>
                {candidate.answer}
                <span style={REVIEW_NOTE}>{` · ${PROGRESSION_COPY.fromDescription}`}</span>
              </span>
              <TextLink phone={phone} aria-label={PROGRESSION_COPY.editOne(candidate.title)} onClick={() => go(candidate.id, true)}>
                {PROGRESSION_COPY.edit}
              </TextLink>
            </div>
          </Row>
        ))}
      {stillToAnswer.length > 0 ? (
        <Block label={DESCRIBE_IT_COPY.stillToAnswer} testId="describe-still">
          <BlockHead label={DESCRIBE_IT_COPY.stillToAnswer} />
          {stillToAnswer.map((candidate) => (
            <span key={candidate.id} data-testid="still-row" style={REVIEW_ANSWER}>
              {candidate.title}
            </span>
          ))}
        </Block>
      ) : null}
    </div>
  );

  /* SW-09: the privacy line, right above the buttons: inside the sticky footer on a phone, so its keyboard never hides it. */
  const privacy = (
    <div data-testid="describe-privacy" style={describeNoteRow(phone)}>
      <Hint>{DESCRIBE_IT_COPY.privacy}</Hint>
    </div>
  );

  const footer = (
    <div data-testid="modal-footer" style={footAtSheetEnd(phone)}>
      {confirming ? (
        <>
          <span data-testid="progression-discard" role="status" style={FOOT_NOTE}>
            {PROGRESSION_COPY.discard}
          </span>
          <RecipeButton small phone={phone} onClick={() => (leaving.current ?? onClose)()}>
            {PROGRESSION_COPY.discardYes}
          </RecipeButton>
          <RecipeButton ref={keep} small phone={phone} onClick={() => setConfirming(false)}>
            {PROGRESSION_COPY.keepGoing}
          </RecipeButton>
        </>
      ) : screen === DESCRIBE ? (
        <>
          {phone ? privacy : null}
          <div style={FOOT_SPLIT}>
            <RecipeButton variant="ghost" small phone={phone} data-testid="describe-instead" onClick={() => go(shownQuestions(live, answers)[0]?.id ?? REVIEW)}>
              {DESCRIBE_IT_COPY.instead}
            </RecipeButton>
            <div style={FOOT_SIDE}>
              <RecipeButton small phone={phone} data-testid="describe-fill" disabled={waiting || !(describe?.text.trim() ?? "")} aria-busy={waiting || undefined} onClick={() => void fill()}>
                {DESCRIBE_IT_COPY.fill}
              </RecipeButton>
            </div>
          </div>
        </>
      ) : screen === FOUND ? (
        <div style={FOOT_SPLIT}>
          <RecipeButton variant="ghost" small phone={phone} data-testid="progression-back" onClick={() => go(DESCRIBE)}>
            {PROGRESSION_COPY.back}
          </RecipeButton>
          <div style={FOOT_SIDE}>
            <RecipeButton small phone={phone} data-testid="progression-next" onClick={fromFound}>
              {stillToAnswer.length > 0 ? PROGRESSION_COPY.next : PROGRESSION_COPY.review}
            </RecipeButton>
          </div>
        </div>
      ) : (
        <div style={FOOT_SPLIT}>
          {firstScreen ? (
            <span />
          ) : (
            <RecipeButton variant="ghost" small phone={phone} data-testid="progression-back" onClick={back}>
              {PROGRESSION_COPY.back}
            </RecipeButton>
          )}
          <div style={FOOT_SIDE}>
            {question?.primary ? (
              <RecipeButton variant={question.primary.saves ? "primary" : "secondary"} small phone={phone} data-testid="progression-primary" disabled={question.primary.disabled} onClick={() => question.primary && press(question.primary)}>
                {question.primary.label}
              </RecipeButton>
            ) : null}
            {question && !question.primary && !question.required ? (
              <RecipeButton small phone={phone} data-testid="progression-skip" onClick={skip}>
                {PROGRESSION_COPY.skip}
              </RecipeButton>
            ) : null}
            {question?.primary ? null : question ? (
              <RecipeButton small phone={phone} data-testid="progression-next" disabled={!canGoOn(question, answered)} onClick={next}>
                {last || fromReview ? PROGRESSION_COPY.review : PROGRESSION_COPY.next}
              </RecipeButton>
            ) : (
              <RecipeButton variant={held ? "secondary" : "primary"} small phone={phone} data-testid="progression-save" onClick={onSave}>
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
          {question ? <div key={question.id}>{question.render()}</div> : screen === DESCRIBE ? describeScreen : screen === FOUND ? foundScreen : grouped ? groupedReview : review}
        </div>
      </ModalInset.Provider>
      {screen === DESCRIBE && !phone ? privacy : null}
      {footer}
    </div>
  );

  return (
    <Dialog.Root open onOpenChange={(open) => !open && requestClose()}>
      <Dialog.Portal>
        <Dialog.Overlay data-motion="scrim" style={scrimAt(layer)} />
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
          style={phone ? stepSheetStyle(keyboard, layer) : windowPlacement(MODAL_WIDTH.standard, layer)}
        >
          {content}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export default ProgressionWindow;

/** Hide on a review row, left of its Edit; nothing when the question is required or holds an answer. */
function ReviewHide() {
  return <>{useHideControl()}</>;
}
