/* UI-P70, CA-12 P10, CA-15b, SW-08 P2: Add › "Manual step": work done outside AI, put between two prompts so readers see every step.

   Since SW-08 it is the Manual step progression (`ProgressionWindow`): one question per screen, then the review.

   1. Who did it? The builder, or someone else with a name or a role (`who`).
   2. Where? The places (`WHERE_CHOICES`), then the app picker or the website link, as before. Required.
   While more than one session has work to pick from (LP-03), What did you bring together? comes second: its inputs, from any session.
   3. What was done? Numbered lines, up to `MANUAL_LINES_MAX`, on the notepad layer. Enter adds the next line. Required.
   4. What came of it? One picture, then As planned or Needed changes, with one optional line on what changed (`outcome`).

   SW-09: added (never edited), with Describe it on, the window first offers a description that fills these answers.

   A manual step is never detected or suggested (CONCEPT §4): this window is the only way one is made, and it is never grouped
   (README Decision 3). Opened on a step that is there (`edit`), it opens on the review, and its title and what only that window
   has are under More detail. An Approval step (SV-28 P4) keeps its own window (`ApprovalForm`). */

import { useId, useRef, useState } from "react";

import { useIsPhone } from "@/components/shell/useMinWidth";
import { foundLines, foundOption, foundText, preparedDescription, type Found } from "@/lib/build/describeIt";
import { MANUAL_LINES_MAX, MANUAL_TEXT_MAX, MANUAL_TOOL_MAX, WHERE_KINDS, type ManualWhere, type Use, type WhereKind } from "@/lib/build/graph";
import { toolFor, toolName } from "@/lib/tools/registry";
import { MEDIA_MAX_BYTES, mediaKindFor } from "@/lib/build/media";
import { ANSWER_LINE_MAX, OUTCOMES, OUTCOME_LABEL, WHO_BY, WHO_LABEL, WHO_NAME_MAX, outcomeLabel, whoLabel, type Outcome, type OutcomeHow, type Who, type WhoBy } from "@/lib/build/stepAnswers";

import { ChoiceRows } from "./ChoiceRows";
import type { InputOption } from "./detailsModel";
import { InputChecklist } from "./InputChecklist";
import { ModalShell, type EditMode } from "./ModalFrame";
import { Alert, Block, BlockHead, FieldInput, FileButton, FileLine, GROW, Inline, LabelText, MODAL_WIDTH, OptionGrid, PANEL_LIST, PhonePictureButtons, RecipeButton, Row, SegmentedField, TextLink } from "./modalRecipes";
import { ProgressionWindow, type ProgressionScreen } from "./ProgressionWindow";
import { KEY_TEXT_LAYER } from "./tileRecipes";
import { ToolPicker } from "./ToolPicker";
import { PICKER_JOBS } from "./toolPickerModel";
import { ApprovalForm, type ApprovalChoices } from "./ApprovalForm";
import type { Gate } from "@/lib/build/teamFields";

export const MANUAL_DIALOG_COPY = {
  title: "Add a manual step",
  missing: "Not available yet",
  where: "Where",
  whatWasDone: "What was done",
  addLine: "Add a line",
  siteLink: "Website link",
  subtitle: "Work done outside AI",
  anySession: "Pick from any session.",
  after: (step: string) => `Goes after ${step}`,
  picture: "Picture",
  addPicture: "Add a picture",
  anotherPicture: "Replace",
  lines: (n: number) => `${n} / ${MANUAL_LINES_MAX} lines`,
  /** SW-08 P2: the Manual step progression's questions, in their order. */
  questions: {
    who: "Who did it?",
    /** LP-03: asked while more than one session has work to pick from. */
    bring: "What did you bring together?",
    where: "Where?",
    what: "What was done?",
    came: "What came of it?",
  },
  who: "Who did it",
  whoName: "Name or role",
  whoNamePlaceholder: "Sam, the designer",
  outcome: "How it went",
  changed: "What changed",
  changedPlaceholder: "The logo needed a darker version",
  linesAnswer: (n: number) => `${n} ${n === 1 ? "line" : "lines"}`,
  moreDetail: "More detail",
} as const;

/** CA-12 P10: where a manual step can have been done. "App or website" takes an app from the apps list. */
export const WHERE_CHOICES: readonly { value: WhereKind; label: string }[] = [
  { value: "app", label: "App or website" },
  { value: "terminal", label: "Terminal" },
  { value: "phone", label: "Phone" },
  { value: "offline", label: "In person" },
  { value: "site", label: "Other website" },
];

