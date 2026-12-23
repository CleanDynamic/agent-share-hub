/* TR-10 Part 2: a command, typed in. Who ran it comes first, because it decides what the command is: the harness's own goes inside the
   step as its next piece, and one the builder ran by hand is a manual step after it. Then the command, what it printed, how it ended and
   how long it took. Only the command is needed; what is not known stays "Not recorded" and is never guessed. Everything typed is text.

   Edit on a command that is there opens the same screen, without the first question. */

import { useId, useState } from "react";

import { useIsPhone } from "@/components/shell/useMinWidth";
import { commandRefusal, type CommandEnd, type CommandFacts, type CommandInput } from "@/lib/build/commandFacts";
import type { SessionGroup } from "@/lib/build/graph";
import type { BuiltPiece } from "@/lib/build/placement";
import type { ValueSourceFacts } from "@/lib/build/valueSource";
import { windowEyebrowOf, windowPlaceLineOf } from "@/lib/build/windowPlace";
import { scanForSecrets } from "@/lib/secrets/scan";

import { ChoiceRows } from "./ChoiceRows";
import { KeepOriginalField, keepsOriginal } from "./KeepOriginalField";
import { MODAL_COPY, ModalForm, ModalShell, type EditMode } from "./ModalFrame";
import { Block, BlockHead, FieldArea, FieldInput, Hint, MODAL_WIDTH, MainInput, NARROW } from "./modalRecipes";
import { PastedPartField } from "./PastedPartField";
import { TEXT_DIALOG_COPY } from "./AddTextDialog";

export const COMMAND_DIALOG_COPY = {
  title: "Add a command",
  eyebrow: "Command",
  who: "Who ran it?",
  harness: (name: string | null) => `${name ?? "The harness"} ran it`,
  harnessLine: (step: string, next: string) => `Goes inside Step ${step} as ${next}`,
  byHand: "I ran it by hand",
  byHandLine: (step: string) => `Becomes a manual step after Step ${step}`,
  command: "Command",
  output: "Output",
  end: "How it ended",
  exit: "It returned an exit code",
  exitCode: "Exit code",
  interrupted: "It was interrupted",
  notRecorded: "Not recorded",
  duration: "How long it took, in seconds",
  optional: "Output and exit code are optional.",
  addTo: (step: string) => `Add to Step ${step}`,
  addAfter: (step: string) => `Add after Step ${step}`,
} as const;

export type WhoRan = "harness" | "builder";

/** The step a new command belongs to. */
export interface CommandHome {
  number: string;
  /** The number it takes inside the step: "5.6". */
  next: string;
  /** The session's harness, as it is named; null when the session names none. */
  harness: string | null;
  /** False for a step nobody's harness worked in (a manual step, a check): only "I ran it by hand" is offered. */
  inside: boolean;
}

export interface AddCommandDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  home?: CommandHome | null;
  onAdd?: (who: WhoRan, input: CommandInput) => void;
  /** A command that is there. */
  current?: CommandFacts | null;
  edit?: EditMode<CommandInput>;
  source?: ValueSourceFacts | null;
}

const secondsOf = (facts: CommandFacts | null | undefined): string => (facts?.durationMs === null || facts?.durationMs === undefined ? "" : String(facts.durationMs / 1000));

