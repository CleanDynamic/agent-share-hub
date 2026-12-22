/* CA-03 P5, CA-15 P5, CA-15b P2, SW-08 P3: Add › "Check": a test of part of the build.

   Since SW-08 it is the Check progression (`ProgressionWindow`): one question per screen, then the review.

   1. What did it test? The step, session or part of this build it tested, picked from the build's pieces with their numbers
      (`tests`); then the test description and the pass criteria, both required.
   2. How was it tested? Test method, reviewer, scoring method and target.
   3. What happened? Passed and total ("38 of 40"), or worked out from the test cases (`CheckCasesField`). No rate or percentage
      is ever drawn: readers see every filled detail, and CONNECTIVITY.md keeps scores off the page. Then failure notes and the date.
   4. Where can it be seen? A log, a screenshot or a link (the stored `evidence`; the word never shows).
   5. Which model and version? Optional.

   A field it refuses says why in plain words ("Passed can't be more than the total."), with the words `addCheck` refuses with.
   Opened on a check that is there (`edit`), it opens on the review; its title, its rounds, the comparison and eval harness fields
   and what it uses are under More detail. A check stays a step of its own (README Decision 3). */

import { useId, useRef, useState, type ReactNode } from "react";

import { useIsPhone } from "@/components/shell/useMinWidth";
import { describedModel, foundCount, foundOption, foundText, preparedDescription, type Found } from "@/lib/build/describeIt";
import { CHECK_FAIL_MAX, CHECK_TEXT_MAX, checkRefusal, type CheckCase, type CheckInput } from "@/lib/build/graph";
import { comparisonPatchRefusal } from "@/lib/build/comparison";
import { failureTypesOf } from "@/lib/build/evalHarness";
import { MEDIA_MAX_BYTES, fileKindFor } from "@/lib/build/media";
import type { TestsChoice } from "@/lib/build/placement";
import {
  CHECK_METHODS,
  CHECK_METHOD_LABEL,
  CHECK_REVIEWERS,
  CHECK_REVIEWER_LABEL,
  checkReviewerText,
  MODEL_VERSION_MAX,
  SCORING_HOWS,
  SCORING_LABEL,
  SCORING_TARGET_MAX,
  cleanExtras,
  type CheckMethod,
  type CheckReviewer,
  type ScoringHow,
} from "@/lib/build/tileExtras";
import { modelLabel } from "@/lib/models/registry";

import { CheckCasesField, keptCases } from "./CheckCasesField";
import { comparisonFields, harnessFields, type EvalChoices, type Extras } from "./EvalHarnessFields";
import type { EditMode } from "./ModalFrame";
import { EMPTY_EVIDENCE, EVIDENCE_KIND_LABEL, evidenceDraftRefusal, evidenceFromDraft, measurementLine, type EvidenceDraft, type EvidencePayload } from "@/lib/build/evidenceKinds";
import { EvidenceControl } from "./EvidenceControl";
import { ModelPicker } from "./ModelPicker";
import { labelOf, modelFromDraft } from "@/lib/build/customEntry";
import { Alert, Block, BlockHead, FieldArea, FieldInput, FileButton, FileLine, Hint, Inline, LabelText, NARROW, Row, SegmentedField } from "./modalRecipes";
import { PickMenu } from "./PickMenu";
import { ProgressionWindow, type ProgressionScreen } from "./ProgressionWindow";
import { screenError } from "@/lib/auth/authMessages";