export interface AddManualStepInput {
  where: ManualWhere;
  /** 1 to 12 lines, each up to 140 characters. */
  lines: string[];
  file: File | null;
  /** CA-18: opened on a step that is there: its picture was taken off, and no other put in its place. */
  pictureRemoved?: boolean;
  /** SV-28 P4: Add > Approval, or an Approval step's window: the gate it holds (and then no lines). */
  gate?: Gate;
  /** SW-08 P2: who did it; absent when not said. */
  who?: Who;
  /** SW-08 P2: what came of it; absent when not said. */
  outcome?: Outcome;
  /** SW-09: the builder's description, saved as the step's note once it is added. */
  note?: string;
  /** LP-03: the branches and pieces it brought together: its inputs. */
  uses?: Use[];
}

/** CA-18: what the form starts with on a step that is there. */
export interface ManualSeed {
  where: ManualWhere | null;
  lines: string[];
  /** Its picture, by the name it was kept under. */
  picture: string | null;
  /** SW-08 P2. */
  who?: Who | null;
  outcome?: Outcome | null;
}

export interface AddManualStepDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The step it will go after, named for the line under the first question ("Goes after 3 · Fix the layout"); null: at the end. */
  after: string | null;
  /** False while the `manual_step` node type is not live. */
  available: boolean;
  onAdd?: (input: AddManualStepInput) => void;
  /** The tools the build already uses, first in the tool picker. */
  inBuild?: readonly string[];
  /** LP-03: the branches and pieces of every session it could bring together (`bringTogetherOptions`). Empty: the question is not asked. */
  bring?: readonly InputOption[];
  seed?: ManualSeed | null;
  /** `before` and `after` are kept under More detail. */
  edit?: EditMode<AddManualStepInput>;
  /** SV-28 P4: the window is for an Approval step: the steps it can hold back, and its gate when it is there. */
  approval?: ApprovalChoices & { gate?: Gate | null; self?: string };
  /** A dev page's screen to open on: a question's id or "review". */
  start?: string | null;
}

/** What a screen holds when it opens, put back by Skip. */
interface Held {
  whoBy: WhoBy | null;
  whoName: string;
  kind: WhereKind;
  picked: string | null;
  site: string;
  lines: string[];
  file: File | null;
  kept: string | null;
  outcome: OutcomeHow | null;
  changed: string;
  brought: string[];
}

