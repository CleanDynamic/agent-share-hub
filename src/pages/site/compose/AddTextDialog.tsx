/* TR-06 Parts 4 and 5: a text a step came back with, put in by hand or changed after. One screen: the words, whether they are a plan, the
   plan's items, the earlier plan it revises, and whether only a part was pasted. The words are text and are never drawn as anything else.

   A plan's items are the numbered and bulleted lines of the words. They follow the words until the builder changes one; from then they are
   the builder's list. A line that is taken off the items stays in the words. A state is typed or left empty, never guessed; a state a
   source recorded is shown and not changed here. TR-10 adds the menu entry that opens this for a new text. */

import { useId, useState } from "react";

import { Checkbox } from "@/components/brand/Checkbox";
import { useIsPhone } from "@/components/shell/useMinWidth";
import { CODE_MAX } from "@/lib/build/graph";
import { PLAN_ITEMS_MAX, PLAN_ITEM_MAX, PLAN_STATE_MAX, TEXT_COPY, TEXT_HEADING_MAX, approachOf, splitPlan, textRefusal, textWithout, type PlanItem, type TextFacts, type TextInput } from "@/lib/build/textFacts";
import type { ValueSourceFacts } from "@/lib/build/valueSource";
import { scanForSecrets } from "@/lib/secrets/scan";
import { r } from "@/lib/theme/radius";
import { size, space } from "@/lib/theme/space";
import { t } from "@/lib/theme/tokens";

import { MODAL_COPY, ModalForm, ModalShell, type EditMode } from "./ModalFrame";
import { Block, BlockHead, FieldArea, FieldInput, HINT, Hint, IconSquare, Inline, MODAL_WIDTH, MainInput, RecipeButton } from "./modalRecipes";
import { KeepOriginalField, keepsOriginal } from "./KeepOriginalField";
import { DetailRows } from "./OptionalRows";
import { OptionalField, summaryOf } from "./OptionalSection";
import { PastedPartField, TICK_LABEL } from "./PastedPartField";
import { PickMenu } from "./PickMenu";

export const TEXT_DIALOG_COPY = {
  title: "Add text",
  eyebrow: "Text",
  text: "Text",
  tick: "This is a plan",
  items: "Items",
  itemsHint: "One for each numbered or bulleted line.",
  noItems: "No numbered or bulleted lines yet. Paste a list, or add an item.",
  item: (n: number) => `Item ${n}`,
  state: (n: number) => `State of item ${n}`,
  stateEmpty: "State, if you know",
  stateHint: "Type where an item stood only if you know. It is shown as yours.",
  recorded: (state: string) => `${state}, as recorded`,
  remove: (n: number) => `Take item ${n} off the list`,
  add: "Add an item",
  revises: "It revises an earlier plan",
  none: "No earlier plan",
  heading: "Heading",
  scanFound: (kinds: readonly string[]) => `This looks like ${kinds.join(" and ")}. It is taken out when you save.`,
} as const;

/** An item as the screen holds it: the line it was split from, so taking it off the list puts that line back in the words. */
interface Row extends PlanItem {
  id: number;
  from: string | null;
}

export interface AddTextDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAdd?: (input: TextInput) => void;
  /** The plans before this place in the build, as the picker lists them. */
  plans: readonly { id: string; label: string }[];
  /** A text that is there. */
  current?: TextFacts | null;
  edit?: EditMode<TextInput>;
  /** TR-09: where the text that is there came from, when it was imported. */
  source?: ValueSourceFacts | null;
}

const rowsOf = (items: readonly string[]): Row[] => items.map((text, id) => ({ id, from: text, text, state: null }));

