// SW-04a P1: the files an import's reader could not place, at the end of their session under "Not sent with a step". Each
// has two actions: "Send with Step n" (a select of the session's steps that can hold a file) and "Leave as its own step".
// The composer's List hands it the tile to draw and two tracked edits; the review on /compose/start hands it a plain row and
// two choices it keeps until the import is confirmed. On a phone each file is a PhoneRow whose menu holds the same actions.
// The heading leaves with the last file.
//
// TR-09 Part 3: the same rows stand under "Producing step not recorded" for a piece whose step an import could not tell. There the one
// action moves it into the step that brought it back, or it is left where it is, so `words` is that heading's and there is no `onLeave`.

import * as Menu from "@radix-ui/react-dropdown-menu";
import { useId, useState, type ReactNode } from "react";

import { Button } from "@/components/brand/Button";
import { PhoneRow } from "@/components/phone/PhoneRow";
import { formatSize } from "@/lib/build/readerSteps";
import { size, space } from "@/lib/theme/space";
import { t } from "@/lib/theme/tokens";
import { FIGTREE, textStep } from "@/lib/theme/type";

import { MenuContent } from "./ComposeMenu";
import { fieldBase } from "./composeFields";
import { MenuRow } from "./MenuRow";
import { menuSurface, text } from "./refinedStyles";
import { TileOptions } from "./tileRecipes";

export const UNPLACED_COPY = {
  heading: "Not sent with a step",
  sendWith: (number: string) => `Send with Step ${number}`,
  leave: "Leave as its own step",
  stepPicker: (name: string) => `The step to send ${name} with`,
  options: (name: string) => `${name} options`,
} as const;

export type UnplacedWords = Pick<Record<keyof typeof UNPLACED_COPY, string>, "heading"> & { hint?: string; sendWith: (number: string) => string; stepPicker: (name: string) => string };

/** TR-09 Part 3. */
export const MAKER_UNKNOWN_COPY: Required<UnplacedWords> = {
  heading: "Producing step not recorded",
  hint: "The import didn't record which step these came from. Move one into its step, or leave it here.",
  sendWith: (number) => `Move into Step ${number}`,
  stepPicker: (name) => `The step ${name} came from`,
};

/** A file the reader could not place. */
export interface UnplacedFile {
  id: string;
  name: string;
  size: number | null;
}

/** A step it can be sent with: its SW-02 number and its title. */
export interface UnplacedTarget {
  id: string;
  number: string;
  title: string;
}

export interface UnplacedFilesProps {
  files: readonly UnplacedFile[];
  /** The session's steps a file can go with, in order. With none, only "Leave as its own step" is offered. */
  targets: readonly UnplacedTarget[];
  /** The step a file goes with unless the builder picks another: the one just before it, else the first. */
  suggested?: (fileId: string) => string | null;
  phone: boolean;
  /** The file as the List draws it (a computer only); absent, a plain row with its name and size. */
  draw?: (fileId: string) => ReactNode;
  onSend: (fileId: string, stepId: string, number: string) => void;
  /** Absent: it can only be moved into a step, or left where it is. */
  onLeave?: (fileId: string) => void;
  words?: UnplacedWords;
  testId?: string;
}

export function UnplacedFiles({ files, targets, suggested, phone, draw, onSend, onLeave, words = UNPLACED_COPY, testId = "unplaced-files" }: UnplacedFilesProps) {
  if (files.length === 0) return null;
  return (
    <section data-testid={testId} aria-label={words.heading} style={{ display: "flex", flexDirection: "column", gap: phone ? 0 : space[2], minWidth: 0 }}>
      <h3 style={{ ...text(textStep.meta, 500, t.text2), margin: `${space[2]}px 0 0` }}>{words.heading}</h3>
      {words.hint ? <p style={{ ...text(textStep.meta, 400, t.label), lineHeight: "20px", margin: 0 }}>{words.hint}</p> : null}
      {files.map((file) =>
        phone && onLeave ? (
          <PhoneUnplaced key={file.id} file={file} targets={targets} onSend={onSend} onLeave={onLeave} />
        ) : (
          <ComputerUnplaced key={file.id} file={file} targets={targets} first={suggested?.(file.id) ?? null} draw={draw} onSend={onSend} onLeave={onLeave} words={words} phone={phone} />
        ),
      )}
    </section>
  );
}

