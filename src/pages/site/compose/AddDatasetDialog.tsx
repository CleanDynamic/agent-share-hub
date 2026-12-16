/* WD-07: the dataset window for builders, adding and editing, drawn as `design/reference/step-windows/proposed/dataset-builder-new.png`
   and `-edit.png` (README Decisions 8 to 10).

   Four groups, top to bottom:
   - Dataset: the name (suggested from the source until typed) and where the data came from, four ways, never a required file: a link, an
     earlier step's file, a file read here and never uploaded, or recorded without sharing the data. Adding draws them as cards two by
     two; editing as a row of four with the chosen one's detail under it.
   - Use in this build: "What is this data, and what did you use it for here?" in a box that grows, then Role as a row of six.
   - Structure: read from the file and tagged so until changed (format, rows, the fields, their types, the first three rows as a table
     that scrolls sideways) and, where nothing is read, typed by hand. The sample is private until "Publish these rows" is on.
   - Rebuild and reuse: Version, Preparation, Access, Terms, Known gaps (and Chunking for retrieval) as rows of key and value, each
     opening its own field in place with its state menu: Not recorded, Unknown, Not applicable, Not shared.

   Adding ends in Add, filled, which waits for a name and a source ("Name and source to add"); Escape with anything typed asks first. Editing
   saves as you type (`edit.onChange` gets each patch of payload keys), so Escape loses nothing; its footer says "Saved · just now" and
   its one action is Done, unfilled. What only the tile's window has (its inputs and outputs) is `edit.after`.

   Every field of a dataset is edited here and nowhere else: the Details panel only reads it (A-34). This file sets no colour, size or
   radius of its own (CA-15b): the pieces are `datasetParts.tsx` and `modalRecipes.tsx`. */

import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";

import { useIsPhone } from "@/components/shell/useMinWidth";
import { TITLE_MAX, type DatasetInput } from "@/lib/build/graph";
import {
  DATASET_ACCESS_NOTE_MAX,
  DATASET_CHUNK_STRATEGY_MAX,
  DATASET_COLUMNS_MAX,
  DATASET_DESCRIPTION_MAX,
  DATASET_EMBEDDING_MAX,
  DATASET_FORMAT_MAX,
  DATASET_GAPS_MAX,
  DATASET_PREPARATION_MAX,
  DATASET_SAMPLE_MAX,
  DATASET_SOURCE_MAX,
  DATASET_STATES,
  DATASET_STATE_LABEL,
  DATASET_TERMS_MAX,
  DATASET_USES_OFFERED,
  DATASET_USE_LABEL,
  DATASET_VERSION_MAX,
  datasetFieldsWord,
  datasetRowsWord,
  structureLineOf,
  type DatasetAccess,
  type DatasetFactKey,
  type DatasetSourceKind,
  type DatasetState,
  type DatasetUse,
} from "@/lib/build/sourceTiles";
import { linesOf } from "@/lib/build/tileExtras";
import { datasetFileFacts, sampleCells } from "@/lib/build/workedOut";

import {
  digitsOf,
  emptyDraft,
  hasValue,
  inputOf,
  isEmptyPatch,
  nameFromFile,
  patchOf,
  sourceGiven,
  stateOfFact,
  typedAnything,
  withColumns,
  withFile,
  withKind,
  withoutState,
  withState,
  withSuggestedName,
  withUse,
  type DatasetDraft,
  type DatasetPatch,
} from "./datasetDraft";
import {
  ChangeFile,
  DatasetGroup,
  FieldLabelLine,
  FieldRows,
  Note,
  Plain,
  PublishSwitch,
  ReadTag,
  RebuildList,
  RebuildRow,
  SampleTable,
  SourceCards,
  SourceLine,
  Stack,
  StructureLine,
  useOpenRow,
} from "./datasetParts";
import { MODAL_COPY, ModalForm, ModalShell, type EditMode } from "./ModalFrame";
import { HideButton, HiddenRow, HideScope, HideSection } from "./HideOptional";
import type { OptionalSectionSpec } from "@/lib/build/optionalSections";
import { FieldArea, FieldInput, FileButton, Inline, LabelText, MODAL_WIDTH, NARROW, OptionGrid, SegmentedField, TextLink } from "./modalRecipes";

