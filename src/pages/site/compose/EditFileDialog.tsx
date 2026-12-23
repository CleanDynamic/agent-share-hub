/* TR-07 Part 5: Edit on a file a step came back with: its name, what it is, and, when it is a workflow, the platform it is for and what a
   reader does to use it. Rows the file gave can be changed, taken off and added to; a row the builder adds or changes is said to be
   theirs. A platform the reader does not know is typed here, and its rows by hand. */

import { useId, useState } from "react";

import { Checkbox } from "@/components/brand/Checkbox";
import { useIsPhone } from "@/components/shell/useMinWidth";
import { MADE_FILE_NAME_MAX, type SessionGroup, type Step } from "@/lib/build/graph";
import type { BuiltPiece } from "@/lib/build/placement";
import { windowEyebrowOf, windowPlaceLineOf } from "@/lib/build/windowPlace";
import { PLATFORM_MAX, TO_USE_ACTIONS, TO_USE_MAX, TO_USE_NOTE_MAX, TO_USE_WHAT_MAX, WORKFLOW_COPY, fileRefusal, type FileInput, type ToUseAction } from "@/lib/build/workflowFacts";
import { scanForSecrets } from "@/lib/secrets/scan";
import { r } from "@/lib/theme/radius";
import { size, space } from "@/lib/theme/space";
import { t } from "@/lib/theme/tokens";

import { KeepOriginalField, keepsOriginal } from "./KeepOriginalField";
import { MODAL_COPY, ModalForm, ModalShell } from "./ModalFrame";
import { Block, BlockHead, FieldArea, FieldInput, Hint, IconSquare, Inline, MODAL_WIDTH, MainInput, RecipeButton } from "./modalRecipes";
import { TICK_LABEL } from "./PastedPartField";
import { PickMenu } from "./PickMenu";

export const FILE_DIALOG_COPY = {
  name: "Name",
  description: "Description",
  tick: "This file is a workflow",
  platform: "Platform",
  platformHint: "Where it is imported, such as Make or Zapier.",
  toUse: "To use it",
  toUseHint: "What someone connects, replaces or supplies before it works for them. A row you add or change is shown as yours.",
  none: "No rows yet.",
  action: (n: number) => `Action of row ${n}`,
  what: (n: number) => `What row ${n} is about`,
  whatEmpty: "What, such as Notion or Database ID",
  node: (n: number) => `Node of row ${n}`,
  anyNode: "No one node",
  note: (n: number) => `Note of row ${n}`,
  noteEmpty: "Note, if it helps",
  remove: (n: number) => `Take row ${n} off`,
  add: "Add a row",
  scanFound: (kinds: readonly string[]) => `This looks like ${kinds.join(" and ")}. It is taken out when you save.`,
} as const;

interface Row {
  id: number;
  action: ToUseAction;
  what: string;
  where: string;
  note: string;
}

const NO_NODE = "";

