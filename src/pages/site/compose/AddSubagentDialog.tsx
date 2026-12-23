/* RT-06 Part 2: "Add a subagent", from a step's menu or its window: a call the harness made to an agent with a conversation of its
   own. Its title, its model (none: the step's), what it returned in a line, and how many messages its conversation held. A fork of
   the conversation is recorded the same way. */

import { useId, useState } from "react";

import { useIsPhone } from "@/components/shell/useMinWidth";
import { Checkbox } from "@/components/brand/Checkbox";
import { TITLE_MAX, type SubagentInput } from "@/lib/build/graph";
import { INTERNALS_COPY, RETURNED_MAX, SUBAGENT_MESSAGES_MAX, type SubagentFacts } from "@/lib/build/stepModels";
import type { ModelLink } from "@/lib/tools/routeModels";

import { ModalForm, ModalShell } from "./ModalFrame";
import { FieldInput, MODAL_WIDTH, Row } from "./modalRecipes";
import { ModelPicker } from "./ModelPicker";
import { PickMenu } from "./PickMenu";

export const SUBAGENT_DIALOG_COPY = {
  eyebrow: "Subagent",
  title: "Add a subagent",
  place: (number: string) => `In Step ${number}`,
  name: "Title",
  model: "Model",
  sent: "What it was asked",
  returned: "What it returned",
  messages: "Messages in its conversation",
  /** AG-01: the session of this build that holds the teammate's own work. */
  teammate: "Its own session",
  noSession: "Not a session of this build",
  notSharedHint: "A remote agent whose own steps you can't see.",
} as const;

/** A subagent's facts as its fields hold them. */
export interface SubagentAnswers {
  returned: string;
  messages: number | null;
  sent: string;
  teammate: string | null;
  notShared: boolean;
}

export const NO_ANSWERS: SubagentAnswers = { returned: "", messages: null, sent: "", teammate: null, notShared: false };
const NO_TEAMMATE = "none";

/** A count as it is typed: nothing for an empty field; null when it is no whole number. */
export function countField(value: string): number | undefined | null {
  const said = value.trim().replace(/,/g, "");
  if (!said) return undefined;
  const count = /^\d+$/.test(said) ? Number(said) : null;
  return count !== null && count <= SUBAGENT_MESSAGES_MAX ? count : null;
}

/** What it was asked, what came back and where its own work is, in the Add window and in the subagent's own edit window. */
export function SubagentFields({ facts, sessions = [], part, phone, onChange }: { facts: SubagentFacts; /** AG-02: only what it was asked and what came back, or only the rest; absent: both. */ part?: "asked" | "rest"; /** AG-01: the build's sessions, one of which can be the teammate's. */ sessions?: readonly { key: string; label: string }[]; phone: boolean; onChange: (facts: SubagentAnswers) => void }) {
  const uid = useId();
  const [said, setSaid] = useState<SubagentAnswers>({ ...NO_ANSWERS, returned: facts.returned ?? "", messages: facts.messages ?? null, sent: facts.sent ?? "", teammate: facts.teammate ?? null, notShared: facts.notShared === true });
  const [messages, setMessages] = useState(facts.messages ? String(facts.messages) : "");
  const change = (patch: Partial<SubagentAnswers>) => {
    const next = { ...said, ...patch };
    setSaid(next);
    onChange(next);
  };
  return (
    <>
      {part === "rest" ? null : (
        <>
          <Row id={`${uid}-sent`} label={SUBAGENT_DIALOG_COPY.sent} phone={phone}>
            <FieldInput id={`${uid}-sent`} phone={phone} maxLength={RETURNED_MAX} value={said.sent} onChange={(event) => change({ sent: event.target.value })} />
          </Row>
          <Row id={`${uid}-returned`} label={SUBAGENT_DIALOG_COPY.returned} phone={phone}>
            <FieldInput id={`${uid}-returned`} phone={phone} maxLength={RETURNED_MAX} value={said.returned} onChange={(event) => change({ returned: event.target.value })} />
          </Row>
        </>
      )}
      {part === "asked" ? null : (
        <>
          <Row id={`${uid}-messages`} label={SUBAGENT_DIALOG_COPY.messages} phone={phone}>
            <FieldInput
              id={`${uid}-messages`}
              phone={phone}
              inputMode="numeric"
              value={messages}
              onChange={(event) => {
                if (!/^[\d,]*$/.test(event.target.value)) return;
                setMessages(event.target.value);
                change({ messages: countField(event.target.value) ?? null });
              }}
            />
          </Row>
          {sessions.length > 0 ? (
            <Row id={`${uid}-teammate`} label={SUBAGENT_DIALOG_COPY.teammate} group phone={phone}>
              <PickMenu<string>
                id={`${uid}-teammate`}
                label={SUBAGENT_DIALOG_COPY.teammate}
                options={[{ value: NO_TEAMMATE, label: SUBAGENT_DIALOG_COPY.noSession }, ...sessions.map(({ key, label }) => ({ value: key, label }))]}
                value={said.teammate ?? NO_TEAMMATE}
                onChange={(key) => change({ teammate: key === NO_TEAMMATE ? null : key })}
                phone={phone}
                field
              />
            </Row>
          ) : null}
          <Row id={`${uid}-internals`} label={INTERNALS_COPY.notShared} hint={SUBAGENT_DIALOG_COPY.notSharedHint} phone={phone}>
            <Checkbox id={`${uid}-internals`} checked={said.notShared} onChange={(event) => change({ notShared: event.target.checked })} />
          </Row>
        </>
      )}
    </>
  );
}