export const DATASET_DIALOG_COPY = {
  /** The title of the adding window; the eyebrow says what is being added. */
  title: "New dataset",
  eyebrow: "Add a dataset",
  subtitle: "Data for training, evaluation or retrieval",
  name: "Name",
  namePlaceholder: "Suggested from the source",
  nameFromFile: "From the file",
  description: "Description",
  use: "Use",
  format: "Format",
  formatPlaceholder: "e.g. CSV",
  records: "Record count",
  recordsUnit: "rows",
  columns: "Columns",
  columnsLine: "One per line",
  columnsPlaceholder: "e.g. ticket_id\nsubject\nteam",
  source: "Source",
  sample: "Sample records",
  sampleLine: "5 max, one per line",
  samplePlaceholder: "e.g. 4821, Charged twice, billing",
  licence: "Licence",
  chunking: "Chunking",
  chunkingLine: "Split method and embedding model",
  strategy: "Chunk strategy",
  strategyPlaceholder: "e.g. By paragraph",
  size: "Chunk size",
  overlap: "Chunk overlap",
  chunkUnit: "tokens",
  embedding: "Embedding model",
  embeddingPlaceholder: "e.g. text-embedding-3-small",
  add: "Add",
  /** WD-07: the groups. */
  groupDataset: "Dataset",
  groupUse: "Use in this build",
  groupStructure: "Structure",
  groupRebuild: "Rebuild and reuse",
  where: "Where did the data come from?",
  whatAndUse: "What is this data, and what did you use it for here?",
  role: "Role",
  /** The four ways to give a source: the cards (adding) and the choice (editing). */
  ways: {
    link: { label: "Add a link", line: "A Hugging Face ID, a URL or a repository path", short: "Link" },
    step: { label: "Choose an earlier step", line: "A file a step in this build made", short: "Earlier step" },
    file: { label: "Inspect a file", line: "Read here for its structure, never uploaded", short: "File" },
    not_shared: { label: "Record without sharing data", line: "Say what it was and why it can’t be shared", short: "Not shared" },
  } satisfies Record<DatasetSourceKind, { label: string; line: string; short: string }>,
  linkLabel: "Link",
  linkPlaceholder: "e.g. org/dataset-name or https://example.com/data.csv",
  earlierLabel: "A file an earlier step made",
  noEarlier: "No step in this build has made a file yet.",
  chooseFile: "Choose a file",
  change: "Change",
  fileInput: "Dataset file",
  fileStays: "The file stays in your browser. Only what you publish below leaves it.",
  reasonLabel: "Why can’t it be shared?",
  reasonPlaceholder: "e.g. Customer data",
  noSource: "Choose a source and its format, size and fields are read from it.",
  readFromFile: "Read from the file",
  rowsWord: datasetRowsWord,
  fieldsWord: datasetFieldsWord,
  editStructure: "Change what was read",
  doneStructure: "Close",
  publish: (n: number, on: boolean) => `Publish ${n === 1 ? "this row" : `these ${n} rows`} · ${on ? "on" : "off"}`,
  sampleHint: "Each row: 600 characters max. Private until you publish it.",
  stateLabel: (label: string) => `${label}, state`,
  states: DATASET_STATE_LABEL,
  version: "Version",
  versionPlaceholder: "e.g. Export of 1 Nov 2026",
  preparation: "Preparation",
  preparationPlaceholder: "",
  access: "Access",
  accessNote: "Note on access",
  accessNotePlaceholder: "e.g. Customer data",
  terms: "Terms",
  termsPlaceholder: "e.g. CC BY 4.0",
  gaps: "Known gaps",
  accesses: { public: "Public", on_request: "On request", restricted: "Restricted", not_shared: "Not shared" } satisfies Record<DatasetAccess, string>,
  /** The footer of the adding window until it can add. */
  needs: "Name and source to add",
  saved: "Saved · just now",
  savedLater: "Saved",
  discard: "Discard what you typed?",
  discardYes: "Discard",
  keepGoing: "Keep going",
} as const;

export type AddDatasetInput = Omit<DatasetInput, "session">;

/** An output an earlier step made, for "Choose an earlier step". */
export interface EarlierOutput {
  /** The file's id, kept as the source step. */
  id: string;
  /** Its name. */
  name: string;
  /** Where it was made: "Step 1 · Plan the ticket router". */
  from: string;
}

