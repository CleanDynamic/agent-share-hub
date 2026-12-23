/* CA-02 P7, CA-15 P6, CA-15b P2: Add › "Code": source code produced in this step, as it was used.

   Built from `modalRecipes` as the board "Add code" draws it, 640 wide (a `BottomSheet` below 768). Required: the code,
   typed or uploaded, in a block headed "Code" with its line count at the right, then "Upload files" and its note.

   - The code: `CodeEditorField` (CA-11), a monospace well with a numbered gutter; Tab puts in two spaces.
   - Upload files: text files only. Each file is added as a separate step, named by its path; a file that is not text, or
     over 100,000 characters, is refused by name.
   - Language: a menu (`PickMenu`) showing the language's name ("TypeScript"), never a native select; the value it saves is the
     schema's enum ("ts"). Prefilled from the text (`codeLanguageFor`) until it is chosen by hand; a .tsx, .jsx or .yml
     file path overrides the guess.

   Optional section: File path (120 characters), Generated with (a tool for code and its model, by the Typed here rules).

   SW-10: the code is the main input and takes focus; Language, File path and Generated with are closed rows (`DetailRows`), and
   the language says "Worked out from the text" while it follows the text.

   NOTHING HERE RUNS CODE. Only code and file paths are in the data face. */

import { useId, useState } from "react";

import { CodeEditorField } from "@/components/code/CodeEditorField";
import { useIsPhone } from "@/components/shell/useMinWidth";
import { CODE_NOT_SHARED_REASONS, CODE_SCOPES, type CodeNotSharedReason, type CodeScope } from "@/lib/build/codeFields";
import { CODE_ROLE_NAME } from "@/lib/build/codeRole";
import type { CodePlace } from "@/lib/build/codePlaces";
import { CODE_FILENAME_MAX, CODE_LANGUAGES, CODE_MAX, type CodeLanguage } from "@/lib/build/graph";
import type { PastedPart } from "@/lib/build/completeness";
import type { ValueSourceFacts } from "@/lib/build/valueSource";
import { scanForSecrets } from "@/lib/secrets/scan";
import { nextModelAfterToolChange } from "@/lib/tools/modelRules";
import { toolName } from "@/lib/tools/registry";

import { CODE_COPY, codeLanguageFor, isCodeLanguage, lineCount, readCodeFile } from "./codeModel";
import { MODAL_COPY, ModalForm, ModalShell, missingLabels, type EditMode } from "./ModalFrame";
import { ModelPicker } from "./ModelPicker";
import { ChoiceRows } from "./ChoiceRows";
import { Alert, Block, BlockHead, FieldArea, FieldInput, FileButton, FileLine, Hint, Inline, MainInput, MODAL_WIDTH, RecipeButton, SegmentedField } from "./modalRecipes";
import { KeepOriginalField, keepsOriginal } from "./KeepOriginalField";
import { DetailRows } from "./OptionalRows";
import { OptionalField, WORKED_OUT_COPY, summaryOf } from "./OptionalSection";
import { PastedPartField } from "./PastedPartField";
import { PickMenu } from "./PickMenu";
import { ToolPicker } from "./ToolPicker";
import { PICKER_JOBS } from "./toolPickerModel";