function Form({ available, onAdd, onClose, phone, inBuild = [], bring = [], seed, edit, after, start }: Pick<AddManualStepDialogProps, "available" | "onAdd" | "inBuild" | "bring" | "seed" | "edit" | "after" | "start"> & { onClose: () => void; phone: boolean }) {
  const [whoBy, setWhoBy] = useState<WhoBy | null>(seed?.who?.by ?? null);
  const [whoName, setWhoName] = useState(seed?.who?.name ?? "");
  const [kind, setKind] = useState<WhereKind>(seed?.where?.kind ?? "app");
  const [picked, setPicked] = useState<string | null>(seed?.where?.kind === "app" ? seed.where.name : null);
  const [site, setSite] = useState(seed?.where?.kind === "site" ? (seed.where.url ?? "") : "");
  const [lines, setLines] = useState<string[]>(seed && seed.lines.length > 0 ? seed.lines : [""]);
  const [file, setFile] = useState<File | null>(null);
  const [kept, setKept] = useState<string | null>(seed?.picture ?? null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<OutcomeHow | null>(seed?.outcome?.how ?? null);
  const [changed, setChanged] = useState(seed?.outcome?.detail ?? "");
  const [brought, setBrought] = useState<string[]>([]);
  const lineRefs = useRef<(HTMLInputElement | null)[]>([]);
  const [description, setDescription] = useState("");
  const uid = useId();

  /** SW-09: found answers into the controls; the questions they answered. */
  const applyFound = (found: Found): string[] => {
    const ids: string[] = [];
    const by = foundOption(found, "who", WHO_BY);
    if (by) {
      setWhoBy(by);
      const name = foundText(found, "who_name");
      if (by === "other" && name) setWhoName(name.slice(0, WHO_NAME_MAX));
      ids.push("who");
    }
    const place = foundOption(found, "where", WHERE_KINDS);
    if (place) {
      setKind(place);
      const app = foundText(found, "app");
      const url = foundText(found, "url");
      if (place === "app" && app) setPicked(toolFor(app)?.id ?? app.slice(0, MANUAL_TOOL_MAX));
      if (place === "site" && url) setSite(url);
      ids.push("where");
    }
    const said = foundLines(found, "lines").slice(0, MANUAL_LINES_MAX).map((line) => line.slice(0, MANUAL_TEXT_MAX));
    if (said.length > 0) {
      setLines(said);
      ids.push("what");
    }
    const how = foundOption(found, "outcome", OUTCOMES);
    if (how) {
      setOutcome(how);
      const detail = foundText(found, "outcome_detail");
      if (how === "changed" && detail) setChanged(detail.slice(0, ANSWER_LINE_MAX));
      ids.push("came");
    }
    return ids;
  };

  const appName = picked ? (toolName(picked) ?? picked.trim()) : "";
  const done = lines.map((line) => line.trim()).filter(Boolean);
  const placeOk = kind === "app" ? appName.length > 0 && appName.length <= MANUAL_TOOL_MAX : kind === "site" ? site.trim().length > 0 : true;
  const where = (): ManualWhere => ({ kind, name: kind === "app" ? appName : null, url: kind === "site" ? site.trim() : null });
  const who = (): Who | null => (whoBy ? { by: whoBy, ...(whoBy === "other" && whoName.trim() ? { name: whoName.trim() } : null) } : null);
  const came = (): Outcome | null => (outcome ? { how: outcome, ...(outcome === "changed" && changed.trim() ? { detail: changed.trim() } : null) } : null);
  const input = (): AddManualStepInput => {
    const said = who();
    const result = came();
    const uses = bring.filter((option) => brought.includes(option.key)).map((option) => option.use);
    return { where: where(), lines: done, file, ...(seed?.picture && kept === null && !file ? { pictureRemoved: true } : null), ...(said ? { who: said } : null), ...(result ? { outcome: result } : null), ...(uses.length > 0 ? { uses } : null) };
  };
  const opened = useRef(JSON.stringify({ ...input(), file: null }));

  const setLine = (at: number, value: string) => setLines((current) => current.map((line, i) => (i === at ? value : line)));
  const addLine = (focus = true) => {
    if (lines.length >= MANUAL_LINES_MAX) return;
    setLines((current) => [...current, ""]);
    if (focus) window.setTimeout(() => lineRefs.current[lines.length]?.focus(), 0);
  };

  const choose = (list: FileList | null) => {
    const chosen = list?.[0];
    if (!chosen) return;
    if (mediaKindFor(chosen.type) !== "image") setFileError(`${chosen.name}: image only`);
    else if (chosen.size > MEDIA_MAX_BYTES) setFileError(`${chosen.name}: ${Math.round(MEDIA_MAX_BYTES / (1024 * 1024))} MB max`);
    else {
      setFileError(null);
      setFile(chosen);
    }
  };

  const snapshot = (): Held => ({ whoBy, whoName, kind, picked, site, lines, file, kept, outcome, changed, brought });
  const restore = (held: Held) => {
    setWhoBy(held.whoBy);
    setWhoName(held.whoName);
    setKind(held.kind);
    setPicked(held.picked);
    setSite(held.site);
    setLines(held.lines);
    setFile(held.file);
    setKept(held.kept);
    setOutcome(held.outcome);
    setChanged(held.changed);
    setBrought(held.brought);
  };

  const placeAnswer = placeOk ? [WHERE_CHOICES.find((choice) => choice.value === kind)?.label ?? null, kind === "app" ? appName : kind === "site" ? site.trim() : null].filter(Boolean).join(" · ") : null;
  const pictureName = file?.name ?? kept;
  const cameAnswer = [pictureName, came() ? outcomeLabel(came() as Outcome) : null].filter(Boolean).join(" · ");

  const questions: ProgressionScreen<null>[] = [
    {
      id: "who",
      title: MANUAL_DIALOG_COPY.questions.who,
      help: !edit && after ? MANUAL_DIALOG_COPY.after(after) : undefined,
      answer: who() ? whoLabel(who() as Who) : null,
      render: () => (
        <Block noRule testId="manual-who">
          {available ? null : <Alert>{MANUAL_DIALOG_COPY.missing}</Alert>}
          <ChoiceRows<WhoBy> label={MANUAL_DIALOG_COPY.who} name={`${uid}-who`} phone={phone} value={whoBy ?? ("" as WhoBy)} onChange={setWhoBy} rows={WHO_BY.map((value) => ({ value, label: WHO_LABEL[value] }))} />
          {whoBy === "other" ? (
            <FieldInput phone={phone} aria-label={MANUAL_DIALOG_COPY.whoName} value={whoName} maxLength={WHO_NAME_MAX} placeholder={MANUAL_DIALOG_COPY.whoNamePlaceholder} onChange={(event) => setWhoName(event.target.value)} />
          ) : null}
        </Block>
      ),
    },
    /* An existing step's inputs are in its window; only a step being added is asked for them here. */
    ...(!edit && bring.length > 0
      ? [{
          id: "bring",
          title: MANUAL_DIALOG_COPY.questions.bring,
          help: MANUAL_DIALOG_COPY.anySession,
          answer: bring.filter((option) => brought.includes(option.key)).map((option) => option.name ?? option.label).join(", ") || null,
          render: () => (
            <Block noRule testId="manual-bring">
              <InputChecklist options={bring} chosen={brought} onChange={setBrought} phone={phone} />
            </Block>
          ),
        }]
      : []),
    {
      id: "where",
      title: MANUAL_DIALOG_COPY.questions.where,
      required: true,
      answered: placeOk,
      answer: placeAnswer,
      render: () => (
        <Block label={MANUAL_DIALOG_COPY.where} noRule>
          {phone ? (
            /* Prompt 24: on a phone the places are chips in one row that scrolls sideways. */
            <SegmentedField<WhereKind> label={MANUAL_DIALOG_COPY.where} phone scroll items={WHERE_CHOICES} value={kind} onChange={setKind} testId="manual-where" />
          ) : (
            <OptionGrid<WhereKind> label={MANUAL_DIALOG_COPY.where} bare phone={phone} items={WHERE_CHOICES} chosen={[kind]} onPick={setKind} />
          )}
          {kind === "app" ? <ToolPicker label="App" value={picked} onChange={setPicked} inBuild={inBuild} phone={phone} jobs={PICKER_JOBS.manual} placeholder="Select an app" field /> : null}
          {kind === "site" ? <FieldInput phone={phone} mono inputMode="url" aria-label={MANUAL_DIALOG_COPY.siteLink} placeholder="https://" value={site} onChange={(event) => setSite(event.target.value)} /> : null}
        </Block>
      ),
    },
    {
      id: "what",
      title: MANUAL_DIALOG_COPY.questions.what,
      required: true,
      answered: done.length > 0,
      answer: done.length > 0 ? (done.length === 1 ? done[0] : `${done[0]} · ${MANUAL_DIALOG_COPY.linesAnswer(done.length)}`) : null,
      render: () => (
        <Block label={MANUAL_DIALOG_COPY.whatWasDone} noRule>
          <BlockHead label={MANUAL_DIALOG_COPY.whatWasDone} count={MANUAL_DIALOG_COPY.lines(lines.length)} countTestId="manual-counter" />
          {/* SW-08 P2: the lines are the step's key text, on the notepad layer (CS-01's recipe, without the tile's indent). */}
          <div data-testid="manual-lines" style={{ ...KEY_TEXT_LAYER(phone), marginLeft: 0 }}>
            <ol style={{ ...PANEL_LIST, margin: 0, padding: 0, listStyle: "none" }}>
              {lines.map((line, at) => (
                <li key={at}>
                  <Inline>
                    <LabelText>{at + 1}</LabelText>
                    <span style={GROW}>
                      <FieldInput
                        phone={phone}
                        ref={(el) => {
                          lineRefs.current[at] = el;
                        }}
                        aria-label={`Line ${at + 1}`}
                        value={line}
                        maxLength={MANUAL_TEXT_MAX}
                        onChange={(event) => setLine(at, event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                            // Enter adds the next line instead of going on; an empty line goes on to the next question.
                            if (!line.trim()) return;
                            event.preventDefault();
                            event.stopPropagation();
                            addLine();
                          }
                        }}
                      />
                    </span>
                  </Inline>
                </li>
              ))}
            </ol>
          </div>
          {phone ? (
            <span>
              <RecipeButton variant="ghost" phone disabled={lines.length >= MANUAL_LINES_MAX} onClick={() => addLine()}>
                {MANUAL_DIALOG_COPY.addLine}
              </RecipeButton>
            </span>
          ) : (
            <TextLink phone={phone} disabled={lines.length >= MANUAL_LINES_MAX} onClick={() => addLine()}>
              {MANUAL_DIALOG_COPY.addLine}
            </TextLink>
          )}
        </Block>
      ),
    },
    {
      id: "came",
      title: MANUAL_DIALOG_COPY.questions.came,
      answer: cameAnswer || null,
      render: () => (
        <>
          <Block label={MANUAL_DIALOG_COPY.picture} noRule testId="manual-picture-block">
            <BlockHead label={MANUAL_DIALOG_COPY.picture} />
            {phone ? (
              /* Prompt 24: on a phone the picture is two big buttons, Camera and Add a picture. */
              <PhonePictureButtons choose={MANUAL_DIALOG_COPY.addPicture} label={MANUAL_DIALOG_COPY.addPicture} onFiles={choose} testId="manual-picture" />
            ) : (
              <Inline>
                <FileButton phone={phone} accept="image/*" onFiles={choose} testId="manual-picture" inputLabel={MANUAL_DIALOG_COPY.addPicture}>
                  {file || kept ? MANUAL_DIALOG_COPY.anotherPicture : MANUAL_DIALOG_COPY.addPicture}
                </FileButton>
              </Inline>
            )}
            {file ? <FileLine name={file.name} removeLabel="Remove" onRemove={() => setFile(null)} phone={phone} /> : null}
            {!file && kept ? <FileLine name={kept} removeLabel="Remove the picture" onRemove={() => setKept(null)} phone={phone} /> : null}
            {fileError ? <Alert>{fileError}</Alert> : null}
          </Block>
          <Row id={`${uid}-outcome`} label={MANUAL_DIALOG_COPY.outcome} group phone={phone} top>
            <ChoiceRows<OutcomeHow> label={MANUAL_DIALOG_COPY.outcome} name={`${uid}-outcome`} phone={phone} value={outcome ?? ("" as OutcomeHow)} onChange={setOutcome} rows={OUTCOMES.map((value) => ({ value, label: OUTCOME_LABEL[value] }))} />
          </Row>
          {outcome === "changed" ? (
            <Row id={`${uid}-changed`} label={MANUAL_DIALOG_COPY.changed} phone={phone}>
              <FieldInput id={`${uid}-changed`} phone={phone} value={changed} maxLength={ANSWER_LINE_MAX} placeholder={MANUAL_DIALOG_COPY.changedPlaceholder} onChange={(event) => setChanged(event.target.value)} />
            </Row>
          ) : null}
        </>
      ),
    },
  ];

  const more = edit ? (
    <>
      {edit.before ? edit.before(input()) : null}
      {edit.after ? edit.after(input()) : null}
    </>
  ) : null;

  return (
    <ProgressionWindow<null, Held>
      where={edit ? edit.title : MANUAL_DIALOG_COPY.title}
      eyebrow={edit?.eyebrow}
      place={edit?.place}
      nav={edit?.nav}
      scopeKey={edit?.id}
      questions={questions}
      answers={null}
      held={Boolean(edit)}
      start={start}
      more={more}
      moreLabel={MANUAL_DIALOG_COPY.moreDetail}
      snapshot={snapshot}
      restore={restore}
      isDirty={() => Boolean(file) || JSON.stringify({ ...input(), file: null }) !== opened.current}
      onSave={() => {
        if (!available || !placeOk || done.length === 0 || done.length > MANUAL_LINES_MAX) return;
        const note = preparedDescription(description).text;
        if (edit) edit.onSave(input());
        else onAdd?.({ ...input(), ...(note ? { note } : null) });
        onClose();
      }}
      onClose={onClose}
      testId={edit ? "edit-manual-dialog" : "add-manual-dialog"}
      describe={edit ? undefined : { kind: "manual", text: description, onText: setDescription, apply: applyFound }}
    />
  );
}