/** What editing adds to the window's header: the title, the eyebrow and the neighbours, `onChange` for each patch, and what only the tile's window has. */
export type DatasetEditMode = Omit<EditMode<AddDatasetInput>, "onSave" | "before" | "slots" | "after"> & {
  onChange: (patch: DatasetPatch) => void;
  after?: () => ReactNode;
};

export interface AddDatasetDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAdd?: (input: AddDatasetInput) => void;
  /** What the dataset holds now (editing). */
  current?: DatasetDraft | null;
  edit?: DatasetEditMode;
  /** Adding: the step it will be, such as "Step 2", for the eyebrow. */
  stepLabel?: string;
  /** Adding: the line under the title, such as "Session 1 · Claude Code". */
  placeLine?: string;
  /** The files the build's steps made, for "Choose an earlier step". */
  earlier?: readonly EarlierOutput[];
}

const SOURCE_KINDS: readonly DatasetSourceKind[] = ["link", "step", "file", "not_shared"];

/** A file's size as a reader says it: 96 KB, 1.2 MB. */
export function sizeWord(bytes: number): string {
  if (bytes < 1000) return `${bytes} B`;
  if (bytes < 1_000_000) return `${Math.round(bytes / 1000)} KB`;
  return `${(bytes / 1_000_000).toFixed(bytes < 10_000_000 ? 1 : 0)} MB`;
}

/** What a fact's row reads: its value, or its state. */
function rowValue(draft: DatasetDraft, key: DatasetFactKey): { text: string; stated: boolean } {
  const say = (value: string) => ({ text: value, stated: false });
  switch (key) {
    case "version":
      return draft.version.trim() ? say(draft.version.trim()) : stated(draft, key);
    case "preparation":
      return draft.preparation.trim() ? say(draft.preparation.trim()) : stated(draft, key);
    case "terms":
      return draft.terms.trim() ? say(draft.terms.trim()) : stated(draft, key);
    case "gaps":
      return draft.gaps.trim() ? say(draft.gaps.trim()) : stated(draft, key);
    case "access": {
      const note = draft.accessNote.trim();
      if (draft.access === "not_shared") return say(note ? `${DATASET_DIALOG_COPY.accesses.not_shared}: ${lowered(note)}` : DATASET_DIALOG_COPY.accesses.not_shared);
      if (draft.access) return say(note && draft.access === "restricted" ? `${DATASET_DIALOG_COPY.accesses.restricted}: ${lowered(note)}` : DATASET_DIALOG_COPY.accesses[draft.access]);
      return stated(draft, key);
    }
    case "chunking": {
      const bits = [draft.strategy.trim(), draft.size ? `size ${draft.size}` : "", draft.overlap ? `overlap ${draft.overlap}` : "", draft.embedding.trim()].filter(Boolean);
      return bits.length > 0 ? say(bits.join(" · ")) : stated(draft, key);
    }
    default:
      return stated(draft, key);
  }
}

const stated = (draft: DatasetDraft, key: DatasetFactKey) => ({ text: DATASET_STATE_LABEL[stateOfFact(draft, key) ?? "not_recorded"], stated: true });

/** "Customer data" reads "customer data" after a colon; a word that starts with two capitals (an acronym) stays. */
const lowered = (text: string): string => (/^[A-Z][a-z]/.test(text) ? text.charAt(0).toLowerCase() + text.slice(1) : text);