export const CODE_DIALOG_COPY = {
  /** WD-15: the eyebrow of the adding window when the place is not known: the kind alone. */
  eyebrow: "Code",
  title: "Add code",
  subtitle: "Source code as used",
  code: "Code",
  language: "Language",
  filename: "File path",
  filenamePlaceholder: "src/editor/shortcuts.ts",
  writtenWith: "Generated with",
  writtenWithLine: "Tool and model",
  writtenWithTool: "Generated with",
  upload: "Upload files",
  uploadLine: "Each file becomes its own step",
  lines: (n: number) => `${n} ${n === 1 ? "line" : "lines"}`,
  selectTool: "Select a tool",
  remove: (name: string) => `Remove ${name}`,
  add: "Add",
  cancel: "Cancel",
  /** WD-12 Part 3: under every code editor. Never "Safe to publish". */
  scanClear: "No supported secret patterns found. Other private information may still be present.",
  scanFound: (kinds: readonly string[]) => `This looks like ${kinds.join(" and ")}. Take it out before you share the code.`,
  /** WD-12 Decision 24: the language is a suggestion the builder can overrule. */
  fromCode: "suggested from the code",
  fromName: "read from the file name",
  scope: "What are you sharing?",
  scopes: { whole: "Whole file", part: "Part of a file", changes: "Changes to a file", unsure: "Not sure" } satisfies Record<CodeScope, string>,
  ask: "What did you ask?",
  askPlaceholder: "What you asked the model to do with this code",
  notShared: "The code isn't shared",
  shareIt: "Share the code",
  whyNot: "Why isn't the code shared?",
  whyNotLine: "Readers see what it did and how it was made. They can't copy it or rebuild from it.",
  reasons: { private: "Private project", personal: "Personal or customer data", permission: "Permission unclear", other: "Other", unsaid: "Prefer not to say" } satisfies Record<CodeNotSharedReason, string>,
  purpose: "What does this code do?",
  purposePlaceholder: "One line a reader can rely on",
  permissions: "Source and permissions",
  licence: "Licence",
  credit: "Credit",
  whereItGoes: "Where it goes",
  oneStep: "Keep these files in one step",
  eachStep: "Make a step for each file",
  files: "Several files",
  /** CA-03: how each saved language is shown. What is saved does not change. */
  languages: {
    ts: "TypeScript",
    tsx: "TypeScript (TSX)",
    js: "JavaScript",
    jsx: "JavaScript (JSX)",
    python: "Python",
    sql: "SQL",
    json: "JSON",
    yaml: "YAML",
    bash: "Bash",
    html: "HTML",
    css: "CSS",
    other: "Other",
  } satisfies Record<CodeLanguage, string>,
} as const;

/** One code step the dialog hands back. */
export interface CodeStepInput {
  source: string;
  language: CodeLanguage;
  filename: string | null;
}

export interface AddCodeInput {
  /** The typed code first, when there is any, then each uploaded file in the order chosen. */
  steps: CodeStepInput[];
  tool: string | null;
  model: string | null;
  /** WD-12: where the code goes. Absent when the dialog was opened without asking (an edit). */
  place?: CodePlace;
  /** WD-12 Decision 24: the builder picked the language, so no guess overrides it. */
  languageSet?: boolean;
  /** WD-12: the keys `codeFields.ts` cleans, for the first step. */
  extras?: Record<string, unknown>;
  /** TR-09 Part 4: "I pasted only part of it", of the typed code. */
  part?: PastedPart;
  /** TR-09 Part 2: on imported code the builder changed: whether what it said is kept. */
  keepOriginal?: boolean;
  /** WD-12 Decision 25: several files stay in one step (the rest sent with the first) or each is a step of its own. */
  together?: boolean;
}

/** CA-18: what the form starts with on a piece of code that is there. */
export interface CodeSeed {
  source: string;
  language: CodeLanguage | null;
  filename: string | null;
  tool: string | null;
  model: string | null;
  part?: PastedPart;
  from?: ValueSourceFacts | null;
}

export interface AddCodeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAdd?: (input: AddCodeInput) => void;
  /** The tools the build already uses, first in the tool picker. */
  inBuild?: readonly string[];
  /** "Keep it as code": the text pasted into Typed here, to start the well with. */
  seed?: string | null;
  /** CA-18: a piece of code that is there: its lines and language are filled in and saved with the rest. */
  current?: CodeSeed | null;
  edit?: EditMode<AddCodeInput>;
  /** WD-12: where the code goes, chosen in "Where does it go?". A code prompt gets the full window; the others, the one WD-13 completes. */
  place?: CodePlace | null;
  /** WD-12: the number a code prompt would get, for the header ("4 · Code prompt"). */
  nextNumber?: string | null;
}

