/* RT-06 Part 2: "Add a subagent", from a step's menu or its window: a call the harness made to an agent with a conversation of its
   own. Its title, its model (none: the step's), what it returned in a line, and how many messages its conversation held. A fork of
   the conversation is recorded the same way. */

import { useId, useState } from "react";

import { useIsPhone } from "@/components/shell/useMinWidth";
import { TITLE_MAX, type SubagentInput } from "@/lib/build/graph";
import { RETURNED_MAX, SUBAGENT_MESSAGES_MAX, type SubagentFacts } from "@/lib/build/stepModels";
import type { ModelLink } from "@/lib/tools/routeModels";

import { ModalForm, ModalShell } from "./ModalFrame";
import { FieldInput, MODAL_WIDTH, Row } from "./modalRecipes";
import { ModelPicker } from "./ModelPicker";

export const SUBAGENT_DIALOG_COPY = {
  eyebrow: "Subagent",
  title: "Add a subagent",
  place: (number: string) => `In Step ${number}`,
  name: "Title",
  model: "Model",
  returned: "What it returned",
  messages: "Messages in its conversation",
} as const;

/** A count as it is typed: nothing for an empty field; null when it is no whole number. */
export function countField(value: string): number | undefined | null {
  const said = value.trim().replace(/,/g, "");
  if (!said) return undefined;
  const count = /^\d+$/.test(said) ? Number(said) : null;
  return count !== null && count <= SUBAGENT_MESSAGES_MAX ? count : null;
}

/** What it returned and its messages, in the Add window and in the subagent's own edit window. */
export function SubagentFields({ facts, phone, onChange }: { facts: SubagentFacts; phone: boolean; onChange: (facts: { returned: string; messages: number | null }) => void }) {
  const uid = useId();
  const [returned, setReturned] = useState(facts.returned ?? "");
  const [messages, setMessages] = useState(facts.messages ? String(facts.messages) : "");
  const change = (line: string, count: string) => {
    setReturned(line);
    setMessages(count);
    onChange({ returned: line, messages: countField(count) ?? null });
  };
  return (
    <>
      <Row id={`${uid}-returned`} label={SUBAGENT_DIALOG_COPY.returned} phone={phone}>
        <FieldInput id={`${uid}-returned`} phone={phone} maxLength={RETURNED_MAX} value={returned} onChange={(event) => change(event.target.value, messages)} />
      </Row>
      <Row id={`${uid}-messages`} label={SUBAGENT_DIALOG_COPY.messages} phone={phone}>
        <FieldInput id={`${uid}-messages`} phone={phone} inputMode="numeric" value={messages} onChange={(event) => (/^[\d,]*$/.test(event.target.value) ? change(returned, event.target.value) : undefined)} />
      </Row>
    </>
  );
}

export interface AddSubagentDialogProps {
  /** The step it goes in; null keeps the window closed. */
  into: { id: string; number: string; tool: string | null; /** RT-07: its route, for the models offered. */ route?: readonly ModelLink[] } | null;
  onClose: () => void;
  onAdd: (parentId: string, input: SubagentInput) => void;
}

function Form({ into, phone, onAdd, onClose }: { into: NonNullable<AddSubagentDialogProps["into"]>; phone: boolean } & Pick<AddSubagentDialogProps, "onAdd" | "onClose">) {
  const uid = useId();
  const [title, setTitle] = useState("");
  const [model, setModel] = useState<string | null>(null);
  const [facts, setFacts] = useState<{ returned: string; messages: number | null }>({ returned: "", messages: null });
  return (
    <ModalForm
      phone={phone}
      missing={null}
      onSubmit={() => {
        onAdd(into.id, { title, model, ...(facts.returned.trim() ? { returned: facts.returned } : null), ...(facts.messages ? { messages: facts.messages } : null) });
        onClose();
      }}
    >
      <Row id={`${uid}-title`} label={SUBAGENT_DIALOG_COPY.name} phone={phone}>
        <FieldInput id={`${uid}-title`} phone={phone} maxLength={TITLE_MAX} value={title} onChange={(event) => setTitle(event.target.value)} />
      </Row>
      <Row id={`${uid}-model`} label={SUBAGENT_DIALOG_COPY.model} group phone={phone}>
        <ModelPicker field tool={into.tool} route={into.route} value={model} onChange={setModel} phone={phone} anyWithoutTool />
      </Row>
      <SubagentFields facts={{}} phone={phone} onChange={setFacts} />
    </ModalForm>
  );
}

export function AddSubagentDialog({ into, onClose, onAdd }: AddSubagentDialogProps) {
  const phone = useIsPhone();
  return (
    <ModalShell open={into !== null} onOpenChange={(open) => (open ? undefined : onClose())} eyebrow={SUBAGENT_DIALOG_COPY.eyebrow} title={SUBAGENT_DIALOG_COPY.title} place={into ? SUBAGENT_DIALOG_COPY.place(into.number) : undefined} width={MODAL_WIDTH.standard} testId="add-subagent-dialog">
      {into ? <Form key={into.id} into={into} phone={phone} onAdd={onAdd} onClose={onClose} /> : null}
    </ModalShell>
  );
}

export default AddSubagentDialog;