function Form({
  phone,
  current,
  edit,
  earlier,
  onAdd,
  onClose,
  onDirty,
  confirm,
}: Pick<AddDatasetDialogProps, "current" | "earlier" | "onAdd"> & {
  phone: boolean;
  edit?: DatasetEditMode;
  onClose: () => void;
  onDirty: (dirty: boolean) => void;
  confirm: { onYes: () => void; onKeep: () => void } | null;
}) {
  const uid = useId();
  const [draft, setDraft] = useState<DatasetDraft>(() => current ?? emptyDraft());
  const [columnsText, setColumnsText] = useState(() => (current?.columns ?? []).join("\n"));
  const [sampleText, setSampleText] = useState(() => (current?.sample ?? []).join("\n"));
  const [structureOpen, setStructureOpen] = useState(false);
  const [open, toggle] = useOpenRow<DatasetFactKey>();
  const [problem, setProblem] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const adding = !edit;
  const set = (change: (now: DatasetDraft) => DatasetDraft) => setDraft((was) => change(was));

  /* Editing saves as you type: what differs from what was last saved goes out after a short pause, on Done, and when the window closes. */
  const saved = useRef(draft);
  const latest = useRef(draft);
  latest.current = draft;
  const onChange = useRef(edit?.onChange);
  onChange.current = edit?.onChange;
  const persist = useRef(() => {});
  persist.current = () => {
    if (!onChange.current) return;
    const patch = patchOf(saved.current, latest.current);
    if (isEmptyPatch(patch)) return;
    saved.current = latest.current;
    onChange.current(patch);
    setSavedAt(Date.now());
    setNow(Date.now());
  };
  useEffect(() => {
    if (adding) return;
    const timer = window.setTimeout(() => persist.current(), 400);
    return () => window.clearTimeout(timer);
  }, [draft, adding]);
  useEffect(() => () => persist.current(), []);
  useEffect(() => {
    if (savedAt === null) return;
    const timer = window.setTimeout(() => setNow(Date.now()), 60_000);
    return () => window.clearTimeout(timer);
  }, [savedAt]);

  const dirty = adding && typedAnything(draft);
  useEffect(() => onDirty(dirty), [dirty, onDirty]);

  /* A file is read here, for what its table says of it. It is never uploaded or kept. */
  const readFile = async (list: FileList | null) => {
    const file = list?.[0];
    if (!file) return;
    const read = await datasetFileFacts(file);
    setDraft((was) => {
      const next = withFile(was, { name: file.name, size: file.size }, read);
      if (next.columns !== was.columns) setColumnsText(next.columns.join("\n"));
      if (next.sample !== was.sample) setSampleText(next.sample.join("\n"));
      return next;
    });
  };

  const kind = draft.sourceKind;
  const ready = draft.name.trim() !== "" && sourceGiven(draft);
  const retrieval = draft.use === "retrieval";
  const read = draft.readFromFile;

  const submit = () => {
    if (edit) {
      persist.current();
      onClose();
      return;
    }
    if (!ready) return;
    const input = inputOf(draft);
    if (!input.sourceKind) return;
    onAdd?.(input);
  };

  const setSourceKind = (next: DatasetSourceKind) => set((was) => withKind(was, next));
  const roles: readonly DatasetUse[] = draft.use && !DATASET_USES_OFFERED.includes(draft.use) ? [...DATASET_USES_OFFERED, draft.use] : DATASET_USES_OFFERED;

  const kindDetail: ReactNode =
    kind === "link" ? (
      <Stack>
        <FieldLabelLine label={DATASET_DIALOG_COPY.linkLabel} htmlFor={`${uid}-link`} />
        <FieldInput
          phone={phone}
          id={`${uid}-link`}
          maxLength={DATASET_SOURCE_MAX}
          value={draft.link}
          placeholder={DATASET_DIALOG_COPY.linkPlaceholder}
          onChange={(event) => set((was) => withSuggestedName({ ...was, link: event.target.value }))}
        />
      </Stack>
    ) : kind === "step" ? (
      <Stack>
        <FieldLabelLine label={DATASET_DIALOG_COPY.earlierLabel} />
        {earlier && earlier.length > 0 ? (
          <OptionGrid<string>
            label={DATASET_DIALOG_COPY.earlierLabel}
            items={earlier.map((output) => ({ value: output.id, label: output.name }))}
            chosen={draft.sourceStep ? [draft.sourceStep] : []}
            onPick={(id) => {
              const output = earlier.find((candidate) => candidate.id === id);
              if (output) set((was) => withSuggestedName({ ...was, sourceStep: output.id, fileName: output.name }));
            }}
            phone={phone}
            columns={2}
            bare
          />
        ) : (
          <Note>{DATASET_DIALOG_COPY.noEarlier}</Note>
        )}
        {draft.sourceStep ? <Note>{earlier?.find((output) => output.id === draft.sourceStep)?.from ?? ""}</Note> : null}
      </Stack>
    ) : kind === "file" ? (
      <Stack>
        {draft.fileName ? (
          <SourceLine
            phone={phone}
            text={draft.fileSize !== null ? `${draft.fileName} · ${sizeWord(draft.fileSize)}` : draft.fileName}
            action={<ChangeFile phone={phone} label={DATASET_DIALOG_COPY.change} inputLabel={DATASET_DIALOG_COPY.fileInput} testId="dataset-file" onFiles={(list) => void readFile(list)} />}
          />
        ) : (
          <Inline>
            <FileButton phone={phone} onFiles={(list) => void readFile(list)} testId="dataset-file" inputLabel={DATASET_DIALOG_COPY.fileInput}>
              {DATASET_DIALOG_COPY.chooseFile}
            </FileButton>
          </Inline>
        )}
        <Note>{DATASET_DIALOG_COPY.fileStays}</Note>
      </Stack>
    ) : kind === "not_shared" ? (
      <Stack>
        <FieldLabelLine label={DATASET_DIALOG_COPY.reasonLabel} htmlFor={`${uid}-reason`} />
        <FieldInput
          phone={phone}
          id={`${uid}-reason`}
          maxLength={DATASET_ACCESS_NOTE_MAX}
          value={draft.accessNote}
          placeholder={DATASET_DIALOG_COPY.reasonPlaceholder}
          onChange={(event) => set((was) => ({ ...withoutState(was, "access"), access: "not_shared", accessNote: event.target.value }))}
        />
      </Stack>
    ) : null;

  const wayItems = SOURCE_KINDS.map((value) => ({ value, label: DATASET_DIALOG_COPY.ways[value].label, line: DATASET_DIALOG_COPY.ways[value].line }));

  /* The structure: what is read, then what is typed. */
  const rows = draft.records === "" ? null : Number(draft.records);
  const summary = structureLineOf(draft.format, rows, draft.columns.length);
  const manual = kind !== "file" || structureOpen || summary === "";
  const sample = draft.sample.map(sampleCells);

  const stateMenu = (key: DatasetFactKey, label: string) => (
    <SegmentedField<DatasetState>
      label={DATASET_DIALOG_COPY.stateLabel(label)}
      items={DATASET_STATES.map((state) => ({ value: state, label: DATASET_STATE_LABEL[state] }))}
      value={hasValue(draft, key) ? null : stateOfFact(draft, key)}
      onChange={(state) => set((was) => withState(was, key, state))}
      phone={phone}
      testId="state-menu"
    />
  );

  const factRow = (key: DatasetFactKey, label: string, field: ReactNode, first = false) => {
    const shown = rowValue(draft, key);
    return (
      <HideSection key={key} id={key} inline>
        <RebuildRow label={label} value={shown.text} stated={shown.stated} open={open === key} onToggle={() => toggle(key)} first={first}>
          {field}
          {stateMenu(key, label)}
        </RebuildRow>
      </HideSection>
    );
  };

  /* WD-10: Version, Preparation, Access, Terms and Known gaps (and Chunking for retrieval) are the optional sections. A fact that shows
     a value or says Unknown, Not applicable or Not shared is answered, so it can't be hidden; only Not recorded can. */
  const rebuildSections = useMemo<OptionalSectionSpec[]>(
    () => [
      { id: "version", name: DATASET_DIALOG_COPY.version },
      { id: "preparation", name: DATASET_DIALOG_COPY.preparation },
      { id: "access", name: DATASET_DIALOG_COPY.access },
      { id: "terms", name: DATASET_DIALOG_COPY.terms },
      { id: "gaps", name: DATASET_DIALOG_COPY.gaps },
      ...(retrieval ? [{ id: "chunking", name: DATASET_DIALOG_COPY.chunking }] : []),
    ],
    [retrieval],
  );
  const rebuildHeld = Object.fromEntries(rebuildSections.map((section) => [section.id, stateOfFact(draft, section.id as DatasetFactKey) !== "not_recorded"]));

  const line = (key: "version" | "terms", label: string, max: number, placeholder: string) => (
    <FieldInput phone={phone} aria-label={label} maxLength={max} value={draft[key]} placeholder={placeholder} onChange={(event) => set((was) => ({ ...withoutState(was, key), [key]: event.target.value }))} />
  );
  const area = (key: "preparation" | "gaps", label: string, max: number) => (
    <FieldArea phone={phone} rows={4} titled={false} aria-label={label} maxLength={max} value={draft[key]} onChange={(event) => set((was) => ({ ...withoutState(was, key), [key]: event.target.value }))} />
  );

  return (
    <ModalForm
      phone={phone}
      onSubmit={submit}
      missing={adding && !ready ? DATASET_DIALOG_COPY.needs : null}
      addLabel={adding ? MODAL_COPY.add : MODAL_COPY.done}
      status={adding ? (ready ? "" : DATASET_DIALOG_COPY.needs) : savedAt !== null && now - savedAt < 60_000 ? DATASET_DIALOG_COPY.saved : DATASET_DIALOG_COPY.savedLater}
      alert={problem}
      confirm={confirm ? { question: DATASET_DIALOG_COPY.discard, yes: DATASET_DIALOG_COPY.discardYes, keep: DATASET_DIALOG_COPY.keepGoing, onYes: confirm.onYes, onKeep: confirm.onKeep } : null}
    >
      <DatasetGroup title={DATASET_DIALOG_COPY.groupDataset} testId="dataset-group-dataset">
        <Stack main>
          <FieldLabelLine label={DATASET_DIALOG_COPY.name} htmlFor={`${uid}-name`} aside={nameFromFile(draft) ? DATASET_DIALOG_COPY.nameFromFile : null} />
          <FieldInput
            phone={phone}
            id={`${uid}-name`}
            value={draft.name}
            maxLength={TITLE_MAX}
            placeholder={adding ? DATASET_DIALOG_COPY.namePlaceholder : undefined}
            onChange={(event) => {
              setProblem(null);
              set((was) => withSuggestedName({ ...was, name: event.target.value, nameTyped: event.target.value !== "" }));
            }}
          />
        </Stack>
        <Stack>
          <FieldLabelLine label={adding ? DATASET_DIALOG_COPY.where : DATASET_DIALOG_COPY.source} />
          {adding ? (
            <SourceCards<DatasetSourceKind> label={DATASET_DIALOG_COPY.where} items={wayItems} value={kind} onChange={setSourceKind} />
          ) : (
            <SegmentedField<DatasetSourceKind>
              label={DATASET_DIALOG_COPY.source}
              items={SOURCE_KINDS.map((value) => ({ value, label: DATASET_DIALOG_COPY.ways[value].short }))}
              value={kind}
              onChange={setSourceKind}
              phone={phone}
              testId="source-kinds"
            />
          )}
          {kindDetail}
        </Stack>
      </DatasetGroup>

      <DatasetGroup title={DATASET_DIALOG_COPY.groupUse} testId="dataset-group-use">
        <Stack>
          <FieldLabelLine label={DATASET_DIALOG_COPY.whatAndUse} htmlFor={`${uid}-description`} />
          <FieldArea phone={phone} id={`${uid}-description`} rows={4} titled={false} maxLength={DATASET_DESCRIPTION_MAX} value={draft.description} onChange={(event) => set((was) => ({ ...was, description: event.target.value }))} />
        </Stack>
        <Stack>
          <FieldLabelLine label={DATASET_DIALOG_COPY.role} />
          <SegmentedField<DatasetUse>
            label={DATASET_DIALOG_COPY.role}
            items={roles.map((value) => ({ value, label: DATASET_USE_LABEL[value] }))}
            value={draft.use}
            /* A second press on the chosen role takes it off. */
            onChange={(value) => set((was) => withUse(was, was.use === value ? null : value))}
            phone={phone}
            testId="dataset-roles"
          />
        </Stack>
      </DatasetGroup>

      <DatasetGroup title={DATASET_DIALOG_COPY.groupStructure} testId="dataset-group-structure">
        {kind === null && summary === "" && sample.length === 0 ? (
          <Plain testId="structure-empty">{DATASET_DIALOG_COPY.noSource}</Plain>
        ) : (
          <>
            {summary ? <StructureLine tag={read.length > 0 ? <ReadTag>{DATASET_DIALOG_COPY.readFromFile}</ReadTag> : undefined}>{summary}</StructureLine> : null}
            {draft.columns.length > 0 ? <FieldRows names={draft.columns} types={draft.columnTypes} /> : null}
            {sample.length > 0 ? <SampleTable headers={draft.columns} rows={sample} /> : null}
            {sample.length > 0 ? (
              <PublishSwitch checked={draft.samplePublic} onChange={(on) => set((was) => ({ ...was, samplePublic: on }))} label={DATASET_DIALOG_COPY.publish(sample.length, draft.samplePublic)} />
            ) : null}
            {kind === "file" && summary !== "" ? (
              <TextLink phone={phone} onClick={() => setStructureOpen((was) => !was)}>
                {structureOpen ? DATASET_DIALOG_COPY.doneStructure : DATASET_DIALOG_COPY.editStructure}
              </TextLink>
            ) : null}
            {manual ? (
              <Stack testId="structure-fields">
                <FieldLabelLine label={DATASET_DIALOG_COPY.format} htmlFor={`${uid}-format`} aside={read.includes("format") ? DATASET_DIALOG_COPY.readFromFile : null} />
                <FieldInput
                  phone={phone}
                  id={`${uid}-format`}
                  width={NARROW.version}
                  maxLength={DATASET_FORMAT_MAX}
                  value={draft.format}
                  placeholder={DATASET_DIALOG_COPY.formatPlaceholder}
                  onChange={(event) => set((was) => ({ ...was, format: event.target.value, readFromFile: was.readFromFile.filter((key) => key !== "format") }))}
                />
                <FieldLabelLine label={DATASET_DIALOG_COPY.records} htmlFor={`${uid}-records`} aside={read.includes("record_count") ? DATASET_DIALOG_COPY.readFromFile : null} />
                <Inline>
                  <FieldInput
                    phone={phone}
                    mono
                    id={`${uid}-records`}
                    width={NARROW.value}
                    inputMode="numeric"
                    maxLength={12}
                    value={draft.records}
                    onChange={(event) => set((was) => ({ ...was, records: digitsOf(event.target.value), readFromFile: was.readFromFile.filter((key) => key !== "record_count") }))}
                  />
                  <LabelText>{DATASET_DIALOG_COPY.recordsUnit}</LabelText>
                </Inline>
                <FieldLabelLine label={DATASET_DIALOG_COPY.columns} htmlFor={`${uid}-columns`} aside={read.includes("columns") ? DATASET_DIALOG_COPY.readFromFile : DATASET_DIALOG_COPY.columnsLine} />
                <FieldArea
                  phone={phone}
                  id={`${uid}-columns`}
                  rows={4}
                  mono
                  titled={false}
                  value={columnsText}
                  onChange={(event) => {
                    setColumnsText(event.target.value);
                    set((was) => withColumns(was, event.target.value));
                  }}
                />
                {draft.columns.length >= DATASET_COLUMNS_MAX ? <Note>{`${DATASET_COLUMNS_MAX} fields at most`}</Note> : null}
                <FieldLabelLine label={DATASET_DIALOG_COPY.sample} htmlFor={`${uid}-sample`} aside={DATASET_DIALOG_COPY.sampleLine} />
                <FieldArea
                  phone={phone}
                  id={`${uid}-sample`}
                  rows={4}
                  mono
                  titled={false}
                  value={sampleText}
                  onChange={(event) => {
                    setSampleText(event.target.value);
                    set((was) => ({ ...was, sample: linesOf(event.target.value).slice(0, DATASET_SAMPLE_MAX) }));
                  }}
                />
                <Note>{DATASET_DIALOG_COPY.sampleHint}</Note>
              </Stack>
            ) : null}
          </>
        )}
      </DatasetGroup>

      <DatasetGroup title={DATASET_DIALOG_COPY.groupRebuild} testId="dataset-group-rebuild">
        <HideScope sections={rebuildSections} values={rebuildHeld} scopeKey={edit?.id}>
        <RebuildList>
          {factRow("version", DATASET_DIALOG_COPY.version, line("version", DATASET_DIALOG_COPY.version, DATASET_VERSION_MAX, DATASET_DIALOG_COPY.versionPlaceholder), true)}
          {factRow("preparation", DATASET_DIALOG_COPY.preparation, area("preparation", DATASET_DIALOG_COPY.preparation, DATASET_PREPARATION_MAX))}
          {factRow(
            "access",
            DATASET_DIALOG_COPY.access,
            <>
              <SegmentedField<DatasetAccess>
                label={DATASET_DIALOG_COPY.access}
                items={(["public", "on_request", "restricted"] as const).map((value) => ({ value, label: DATASET_DIALOG_COPY.accesses[value] }))}
                value={draft.access === "not_shared" ? null : draft.access}
                onChange={(value) => set((was) => ({ ...withoutState(was, "access"), access: value }))}
                phone={phone}
                testId="access-choices"
              />
              {draft.access === "restricted" || draft.access === "not_shared" ? (
                <FieldInput
                  phone={phone}
                  aria-label={DATASET_DIALOG_COPY.accessNote}
                  maxLength={DATASET_ACCESS_NOTE_MAX}
                  value={draft.accessNote}
                  placeholder={DATASET_DIALOG_COPY.accessNotePlaceholder}
                  onChange={(event) => set((was) => ({ ...was, accessNote: event.target.value }))}
                />
              ) : null}
            </>,
          )}
          {factRow("terms", DATASET_DIALOG_COPY.terms, line("terms", DATASET_DIALOG_COPY.terms, DATASET_TERMS_MAX, DATASET_DIALOG_COPY.termsPlaceholder))}
          {factRow("gaps", DATASET_DIALOG_COPY.gaps, area("gaps", DATASET_DIALOG_COPY.gaps, DATASET_GAPS_MAX))}
          {retrieval
            ? factRow(
                "chunking",
                DATASET_DIALOG_COPY.chunking,
                <Stack>
                  <FieldInput phone={phone} aria-label={DATASET_DIALOG_COPY.strategy} maxLength={DATASET_CHUNK_STRATEGY_MAX} value={draft.strategy} placeholder={DATASET_DIALOG_COPY.strategyPlaceholder} onChange={(event) => set((was) => ({ ...withoutState(was, "chunking"), strategy: event.target.value }))} />
                  <Inline>
                    <FieldInput phone={phone} mono aria-label={DATASET_DIALOG_COPY.size} width={NARROW.date} inputMode="numeric" maxLength={7} value={draft.size} onChange={(event) => set((was) => ({ ...withoutState(was, "chunking"), size: digitsOf(event.target.value) }))} />
                    <LabelText>{`${DATASET_DIALOG_COPY.size} · ${DATASET_DIALOG_COPY.chunkUnit}`}</LabelText>
                  </Inline>
                  <Inline>
                    <FieldInput phone={phone} mono aria-label={DATASET_DIALOG_COPY.overlap} width={NARROW.date} inputMode="numeric" maxLength={7} value={draft.overlap} onChange={(event) => set((was) => ({ ...withoutState(was, "chunking"), overlap: digitsOf(event.target.value) }))} />
                    <LabelText>{`${DATASET_DIALOG_COPY.overlap} · ${DATASET_DIALOG_COPY.chunkUnit}`}</LabelText>
                  </Inline>
                  <FieldInput phone={phone} aria-label={DATASET_DIALOG_COPY.embedding} maxLength={DATASET_EMBEDDING_MAX} value={draft.embedding} placeholder={DATASET_DIALOG_COPY.embeddingPlaceholder} onChange={(event) => set((was) => ({ ...withoutState(was, "chunking"), embedding: event.target.value }))} />
                </Stack>,
              )
            : null}
          <HideButton inset={0} />
          <HiddenRow inset={0} />
        </RebuildList>
        </HideScope>
      </DatasetGroup>
      {edit?.after ? edit.after() : null}
    </ModalForm>
  );
}

