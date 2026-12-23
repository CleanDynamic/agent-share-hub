/* RT-03 Part 4, Decision 7: a model the registry doesn't list.

   `ModelPicker`'s typed row, "Another model", opens this: a progression window of one screen, "Add a model · Which model?",
   with Name, Kind (Hosted, Checkpoint, Fine-tune, LoRA), Built on (a `ModelPicker`), Ran in (a `ToolPicker`) and Link
   (optional). Back closes it; Add saves.

   A name with nothing else saves as a typed model always did: the name, through `onName`. With anything more, and a caller
   that can keep it (`onEntry`), it saves the whole entry where the name would go, and to the maker's account for reuse. Where
   the caller can keep only a name, only Name is asked. */

import { useId, useRef, useState } from "react";

import { useIsPhone } from "@/components/shell/useMinWidth";
import { saveCustomEntry } from "@/lib/build/customEntries";
import { CUSTOM_LINK_MAX, CUSTOM_MODEL_KINDS, CUSTOM_NAME_MAX, hasDetail, labelOf, type CustomEntry, type CustomModelKind } from "@/lib/build/customEntry";

import { LAYER } from "./layers";
import { FieldInput, Row, SegmentedField } from "./modalRecipes";
import { ModelPicker } from "./ModelPicker";
import { ProgressionWindow } from "./ProgressionWindow";
import { ROUTE } from "./tileRecipes";
import { ToolPicker } from "./ToolPicker";
import { PICKER_JOBS } from "./toolPickerModel";

export const ANOTHER_MODEL_COPY = {
  where: "Add a model",
  title: "Which model?",
  name: "Name",
  kind: "Kind",
  kinds: { hosted: "Hosted", checkpoint: "Checkpoint", fine_tune: "Fine-tune", lora: "LoRA" } satisfies Record<CustomModelKind, string>,
  builtOn: "Built on",
  builtOnPlaceholder: "Select a model",
  ranIn: "Ran in",
  ranInPlaceholder: "Select a tool",
  link: "Link",
  linkPlaceholder: "Optional: where others can get it",
  add: "Add",
} as const;

const KIND_ITEMS = CUSTOM_MODEL_KINDS.map((value) => ({ value, label: ANOTHER_MODEL_COPY.kinds[value] }));

export interface AnotherModelDialogProps {
  /** The name the maker typed in the picker's search, if any. */
  start?: string;
  /** The entry already saved, when the field holds one: the window opens on it. */
  startEntry?: CustomEntry;
  /** The longest name the caller keeps. */
  max: number;
  /** A name alone: saved as typed. */
  onName: (name: string) => void;
  /** The whole entry, when there is more than a name. Absent: the caller keeps only a name, and only Name is asked. */
  onEntry?: (entry: CustomEntry) => void;
  onClose: () => void;
}

interface Held {
  name: string;
  kind: CustomModelKind | null;
  builtOn: string | null;
  ranIn: string | null;
  link: string;
}

export function AnotherModelDialog({ start = "", startEntry, max, onName, onEntry, onClose }: AnotherModelDialogProps) {
  const phone = useIsPhone();
  const uid = useId();
  const full = Boolean(onEntry);
  const [name, setName] = useState(start.slice(0, full ? CUSTOM_NAME_MAX : max));
  const [kind, setKind] = useState<CustomModelKind | null>(startEntry?.model_kind ?? null);
  const [builtOn, setBuiltOn] = useState<string | null>(labelOf(startEntry?.built_on));
  const [ranIn, setRanIn] = useState<string | null>(labelOf(startEntry?.ran_in));
  const [link, setLink] = useState(startEntry?.link ?? "");
  const opened = useRef(JSON.stringify({ name, kind, builtOn, ranIn, link }));

  const entry = (): CustomEntry => ({
    custom: true,
    kind: "model",
    name: name.trim(),
    ...(kind ? { model_kind: kind } : null),
    ...(builtOn ? { built_on: builtOn } : null),
    ...(ranIn ? { ran_in: ranIn } : null),
    ...(link.trim() ? { link: link.trim() } : null),
  });
  const save = () => {
    const made = entry();
    if (!made.name) return;
    if (onEntry && hasDetail(made)) {
      onEntry(made);
      void saveCustomEntry(made);
    } else onName(made.name.slice(0, max));
    onClose();
  };

  const snapshot = (): Held => ({ name, kind, builtOn, ranIn, link });
  const restore = (held: Held) => {
    setName(held.name);
    setKind(held.kind);
    setBuiltOn(held.builtOn);
    setRanIn(held.ranIn);
    setLink(held.link);
  };

  return (
    <ProgressionWindow<null, Held>
      where={ANOTHER_MODEL_COPY.where}
      questions={[
        {
          id: "model",
          title: ANOTHER_MODEL_COPY.title,
          required: true,
          answer: name.trim() || null,
          uncounted: true,
          back: onClose,
          primary: { label: ANOTHER_MODEL_COPY.add, onClick: save, disabled: !name.trim() },
          render: () => (
            <div data-testid="another-model">
              <Row id={`${uid}-name`} label={ANOTHER_MODEL_COPY.name} phone={phone} noRule column={ROUTE.labelColumn}>
                <FieldInput id={`${uid}-name`} phone={phone} value={name} maxLength={full ? CUSTOM_NAME_MAX : max} autoComplete="off" onChange={(event) => setName(event.target.value)} />
              </Row>
              {full ? (
                <>
                  <Row id={`${uid}-kind`} label={ANOTHER_MODEL_COPY.kind} group phone={phone} noRule column={ROUTE.labelColumn}>
                    <SegmentedField<CustomModelKind> label={ANOTHER_MODEL_COPY.kind} phone={phone} items={KIND_ITEMS} value={kind} onChange={(next) => setKind((now) => (now === next ? null : next))} />
                  </Row>
                  <Row id={`${uid}-built`} label={ANOTHER_MODEL_COPY.builtOn} group phone={phone} noRule column={ROUTE.labelColumn}>
                    <ModelPicker tool={null} everyKind={{ ranIn }} value={builtOn} onChange={setBuiltOn} phone={phone} name={ANOTHER_MODEL_COPY.builtOn} placeholder={ANOTHER_MODEL_COPY.builtOnPlaceholder} field />
                  </Row>
                  <Row id={`${uid}-ran`} label={ANOTHER_MODEL_COPY.ranIn} group phone={phone} noRule column={ROUTE.labelColumn}>
                    <ToolPicker label={ANOTHER_MODEL_COPY.ranIn} value={ranIn} onChange={setRanIn} onEntry={(picked) => setRanIn(picked.name)} inBuild={[]} phone={phone} jobs={PICKER_JOBS.runsIn} placeholder={ANOTHER_MODEL_COPY.ranInPlaceholder} field />
                  </Row>
                  <Row id={`${uid}-link`} label={ANOTHER_MODEL_COPY.link} phone={phone} noRule column={ROUTE.labelColumn}>
                    <FieldInput id={`${uid}-link`} phone={phone} value={link} maxLength={CUSTOM_LINK_MAX} placeholder={ANOTHER_MODEL_COPY.linkPlaceholder} onChange={(event) => setLink(event.target.value)} />
                  </Row>
                </>
              ) : null}
            </div>
          ),
        },
      ]}
      answers={null}
      held={false}
      snapshot={snapshot}
      restore={restore}
      isDirty={() => JSON.stringify({ name, kind, builtOn, ranIn, link }) !== opened.current}
      onSave={save}
      onClose={onClose}
      testId="another-model-dialog"
      layer={LAYER.confirm}
    />
  );
}

export default AnotherModelDialog;
