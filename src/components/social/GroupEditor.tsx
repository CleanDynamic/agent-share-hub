/* SW-03a P1: a suggested edit of a grouped step, beside the instruction's words.

   "Add a tile" is the composer's Add menu (`suggestableItems`: the kinds a step can carry, no manual step, check or setup); each tile of
   the group has "Take out", and a tile taken out has "Put back". The draft keeps the tiles added (`added`) and the ids taken out
   (`takenOut`); `suggestionSnapshot` turns them into the posted snapshot, where `groupChanges` reads them as Added and Removed. A tile
   another step also holds cannot be taken out by a suggestion alone: the box says so and offers Rebuild from here.

   `GroupChangeMarks` draws what a suggestion changes in the group with CS-09's marks: in the box and on the posted suggestion. */

import * as Menu from "@radix-ui/react-dropdown-menu";
import { X } from "lucide-react";
import { Link } from "react-router-dom";

import { MarkPill } from "@/components/compose/rebuildMark";
import { isGroupSnapshot, suggestionChanges, type GroupChange, type GroupSnapshot, type SuggestedTile } from "@/lib/build/groupSnapshot";
import { WORK_COPY, type PieceSnapshot } from "@/lib/social";
import { fieldStyle } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { SPACE_COMPACT as SPACE } from "@/lib/theme/space";
import { t } from "@/lib/theme/tokens";
import { body, label as labelType } from "@/lib/theme/type";
import { suggestableItems } from "@/pages/site/compose/addItems";
import { MenuContent } from "@/pages/site/compose/ComposeMenu";
import { MenuRow } from "@/pages/site/compose/MenuRow";
import { menuSurface } from "@/pages/site/compose/refinedStyles";
import { QUIET_LINE } from "@/pages/site/compose/tileRecipes";

import { IconAction, TextAction, target } from "./commentControls";
import type { WorkDraft } from "./CommentWork";
import type { PieceView } from "./pieces";

export const GROUP_EDIT_COPY = {
  inStep: (number: string) => `Tiles in Step ${number}`,
  addTile: "Add a tile",
  takeOut: "Take out",
  putBack: "Put back",
  removeAdded: (name: string) => `Remove ${name}`,
  name: "Name",
  words: "What it holds",
  untitled: (kind: string) => `New ${kind.toLowerCase()}`,
  added: "Added",
  takenOut: "Taken out",
  changed: "Changed",
  moved: "Moved",
  reaches: (tile: string, steps: string) => `${tile} is also used by ${steps}. A change that reaches another step is a rebuild.`,
  changes: "What this suggestion changes",
} as const;

type SuggestionDraft = Extract<WorkDraft, { kind: "suggestion" }>;

const ROW = { display: "flex", alignItems: "center", gap: SPACE.xs, minWidth: 0, flexWrap: "wrap" } as const;
const NAME = { ...body, color: t.text, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } as const;