export function AddDatasetDialog({ open, onOpenChange, onAdd, current, edit, stepLabel, placeLine, earlier }: AddDatasetDialogProps) {
  const phone = useIsPhone();
  const [confirming, setConfirming] = useState(false);
  const dirty = useRef(false);
  const onDirty = useMemo(
    () => (value: boolean) => {
      dirty.current = value;
    },
    [],
  );
  /* Adding with anything typed asks before closing, as a progression does: in the footer, never a second window. Editing saves as you
     type, so closing it loses nothing. */
  const request = (next: boolean) => {
    if (!next && !edit && dirty.current) {
      setConfirming(true);
      return;
    }
    if (!next) setConfirming(false);
    onOpenChange(next);
  };
  const close = () => {
    setConfirming(false);
    dirty.current = false;
    onOpenChange(false);
  };
  const add = (input: AddDatasetInput) => {
    onAdd?.(input);
    close();
  };
  return (
    <ModalShell
      open={open}
      onOpenChange={request}
      title={edit ? edit.title : DATASET_DIALOG_COPY.title}
      eyebrow={edit ? edit.eyebrow : [DATASET_DIALOG_COPY.eyebrow, stepLabel].filter(Boolean).join(" · ")}
      place={edit ? edit.place : placeLine}
      nav={edit?.nav}
      width={MODAL_WIDTH.standard}
      testId={edit ? "edit-dataset-dialog" : "add-dataset-dialog"}
    >
      <Form
        phone={phone}
        current={current ?? null}
        edit={edit}
        earlier={earlier}
        onAdd={add}
        onClose={close}
        onDirty={onDirty}
        confirm={confirming ? { onYes: close, onKeep: () => setConfirming(false) } : null}
      />
    </ModalShell>
  );
}

export default AddDatasetDialog;