function Form({ home, onAdd, current, edit, source, phone }: Omit<AddCommandDialogProps, "open" | "onOpenChange"> & { phone: boolean }) {
  const uid = useId();
  const [who, setWho] = useState<WhoRan>(home && !home.inside ? "builder" : "harness");
  const [command, setCommand] = useState(current?.line ?? "");
  const [output, setOutput] = useState(current?.output ?? "");
  const [part, setPart] = useState(current?.missing.cut ?? null);
  const [end, setEnd] = useState<CommandEnd["kind"]>(current?.endKind ?? "not_recorded");
  const [code, setCode] = useState(current?.exitCode === null || current?.exitCode === undefined ? "" : String(current.exitCode));
  const [seconds, setSeconds] = useState(secondsOf(current));
  const [keep, setKeep] = useState(keepsOriginal(source));

  const input: CommandInput = {
    command,
    output,
    part,
    // An exit code nobody typed is not one.
    end: end === "exit" ? (code.trim() ? { kind: "exit", code: Number(code) } : { kind: "not_recorded" }) : { kind: end },
    durationMs: seconds.trim() ? Number(seconds) * 1000 : null,
    ...(source ? { keepOriginal: keep } : null),
  };
  const empty = !command.trim();
  const refused = empty ? null : commandRefusal(input);
  const found = scanForSecrets([command, output].join("\n")).map((hit) => hit.kind);
  const changed = Boolean(current) && (command.trim() !== current?.line || output.trim() !== (current?.output ?? "").trim());
  return (
    <ModalForm
      phone={phone}
      missing={empty ? COMMAND_DIALOG_COPY.command : null}
      blocked={Boolean(refused)}
      alert={refused}
      onSubmit={() => (edit ? edit.onSave(input) : onAdd?.(who, input))}
      addLabel={edit || !home ? MODAL_COPY.save : who === "harness" ? COMMAND_DIALOG_COPY.addTo(home.number) : COMMAND_DIALOG_COPY.addAfter(home.number)}
    >
      {home ? (
        <Block noRule>
          <BlockHead label={COMMAND_DIALOG_COPY.who} heading />
          <ChoiceRows<WhoRan>
            label={COMMAND_DIALOG_COPY.who}
            name={`${uid}-who`}
            rows={[
              ...(home.inside ? [{ value: "harness" as const, label: COMMAND_DIALOG_COPY.harness(home.harness), line: COMMAND_DIALOG_COPY.harnessLine(home.number, home.next) }] : []),
              { value: "builder" as const, label: COMMAND_DIALOG_COPY.byHand, line: COMMAND_DIALOG_COPY.byHandLine(home.number) },
            ]}
            value={who}
            onChange={setWho}
            phone={phone}
          />
        </Block>
      ) : null}
      <MainInput>
        <Block noRule={!home}>
          <BlockHead label={COMMAND_DIALOG_COPY.command} htmlFor={`${uid}-command`} />
          <FieldArea phone={phone} mono rows={2} titled={false} id={`${uid}-command`} aria-label={COMMAND_DIALOG_COPY.command} value={command} spellCheck={false} onChange={(event) => setCommand(event.target.value)} />
          {found.length > 0 ? <Hint testId="command-scan">{TEXT_DIALOG_COPY.scanFound(found)}</Hint> : null}
        </Block>
      </MainInput>
      <Block>
        <BlockHead label={COMMAND_DIALOG_COPY.output} htmlFor={`${uid}-output`} />
        <FieldArea phone={phone} mono rows={5} capped titled={false} id={`${uid}-output`} aria-label={COMMAND_DIALOG_COPY.output} value={output} spellCheck={false} onChange={(event) => setOutput(event.target.value)} />
        {output.trim() ? <PastedPartField value={part} onChange={setPart} phone={phone} /> : null}
        <KeepOriginalField source={source} changed={changed} value={keep} onChange={setKeep} phone={phone} />
      </Block>
      <Block>
        <BlockHead label={COMMAND_DIALOG_COPY.end} heading />
        <ChoiceRows<CommandEnd["kind"]>
          label={COMMAND_DIALOG_COPY.end}
          name={`${uid}-end`}
          rows={[
            { value: "exit", label: COMMAND_DIALOG_COPY.exit },
            { value: "interrupted", label: COMMAND_DIALOG_COPY.interrupted },
            { value: "not_recorded", label: COMMAND_DIALOG_COPY.notRecorded },
          ]}
          value={end}
          onChange={setEnd}
          phone={phone}
        />
        {end === "exit" ? (
          <>
            <BlockHead label={COMMAND_DIALOG_COPY.exitCode} htmlFor={`${uid}-code`} />
            <FieldInput phone={phone} id={`${uid}-code`} type="number" inputMode="numeric" min={0} max={255} width={NARROW.value} value={code} onChange={(event) => setCode(event.target.value)} />
          </>
        ) : null}
        <BlockHead label={COMMAND_DIALOG_COPY.duration} htmlFor={`${uid}-seconds`} />
        <FieldInput phone={phone} id={`${uid}-seconds`} type="number" inputMode="decimal" min={0} step="any" width={NARROW.value} value={seconds} onChange={(event) => setSeconds(event.target.value)} />
        <Hint>{COMMAND_DIALOG_COPY.optional}</Hint>
      </Block>
    </ModalForm>
  );
}

export function AddCommandDialog({ open, onOpenChange, home = null, onAdd, current = null, edit, source }: AddCommandDialogProps) {
  const phone = useIsPhone();
  const close = () => onOpenChange(false);
  return (
    <ModalShell open={open} onOpenChange={onOpenChange} title={edit?.title ?? COMMAND_DIALOG_COPY.title} eyebrow={edit?.eyebrow ?? COMMAND_DIALOG_COPY.eyebrow} place={edit?.place} width={MODAL_WIDTH.standard} testId={edit ? "edit-command-dialog" : "add-command-dialog"}>
      <Form
        home={home}
        current={current}
        source={source}
        edit={edit && { ...edit, onSave: (input) => (edit.onSave(input), close()) }}
        onAdd={(who, input) => (onAdd?.(who, input), close())}
        phone={phone}
      />
    </ModalShell>
  );
}

/** Edit on a command that came back from a step. */
export function EditCommandDialog({ id, pieces, groups, onSave, onClose }: { id: string | null; pieces: readonly BuiltPiece[]; groups: readonly SessionGroup[]; onSave: (id: string, input: CommandInput) => void; onClose: () => void }) {
  const step = id ? pieces.find((piece) => piece.step.id === id && piece.step.kind === "command")?.step : undefined;
  return (
    <AddCommandDialog
      key={id ?? ""}
      open={Boolean(step?.command)}
      onOpenChange={(open) => !open && onClose()}
      current={step?.command ?? null}
      source={step?.source}
      edit={step ? { id: step.id, title: step.title ?? step.defaultTitle, eyebrow: windowEyebrowOf(step), place: windowPlaceLineOf(step, groups), onSave: (input) => onSave(step.id, input) } : undefined}
    />
  );
}

export default AddCommandDialog;
