/* TR-08 (design/reference/tile-rule/pictures/04-window-check.jpg): "How it was tried", the commands a Check lists. One drawing for a
   reader's window, the composer's and the Check's edit window: `onOpen` makes a row open its command, `onChange` lets the builder link
   and unlink, `onNote` lets them say what a command was for. A command's own words and end are shown as they were recorded. */

import type { ReactNode } from "react";

import { useIsPhone } from "@/components/shell/useMinWidth";
import { COMMAND_NOTE_MAX, TRIED_COPY, TRIED_MAX, commandRowLine, triedViewOf, type CommandRow, type Tried } from "@/lib/build/triedWith";
import { t } from "@/lib/theme/tokens";
import { DM_MONO, textStep } from "@/lib/theme/type";
import { space } from "@/lib/theme/space";
import { InputPicker } from "@/pages/site/compose/InputPicker";
import { FieldInput, RecipeButton, TextLink } from "@/pages/site/compose/modalRecipes";
import { text } from "@/pages/site/compose/refinedStyles";

import { NUMBER_CHIP, PIECE_GRID, PieceRow, QUIET, WindowSection } from "./windowParts";

export interface TriedSectionProps {
  tried: Tried | null | undefined;
  /** Every command of the build, newest first. */
  commands: readonly CommandRow[];
  /** The builder's own window: a link an import proposed is shown, with Keep. */
  maker: boolean;
  onOpen?: (id: string) => void;
  onChange?: (ids: string[]) => void;
  onNote?: (id: string, note: string) => void;
  /** The builder on the build page: "Add a command" goes to the composer. */
  onElsewhere?: () => void;
}

/** The picker both windows link with: rows in the order given, found by their words, number or end. */
export function LinkPicker({ label, find, rows, onPick }: { label: string; find: string; rows: readonly { id: string; number: string; name: string; line: string }[]; onPick: (id: string) => void }) {
  const phone = useIsPhone();
  return (
    <InputPicker
      label={label}
      find={find}
      phone={phone}
      options={rows.map((row) => ({ key: row.id, use: { kind: "output", node_id: row.id }, label: row.name, sub: row.line, name: row.name, kind: row.line, number: row.number }))}
      onPick={(option) => onPick(option.key)}
    />
  );
}

export function TriedSection({ tried, commands, maker, onOpen, onChange, onNote, onElsewhere }: TriedSectionProps) {
  const phone = useIsPhone();
  const view = triedViewOf(tried, commands, maker);
  const ids = tried?.ids ?? [];
  const canAdd = commands.filter((command) => !ids.includes(command.id));
  if (view.rows.length === 0 && view.removed === 0 && !onChange && !onElsewhere) return null;
  let action: ReactNode = null;
  if (onChange && canAdd.length > 0 && ids.length < TRIED_MAX) action = <LinkPicker label={TRIED_COPY.add} find={TRIED_COPY.find} rows={canAdd.map((row) => ({ id: row.id, number: row.number, name: row.line, line: commandRowLine(row) }))} onPick={(id) => onChange([...ids, id])} />;
  else if (onElsewhere && canAdd.length > 0) action = <TextLink phone={phone} onClick={onElsewhere}>{TRIED_COPY.add}</TextLink>;
  return (
    <WindowSection testId="check-tried" title={TRIED_COPY.title} count={view.rows.length > 0 ? String(view.rows.length) : null} action={action}>
      {view.rows.length > 0 ? (
        <div>
          {view.rows.map((row) =>
            onChange && onOpen ? (
              <div key={row.id} style={{ display: "flex", alignItems: "center", gap: space[3] }}>
                <PieceRow testId="tried-row" piece={{ id: row.id, number: row.number, name: row.line, detail: commandRowLine(row), mono: true }} onOpen={onOpen} />
                <TextLink phone={phone} aria-label={TRIED_COPY.remove(row.number)} onClick={() => onChange(ids.filter((id) => id !== row.id))}>Remove</TextLink>
              </div>
            ) : onChange ? (
              <div key={row.id} data-testid="tried-row" style={PIECE_GRID}>
                <span style={NUMBER_CHIP}>{row.number}</span>
                <div style={{ display: "flex", flexDirection: "column", gap: space[2], minWidth: 0 }}>
                  <div style={{ display: "flex", gap: space[3], alignItems: "start" }}>
                    <span style={{ ...text(textStep.meta, 400, t.text), fontFamily: DM_MONO, lineHeight: "20px", overflowWrap: "anywhere", flexGrow: 1, minWidth: 0 }}>{row.line}</span>
                    <TextLink phone={phone} aria-label={TRIED_COPY.remove(row.number)} onClick={() => onChange(ids.filter((id) => id !== row.id))}>Remove</TextLink>
                  </div>
                  <span style={QUIET}>{onNote ? row.end : commandRowLine(row)}</span>
                  {onNote ? <FieldInput phone={phone} aria-label={TRIED_COPY.note(row.number)} placeholder={TRIED_COPY.notePlaceholder} defaultValue={row.note ?? ""} maxLength={COMMAND_NOTE_MAX} autoComplete="off" onChange={(event) => onNote(row.id, event.target.value)} /> : null}
                </div>
              </div>
            ) : (
              <PieceRow key={row.id} testId="tried-row" piece={{ id: row.id, number: row.number, name: row.line, detail: commandRowLine(row), mono: true }} onOpen={(id) => onOpen?.(id)} />
            ),
          )}
        </div>
      ) : (
        <p style={QUIET}>{commands.length > 0 ? TRIED_COPY.none : TRIED_COPY.noCommands}</p>
      )}
      {view.removed > 0 ? <p data-testid="tried-removed" style={QUIET}>{TRIED_COPY.removed(view.removed)}</p> : null}
      {view.rows.length > 0 ? <p data-testid="tried-linked" style={QUIET}>{view.proposed ? TRIED_COPY.proposed : TRIED_COPY.linked}</p> : null}
      {view.proposed && onChange ? (
        <div>
          <RecipeButton small phone={phone} data-testid="tried-keep" onClick={() => onChange([...ids])}>{TRIED_COPY.keep}</RecipeButton>
        </div>
      ) : null}
    </WindowSection>
  );
}