function ComputerUnplaced({ file, targets, first, draw, onSend, onLeave, words, phone }: { file: UnplacedFile; targets: readonly UnplacedTarget[]; first: string | null; draw?: (fileId: string) => ReactNode; onSend: UnplacedFilesProps["onSend"]; onLeave: UnplacedFilesProps["onLeave"]; words: UnplacedWords; phone: boolean }) {
  const id = useId();
  const [picked, setPicked] = useState<string>(() => (first && targets.some((target) => target.id === first) ? first : (targets[0]?.id ?? "")));
  const target = targets.find((candidate) => candidate.id === picked) ?? targets[0];
  const facts = formatSize(file.size);
  return (
    <div data-testid="unplaced-file" data-file={file.id} style={{ display: "flex", flexDirection: "column", gap: space[2], minWidth: 0 }}>
      {draw ? (
        draw(file.id)
      ) : (
        <div style={{ display: "flex", alignItems: "baseline", gap: space[2], minWidth: 0 }}>
          <span style={{ ...text(textStep.body, 500, t.text), overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 }}>{file.name}</span>
          {facts ? <span style={{ ...text(textStep.meta, 400, t.text2), flexShrink: 0 }}>{facts}</span> : null}
        </div>
      )}
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: space[2] }}>
        {targets.length > 0 ? (
          <>
            <label htmlFor={`${id}-step`} style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>
              {words.stepPicker(file.name)}
            </label>
            <select
              id={`${id}-step`}
              value={target?.id ?? ""}
              onChange={(event) => setPicked(event.target.value)}
              style={{ ...fieldBase, height: phone ? size.touch : size.control, padding: `0 ${space[3]}px`, fontFamily: FIGTREE, fontSize: 13, maxWidth: 260 }}
            >
              {targets.map((candidate) => (
                <option key={candidate.id} value={candidate.id}>
                  {`Step ${candidate.number}${candidate.title ? ` · ${candidate.title}` : ""}`}
                </option>
              ))}
            </select>
            <Button variant="secondary" size={phone ? 44 : 32} onClick={() => target && onSend(file.id, target.id, target.number)}>
              {words.sendWith(target?.number ?? "")}
            </Button>
          </>
        ) : null}
        {onLeave ? (
          <Button variant="ghost" size={32} onClick={() => onLeave(file.id)}>
            {UNPLACED_COPY.leave}
          </Button>
        ) : null}
      </div>
    </div>
  );
}

function PhoneUnplaced({ file, targets, onSend, onLeave }: { file: UnplacedFile; targets: readonly UnplacedTarget[]; onSend: UnplacedFilesProps["onSend"]; onLeave: (fileId: string) => void }) {
  const menu = (
    <Menu.Root>
      <Menu.Trigger asChild>
        <TileOptions label={UNPLACED_COPY.options(file.name)} phone onClick={(event) => event.stopPropagation()} />
      </Menu.Trigger>
      <Menu.Portal>
        <MenuContent align="end" sideOffset={4} style={menuSurface()} onClick={(event) => event.stopPropagation()}>
          {targets.map((target) => (
            <MenuRow key={target.id} phone onSelect={() => onSend(file.id, target.id, target.number)}>
              {UNPLACED_COPY.sendWith(target.number)}
            </MenuRow>
          ))}
          <MenuRow phone onSelect={() => onLeave(file.id)}>
            {UNPLACED_COPY.leave}
          </MenuRow>
        </MenuContent>
      </Menu.Portal>
    </Menu.Root>
  );
  return (
    <div data-testid="unplaced-file" data-file={file.id} style={{ minWidth: 0 }}>
      <PhoneRow lead={{ kind: "icon", icon: "file" }} title={file.name} line={formatSize(file.size) ?? undefined} trail={{ kind: "node", node: menu }} />
    </div>
  );
}
