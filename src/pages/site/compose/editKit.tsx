/* CA-18 P2: the blocks a tile's window has in edit mode that its Add dialog never had: what it uses, what it makes, where its
   work goes, and the runtime side of it.

   Built from `modalRecipes` like the dialogs: no colour, size or radius of its own (`lookRules.test.ts` holds it to that). Each
   block calls the handlers Details used for the same thing (`onAddUse`, `onRemoveUse`, `onAddMade`, `onRemoveMade`, `onFields`,
   `onRuntime`...); the window gives it the handlers queued in a `WriteBuffer`, so nothing is written until Save. */

import { useRef, useState } from "react";

import { InputsSection, OutputsSection } from "@/components/build/EdgeSections";
import { MADE_FILE_NAME_MAX, TITLE_MAX, type AgentModel, type RuntimePatch } from "@/lib/build/graph";
import { EDGES_COPY, type EdgeRow } from "@/lib/build/stepEdges";

import type { DetailsHandlers, DetailsView } from "./DetailsPanel";
import type { GoesRow, InputOption, MakesRow, UseRow } from "./detailsModel";
import { Block, BlockHead, FieldInput, FileButton, FileLine, Hint, Inline, LabelText, PANEL_LIST, PickerFieldButton, RecipeButton, Row, SegmentedField, Tag, TagList, TextLink } from "./modalRecipes";
import { modelLabel } from "@/lib/models/registry";
import { harnessTool, modelMenu } from "@/lib/tools/modelRules";
import type { ModelLink } from "@/lib/tools/routeModels";

import { rowFromView, useStepEdges } from "./editEdges";
import { InputPicker } from "./InputPicker";
import { ModelPicker } from "./ModelPicker";
import { ModelRunFields } from "./ModelRunFields";
import { PairNote } from "./PairNote";
import { PickMenu } from "./PickMenu";
import { RunsWhenField } from "./RunsWhenField";
import { RuntimeFields } from "./RuntimeFields";
import { withRuntimePatch } from "./runtimeView";

