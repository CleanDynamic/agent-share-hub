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
import { CODE_FILENAME_MAX, CODE_LANGUAGES, CODE_MAX, type CodeLanguage } from "@/lib/build/graph";
import { nextModelAfterToolChange } from "@/lib/tools/modelRules";
import { toolName } from "@/lib/tools/registry";

import { CODE_COPY, codeLanguageFor, isCodeLanguage, lineCount, readCodeFile } from "./codeModel";
import { MODAL_COPY, ModalForm, ModalShell, missingLabels, type EditMode } from "./ModalFrame";
import { ModelPicker } from "./ModelPicker";
import { Alert, Block, BlockHead, FieldInput, FileButton, FileLine, Hint, Inline, MainInput, MODAL_WIDTH } from "./modalRecipes";
import { DetailRows } from "./OptionalRows";
import { OptionalField, WORKED_OUT_COPY, summaryOf } from "./OptionalSection";
import { PickMenu } from "./PickMenu";
import { ToolPicker } from "./ToolPicker";

export const CODE_DIALOG_COPY = {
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
}

/** CA-18: what the form starts with on a piece of code that is there. */
export interface CodeSeed {
  source: string;
  language: CodeLanguage | null;
  filename: string | null;
  tool: string | null;
  model: string | null;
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
}

function Form({ onAdd, onCancel, phone, inBuild = [], seed, current, edit }: Pick<AddCodeDialogProps, "onAdd" | "inBuild" | "seed" | "current" | "edit"> & { onCancel: () => void; phone: boolean }) {
  const [source, setSource] = useState(current?.source ?? seed ?? "");
  const [filename, setFilename] = useState(current?.filename ?? "");
  /** Null while the language follows the text and the file name. */
  const [chosen, setChosen] = useState<CodeLanguage | null>(current?.language ?? null);
  const [tool, setTool] = useState<string | null>(current?.tool ?? null);
  const [model, setModel] = useState<string | null>(current?.model ?? null);
  const [files, setFiles] = useState<CodeStepInput[]>([]);
  const [refused, setRefused] = useState<string[]>([]);
  const uid = useId();

  const language = chosen ?? codeLanguageFor(source, filename);
  /** SW-10: the language follows the text (or the file path's ending) until one is chosen. */
  const worked = chosen === null && source.trim() ? (codeLanguageFor(source, null) === language ? WORKED_OUT_COPY.text : WORKED_OUT_COPY.file) : null;
  const typed = source.trim().length > 0;
  const tooLong = source.length > CODE_MAX;
  const ready = (typed || files.length > 0) && !tooLong && filename.length <= CODE_FILENAME_MAX;

  const take = async (list: FileList | null) => {
    const picked = Array.from(list ?? []);
    if (picked.length === 0) return;
    const read = await Promise.all(picked.map(readCodeFile));
    setFiles((list) => [...list, ...read.flatMap((entry) => ("reason" in entry ? [] : [{ source: entry.source, language: entry.language, filename: entry.filename }]))]);
    setRefused(read.flatMap((entry) => ("reason" in entry ? [`${entry.filename}: ${entry.reason}`] : [])));
  };

  const submit = () => {
    if (!ready) return;
    const steps: CodeStepInput[] = [...(typed ? [{ source, language, filename: filename.trim() || null }] : []), ...files];
    const made = { steps, tool, model };
    if (edit) edit.onSave(made);
    else onAdd?.(made);
  };

  const missing = missingLabels([[typed || files.length > 0, "Code"]]);

  return (
    <ModalForm phone={phone} missing={missing} blocked={tooLong || filename.length > CODE_FILENAME_MAX} onSubmit={submit} onCancel={onCancel} addLabel={edit ? MODAL_COPY.save : undefined}>
      {edit?.before ? edit.before({ steps: [{ source, language, filename: filename.trim() || null }], tool, model }) : null}
      <MainInput>
      <Block noRule>
        <BlockHead label={CODE_DIALOG_COPY.code} htmlFor={`${uid}-code`} count={typed ? CODE_DIALOG_COPY.lines(lineCount(source)) : null} />
        <CodeEditorField id={`${uid}-code`} testId={edit ? "edit-code" : "code-well"} value={source} onChange={setSource} />
        {tooLong ? <Alert>{CODE_COPY.tooLong}</Alert> : null}
        {edit ? null : (
          <Inline>
            <FileButton phone={phone} multiple accept="text/*,.ts,.tsx,.js,.jsx,.mjs,.py,.sql,.json,.yml,.yaml,.sh,.html,.css,.md,.toml" onFiles={(list) => void take(list)} testId="code-files" inputLabel={CODE_DIALOG_COPY.upload}>
              {CODE_DIALOG_COPY.upload}
            </FileButton>
          </Inline>
        )}
        {edit ? null : <Hint>{CODE_DIALOG_COPY.uploadLine}</Hint>}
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
      </MainInput>

      <DetailRows>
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
        <OptionalField name={CODE_DIALOG_COPY.filename} summary={summaryOf(filename)} phone={phone}>
          <FieldInput phone={phone} mono aria-label={CODE_DIALOG_COPY.filename} value={filename} maxLength={CODE_FILENAME_MAX} placeholder={CODE_DIALOG_COPY.filenamePlaceholder} autoComplete="off" onChange={(event) => setFilename(event.target.value)} />
        </OptionalField>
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
            step="code"
            placeholder={CODE_DIALOG_COPY.selectTool}
            field
          />
          <ModelPicker tool={tool} value={model} onChange={setModel} phone={phone} field />
        </OptionalField>
      </DetailRows>
      {edit?.after ? edit.after({ steps: [{ source, language, filename: filename.trim() || null }], tool, model }) : null}
    </ModalForm>
  );
}

export function AddCodeDialog({ open, onOpenChange, onAdd, inBuild, seed = null, current = null, edit }: AddCodeDialogProps) {
  const phone = useIsPhone();
  const close = () => onOpenChange(false);
  const add = (input: AddCodeInput) => {
    onAdd?.(input);
    close();
  };
  return (
    <ModalShell open={open} onOpenChange={onOpenChange} title={edit ? edit.title : CODE_DIALOG_COPY.title} eyebrow={edit ? MODAL_COPY.edit : undefined} subtitle={CODE_DIALOG_COPY.subtitle} width={MODAL_WIDTH.wide} testId={edit ? "edit-code-dialog" : "add-code-dialog"}>
      <Form inBuild={inBuild} seed={seed} current={current} edit={edit && { ...edit, onSave: (input) => { edit.onSave(input); close(); } }} onAdd={add} onCancel={close} phone={phone} />
    </ModalShell>
  );
}

export default AddCodeDialog;