/** AG-01: what the fields hold, as the writer takes it: only what was said. */
export const saidOfSubagent = (facts: SubagentAnswers) => ({
  ...(facts.returned.trim() ? { returned: facts.returned } : null),
  ...(facts.messages ? { messages: facts.messages } : null),
  ...(facts.sent.trim() ? { sent: facts.sent } : null),
  ...(facts.teammate ? { teammate: facts.teammate } : null),
  ...(facts.notShared ? { notShared: true as const } : null),
});

export interface AddSubagentDialogProps {
  /** The step it goes in; null keeps the window closed. */
  into: { id: string; number: string; tool: string | null; /** RT-07: its route, for the models offered. */ route?: readonly ModelLink[] } | null;
  /** AG-01: the build's sessions (`teammateSessions`). */
  sessions?: readonly { key: string; label: string }[];
  onClose: () => void;
  onAdd: (parentId: string, input: SubagentInput) => void;
}

function Form({ into, sessions, phone, onAdd, onClose }: { into: NonNullable<AddSubagentDialogProps["into"]>; phone: boolean } & Pick<AddSubagentDialogProps, "onAdd" | "onClose" | "sessions">) {
  const uid = useId();
  const [title, setTitle] = useState("");
  const [model, setModel] = useState<string | null>(null);
  const [facts, setFacts] = useState<SubagentAnswers>(NO_ANSWERS);
  return (
    <ModalForm
      phone={phone}
      missing={null}
      onSubmit={() => {
        onAdd(into.id, { title, model, ...saidOfSubagent(facts) });
        onClose();
      }}
    >
      <Row id={`${uid}-title`} label={SUBAGENT_DIALOG_COPY.name} phone={phone}>
        <FieldInput id={`${uid}-title`} phone={phone} maxLength={TITLE_MAX} value={title} onChange={(event) => setTitle(event.target.value)} />
      </Row>
      <Row id={`${uid}-model`} label={SUBAGENT_DIALOG_COPY.model} group phone={phone}>
        <ModelPicker field tool={into.tool} route={into.route} value={model} onChange={setModel} phone={phone} anyWithoutTool />
      </Row>
      <SubagentFields facts={{}} sessions={sessions} phone={phone} onChange={setFacts} />
    </ModalForm>
  );
}

export function AddSubagentDialog({ into, sessions, onClose, onAdd }: AddSubagentDialogProps) {
  const phone = useIsPhone();
  return (
    <ModalShell open={into !== null} onOpenChange={(open) => (open ? undefined : onClose())} eyebrow={SUBAGENT_DIALOG_COPY.eyebrow} title={SUBAGENT_DIALOG_COPY.title} place={into ? SUBAGENT_DIALOG_COPY.place(into.number) : undefined} width={MODAL_WIDTH.standard} testId="add-subagent-dialog">
      {into ? <Form key={into.id} into={into} sessions={sessions} phone={phone} onAdd={onAdd} onClose={onClose} /> : null}
    </ModalShell>
  );
}

export default AddSubagentDialog;