export function AddManualStepDialog({ open, onOpenChange, after, available, onAdd, inBuild, bring, seed, edit, approval, start }: AddManualStepDialogProps) {
  const phone = useIsPhone();
  const close = () => onOpenChange(false);
  if (!approval) {
    // SW-08 P2: the Manual step progression. Each opening starts clean: the form mounts only while open.
    if (!open) return null;
    return <Form available={available} after={after} inBuild={inBuild} bring={bring} seed={seed} edit={edit} start={start} onAdd={onAdd} onClose={close} phone={phone} />;
  }
  // SV-28 P4: an Approval step keeps its own window.
  return (
    <ModalShell open={open} onOpenChange={onOpenChange} title={edit ? edit.title : "Add an approval"} eyebrow={edit?.eyebrow} place={edit?.place} nav={edit?.nav} width={MODAL_WIDTH.standard} testId={edit ? "edit-approval-dialog" : "add-approval-dialog"}>
      <ApprovalForm
        choices={approval}
        gate={approval.gate}
        self={approval.self}
        phone={phone}
        editing={Boolean(edit)}
        onCancel={close}
        onSubmit={(gate) => {
          const input: AddManualStepInput = { where: { kind: "offline", name: null, url: null }, lines: [], file: null, gate };
          if (edit) edit.onSave(input);
          else onAdd?.(input);
          close();
        }}
      />
    </ModalShell>
  );
}

export default AddManualStepDialog;