export const EDIT_COPY = {
  uses: EDGES_COPY.inputs,
  addInput: EDGES_COPY.addInput,
  /** F6: shown beside "Add input" while there is nothing it could take. */
  noInputs: "No other steps yet.",
  attach: "File from computer",
  makes: EDGES_COPY.outputs,
  nameFile: "Add file name",
  filePlaceholder: "brand-guide.md",
  taken: "Name already used by this step",
  goesInto: EDGES_COPY.outputs,
  runtime: "Runtime",
  count: (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`,
} as const;

/** Uses: the inputs it takes in, each with Remove, and a menu of what it may take (a file from the computer too). */
export function UsesBlock({ id, rows: initial, options: initialOptions, phone, handlers }: { id: string; rows: readonly UseRow[]; options: readonly InputOption[]; phone: boolean; handlers: Pick<DetailsHandlers, "onAddUse" | "onRemoveUse" | "onAttach"> }) {
  const [rows, setRows] = useState<UseRow[]>([...initial]);
  const [options, setOptions] = useState<InputOption[]>([...initialOptions]);
  /** An option taken, so removing it puts the same row back in the same place. */
  const removed = useRef(new Map<string, InputOption>());
  const keyOf = (row: UseRow) => `${row.use.kind}:${row.use.node_id}`;

  const remove = (row: UseRow) => {
    setRows((now) => now.filter((entry) => entry !== row));
    setOptions((now) => [...now, removed.current.get(keyOf(row)) ?? { key: keyOf(row), use: row.use, label: row.label, sub: row.sub, name: row.label, number: null, kindName: row.sub, session: null }]);
    handlers.onRemoveUse(id, row.use);
  };
  const add = (key: string) => {
    const option = options.find((entry) => entry.key === key);
    if (!option) return;
    removed.current.set(key, option);
    setOptions((now) => now.filter((entry) => entry.key !== key));
    setRows((now) => [...now, { use: option.use, label: option.label, sub: option.sub }]);
    handlers.onAddUse(id, option.use);
  };

  const edges = useStepEdges(id);
  const known = edges?.inputs ?? [];
  const shown: EdgeRow[] = [
    ...rows.map((row, at) => known.find((edge) => edge.id === row.use.node_id) ?? rowFromView(row.use.node_id, row.label, row.sub || row.use.kind, at, row.use)),
    // A tile sent with the prompt is an input too; it is taken out with its own tile, so it has no Remove here.
    ...known.filter((edge) => !edge.use && !rows.some((row) => row.use.node_id === edge.id)),
  ];
  const addMenu =
    options.length === 0 && !handlers.onAttach ? (
      <Hint>{EDIT_COPY.noInputs}</Hint>
    ) : (
      <InputPicker label={EDIT_COPY.addInput} options={options} phone={phone} onPick={add} attach={handlers.onAttach ? { label: EDIT_COPY.attach, onPick: () => handlers.onAttach?.(id) } : undefined} />
    );

  return (
    <Block label={EDIT_COPY.uses} testId="edit-uses">
      <InputsSection stepId={id} rows={shown} phone={phone} onRemove={(row) => row.use && remove(rows.find((entry) => entry.use.node_id === row.use?.node_id) ?? { use: row.use, label: row.name, sub: "" })} add={addMenu} />
    </Block>
  );
}

interface MadeRow {
  id: string;
  name: string;
  isNew: boolean;
}

/** Makes: the files it makes, each renamed in place and removed with Remove, and "Add file name". */
export function MakesBlock({ id, rows: initial, phone, handlers, empty }: { id: string; rows: readonly MakesRow[]; phone: boolean; /** Said under the head when nothing is made and nothing takes the result in. */ empty?: string; handlers: Pick<DetailsHandlers, "onAddMade" | "onRemoveMade" | "onFields"> }) {
  const [rows, setRows] = useState<MadeRow[]>(initial.map((row) => ({ ...row, isNew: false })));
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState("");
  const [taken, setTaken] = useState(false);
  const edges = useStepEdges(id, rows.filter((row) => !row.isNew).map((row) => ({ id: row.id, name: row.name })));
  if (!handlers.onAddMade) return null;

  const submit = () => {
    const name = draft.trim();
    if (!name) return;
    if (rows.some((row) => row.name.trim().toLowerCase() === name.toLowerCase())) {
      setTaken(true);
      return;
    }
    handlers.onAddMade?.(id, name);
    setRows((now) => [...now, { id: `new:${name}`, name, isNew: true }]);
    setAdding(false);
    setDraft("");
    setTaken(false);
  };
  const rename = (row: MadeRow, value: string) => {
    const next = value.trim();
    if (!next || next === row.name) return;
    setRows((now) => now.map((entry) => (entry.id === row.id ? { ...entry, name: next } : entry)));
    handlers.onFields(row.id, { title: next });
  };

  return (
    <Block label={EDIT_COPY.makes} testId="edit-makes">
      {edges && edges.outputs.length > 0 ? <OutputsSection stepId={id} rows={edges.outputs} phone={phone} /> : <BlockHead label={EDIT_COPY.makes} count={String(rows.length)} heading />}
      {empty ? <Hint testId="edit-goes-into-empty">{empty}</Hint> : null}
      <div style={PANEL_LIST}>
        {rows.map((row) =>
          row.isNew ? (
            <FileLine
              key={row.id}
              name={row.name}
              removeLabel={`Remove ${row.name}`}
              phone={phone}
              onRemove={() => {
                setRows((now) => now.filter((entry) => entry.id !== row.id));
                handlers.onRemoveMade?.(row.id);
              }}
            />
          ) : (
            <Inline key={row.id}>
              <FieldInput phone={phone} aria-label={`Name of ${row.name}`} defaultValue={row.name} maxLength={MADE_FILE_NAME_MAX} onBlur={(event) => rename(row, event.target.value)} />
              <TextLink
                phone={phone}
                aria-label={`Remove ${row.name}`}
                onClick={() => {
                  setRows((now) => now.filter((entry) => entry.id !== row.id));
                  handlers.onRemoveMade?.(row.id);
                }}
              >
                Remove
              </TextLink>
            </Inline>
          ),
        )}
      </div>
      {adding ? (
        <>
          <FieldInput
            phone={phone}
            autoFocus
            aria-label={EDIT_COPY.nameFile}
            placeholder={EDIT_COPY.filePlaceholder}
            value={draft}
            maxLength={MADE_FILE_NAME_MAX}
            onChange={(event) => {
              setDraft(event.target.value);
              setTaken(false);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                submit();
              }
            }}
          />
          <Inline>
            <RecipeButton small phone={phone} onClick={submit}>
              Add
            </RecipeButton>
            <TextLink phone={phone} onClick={() => setAdding(false)}>
              Cancel
            </TextLink>
          </Inline>
          {taken ? <Hint>{EDIT_COPY.taken}</Hint> : null}
        </>
      ) : (
        <TextLink phone={phone} onClick={() => setAdding(true)}>
          {EDIT_COPY.nameFile}
        </TextLink>
      )}
    </Block>
  );
}

/** Outputs, for a tile that makes no named files: where its result goes, read as its tile's bottom tabs read it. Never changed here. */
export function GoesBlock({ id, rows, label = EDIT_COPY.goesInto, empty }: { id?: string; rows: readonly GoesRow[]; label?: string; /** F36: said in the block's place when nothing uses it; absent, the block is left out. */ empty?: string }) {
  const edges = useStepEdges(id ?? "");
  if (edges && edges.outputs.length > 0 && id) {
    return (
      <Block label={label} testId="edit-goes-into">
        <OutputsSection stepId={id} rows={edges.outputs} phone={false} />
      </Block>
    );
  }
  if (rows.length === 0 && !empty) return null;
  return (
    <Block label={label} testId="edit-goes-into">
      <BlockHead label={label} count={String(rows.length)} heading />
      {rows.length === 0 ? (
        <Hint testId="edit-goes-into-empty">{empty}</Hint>
      ) : (
        <TagList label={label}>
          {rows.map((row) => (
            <Tag key={row.id}>{row.label}</Tag>
          ))}
        </TagList>
      )}
    </Block>
  );
}

/** The runtime side of a tile (helpers, where it is defined, trace link, install line, answer shape, costs) and "Runs when". */
export function RuntimeBlocks({ view, phone, handlers }: { view: DetailsView; phone: boolean; handlers: Pick<DetailsHandlers, "onRuntime" | "onReadHelpers" | "onRunsWhen"> }) {
  const id = view.kind === "session" ? view.key : view.id;
  // What was changed is laid over what the tile holds, so a second change builds on the first.
  const [runtime, setRuntime] = useState(view.runtime);
  if (!runtime) return null;
  const onRuntime = handlers.onRuntime
    ? (to: string, patch: RuntimePatch) => {
        setRuntime((now) => (now ? withRuntimePatch(now, patch) : now));
        handlers.onRuntime?.(to, patch);
      }
    : undefined;
  return (
    <>
      {onRuntime && view.kind !== "session" ? (
        <Block label={EDIT_COPY.runtime} testId="edit-runtime">
          <RuntimeFields key={`${id}:runtime`} id={id} runtime={runtime} phone={phone} onRuntime={onRuntime} onReadHelpers={handlers.onReadHelpers} />
        </Block>
      ) : null}
      {runtime.runsWhen && handlers.onRunsWhen && view.kind !== "prompt" ? (
        <Block label="Only when" testId="edit-runs-when">
          <RunsWhenField key={`${id}:when:${runtime.runsWhen.currentLabel ?? ""}`} view={runtime.runsWhen} phone={phone} onChange={(next) => handlers.onRunsWhen?.(id, next)} />
        </Block>
      ) : null}
    </>
  );
}

/* ── a title, what an agent holds, and a result's pictures ── */

export const EDIT_BLOCK_COPY = {
  title: "Title",
  inside: "Inside",
  pictures: "Images and videos",
  useAsCover: "Use as cover",
  addPicture: "Add a picture",
  trainedOn: "Trained on",
  trainedOnLine: "Ratings or examples",
  addFile: "Add the file",
  replaceFile: "Replace the file",
  removeFile: "Remove the file",
  summary: "Summary",
  whereRan: "Where it ran",
  web: "Web",
  local: "Local",
  toolsUsed: "Tools it used",
} as const;

/** A tile's own title, renamed through `onRename`: a blank title puts the default back. */
export function TitleRow({ id, title, defaultTitle, phone, handlers }: { id: string; title: string | null; defaultTitle: string; phone: boolean; handlers: Pick<DetailsHandlers, "onRename"> }) {
  return (
    <Row id={`${id}-title`} label={EDIT_BLOCK_COPY.title} phone={phone} noRule>
      <FieldInput phone={phone} id={`${id}-title`} defaultValue={title ?? ""} maxLength={TITLE_MAX} placeholder={defaultTitle} onBlur={(event) => event.target.value.trim() !== (title ?? "") && handlers.onRename(id, event.target.value)} />
    </Row>
  );
}

/** What an agent or a team holds, each with Remove (`onRemoveInside`). */
export function InsideBlock({ label, rows: initial, phone, handlers }: { label: string; rows: readonly { id: string; label: string }[]; phone: boolean; handlers: Pick<DetailsHandlers, "onRemoveInside"> }) {
  const [rows, setRows] = useState([...initial]);
  if (rows.length === 0) return null;
  return (
    <Block label={EDIT_BLOCK_COPY.inside} testId="edit-inside">
      <BlockHead label={EDIT_BLOCK_COPY.inside} count={label} />
      <div style={PANEL_LIST}>
        {rows.map((row) => (
          <FileLine
            key={row.id}
            name={row.label}
            removeLabel={`Remove ${row.label}`}
            phone={phone}
            onRemove={() => {
              setRows((now) => now.filter((entry) => entry.id !== row.id));
              handlers.onRemoveInside(row.id);
            }}
          />
        ))}
      </div>
    </Block>
  );
}

/** A result's summary: one field (`onFields(id, { summary })`). */
export function SummaryRow({ id, value, phone, handlers }: { id: string; value: string; phone: boolean; handlers: Pick<DetailsHandlers, "onFields"> }) {
  return (
    <Row id={`${id}-summary`} label={EDIT_BLOCK_COPY.summary} phone={phone} noRule>
      <FieldInput phone={phone} id={`${id}-summary`} defaultValue={value} maxLength={200} onBlur={(event) => event.target.value.trim() !== value && handlers.onFields(id, { summary: event.target.value })} />
    </Row>
  );
}

/** A result's pictures: each "Use as cover", and Add a picture (`onAddPicture`, `onUseAsCover`). */
export function PicturesBlock({ id, pictures, phone, handlers }: { id: string; pictures: readonly { id: string; name: string }[]; phone: boolean; handlers: Pick<DetailsHandlers, "onAddPicture" | "onUseAsCover"> }) {
  const [added, setAdded] = useState<string[]>([]);
  return (
    <Block label={EDIT_BLOCK_COPY.pictures} testId="edit-pictures">
      <BlockHead label={EDIT_BLOCK_COPY.pictures} count={EDIT_COPY.count(pictures.length + added.length, "file", "files")} />
      <div style={PANEL_LIST}>
        {pictures.map((picture) => (
          <Inline key={picture.id}>
            <LabelText>{picture.name}</LabelText>
            <TextLink phone={phone} aria-label={`${EDIT_BLOCK_COPY.useAsCover}: ${picture.name}`} onClick={() => handlers.onUseAsCover(picture.id)}>
              {EDIT_BLOCK_COPY.useAsCover}
            </TextLink>
          </Inline>
        ))}
        {added.map((name) => (
          <Hint key={name}>{`${name} will be added`}</Hint>
        ))}
      </div>
      <Inline>
        <FileButton
          phone={phone}
          accept="image/*"
          testId="edit-picture"
          inputLabel={EDIT_BLOCK_COPY.addPicture}
          onFiles={(list) => {
            const file = list?.[0];
            if (!file) return;
            handlers.onAddPicture(id, file);
            setAdded((now) => [...now, file.name]);
          }}
        >
          {EDIT_BLOCK_COPY.addPicture}
        </FileButton>
      </Inline>
    </Block>
  );
}

/** A trained model's file: what it was trained on, with Add or Replace the file (`onTrainedOn`) and Remove (`onRemoveInside`). */
export function TrainedBlock({ id, trainedOn, phone, handlers }: { id: string; trainedOn: { id: string; name: string; rows: number | null } | null; phone: boolean; handlers: Pick<DetailsHandlers, "onTrainedOn" | "onRemoveInside"> }) {
  const [file, setFile] = useState<string | null>(null);
  const [removed, setRemoved] = useState(false);
  const held = removed ? null : trainedOn;
  return (
    <Block label={EDIT_BLOCK_COPY.trainedOn} testId="edit-trained-on">
      <BlockHead label={EDIT_BLOCK_COPY.trainedOn} />
      {file ? (
        <Hint>{`${file} will be added`}</Hint>
      ) : held ? (
        <FileLine
          name={`${held.name}${held.rows ? ` · ${held.rows.toLocaleString("en-GB")} rows` : ""}`}
          removeLabel={EDIT_BLOCK_COPY.removeFile}
          phone={phone}
          onRemove={() => {
            setRemoved(true);
            handlers.onRemoveInside(held.id);
          }}
        />
      ) : (
        <Hint>{EDIT_BLOCK_COPY.trainedOnLine}</Hint>
      )}
      {handlers.onTrainedOn ? (
        <Inline>
          <FileButton
            phone={phone}
            testId="edit-trained-on-file"
            inputLabel={held ? EDIT_BLOCK_COPY.replaceFile : EDIT_BLOCK_COPY.addFile}
            onFiles={(list) => {
              const picked = list?.[0];
              if (!picked) return;
              handlers.onTrainedOn?.(id, picked);
              setFile(picked.name);
            }}
          >
            {held ? EDIT_BLOCK_COPY.replaceFile : EDIT_BLOCK_COPY.addFile}
          </FileButton>
        </Inline>
      ) : null}
    </Block>
  );
}

/** Where an MCP server ran (`onToolConnection`). */
export function WhereRanBlock({ runsAt, onChange, phone }: { runsAt: "web" | "local" | null; onChange: (next: "web" | "local") => void; phone: boolean }) {
  return (
    <Block label={EDIT_BLOCK_COPY.whereRan} testId="edit-where-ran">
      <BlockHead label={EDIT_BLOCK_COPY.whereRan} />
      <SegmentedField<"web" | "local"> label={EDIT_BLOCK_COPY.whereRan} phone={phone} value={runsAt} onChange={onChange} items={[{ value: "web", label: EDIT_BLOCK_COPY.web }, { value: "local", label: EDIT_BLOCK_COPY.local }]} />
    </Block>
  );
}

/** The tools it was seen calling, with how many times: read from what was saved, never typed. */
export function ToolsUsedBlock({ toolsUsed }: { toolsUsed: readonly { name: string; count: number }[] }) {
  if (toolsUsed.length === 0) return null;
  return (
    <Block label={EDIT_BLOCK_COPY.toolsUsed} testId="edit-tools-used">
      <BlockHead label={EDIT_BLOCK_COPY.toolsUsed} count={EDIT_COPY.count(toolsUsed.length, "tool", "tools")} />
      <TagList label={EDIT_BLOCK_COPY.toolsUsed}>
        {toolsUsed.map((tool) => (
          <Tag key={tool.name}>{`${tool.name} ${tool.count}`}</Tag>
        ))}
      </TagList>
    </Block>
  );
}

/* ── a prompt's own sections: its model, how it was run, what it uses and what it makes ── */

export type PromptEditHandlers = Pick<DetailsHandlers, "onModel" | "onModelRun" | "onAddUse" | "onAttach" | "onRemoveUse" | "onAddMade" | "onRemoveMade" | "onFields">;

export const PROMPT_EDIT_COPY = {
  model: "Model",
  noSession: "No session to read the model from",
  /** F37: a prompt inside a session, with no model of its own, reads the session's. */
  fromSession: (model: string) => `From session: ${model}`,
  /** F36: Used by, when nothing uses the prompt yet. */
  notUsed: "Not used by any step yet",
} as const;

/** F37: the session a prompt sits in: its tool and model, read from the build's groups. Absent: the prompt has no session. */
export interface PromptSession {
  tool: string | null;
  model: string | null;
}

/**
 * What the prompt window adds for a prompt the maker can change (CA-18 P2): Model (a prompt typed here names its own; one in a
 * session reads the session's until it names one, F37), How it was run (a model on the maker's own computer, or with open
 * weights), Uses, Makes and Goes into. The window saves as it goes, so these call their handlers as they are used, as Details did.
 */
export function PromptEdits({ view, handlers, phone, session, hideModel = false, part = "all", route, roles }: { /** RT-07: the step's route and its models, for the model picker. */ route?: readonly ModelLink[]; roles?: readonly AgentModel[]; view: Extract<DetailsView, { kind: "prompt" }>; /** WD-04: the window puts Inputs first, then its content, Outputs, and the settings last; "all" is every part in the old order. */ part?: "all" | "inputs" | "outputs" | "settings"; handlers: PromptEditHandlers; phone: boolean; session?: PromptSession | null; /** SW-01 P2: the window draws the session's line (`SessionSettingsLine`) in place of Model. */ hideModel?: boolean }) {
  const [openModel, setOpenModel] = useState(0);
  const tool = view.tool ?? session?.tool ?? null;
  const fromSession = !view.model && session?.model ? session.model : null;
  const asksModel = modelMenu(harnessTool(tool)).state !== "hidden" && modelMenu(harnessTool(tool)).state !== "none";
  if (part === "inputs") return <UsesBlock id={view.id} rows={view.uses} options={view.options} phone={phone} handlers={handlers} />;
  if (part === "outputs")
    return (
      <>
        <MakesBlock id={view.id} rows={view.makes} phone={phone} handlers={handlers} empty={view.goesInto.length === 0 ? PROMPT_EDIT_COPY.notUsed : undefined} />
        {!handlers.onAddMade ? <GoesBlock id={view.id} rows={view.goesInto} empty={PROMPT_EDIT_COPY.notUsed} /> : null}
      </>
    );
  const all = part === "all";
  return (
    <>
      {/* F33: the label above the control, as every field in the window; F36: the one Model section. */}
      {hideModel ? null : (
      <Block label={PROMPT_EDIT_COPY.model}>
        <BlockHead label={PROMPT_EDIT_COPY.model} />
        <ModelPicker tool={tool} route={route} roles={roles} value={view.model} onChange={(model) => handlers.onModel(view.id, model)} phone={phone} name="Model" openSignal={openModel} anyWithoutTool field />
        {fromSession ? (
          <Hint testId="model-from-session">{PROMPT_EDIT_COPY.fromSession(modelLabel(fromSession))}</Hint>
        ) : !view.model && !session && asksModel ? (
          <Hint>{PROMPT_EDIT_COPY.noSession}</Hint>
        ) : null}
        <PairNote tool={tool} model={view.model} phone={phone} onChange={() => setOpenModel((n) => n + 1)} onRemove={() => handlers.onModel(view.id, null)} />
      </Block>
      )}
      {view.modelRun && handlers.onModelRun ? (
        <Block label="How the model was set up" testId="edit-model-run">
          <ModelRunFields id={view.id} run={view.modelRun.run} hosts={view.modelRun.hosts} phone={phone} onChange={(run) => handlers.onModelRun?.(view.id, run)} />
        </Block>
      ) : null}
      {all ? <UsesBlock id={view.id} rows={view.uses} options={view.options} phone={phone} handlers={handlers} /> : null}
      {all ? <MakesBlock id={view.id} rows={view.makes} phone={phone} handlers={handlers} /> : null}
      {all ? <GoesBlock id={view.id} rows={view.goesInto} empty={PROMPT_EDIT_COPY.notUsed} /> : null}
    </>
  );
}
