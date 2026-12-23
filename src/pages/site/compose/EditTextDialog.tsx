/* TR-06 Part 4: Edit on a text or a plan that is in the build: the screen it is added with, filled in. */

import type { SessionGroup } from "@/lib/build/graph";
import type { BuiltPiece } from "@/lib/build/placement";
import type { TextInput } from "@/lib/build/textFacts";
import { windowEyebrowOf, windowPlaceLineOf } from "@/lib/build/windowPlace";

import { AddTextDialog } from "./AddTextDialog";

const placeOf = (number: string): number[] => number.split(".").map(Number);
const comesBefore = (a: string, b: string): boolean => {
  const [left, right] = [placeOf(a), placeOf(b)];
  const at = left.findIndex((part, i) => part !== right[i]);
  return at >= 0 && (left[at] ?? 0) < (right[at] ?? 0);
};

/** The plans that come before a piece, as the picker lists them: a revision is made after what it revises. */
export function plansBefore(pieces: readonly BuiltPiece[], number: string): { id: string; label: string }[] {
  return pieces.flatMap(({ step }) => (step.written?.plan && comesBefore(step.number, number) ? [{ id: step.id, label: `${step.number} · ${step.title ?? step.defaultTitle}` }] : []));
}

export function EditTextDialog({ id, pieces, groups, onSave, onClose }: { id: string | null; pieces: readonly BuiltPiece[]; groups: readonly SessionGroup[]; onSave: (id: string, input: TextInput) => void; onClose: () => void }) {
  const step = id ? pieces.find((piece) => piece.step.id === id)?.step : undefined;
  return (
    <AddTextDialog
      key={id ?? ""}
      open={Boolean(step?.written)}
      onOpenChange={(open) => !open && onClose()}
      plans={step ? plansBefore(pieces, step.number) : []}
      current={step?.written ?? null}
      source={step?.source}
      edit={step ? { id: step.id, title: step.title ?? step.defaultTitle, eyebrow: windowEyebrowOf(step), place: windowPlaceLineOf(step, groups), onSave: (input) => onSave(step.id, input) } : undefined}
    />
  );
}