export const CHECK_DIALOG_COPY = {
  title: "Add a check",
  subtitle: "Test of part of the build",
  tested: "Test description",
  testedPlaceholder: "Places a test order for 2 sourdough loaves",
  passing: "Pass criteria",
  passingPlaceholder: "The total shows £9.00",
  /** SW-08: "Runs" took CS-15's out word. */
  runs: "Passed and total",
  passed: "Passed",
  total: "Total",
  passedOf: "of",
  fromCases: "From test cases",
  failed: "Failure notes",
  failedLine: "What failed and what changed",
  failedPlaceholder: "The total showed 0.00 until the basket was refreshed",
  /** SW-08: "Last run date" took CS-15's out word. */
  lastRun: "Date tested",
  lastRunPlaceholder: "2026-10-12",
  casesLine: "Input, expected output, actual output",
  method: "Test method",
  methodLine: "Manual, automated, test suite, peer review, comparison",
  reviewer: "Reviewer",
  reviewerLine: "Builder, user, client or a model",
  /** AG-05. */
  reviewerModel: "Reviewer model",
  scoring: "Scoring method",
  scoringLine: "Pass or fail, metric vs target, rating, comparison of approaches",
  target: "Target",
  targetPlaceholder: "95% of answers correct",
  modelTested: "Model tested",
  version: "Version",
  versionPlaceholder: "2026-09-30",
  /** SW-08: where it can be seen; the stored key is `evidence`, a word that never shows. */
  evidence: "Where to see it",
  evidenceLine: "Log, screenshot or link",
  evidenceUrl: "Output URL",
  evidenceFile: "Upload a file",
  evidenceBad: "Format: example.com/results",
  remove: "Remove",
  add: "Add",
  cancel: "Cancel",
  /** SW-08 P3: the Check progression's questions, in their order. */
  questions: {
    tests: "What did it test?",
    how: "How was it tested?",
    happened: "What happened?",
    where: "Where can it be seen?",
    model: "Which model and version?",
  },
  tests: "What it tested",
  selectTests: "Select a step, session or part",
  casesHead: "Test cases",
  passedAnswer: (passed: number, total: number) => `${passed} of ${total}`,
  casesAnswer: (n: number) => `${n} ${n === 1 ? "test case" : "test cases"}`,
  moreDetail: "More detail",
} as const;

export type AddCheckInput = Omit<CheckInput, "testedStep" | "evidence" | "tests"> & {
  /** SW-08 P3: what it tested, as `tests` stores it; absent when not said. */
  tests?: string;
  /** CA-15 P5, SV-30 P8: evidence is a kind and a link, a measurement or pasted output, or one file the page stores. `evidence` is what a draft stores; `evidenceDraft` is the draft itself, for the Details row. */
  evidence?: EvidencePayload | null;
  evidenceDraft?: EvidenceDraft;
  evidenceFile?: File | null;
  /** SW-09: the builder's description, saved as the step's note once it is added. */
  note?: string;
};

/** CA-18: what the form starts with on a check that is there. */
export interface CheckSeed {
  tested: string;
  passing: string;
  failed: string;
  passed: number | null;
  total: number | null;
  runAt: string;
  cases: CheckCase[];
  method: CheckMethod | null;
  reviewer: CheckReviewer | null;
  scoring: ScoringHow | null;
  target: string;
  model: string;
  version: string;
  /** SV-30 P8: the evidence as the one control holds it (a file kept as the evidence is carried in it). */
  evidence: EvidenceDraft;
  /** SV-29: the comparison's and the eval harness's payload keys, as stored. */
  extras?: Extras;
  /** SW-08 P3: what it tested (`tests`, else the step whose output it uses), as stored; null when it says nothing. */
  tests?: string | null;
}

export interface AddCheckDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAdd?: (input: AddCheckInput) => void;
  seed?: CheckSeed | null;
  edit?: EditMode<AddCheckInput>;
  /** SV-29: the tiles a comparison row can name, and the kind of the tile under test. */
  evalChoices?: EvalChoices;
  /** SW-08 P3: what it can say it tested: the build's pieces with their numbers, and its sessions. */
  testsChoices?: readonly TestsChoice[];
  /** SW-08 P3: what a new check starts on: the selected step, else the last one (`testedStepOf`). */
  testsFirst?: string | null;
  /** AG-05: added from an agent whose work a model reviewed: the reviewer is a model, this one when it was said. */
  reviewedBy?: { model: string | null } | null;
  /** A dev page's screen to open on: a question's id or "review". */
  start?: string | null;
}