function Form({ step, onSave, onCancel, phone }: { step: Step; onSave: (input: FileInput) => void; onCancel: () => void; phone: boolean }) {
  const flow = step.workflow ?? null;
  const [title, setTitle] = useState(step.fileFacts?.name ?? "");
  const [description, setDescription] = useState(step.text);
  const [isWorkflow, setIsWorkflow] = useState(Boolean(flow));
  const [platform, setPlatform] = useState(flow?.platform ?? "");
  const [rows, setRows] = useState<Row[]>((flow?.toUse ?? []).map((row, id) => ({ id, action: row.action, what: row.what, where: row.where ?? NO_NODE, note: row.storedNote ?? "" })));
  const [keep, setKeep] = useState(keepsOriginal(step.source));
  const uid = useId();
  /** Read from the file: it stays the workflow it is, for the platform it is for. */
  const read = Boolean(flow && flow.nodes.length > 0);
  const change = (id: number, patch: Partial<Row>) => setRows((list) => list.map((row) => (row.id === id ? { ...row, ...patch } : row)));

  const input: FileInput = {
    title,
    description: description.trim() || null,
    workflow: isWorkflow ? { platform, toUse: rows.filter((row) => row.what.trim() || row.note.trim()).map(({ action, what, where, note }) => ({ action, what, ...(where ? { where } : null), ...(note.trim() ? { note } : null) })) } : null,
    ...(step.source ? { keepOriginal: keep } : null),
  };
  const saysOther = title.trim() !== (step.fileFacts?.name ?? "") || description.trim() !== step.text.trim();
  const missing = !title.trim() ? FILE_DIALOG_COPY.name : isWorkflow && !platform.trim() ? FILE_DIALOG_COPY.platform : null;
  const refused = missing ? null : fileRefusal(input);
  const found = scanForSecrets([description, ...rows.flatMap((row) => [row.what, row.note])].join("\n")).map((hit) => hit.kind);

  return (
    <ModalForm phone={phone} missing={missing} blocked={Boolean(refused)} alert={refused} onSubmit={() => onSave(input)} onCancel={onCancel} addLabel={MODAL_COPY.save}>
      <MainInput>
        <Block noRule>
          <BlockHead label={FILE_DIALOG_COPY.name} htmlFor={`${uid}-name`} />
          <FieldInput phone={phone} id={`${uid}-name`} aria-label={FILE_DIALOG_COPY.name} value={title} maxLength={MADE_FILE_NAME_MAX} autoComplete="off" onChange={(event) => setTitle(event.target.value)} />
          <BlockHead label={FILE_DIALOG_COPY.description} htmlFor={`${uid}-about`} />
          <FieldArea phone={phone} rows={3} titled={false} id={`${uid}-about`} aria-label={FILE_DIALOG_COPY.description} value={description} onChange={(event) => setDescription(event.target.value)} />
          {found.length > 0 ? <Hint testId="file-scan">{FILE_DIALOG_COPY.scanFound(found)}</Hint> : null}
          <KeepOriginalField source={step.source} changed={saysOther} value={keep} onChange={setKeep} phone={phone} />
        </Block>
      </MainInput>
      <Block>
        {read ? null : (
          <label style={{ ...TICK_LABEL, ...(phone ? { minHeight: 44 } : null) }}>
            <Checkbox checked={isWorkflow} onChange={(event) => setIsWorkflow(event.target.checked)} />
            {FILE_DIALOG_COPY.tick}
          </label>
        )}
        {isWorkflow ? (
          <>
            {read ? null : (
              <>
                <BlockHead label={FILE_DIALOG_COPY.platform} htmlFor={`${uid}-platform`} />
                <FieldInput phone={phone} id={`${uid}-platform`} aria-label={FILE_DIALOG_COPY.platform} value={platform} maxLength={PLATFORM_MAX} autoComplete="off" onChange={(event) => setPlatform(event.target.value)} />
                <Hint>{FILE_DIALOG_COPY.platformHint}</Hint>
              </>
            )}
            <BlockHead label={FILE_DIALOG_COPY.toUse} heading count={rows.length > 0 ? String(rows.length) : null} />
            <Hint>{rows.length > 0 ? FILE_DIALOG_COPY.toUseHint : FILE_DIALOG_COPY.none}</Hint>
            <ol data-testid="to-use-edit" style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: space[2] }}>
              {rows.map((row, at) => (
                <li key={row.id} style={{ display: "flex", flexDirection: "column", gap: space[2], border: `1px solid ${t.hairline}`, borderRadius: r.card, padding: space[2] }}>
                  <div style={{ display: "grid", gridTemplateColumns: `minmax(0, 1fr) ${phone ? size.touch : size.control}px`, gap: space[2] }}>
                    <PickMenu<ToUseAction> label={FILE_DIALOG_COPY.action(at + 1)} options={TO_USE_ACTIONS.map((action) => ({ value: action, label: WORKFLOW_COPY.actions[action] }))} value={row.action} onChange={(action) => change(row.id, { action })} phone={phone} field />
                    <IconSquare glyph="x" phone={phone} label={FILE_DIALOG_COPY.remove(at + 1)} onClick={() => setRows((list) => list.filter((one) => one.id !== row.id))} />
                  </div>
                  <FieldInput phone={phone} aria-label={FILE_DIALOG_COPY.what(at + 1)} placeholder={FILE_DIALOG_COPY.whatEmpty} value={row.what} maxLength={TO_USE_WHAT_MAX} autoComplete="off" onChange={(event) => change(row.id, { what: event.target.value })} />
                  {flow && flow.nodes.length > 0 ? (
                    <PickMenu label={FILE_DIALOG_COPY.node(at + 1)} options={[{ value: NO_NODE, label: FILE_DIALOG_COPY.anyNode }, ...flow.nodes.map((node) => ({ value: node.key, label: `${node.at} · ${node.name}` }))]} value={row.where} onChange={(where) => change(row.id, { where })} phone={phone} field />
                  ) : null}
                  <FieldInput phone={phone} aria-label={FILE_DIALOG_COPY.note(at + 1)} placeholder={FILE_DIALOG_COPY.noteEmpty} value={row.note} maxLength={TO_USE_NOTE_MAX} autoComplete="off" onChange={(event) => change(row.id, { note: event.target.value })} />
                </li>
              ))}
            </ol>
            <Inline>
              <RecipeButton small phone={phone} disabled={rows.length >= TO_USE_MAX} onClick={() => setRows((list) => [...list, { id: Math.max(-1, ...list.map((one) => one.id)) + 1, action: "connect", what: "", where: NO_NODE, note: "" }])}>
                {FILE_DIALOG_COPY.add}
              </RecipeButton>
            </Inline>
          </>
        ) : null}
      </Block>
    </ModalForm>
  );
}

export function EditFileDialog({ id, pieces, groups, onSave, onClose }: { id: string | null; pieces: readonly BuiltPiece[]; groups: readonly SessionGroup[]; onSave: (id: string, input: FileInput) => void; onClose: () => void }) {
  const phone = useIsPhone();
  const step = id ? pieces.find((piece) => piece.step.id === id && piece.step.kind === "file")?.step : undefined;
  return (
    <ModalShell open={Boolean(step)} onOpenChange={(open) => !open && onClose()} title={step ? (step.title ?? step.defaultTitle) : ""} eyebrow={step ? windowEyebrowOf(step) : ""} place={step ? windowPlaceLineOf(step, groups) : undefined} width={MODAL_WIDTH.wide} testId="edit-file-dialog">
      {step ? <Form key={step.id} step={step} phone={phone} onCancel={onClose} onSave={(input) => { onSave(step.id, input); onClose(); }} /> : null}
    </ModalShell>
  );
}