function Form({ onAdd, onCancel, plans, current, edit, source, phone }: Pick<AddTextDialogProps, "onAdd" | "plans" | "current" | "edit" | "source"> & { onCancel: () => void; phone: boolean }) {
  const [text, setText] = useState(current ? approachOf(current) : "");
  const [isPlan, setIsPlan] = useState(Boolean(current?.plan));
  /** Null while the items follow the words. */
  const [own, setOwn] = useState<Row[] | null>(current?.plan ? current.plan.items.map((item, id) => ({ ...item, id, from: null })) : null);
  const [revisionOf, setRevisionOf] = useState<string | null>(current?.plan?.revisionOf ?? null);
  const [heading, setHeading] = useState(current?.heading ?? "");
  const [part, setPart] = useState(current?.missing.cut ?? null);
  const [keep, setKeep] = useState(keepsOriginal(source));
  const uid = useId();

  const rows = own ?? rowsOf(splitPlan(text).items);
  const change = (next: (rows: Row[]) => Row[]) => setOwn(next(rows));
  /** A plan a source recorded keeps its states and stays a plan. */
  const recorded = Boolean(current?.plan?.statesFrom);
  const found = scanForSecrets([heading, text, ...rows.map((row) => row.text)].join("\n")).map((hit) => hit.kind);
  const input: TextInput = {
    heading: heading.trim() || null,
    text: isPlan ? textWithout(text, rows.flatMap((row) => (row.from === null ? [] : [row.from]))) : text.trim(),
    plan: isPlan ? { items: rows.filter((row) => row.text.trim()).map(({ text, state }) => ({ text, state })), revisionOf } : null,
    part,
    ...(source ? { keepOriginal: keep } : null),
  };
  const saysOther = Boolean(current) && [input.heading ?? "", input.text, ...(input.plan?.items ?? []).map((item) => item.text)].join("\n") !== [current?.heading ?? "", approachOf(current as TextFacts), ...(current?.plan?.items ?? []).map((item) => item.text)].join("\n");
  const empty = !input.text && !input.plan?.items.length;
  const refused = empty ? null : textRefusal(input, CODE_MAX);

  return (
    <ModalForm phone={phone} missing={empty ? TEXT_DIALOG_COPY.text : null} blocked={Boolean(refused)} alert={refused} onSubmit={() => (edit ? edit.onSave(input) : onAdd?.(input))} onCancel={onCancel} addLabel={edit ? MODAL_COPY.save : undefined}>
      <MainInput>
        <Block noRule>
          <BlockHead label={TEXT_DIALOG_COPY.text} htmlFor={`${uid}-text`} />
          <FieldArea phone={phone} rows={8} capped titled={false} id={`${uid}-text`} aria-label={TEXT_DIALOG_COPY.text} value={text} onChange={(event) => setText(event.target.value)} />
          {found.length > 0 ? <Hint testId="text-scan">{TEXT_DIALOG_COPY.scanFound(found)}</Hint> : null}
          <PastedPartField value={part} onChange={setPart} phone={phone} />
          <KeepOriginalField source={source} changed={saysOther} value={keep} onChange={setKeep} phone={phone} />
        </Block>
      </MainInput>
      <Block>
        {recorded ? null : (
          <label style={{ ...TICK_LABEL, ...(phone ? { minHeight: 44 } : null) }}>
            <Checkbox checked={isPlan} onChange={(event) => setIsPlan(event.target.checked)} />
            {TEXT_DIALOG_COPY.tick}
          </label>
        )}
        {isPlan ? (
          <>
            <BlockHead label={TEXT_DIALOG_COPY.items} heading count={rows.length > 0 ? TEXT_COPY.items(rows.length) : null} />
            <Hint>{rows.length > 0 ? TEXT_DIALOG_COPY.itemsHint : TEXT_DIALOG_COPY.noItems}</Hint>
            <ol data-testid="text-items" style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: space[2] }}>
              {rows.map((row, at) => (
                <li key={row.id} style={{ display: "grid", gridTemplateColumns: `minmax(0, 1fr) ${phone ? size.touch : size.control}px`, gap: space[2], alignItems: "start", border: `1px solid ${t.hairline}`, borderRadius: r.card, padding: space[2] }}>
                  <FieldInput phone={phone} aria-label={TEXT_DIALOG_COPY.item(at + 1)} value={row.text} maxLength={PLAN_ITEM_MAX} autoComplete="off" onChange={(event) => change((list) => list.map((one) => (one.id === row.id ? { ...one, text: event.target.value } : one)))} />
                  <IconSquare glyph="x" phone={phone} label={TEXT_DIALOG_COPY.remove(at + 1)} onClick={() => change((list) => list.filter((one) => one.id !== row.id))} />
                  {recorded ? (
                    row.state ? <span style={HINT}>{TEXT_DIALOG_COPY.recorded(row.state)}</span> : null
                  ) : (
                    <FieldInput phone={phone} aria-label={TEXT_DIALOG_COPY.state(at + 1)} placeholder={TEXT_DIALOG_COPY.stateEmpty} value={row.state ?? ""} maxLength={PLAN_STATE_MAX} autoComplete="off" onChange={(event) => change((list) => list.map((one) => (one.id === row.id ? { ...one, state: event.target.value || null } : one)))} />
                  )}
                </li>
              ))}
            </ol>
            <Inline>
              <RecipeButton small phone={phone} disabled={rows.length >= PLAN_ITEMS_MAX} onClick={() => change((list) => [...list, { id: Math.max(-1, ...list.map((one) => one.id)) + 1, from: null, text: "", state: null }])}>
                {TEXT_DIALOG_COPY.add}
              </RecipeButton>
            </Inline>
            {!recorded && rows.length > 0 ? <Hint>{TEXT_DIALOG_COPY.stateHint}</Hint> : null}
            {plans.length > 0 ? (
              <>
                <BlockHead label={TEXT_DIALOG_COPY.revises} htmlFor={`${uid}-revises`} />
                <PickMenu id={`${uid}-revises`} label={TEXT_DIALOG_COPY.revises} options={[{ value: "", label: TEXT_DIALOG_COPY.none }, ...plans.map((plan) => ({ value: plan.id, label: plan.label }))]} value={revisionOf ?? ""} onChange={(id) => setRevisionOf(id || null)} phone={phone} field />
              </>
            ) : null}
          </>
        ) : null}
      </Block>
      <DetailRows scopeKey={edit?.id}>
        <OptionalField name={TEXT_DIALOG_COPY.heading} summary={summaryOf(heading)} phone={phone}>
          <FieldInput phone={phone} aria-label={TEXT_DIALOG_COPY.heading} value={heading} maxLength={TEXT_HEADING_MAX} autoComplete="off" onChange={(event) => setHeading(event.target.value)} />
        </OptionalField>
      </DetailRows>
    </ModalForm>
  );
}

export function AddTextDialog({ open, onOpenChange, onAdd, plans, current = null, edit, source }: AddTextDialogProps) {
  const phone = useIsPhone();
  const close = () => onOpenChange(false);
  const then = (keep: ((input: TextInput) => void) | undefined) => (input: TextInput) => {
    keep?.(input);
    close();
  };
  return (
    <ModalShell open={open} onOpenChange={onOpenChange} title={edit?.title ?? TEXT_DIALOG_COPY.title} eyebrow={edit?.eyebrow ?? TEXT_DIALOG_COPY.eyebrow} place={edit?.place} width={MODAL_WIDTH.wide} testId={edit ? "edit-text-dialog" : "add-text-dialog"}>
      <Form plans={plans} current={current} source={source} edit={edit && { ...edit, onSave: then(edit.onSave) }} onAdd={then(onAdd)} onCancel={close} phone={phone} />
    </ModalShell>
  );
}

export default AddTextDialog;