/** Why the comparison's and the eval harness's keys cannot be saved, in the writer's own words; null when they can. */
function extrasRefusal(extras: Extras, scoring: ScoringHow | null): string | null {
  const given = Object.fromEntries(Object.entries(extras).filter(([, value]) => value !== null && value !== undefined));
  if (Object.keys(given).length === 0) return null;
  try {
    cleanExtras("eval_run", given);
  } catch (cause) {
    return screenError(cause, "That value is not allowed.", false);
  }
  return comparisonPatchRefusal({ scoring: scoring ? { how: scoring } : undefined }, given);
}

/** A count as typed: digits only, and empty reads as nothing yet. */
const countOf = (raw: string): number => (raw.trim() === "" ? Number.NaN : Number(raw));

/** What a screen holds when it opens, put back by Skip. */
interface Held {
  tests: string | null;
  tested: string;
  passing: string;
  failed: string;
  passed: string;
  total: string;
  runAt: string;
  cases: CheckCase[];
  method: CheckMethod | null;
  reviewer: CheckReviewer | null;
  scoring: ScoringHow | null;
  target: string;
  model: string | null;
  version: string;
  evidence: EvidenceDraft;
  evidenceFile: File | null;
}

function Form({ onAdd, onClose, phone, seed, edit, evalChoices, testsChoices = [], testsFirst = null, reviewedBy = null, start }: Pick<AddCheckDialogProps, "onAdd" | "seed" | "edit" | "evalChoices" | "testsChoices" | "testsFirst" | "reviewedBy" | "start"> & { onClose: () => void; phone: boolean }) {
  const [tests, setTests] = useState<string | null>(edit ? (seed?.tests ?? null) : (seed?.tests ?? testsFirst));
  const [tested, setTested] = useState(seed?.tested ?? "");
  const [passing, setPassing] = useState(seed?.passing ?? "");
  const [failed, setFailed] = useState(seed?.failed ?? "");
  const [passed, setPassed] = useState(seed?.passed != null ? String(seed.passed) : "");
  const [total, setTotal] = useState(seed?.total != null ? String(seed.total) : "");
  const [runAt, setRunAt] = useState(seed?.runAt ?? "");
  const [cases, setCases] = useState<CheckCase[]>(seed?.cases ?? []);
  const [method, setMethod] = useState<CheckMethod | null>(seed?.method ?? null);
  const [reviewer, setReviewer] = useState<CheckReviewer | null>(seed?.reviewer ?? (reviewedBy ? "model" : null));
  const [scoring, setScoring] = useState<ScoringHow | null>(seed?.scoring ?? null);
  const [target, setTarget] = useState(seed?.target ?? "");
  const [model, setModel] = useState<string | null>(seed?.model || null);
  const [version, setVersion] = useState(seed?.version ?? "");
  const [evidence, setEvidence] = useState<EvidenceDraft>(seed?.evidence ?? EMPTY_EVIDENCE);
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null);
  const [fileWrong, setFileWrong] = useState<string | null>(null);
  const [extras, setExtras] = useState<Extras>(seed?.extras ?? (reviewedBy?.model ? { reviewer_model: reviewedBy.model } : {}));
  const [description, setDescription] = useState("");
  const uid = useId();

  /** SW-09: found answers into the controls; the questions they answered. */
  const applyFound = (found: Found): string[] => {
    const ids: string[] = [];
    const what = foundText(found, "tested");
    const pass = foundText(found, "passing");
    if (what) setTested(what.slice(0, CHECK_TEXT_MAX));
    if (pass) setPassing(pass.slice(0, CHECK_TEXT_MAX));
    if (what || pass) ids.push("tests");
    const how = foundOption(found, "method", CHECK_METHODS);
    if (how) {
      setMethod(how);
      ids.push("how");
    }
    const ok = foundCount(found, "passed");
    const of = foundCount(found, "total");
    const fails = foundText(found, "on_fail");
    if (ok !== null && of !== null && ok <= of) {
      setPassed(String(ok));
      setTotal(String(of));
    }
    if (fails) setFailed(fails.slice(0, CHECK_FAIL_MAX));
    if ((ok !== null && of !== null && ok <= of) || fails) ids.push("happened");
    const tested = describedModel(null, foundText(found, "model_tested"));
    if (tested) {
      setModel(tested);
      ids.push("model");
    }
    return ids;
  };

  const given = keptCases(cases);
  const fromCases = given.length > 0;
  const casesCount = given.filter((c) => c.passed).length;
  const shownPassed = fromCases ? String(casesCount) : passed;
  const shownTotal = fromCases ? String(given.length) : total;
  const counts = { tested, passing, onFail: failed, passed: countOf(passed), total: countOf(total), runAt, ...(fromCases ? { cases: given } : null) };
  // A check that is there keeps its counts as they are, so only its text and date are held to the Add rules.
  const why = (edit ? checkRefusal({ ...counts, passed: 0, total: 0, cases: undefined }) : checkRefusal(counts)) ?? evidenceDraftRefusal(evidence) ?? extrasRefusal(extras, scoring);

  /** AG-05: only a model's review names one. */
  const reviewerModel = reviewer === "model" && typeof extras.reviewer_model === "string" ? extras.reviewer_model : null;
  const input = (): AddCheckInput => {
    const onFail = failed.trim() || null;
    const { reviewer_model: _model, ...others } = extras;
    const kept = reviewerModel ? { ...others, reviewer_model: reviewerModel } : others;
    return {
      ...counts,
      tested: tested.trim(),
      passing: passing.trim(),
      onFail,
      runAt: runAt.trim() || null,
      ...(method ? { method } : null),
      ...(reviewer ? { reviewer } : null),
      ...(scoring ? { scoring: { how: scoring, ...(scoring === "metric" && target.trim() ? { target: target.trim() } : null) } } : null),
      // RT-03: `model` is a draft: a name, or a custom model as its JSON, kept whole.
      ...(model?.trim() || version.trim() ? { modelTested: { model: modelFromDraft(model), version: version.trim() } } : null),
      ...(edit || evidenceFromDraft(evidence) || evidenceFile ? { evidenceDraft: evidence } : null),
      ...(evidenceFile ? { evidenceFile } : null),
      ...(!evidenceFile && evidenceFromDraft(evidence) ? { evidence: evidenceFromDraft(evidence) } : null),
      ...(Object.keys(kept).length > 0 ? { extras: kept } : null),
      ...(tests ? { tests } : null),
    };
  };
  const opened = useRef(JSON.stringify({ ...input(), evidenceFile: null }));

  const chooseEvidence = (list: FileList | null) => {
    const file = list?.[0];
    if (!file) return;
    const decided = fileKindFor(file);
    if ("refused" in decided) setFileWrong(decided.refused);
    else if (file.size > MEDIA_MAX_BYTES) setFileWrong(`${file.name}: 25 MB max`);
    else {
      setFileWrong(null);
      setEvidenceFile(file);
    }
  };

  const snapshot = (): Held => ({ tests, tested, passing, failed, passed, total, runAt, cases, method, reviewer, scoring, target, model, version, evidence, evidenceFile });
  const restore = (held: Held) => {
    setTests(held.tests);
    setTested(held.tested);
    setPassing(held.passing);
    setFailed(held.failed);
    setPassed(held.passed);
    setTotal(held.total);
    setRunAt(held.runAt);
    setCases(held.cases);
    setMethod(held.method);
    setReviewer(held.reviewer);
    setScoring(held.scoring);
    setTarget(held.target);
    setModel(held.model);
    setVersion(held.version);
    setEvidence(held.evidence);
    setEvidenceFile(held.evidenceFile);
  };

  const small = (value: string, set: (next: string) => void, label: string) => (
    <FieldInput phone={phone} mono width={NARROW.count} inputMode="numeric" aria-label={label} maxLength={5} value={value} readOnly={fromCases} onChange={(event) => set(event.target.value.replace(/[^0-9]/g, ""))} />
  );
  /** What it refuses, said under the screen's fields until it is put right. */
  /** Adding, an answer not given yet is Next waiting, never an alert before anything is typed; a saved answer cleared still says why. */
  const shownWhy = why && (edit || !/: required$/.test(why)) ? why : null;
  const refused = (node: ReactNode): ReactNode => (
    <>
      {node}
      {shownWhy ? <Alert>{shownWhy}</Alert> : null}
    </>
  );

  const testsLabel = tests ? (testsChoices.find((choice) => choice.value === tests)?.label ?? null) : null;
  const evidenceAnswer = [
    evidence.kind ? EVIDENCE_KIND_LABEL[evidence.kind] : null,
    evidenceFile?.name ?? (evidence.mediaId ? evidence.name : null),
    evidenceFile || evidence.mediaId ? null : evidence.kind === "measurement" ? evidenceFromDraft(evidence)?.measurement && measurementLine(evidenceFromDraft(evidence)?.measurement as NonNullable<EvidencePayload["measurement"]>) : evidence.url.trim() || null,
  ].filter(Boolean).join(" · ");
  const counted = shownPassed !== "" && shownTotal !== "";
  const happenedAnswer = [counted ? CHECK_DIALOG_COPY.passedAnswer(Number(shownPassed), Number(shownTotal)) : null, fromCases ? CHECK_DIALOG_COPY.casesAnswer(given.length) : null, failed.trim() || null, runAt.trim() || null].filter(Boolean).join(" · ");

  const questions: ProgressionScreen<null>[] = [
    {
      id: "tests",
      title: CHECK_DIALOG_COPY.questions.tests,
      required: !edit,
      answered: tested.trim().length > 0 && passing.trim().length > 0,
      answer: [testsLabel, tested.trim() || null].filter(Boolean).join(" · ") || null,
      render: () =>
        refused(
          <>
            {testsChoices.length > 0 ? (
              <Row id={`${uid}-tests`} label={CHECK_DIALOG_COPY.tests} group phone={phone} noRule>
                <PickMenu<string> id={`${uid}-tests`} label={CHECK_DIALOG_COPY.tests} options={testsChoices.map((choice) => ({ value: choice.value, label: choice.label }))} value={tests} onChange={setTests} phone={phone} placeholder={CHECK_DIALOG_COPY.selectTests} field />
              </Row>
            ) : null}
            <Block noRule={testsChoices.length === 0}>
              <BlockHead label={CHECK_DIALOG_COPY.tested} htmlFor={`${uid}-tested`} count={`${tested.length} / ${CHECK_TEXT_MAX}`} />
              <FieldArea phone={phone} id={`${uid}-tested`} rows={2} maxLength={CHECK_TEXT_MAX} value={tested} placeholder={CHECK_DIALOG_COPY.testedPlaceholder} onChange={(event) => setTested(event.target.value)} />
            </Block>
            <Block>
              <BlockHead label={CHECK_DIALOG_COPY.passing} htmlFor={`${uid}-passing`} />
              <FieldArea phone={phone} id={`${uid}-passing`} rows={2} maxLength={CHECK_TEXT_MAX} value={passing} placeholder={CHECK_DIALOG_COPY.passingPlaceholder} onChange={(event) => setPassing(event.target.value)} />
            </Block>
          </>,
        ),
    },
    {
      id: "how",
      title: CHECK_DIALOG_COPY.questions.how,
      answer: [method ? CHECK_METHOD_LABEL[method] : null, checkReviewerText({ reviewer: reviewer ?? undefined, reviewerModel: modelLabel(reviewerModel) || reviewerModel || undefined }), scoring ? SCORING_LABEL[scoring] : null, scoring === "metric" ? target.trim() || null : null].filter(Boolean).join(" · ") || null,
      render: () => (
        <>
          <Row id={`${uid}-method`} label={CHECK_DIALOG_COPY.method} group phone={phone} noRule>
            <SegmentedField<CheckMethod> label={CHECK_DIALOG_COPY.method} phone={phone} items={CHECK_METHODS.map((value) => ({ value, label: CHECK_METHOD_LABEL[value] }))} value={method} onChange={(next) => setMethod((current) => (current === next ? null : next))} />
          </Row>
          <Row id={`${uid}-reviewer`} label={CHECK_DIALOG_COPY.reviewer} group phone={phone} top>
            <SegmentedField<CheckReviewer> label={CHECK_DIALOG_COPY.reviewer} phone={phone} items={CHECK_REVIEWERS.map((value) => ({ value, label: CHECK_REVIEWER_LABEL[value] }))} value={reviewer} onChange={(next) => setReviewer((current) => (current === next ? null : next))} />
          </Row>
          {reviewer === "model" ? (
            <Block label={CHECK_DIALOG_COPY.reviewerModel} testId="check-reviewer-model">
              <BlockHead label={CHECK_DIALOG_COPY.reviewerModel} />
              <ModelPicker tool={null} anyWithoutTool value={reviewerModel} onChange={(next) => setExtras((now) => ({ ...now, reviewer_model: next }))} phone={phone} field />
            </Block>
          ) : null}
          <Row id={`${uid}-scoring`} label={CHECK_DIALOG_COPY.scoring} group phone={phone} top>
            <SegmentedField<ScoringHow> label={CHECK_DIALOG_COPY.scoring} phone={phone} items={SCORING_HOWS.map((value) => ({ value, label: SCORING_LABEL[value] }))} value={scoring} onChange={(next) => setScoring((current) => (current === next ? null : next))} />
          </Row>
          {scoring === "metric" ? (
            <Row id={`${uid}-target`} label={CHECK_DIALOG_COPY.target} phone={phone}>
              <FieldInput id={`${uid}-target`} phone={phone} maxLength={SCORING_TARGET_MAX} value={target} placeholder={CHECK_DIALOG_COPY.targetPlaceholder} onChange={(event) => setTarget(event.target.value)} />
            </Row>
          ) : null}
        </>
      ),
    },
    {
      id: "happened",
      title: CHECK_DIALOG_COPY.questions.happened,
      required: !edit,
      answered: fromCases || counted,
      answer: happenedAnswer || null,
      render: () =>
        refused(
          <>
            <Block label={CHECK_DIALOG_COPY.runs} noRule testId="check-runs">
              <BlockHead label={CHECK_DIALOG_COPY.runs} />
              {edit?.slots?.runs ?? (
                <Inline>
                  {small(shownPassed, setPassed, CHECK_DIALOG_COPY.passed)}
                  <LabelText>{CHECK_DIALOG_COPY.passedOf}</LabelText>
                  {small(shownTotal, setTotal, CHECK_DIALOG_COPY.total)}
                </Inline>
              )}
              {fromCases ? <Hint>{CHECK_DIALOG_COPY.fromCases}</Hint> : null}
            </Block>
            <Block label={CHECK_DIALOG_COPY.casesHead} testId="check-cases">
              <BlockHead label={CHECK_DIALOG_COPY.casesHead} />
              <Hint>{CHECK_DIALOG_COPY.casesLine}</Hint>
              <CheckCasesField id={uid} cases={cases} phone={phone} onChange={setCases} bare failureTypes={failureTypesOf(extras.failure_types).map((type) => type.name)} />
            </Block>
            <Block label={CHECK_DIALOG_COPY.failed}>
              <BlockHead label={CHECK_DIALOG_COPY.failed} htmlFor={`${uid}-failed`} />
              <FieldArea phone={phone} id={`${uid}-failed`} rows={2} maxLength={CHECK_FAIL_MAX} value={failed} placeholder={CHECK_DIALOG_COPY.failedPlaceholder} onChange={(event) => setFailed(event.target.value)} />
            </Block>
            <Row id={`${uid}-date`} label={CHECK_DIALOG_COPY.lastRun} phone={phone}>
              <FieldInput id={`${uid}-date`} phone={phone} mono width={NARROW.date} inputMode="numeric" maxLength={10} value={runAt} placeholder={CHECK_DIALOG_COPY.lastRunPlaceholder} onChange={(event) => setRunAt(event.target.value.replace(/[^0-9-]/g, ""))} />
            </Row>
          </>,
        ),
    },
    {
      id: "where",
      title: CHECK_DIALOG_COPY.questions.where,
      help: CHECK_DIALOG_COPY.evidenceLine,
      answer: evidenceAnswer || null,
      render: () =>
        refused(
          <Block label={CHECK_DIALOG_COPY.evidence} noRule testId="check-evidence">
            <EvidenceControl draft={evidence} onChange={(next) => setEvidence(next)} phone={phone} fileChosen={Boolean(evidenceFile)} />
            {edit ? null : (
              <Inline>
                <FileButton phone={phone} onFiles={chooseEvidence} testId="check-evidence-file" inputLabel={CHECK_DIALOG_COPY.evidenceFile} disabled={evidence.url.trim().length > 0 || evidence.kind === "measurement"}>
                  {CHECK_DIALOG_COPY.evidenceFile}
                </FileButton>
              </Inline>
            )}
            {evidenceFile ? <FileLine name={evidenceFile.name} removeLabel={`${CHECK_DIALOG_COPY.remove} ${evidenceFile.name}`} onRemove={() => setEvidenceFile(null)} phone={phone} /> : null}
            {fileWrong ? <Alert>{fileWrong}</Alert> : null}
          </Block>,
        ),
    },
    {
      id: "model",
      title: CHECK_DIALOG_COPY.questions.model,
      answer: [labelOf(modelFromDraft(model)) ? modelLabel(labelOf(modelFromDraft(model)) as string) || labelOf(modelFromDraft(model)) : null, version.trim() || null].filter(Boolean).join(" · ") || null,
      render: () => (
        <>
          <Block label={CHECK_DIALOG_COPY.modelTested} noRule>
            <BlockHead label={CHECK_DIALOG_COPY.modelTested} />
            <ModelPicker tool={null} anyWithoutTool value={modelFromDraft(model) || null} onChange={setModel} onEntry={(entry) => setModel(JSON.stringify(entry))} phone={phone} field />
          </Block>
          <Row id={`${uid}-version`} label={CHECK_DIALOG_COPY.version} phone={phone}>
            <FieldInput id={`${uid}-version`} phone={phone} maxLength={MODEL_VERSION_MAX} value={version} placeholder={CHECK_DIALOG_COPY.versionPlaceholder} onChange={(event) => setVersion(event.target.value)} />
          </Row>
        </>
      ),
    },
  ];

  const choices = evalChoices ?? { testedKind: "other" as const, tiles: [] };
  const more = [
    ...(edit?.before ? [<Block key="before" noRule>{edit.before(input() as never)}</Block>] : []),
    ...comparisonFields({ extras, onChange: setExtras, phone, comparing: scoring === "ab", choices }),
    ...harnessFields({ extras, onChange: setExtras, phone, comparing: scoring === "ab", choices }),
    ...(edit?.after ? [<Block key="after">{edit.after(input() as never)}</Block>] : []),
  ];

  return (
    <ProgressionWindow<null, Held>
      where={edit ? edit.title : CHECK_DIALOG_COPY.title}
      eyebrow={edit?.eyebrow}
      place={edit?.place}
      nav={edit?.nav}
      scopeKey={edit?.id}
      questions={questions}
      answers={null}
      held={Boolean(edit)}
      start={start}
      more={more}
      moreLabel={CHECK_DIALOG_COPY.moreDetail}
      snapshot={snapshot}
      restore={restore}
      isDirty={() => Boolean(evidenceFile) || JSON.stringify({ ...input(), evidenceFile: null }) !== opened.current}
      onSave={() => {
        if (why) return;
        if (!edit && !(tested.trim() && passing.trim() && (fromCases || counted))) return;
        const note = preparedDescription(description).text;
        if (edit) edit.onSave(input());
        else onAdd?.({ ...input(), ...(note ? { note } : null) });
        onClose();
      }}
      onClose={onClose}
      testId={edit ? "edit-check-dialog" : "add-check-dialog"}
      describe={edit ? undefined : { kind: "check", text: description, onText: setDescription, apply: applyFound }}
    />
  );
}

export function AddCheckDialog({ open, onOpenChange, onAdd, seed, edit, evalChoices, testsChoices, testsFirst, reviewedBy, start }: AddCheckDialogProps) {
  const phone = useIsPhone();
  // Each opening starts clean: the form mounts only while open.
  if (!open) return null;
  return <Form seed={seed} evalChoices={evalChoices} testsChoices={testsChoices} testsFirst={testsFirst} reviewedBy={reviewedBy} start={start} edit={edit} onAdd={onAdd} onClose={() => onOpenChange(false)} phone={phone} />;
}

export default AddCheckDialog;
