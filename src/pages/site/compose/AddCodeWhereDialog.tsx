/* TR-10: a file added inside a step is asked the same question, sent with it or made by it.
   WD-12 Part 1: Add › Code asks where the code goes before it asks for the code. Four choices (Code prompt, Send with Step n,
   Came back from Step n, Written by hand), each with one line; Continue opens the window for that place. Send with and Made by are
   offered only when a prompt is selected or above the insertion point. Under 768 the choices are the phone sheet's list. */

import { useId, useState } from "react";

import { useIsPhone } from "@/components/shell/useMinWidth";
import { CODE_PLACES_COPY, type CodeChoice, type CodePlace } from "@/lib/build/codePlaces";

import { ChoiceRows } from "./ChoiceRows";
import { ModalForm, ModalShell } from "./ModalFrame";
import { MODAL_WIDTH } from "./modalRecipes";

export interface AddCodeWhereDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  choices: readonly CodeChoice[];
  /** TR-10: "Add file", when it is a file whose place is asked. */
  eyebrow?: string;
  /** "Session 1 · after Step 3". */
  place?: string;
  onContinue: (place: CodePlace) => void;
}

function Form({ choices, onContinue, phone }: Pick<AddCodeWhereDialogProps, "choices" | "onContinue"> & { phone: boolean }) {
  const uid = useId();
  const [role, setRole] = useState<CodeChoice["role"]>(choices.find((choice) => choice.role === "sent")?.role ?? choices[0].role);
  const chosen = choices.find((choice) => choice.role === role) ?? choices[0];
  return (
    <ModalForm phone={phone} missing={null} addLabel={CODE_PLACES_COPY.continue} onSubmit={() => onContinue(chosen.place)}>
      <ChoiceRows<CodeChoice["role"]> label={CODE_PLACES_COPY.title} name={`${uid}-place`} rows={choices.map((choice) => ({ value: choice.role, label: choice.name, line: choice.line }))} value={role} onChange={setRole} phone={phone} />
    </ModalForm>
  );
}

export function AddCodeWhereDialog({ open, onOpenChange, choices, eyebrow = CODE_PLACES_COPY.eyebrow, place, onContinue }: AddCodeWhereDialogProps) {
  const phone = useIsPhone();
  return (
    <ModalShell open={open} onOpenChange={onOpenChange} eyebrow={eyebrow} title={CODE_PLACES_COPY.title} place={place} width={MODAL_WIDTH.standard} testId="add-code-where-dialog">
      <Form choices={choices} onContinue={onContinue} phone={phone} />
    </ModalShell>
  );
}

export default AddCodeWhereDialog;