function Form({ onAdd, onCancel, phone, inBuild = [], seed, current, edit, place }: Pick<AddCodeDialogProps, "onAdd" | "inBuild" | "seed" | "current" | "edit" | "place"> & { onCancel: () => void; phone: boolean }) {
  const [source, setSource] = useState(current?.source ?? seed ?? "");
  const [filename, setFilename] = useState(current?.filename ?? "");
  /** Null while the language follows the text and the file name. */
  const [chosen, setChosen] = useState<CodeLanguage | null>(current?.language ?? null);
  const [tool, setTool] = useState<string | null>(current?.tool ?? null);
  const [model, setModel] = useState<string | null>(current?.model ?? null);
  const [files, setFiles] = useState<CodeStepInput[]>([]);
  const [refused, setRefused] = useState<string[]>([]);
  const [scope, setScope] = useState<CodeScope | null>(null);
  const [ask, setAsk] = useState("");
  const [notShared, setNotShared] = useState(false);
  const [reason, setReason] = useState<CodeNotSharedReason | null>(null);
  const [purpose, setPurpose] = useState("");
  const [licence, setLicence] = useState("");
  const [credit, setCredit] = useState("");
  const [together, setTogether] = useState(true);
  const [part, setPart] = useState<PastedPart>(current?.part ?? null);
  const [keep, setKeep] = useState(keepsOriginal(current?.from));
  const uid = useId();
  const prompt = place?.role === "prompt";

  const language = chosen ?? codeLanguageFor(source, filename);
  /** SW-10, WD-12 Decision 24: the language is a suggestion until one is chosen. */
  const worked = chosen === null && source.trim() ? (codeLanguageFor(source, null) === language ? CODE_DIALOG_COPY.fromCode : CODE_DIALOG_COPY.fromName) : null;
  const typed = source.trim().length > 0;
  const tooLong = source.length > CODE_MAX;
  /** WD-12 Part 3: every editor says what its scan found, in words that never promise the code is safe. */
  const found = scanForSecrets(source).map((hit) => hit.kind);
  const ready = notShared ? purpose.trim().length > 0 : (typed || files.length > 0) && !tooLong && filename.length <= CODE_FILENAME_MAX;

  const take = async (list: FileList | null) => {
    const picked = Array.from(list ?? []);
    if (picked.length === 0) return;
    const read = await Promise.all(picked.map(readCodeFile));
    // WD-12 Decision 24: a language the builder picked survives an upload; only an unpicked one follows the file.
    setFiles((list) => [...list, ...read.flatMap((entry) => ("reason" in entry ? [] : [{ source: entry.source, language: chosen ?? entry.language, filename: entry.filename }]))]);
    setRefused(read.flatMap((entry) => ("reason" in entry ? [`${entry.filename}: ${entry.reason}`] : [])));
  };

  const submit = () => {
    if (!ready) return;
    const steps: CodeStepInput[] = notShared ? [{ source: "", language, filename: null }] : [...(typed ? [{ source, language, filename: filename.trim() || null }] : []), ...files.map((file) => (chosen ? { ...file, language: chosen } : file))];
    const extras: Record<string, unknown> = {};
    if (place) {
      if (scope) extras.scope = scope;
      if (ask.trim()) extras.ask = ask.trim();
      if (licence.trim()) extras.licence = licence.trim();
      if (credit.trim()) extras.credit = credit.trim();
    }
    if (notShared) Object.assign(extras, { shared: "none", purpose: purpose.trim(), ...(reason ? { not_shared_reason: reason } : null) });
    const made: AddCodeInput = { steps, tool: place ? null : tool, model: place ? null : model, ...(place ? { place, together } : null), ...(chosen ? { languageSet: true } : null), ...(notShared || !typed || !(part || current?.part) ? null : { part }), ...(current?.from ? { keepOriginal: keep } : null), ...(Object.keys(extras).length > 0 ? { extras } : null) };
    if (edit) edit.onSave(made);
    else onAdd?.(made);
  };

  const missing = missingLabels(notShared ? [[purpose.trim().length > 0, CODE_DIALOG_COPY.purpose]] : [[typed || files.length > 0, "Code"], ...(prompt ? ([[scope !== null, CODE_DIALOG_COPY.scope]] as const) : [])]);

  return (
    <ModalForm phone={phone} missing={missing} blocked={tooLong || filename.length > CODE_FILENAME_MAX} onSubmit={submit} onCancel={onCancel} addLabel={edit ? MODAL_COPY.save : undefined}>
      {edit?.before ? edit.before({ steps: [{ source, language, filename: filename.trim() || null }], tool, model }) : null}
      <MainInput>
      {notShared ? (
        <Block noRule>
          <BlockHead label={CODE_DIALOG_COPY.whyNot} heading />
          <Hint>{CODE_DIALOG_COPY.whyNotLine}</Hint>
          <SegmentedField<CodeNotSharedReason> label={CODE_DIALOG_COPY.whyNot} items={CODE_NOT_SHARED_REASONS.map((value) => ({ value, label: CODE_DIALOG_COPY.reasons[value] }))} value={reason} onChange={setReason} phone={phone} testId="not-shared-reason" />
          <BlockHead label={CODE_DIALOG_COPY.purpose} htmlFor={`${uid}-purpose`} />
          <FieldInput phone={phone} id={`${uid}-purpose`} aria-label={CODE_DIALOG_COPY.purpose} value={purpose} maxLength={300} placeholder={CODE_DIALOG_COPY.purposePlaceholder} autoComplete="off" onChange={(event) => setPurpose(event.target.value)} />
          <Inline>
            <RecipeButton small phone={phone} onClick={() => setNotShared(false)}>
              {CODE_DIALOG_COPY.shareIt}
            </RecipeButton>
          </Inline>
        </Block>
      ) : (
      <Block noRule>
        <BlockHead label={CODE_DIALOG_COPY.code} htmlFor={`${uid}-code`} count={typed ? CODE_DIALOG_COPY.lines(lineCount(source)) : null} />
        <CodeEditorField id={`${uid}-code`} testId={edit ? "edit-code" : "code-well"} value={source} onChange={setSource} />
        {tooLong ? <Alert>{CODE_COPY.tooLong}</Alert> : null}
        <Hint testId="code-scan">{found.length > 0 ? CODE_DIALOG_COPY.scanFound(found) : CODE_DIALOG_COPY.scanClear}</Hint>
        {typed ? <PastedPartField value={part} onChange={setPart} phone={phone} /> : null}
        <KeepOriginalField source={current?.from} changed={source !== current?.source} value={keep} onChange={setKeep} phone={phone} />
        {edit ? null : (
          <Inline>
            <FileButton phone={phone} multiple accept="text/*,.ts,.tsx,.js,.jsx,.mjs,.py,.sql,.json,.yml,.yaml,.sh,.html,.css,.md,.toml" onFiles={(list) => void take(list)} testId="code-files" inputLabel={CODE_DIALOG_COPY.upload}>
              {CODE_DIALOG_COPY.upload}
            </FileButton>
          </Inline>
        )}
        {edit ? null : <Hint>{place ? (prompt ? CODE_DIALOG_COPY.uploadLine : "Each file is sent with the same step") : CODE_DIALOG_COPY.uploadLine}</Hint>}
        {prompt && files.length + (typed ? 1 : 0) > 1 ? (
          <ChoiceRows label={CODE_DIALOG_COPY.files} name={`${uid}-files`} rows={[{ value: "one", label: CODE_DIALOG_COPY.oneStep }, { value: "each", label: CODE_DIALOG_COPY.eachStep }]} value={together ? "one" : "each"} onChange={(next) => setTogether(next === "one")} phone={phone} />
        ) : null}
        {prompt && !edit ? (
          <Inline>
            <RecipeButton small phone={phone} onClick={() => setNotShared(true)}>
              {CODE_DIALOG_COPY.notShared}
            </RecipeButton>
          </Inline>
        ) : null}
        {files.length > 0 ? (
          <ul aria-label={CODE_DIALOG_COPY.upload} style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {files.map((file, index) => (
              <li key={`${file.filename}-${index}`}>
                <FileLine name={`${file.filename} · ${CODE_DIALOG_COPY.languages[file.language]} · ${CODE_DIALOG_COPY.lines(lineCount(file.source))}`} removeLabel={CODE_DIALOG_COPY.remove(file.filename ?? "")} onRemove={() => setFiles((list) => list.filter((_, i) => i !== index))} phone={phone} />
              </li>
            ))}
          </ul>
        ) : null}
        {refused.length > 0 ? <Alert>{refused.join(" ")}</Alert> : null}
      </Block>
      )}
      </MainInput>
      {prompt ? (
        <Block>
          <BlockHead label={CODE_DIALOG_COPY.scope} heading />
          <SegmentedField<CodeScope> label={CODE_DIALOG_COPY.scope} items={CODE_SCOPES.map((value) => ({ value, label: CODE_DIALOG_COPY.scopes[value] }))} value={scope} onChange={setScope} phone={phone} testId="code-scope" />
        </Block>
      ) : null}

      <DetailRows scopeKey={edit?.id}>
        <OptionalField name={CODE_DIALOG_COPY.language} summary={chosen || typed ? CODE_DIALOG_COPY.languages[language] : null} worked={worked} phone={phone}>
          <PickMenu
            id={`${uid}-language`}
            label={CODE_DIALOG_COPY.language}
            options={CODE_LANGUAGES.map((value) => ({ value, label: CODE_DIALOG_COPY.languages[value] }))}
            value={language}
            onChange={(next) => {
              if (isCodeLanguage(next)) setChosen(next);
            }}
            phone={phone}
            field
          />
        </OptionalField>
        {prompt ? (
          <OptionalField name={CODE_DIALOG_COPY.ask} summary={summaryOf(ask)} phone={phone}>
            <FieldArea phone={phone} rows={3} aria-label={CODE_DIALOG_COPY.ask} value={ask} maxLength={2000} placeholder={CODE_DIALOG_COPY.askPlaceholder} onChange={(event) => setAsk(event.target.value)} />
          </OptionalField>
        ) : null}
        <OptionalField name={place ? CODE_DIALOG_COPY.whereItGoes : CODE_DIALOG_COPY.filename} summary={summaryOf(filename)} phone={phone}>
          <FieldInput phone={phone} mono aria-label={CODE_DIALOG_COPY.filename} value={filename} maxLength={CODE_FILENAME_MAX} placeholder={CODE_DIALOG_COPY.filenamePlaceholder} autoComplete="off" onChange={(event) => setFilename(event.target.value)} />
        </OptionalField>
        {place ? (
          <OptionalField name={CODE_DIALOG_COPY.permissions} summary={summaryOf(licence, credit)} phone={phone}>
            <FieldInput phone={phone} aria-label={CODE_DIALOG_COPY.licence} value={licence} maxLength={200} placeholder={CODE_DIALOG_COPY.licence} autoComplete="off" onChange={(event) => setLicence(event.target.value)} />
            <FieldInput phone={phone} aria-label={CODE_DIALOG_COPY.credit} value={credit} maxLength={200} placeholder={CODE_DIALOG_COPY.credit} autoComplete="off" onChange={(event) => setCredit(event.target.value)} />
          </OptionalField>
        ) : (
        <OptionalField name={CODE_DIALOG_COPY.writtenWith} description={CODE_DIALOG_COPY.writtenWithLine} summary={summaryOf(tool ? (toolName(tool) ?? tool) : null, model)} phone={phone}>
          <ToolPicker
            label={CODE_DIALOG_COPY.writtenWithTool}
            value={tool}
            onChange={(next) => {
              setTool(next);
              setModel(nextModelAfterToolChange(next, model).model);
            }}
            inBuild={inBuild}
            allowNone
            unpicked={tool === null}
            phone={phone}
            jobs={PICKER_JOBS.code}
            placeholder={CODE_DIALOG_COPY.selectTool}
            field
          />
          <ModelPicker tool={tool} value={model} onChange={setModel} phone={phone} field />
        </OptionalField>
        )}
      </DetailRows>
      {edit?.after ? edit.after({ steps: [{ source, language, filename: filename.trim() || null }], tool, model }) : null}
    </ModalForm>
  );
}

export function AddCodeDialog({ open, onOpenChange, onAdd, inBuild, seed = null, current = null, edit, place = null, nextNumber = null }: AddCodeDialogProps) {
  const phone = useIsPhone();
  const close = () => onOpenChange(false);
  const add = (input: AddCodeInput) => {
    onAdd?.(input);
    close();
  };
  return (
    <ModalShell open={open} onOpenChange={onOpenChange} title={edit ? edit.title : CODE_DIALOG_COPY.title} eyebrow={edit ? edit.eyebrow : place ? [nextNumber, CODE_ROLE_NAME[place.role], place.role === "sent" || place.role === "made" ? `${place.role === "sent" ? "Sent with" : "Came back from"} Step ${place.stepNumber}` : null].filter(Boolean).join(" · ") : CODE_DIALOG_COPY.eyebrow} place={edit?.place} nav={edit?.nav} width={MODAL_WIDTH.wide} testId={edit ? "edit-code-dialog" : "add-code-dialog"}>
      <Form place={place} inBuild={inBuild} seed={seed} current={current} edit={edit && { ...edit, onSave: (input) => { edit.onSave(input); close(); } }} onAdd={add} onCancel={close} phone={phone} />
    </ModalShell>
  );
}

export default AddCodeDialog;