const listOf = (names: readonly string[]): string => (names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`);

function SmallField({ label, value, onChange, phone }: { label: string; value: string; onChange: (value: string) => void; phone: boolean }) {
  const { state, handlers } = useInteractive<HTMLInputElement>();
  return (
    <input
      type="text"
      aria-label={label}
      placeholder={label}
      value={value}
      maxLength={200}
      onChange={(event) => onChange(event.target.value)}
      {...handlers}
      style={{ ...fieldStyle(state), ...body, flex: "1 1 160px", minWidth: 0, minHeight: target(phone), padding: "0 9px" }}
    />
  );
}

/** The add menu, limited to what a step can carry. */
function AddTileMenu({ onAdd, phone }: { onAdd: (tile: SuggestedTile) => void; phone: boolean }) {
  return (
    <Menu.Root>
      <Menu.Trigger asChild>
        <button type="button" data-testid="suggest-add-tile" style={{ ...body, alignSelf: "flex-start", minHeight: target(phone), padding: "0 10px", background: "transparent", color: t.text, border: `1px solid ${t.controlBorder}`, borderRadius: 6, cursor: "pointer" }}>
          {GROUP_EDIT_COPY.addTile}
        </button>
      </Menu.Trigger>
      <Menu.Portal>
        <MenuContent align="start" sideOffset={4} style={menuSurface()} aria-label={GROUP_EDIT_COPY.addTile}>
          {suggestableItems().map((item) => (
            <MenuRow key={item.key} phone={phone} hint={item.line} onSelect={() => onAdd({ key: item.key, type: item.type, name: "", text: "" })}>
              {item.name}
            </MenuRow>
          ))}
        </MenuContent>
      </Menu.Portal>
    </Menu.Root>
  );
}

/** The tiles of the group in the suggestion box: Take out and Put back, the tiles added, and Add a tile. Null for a group it cannot edit. */
export function GroupEditor({ draft, view, edited, build, onChange, phone }: { draft: SuggestionDraft; view: PieceView; edited: PieceSnapshot; build: { slug: string }; onChange: (draft: WorkDraft | null) => void; phone: boolean }) {
  const live = view.snapshot as GroupSnapshot;
  if (view.key.kind !== "step" || !isGroupSnapshot(live) || live.more) return null;
  const added = draft.added ?? [];
  const takenOut = draft.takenOut ?? [];
  const toggle = (id: string) => onChange({ ...draft, takenOut: takenOut.includes(id) ? takenOut.filter((one) => one !== id) : [...takenOut, id] });
  const setAdded = (next: SuggestedTile[]) => onChange({ ...draft, added: next });
  const nameOf = (key: string) => suggestableItems().find((item) => item.key === key)?.name ?? key;
  /* A tile another step also holds: taking it out reaches that step too, so it is a rebuild, not a suggestion. */
  const reaching = takenOut.flatMap((id) => {
    const others = view.reach?.[id] ?? [];
    const tile = live.children?.find((one) => one.id === id);
    return tile && others.length > 0 ? [GROUP_EDIT_COPY.reaches(`Step ${tile.number}`, listOf(others.map((number) => `Step ${number}`)))] : [];
  });
  const changes = suggestionChanges(edited);
  return (
    <div data-testid="suggest-group" style={{ display: "flex", flexDirection: "column", gap: SPACE.xs, minWidth: 0 }}>
      <p style={{ ...labelType, color: t.text2, margin: 0 }}>{GROUP_EDIT_COPY.inStep(live.number ?? view.badge)}</p>
      {(live.children ?? []).map((tile) => {
        const out = takenOut.includes(tile.id);
        return (
          <div key={tile.id} data-testid="suggest-tile" data-taken-out={out ? "true" : undefined} style={ROW}>
            <span style={{ ...NAME, flex: "1 1 auto", color: out ? t.text2 : t.text, textDecoration: out ? "line-through" : "none" }}>{[`Step ${tile.number}`, tile.title].filter(Boolean).join(" · ")}</span>
            {out ? <MarkPill kind="removed" words={GROUP_EDIT_COPY.takenOut} /> : null}
            <TextAction label={out ? GROUP_EDIT_COPY.putBack : GROUP_EDIT_COPY.takeOut} phone={phone} testId={out ? "suggest-put-back" : "suggest-take-out"} onPress={() => toggle(tile.id)} />
          </div>
        );
      })}
      {added.map((tile, i) => {
        const shown = tile.name.trim() || GROUP_EDIT_COPY.untitled(nameOf(tile.key));
        const set = (patch: Partial<SuggestedTile>) => setAdded(added.map((one, at) => (at === i ? { ...one, ...patch } : one)));
        return (
          <div key={`added-${i}`} data-testid="suggest-added" style={{ display: "flex", flexDirection: "column", gap: SPACE.xs, minWidth: 0 }}>
            <div style={ROW}>
              <span style={{ ...NAME, flex: "1 1 auto" }}>{nameOf(tile.key)}</span>
              <MarkPill kind="added" words={GROUP_EDIT_COPY.added} />
              <IconAction label={GROUP_EDIT_COPY.removeAdded(shown)} onPress={() => setAdded(added.filter((_, at) => at !== i))} phone={phone} testId="suggest-remove-added">
                <X size={14} strokeWidth={1.5} aria-hidden />
              </IconAction>
            </div>
            <div style={ROW}>
              <SmallField label={`${GROUP_EDIT_COPY.name}, ${shown}`} value={tile.name} onChange={(name) => set({ name })} phone={phone} />
              <SmallField label={`${GROUP_EDIT_COPY.words}, ${shown}`} value={tile.text} onChange={(text) => set({ text })} phone={phone} />
            </div>
          </div>
        );
      })}
      <AddTileMenu phone={phone} onAdd={(tile) => setAdded([...added, tile])} />
      {reaching.map((line) => (
        <p key={line} data-testid="suggest-reaches" style={{ ...QUIET_LINE, color: t.text }}>
          {line}{" "}
          <Link to={`/rebuild/${build.slug}#step-${encodeURIComponent(view.key.kind === "step" ? view.key.id : "")}`} style={{ color: t.text, textDecoration: "underline", textUnderlineOffset: 3 }}>
            {/* The same words the box offers for an edit that spans more than one piece. */}
            {WORK_COPY.rebuildHere}
          </Link>
        </p>
      ))}
      <GroupChangeMarks changes={changes} snapshot={edited} />
    </div>
  );
}

const MARK: Record<GroupChange["kind"], { kind: "added" | "removed" | "changed" | "moved"; words: string }> = {
  added: { kind: "added", words: GROUP_EDIT_COPY.added },
  removed: { kind: "removed", words: GROUP_EDIT_COPY.takenOut },
  edited: { kind: "changed", words: GROUP_EDIT_COPY.changed },
  moved: { kind: "moved", words: GROUP_EDIT_COPY.moved },
};

/** Each tile a suggestion changes in the group, with its CS-09 mark: "Added · Step 2.4 · tickets.csv". Nothing when no tile changes. */
export function GroupChangeMarks({ changes, snapshot }: { changes: readonly GroupChange[]; snapshot: PieceSnapshot }) {
  const tiles = changes.filter((change) => change.role !== "instruction");
  if (tiles.length === 0) return null;
  const titleOf = (change: GroupChange) => [...(snapshot.children ?? []), ...(snapshot.was?.children ?? [])].find((tile) => tile.id === change.id)?.title ?? null;
  return (
    <ul data-testid="suggest-marks" aria-label={GROUP_EDIT_COPY.changes} style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 4 }}>
      {tiles.map((change) => (
        <li key={`${change.kind}:${change.id}`} data-testid="suggest-mark" data-mark={change.kind} style={ROW}>
          <MarkPill kind={MARK[change.kind].kind} words={MARK[change.kind].words} />
          <span style={{ ...NAME, color: t.text2 }}>{[`Step ${change.number}`, titleOf(change)].filter(Boolean).join(" · ")}</span>
        </li>
      ))}
    </ul>
  );
}
