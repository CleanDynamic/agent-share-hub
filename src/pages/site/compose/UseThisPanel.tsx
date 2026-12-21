/* CS-08: Use this. The builder's build, in the composer, with the suggested piece beside their own.

   Two versions when the step has not changed since the suggestion ("Step 4 now" and "@kofi's suggestion"); three when it has (as it
   was when suggested, the suggestion, as it is now), with three ways to take it. Each version is the shared piece tile with the
   notepad layer and the changes marked. The panel decides nothing: `versionsOf` and `choicesOf` (src/lib/build/useThis.ts) do, and the
   page writes the choice as one history step, so Undo works as for any edit. Nothing is overwritten silently: every outcome is a
   button that names it, and Keep mine writes the credit only. */

import { PieceView } from "@/components/build/PieceView";
import { RecipeButton } from "./modalRecipes";
import { MarkPill } from "@/components/compose/rebuildMark";
import type { GroupTileSnap } from "@/lib/build/groupSnapshot";
import { USE_THIS_COPY, choicesOf, creditDay, isTaken, type Choice, type Takes, type TileVersion, type Versions } from "@/lib/build/useThis";
import { SPACE_COMPACT as SPACE } from "@/lib/theme/space";
import { t } from "@/lib/theme/tokens";
import { body } from "@/lib/theme/type";

export interface UseThisPanelProps {
  versions: Versions | null;
  /** "Step 4", from the page's own numbering. Null when the suggestion has nowhere to go. */
  place: string | null;
  badge: string;
  /** The suggester's handle, without the @. */
  who: string;
  /** When the suggestion was made, and when the builder last edited the step (an ISO time), for the footers. */
  suggestedAt?: string;
  note?: string | null;
  busy?: boolean;
  phone: boolean;
  onChoose: (choice: Choice) => void;
  onClose: () => void;
  /** SW-03a P2: the suggestion's changes to the group, tile by tile; empty for a suggestion of the words alone. */
  tiles?: readonly TileVersion[];
  takes?: Takes;
  onTake?: (key: string, choice: "take" | "leave") => void;
  onUseTaken?: () => void;
  /** CN-02 H22: other words for the same panel (a rebuild's source changed a step). Absent: a suggestion's. */
  words?: UseThisWords;
}

/** Every word the two- and three-version panel says. */
export interface UseThisWords {
  line: string;
  /** The three tiles' eyebrows: as it was, the incoming version, the step now. */
  was: string;
  incoming: string;
  now: string;
  labels: Record<Choice, string>;
  keepMine: string;
  /** The line under the buttons; null: none. */
  after: string | null;
  /** When there is nothing to take. */
  gone: string;
}

const LABEL: Record<Choice, string> = { use: USE_THIS_COPY.use, both: USE_THIS_COPY.both, only: USE_THIS_COPY.suggestionOnly, mine: USE_THIS_COPY.keepMine };

/** A suggestion's words. */
const suggestionWords = (place: string, who: string, three: boolean): UseThisWords => ({
  line: three ? USE_THIS_COPY.threeLine(place, who) : USE_THIS_COPY.twoLine(place, who),
  was: USE_THIS_COPY.asSuggested(who),
  incoming: USE_THIS_COPY.suggestionOf(who),
  now: USE_THIS_COPY.now(place),
  labels: LABEL,
  keepMine: USE_THIS_COPY.keepMine,
  after: USE_THIS_COPY.after(place, who),
  gone: USE_THIS_COPY.gone,
});

const QUIET = { ...body, color: t.text2, margin: 0 } as const;

export function UseThisPanel({ versions, place, badge, who, suggestedAt, note, busy = false, phone, onChoose, onClose, tiles = [], takes = {}, onTake, onUseTaken, words }: UseThisPanelProps) {
  if (place && tiles.length > 0) return <TilesPanel {...{ versions, place, badge, who, suggestedAt, note, busy, phone, onClose, tiles, takes, onTake, onUseTaken }} />;
  if (!versions || !place) {
    return (
      <section data-testid="use-this" aria-label={USE_THIS_COPY.button} style={{ display: "flex", flexDirection: "column", gap: SPACE.sm, minWidth: 0 }}>
        <p data-testid="use-this-gone" role="status" style={QUIET}>
          {words?.gone ?? USE_THIS_COPY.gone}
        </p>
        <div>
          <RecipeButton small phone={phone} onClick={onClose}>
            {words?.keepMine ?? USE_THIS_COPY.keepMine}
          </RecipeButton>
        </div>
      </section>
    );
  }
  const three = versions.kind === "three";
  const choices = choicesOf(versions);
  const said = words ?? suggestionWords(place, who, three);
  const tile = (testId: string, snapshot: Versions["was"], eyebrow: string, marked: Versions["marked"] | null, foot?: string) => (
    <div key={testId} style={{ minWidth: 0, flex: "1 1 0", display: "flex", flexDirection: "column", gap: SPACE.xs }}>
      <PieceView testId={testId} piece={{ kind: "step", id: testId }} build={{ slug: null }} saved={snapshot} prefer="saved" badge={badge} name={`${place}, ${eyebrow}`} mark={eyebrow} marked={marked} phone={phone} noLink note={foot ? <span style={{ ...QUIET, fontFamily: "monospace", fontSize: 12 }}>{foot}</span> : null} />
    </div>
  );
  return (
    <section data-testid="use-this" aria-label={USE_THIS_COPY.button} style={{ display: "flex", flexDirection: "column", gap: SPACE.sm, minWidth: 0 }}>
      <p data-testid="use-this-line" role="status" style={{ ...body, color: t.text, margin: 0 }}>
        {said.line}
      </p>
      <div data-testid="use-this-versions" data-versions={three ? 3 : 2} style={{ display: "flex", flexDirection: phone ? "column" : "row", gap: SPACE.sm, minWidth: 0 }}>
        {three
          ? [
              tile("version-was", versions.was, said.was, null, creditDay(suggestedAt)),
              tile("version-suggestion", versions.suggestion, said.incoming, versions.marked, note ?? undefined),
              tile("version-now", versions.now, said.now, versions.markedNow, USE_THIS_COPY.yourEdit("")),
            ]
          : [tile("version-now", versions.now, said.now, null), tile("version-suggestion", versions.suggestion, said.incoming, versions.marked, note ?? undefined)]}
      </div>
      <div data-testid="use-this-choices" style={{ display: "flex", flexWrap: "wrap", gap: SPACE.xs }}>
        {choices.map((choice, index) => (
          <RecipeButton key={choice} small phone={phone} variant={index === 0 ? "primary" : "secondary"} disabled={busy} data-testid={`use-${choice}`} onClick={() => onChoose(choice)}>
            {said.labels[choice]}
          </RecipeButton>
        ))}
        {!three ? (
          <RecipeButton small phone={phone} disabled={busy} data-testid="use-close" onClick={onClose}>
            {said.keepMine}
          </RecipeButton>
        ) : null}
      </div>
      {said.after ? <p style={{ ...QUIET, fontSize: 13 }}>{said.after}</p> : null}
    </section>
  );
}

/* ── SW-03a P2: a suggestion that changes tiles of the group ── */

const MARK = {
  added: { kind: "added", words: USE_THIS_COPY.added },
  removed: { kind: "removed", words: USE_THIS_COPY.takenOut },
  edited: { kind: "changed", words: USE_THIS_COPY.edited },
  moved: { kind: "moved", words: USE_THIS_COPY.moved },
} as const;

const CELL = { ...body, color: t.text, margin: 0, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } as const;

const tileWords = (tile: GroupTileSnap | null): string => (tile ? [`Step ${tile.number}`, tile.title].filter(Boolean).join(" · ") : USE_THIS_COPY.none);

/** Take or Leave, a pair of pressed buttons: Take until Leave is pressed. */
function TakeOrLeave({ name, taken, phone, disabled, onChange }: { name: string; taken: boolean; phone: boolean; disabled: boolean; onChange: (choice: "take" | "leave") => void }) {
  return (
    <div role="group" aria-label={USE_THIS_COPY.takeOrLeave(name)} style={{ display: "flex", gap: SPACE.xs, flexShrink: 0 }}>
      <RecipeButton small phone={phone} variant={taken ? "primary" : "secondary"} aria-pressed={taken} disabled={disabled} data-testid="tile-take" onClick={() => onChange("take")}>
        {USE_THIS_COPY.take}
      </RecipeButton>
      <RecipeButton small phone={phone} variant={taken ? "secondary" : "primary"} aria-pressed={!taken} disabled={disabled} data-testid="tile-leave" onClick={() => onChange("leave")}>
        {USE_THIS_COPY.leave}
      </RecipeButton>
    </div>
  );
}

type TilesPanelProps = Pick<UseThisPanelProps, "versions" | "badge" | "who" | "suggestedAt" | "note" | "phone" | "onClose" | "onTake" | "onUseTaken"> & { place: string; busy: boolean; tiles: readonly TileVersion[]; takes: Takes };

/**
 * The three versions lined up tile by tile: each change in a row, as it was, as suggested and as it is now, with Take or Leave
 * (Take by default). The words, when the suggestion changes them, are the first row, drawn as before above the rows.
 */
function TilesPanel({ versions, place, badge, who, note, busy, phone, onClose, tiles, takes, onTake, onUseTaken }: TilesPanelProps) {
  const words = tiles.some((tile) => tile.key === "instruction") && versions;
  return (
    <section data-testid="use-this" data-tiles={tiles.length} aria-label={USE_THIS_COPY.button} style={{ display: "flex", flexDirection: "column", gap: SPACE.sm, minWidth: 0 }}>
      <p data-testid="use-this-line" role="status" style={{ ...body, color: t.text, margin: 0 }}>
        {USE_THIS_COPY.tilesLine(place)}
      </p>
      {words ? (
        <div data-testid="use-this-versions" data-versions={versions.kind === "three" ? 3 : 2} style={{ display: "flex", flexDirection: phone ? "column" : "row", gap: SPACE.sm, minWidth: 0 }}>
          {[
            ...(versions.kind === "three" ? [{ id: "version-was", snapshot: versions.was, eyebrow: USE_THIS_COPY.asSuggested(who), marked: null }] : []),
            { id: "version-suggestion", snapshot: versions.suggestion, eyebrow: USE_THIS_COPY.suggestionOf(who), marked: versions.marked },
            { id: "version-now", snapshot: versions.now, eyebrow: USE_THIS_COPY.now(place), marked: versions.markedNow },
          ].map((version) => (
            <div key={version.id} style={{ minWidth: 0, flex: "1 1 0" }}>
              <PieceView testId={version.id} piece={{ kind: "step", id: version.id }} build={{ slug: null }} saved={{ ...version.snapshot, children: undefined }} prefer="saved" badge={badge} name={`${place}, ${version.eyebrow}`} mark={version.eyebrow} marked={version.marked} phone={phone} noLink />
            </div>
          ))}
        </div>
      ) : null}
      <div role="table" aria-label={USE_THIS_COPY.tilesLine(place)} data-testid="use-this-tiles" style={{ display: "flex", flexDirection: "column", gap: SPACE.xs, minWidth: 0 }}>
        {!phone ? (
          <div role="row" style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr) minmax(0,1fr) auto", gap: SPACE.sm }}>
            {[USE_THIS_COPY.column.was, USE_THIS_COPY.column.suggestion, USE_THIS_COPY.column.now, ""].map((head, i) => (
              <span key={i} role="columnheader" style={{ ...QUIET, fontSize: 13 }}>
                {head}
              </span>
            ))}
          </div>
        ) : null}
        {tiles.map((tile) => {
          const taken = isTaken(takes, tile.key);
          const name = tile.key === "instruction" ? USE_THIS_COPY.instruction : tileWords(tile.was ?? tile.suggested);
          const cells = tile.key === "instruction" ? [`${place} · ${USE_THIS_COPY.instruction}`, USE_THIS_COPY.suggestionOf(who), USE_THIS_COPY.now(place)] : [tileWords(tile.was), tileWords(tile.suggested), tile.done ? USE_THIS_COPY.alreadyGone : tileWords(tile.now)];
          return (
            <div key={tile.key} role="row" data-testid="use-this-tile" data-change={tile.change.kind} data-taken={taken && !tile.done ? "true" : "false"} style={phone ? { display: "flex", flexDirection: "column", gap: 4, minWidth: 0 } : { display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr) minmax(0,1fr) auto", gap: SPACE.sm, alignItems: "center" }}>
              {cells.map((cell, i) => (
                <span key={i} role="cell" style={{ ...CELL, display: "flex", alignItems: "center", gap: SPACE.xs, color: i === 1 ? t.text : t.text2 }}>
                  {i === 1 ? <MarkPill kind={MARK[tile.change.kind].kind} words={MARK[tile.change.kind].words} /> : null}
                  <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}>{phone ? `${[USE_THIS_COPY.column.was, USE_THIS_COPY.column.suggestion, USE_THIS_COPY.column.now][i]}: ${cell}` : cell}</span>
                </span>
              ))}
              <span role="cell">{tile.done ? null : <TakeOrLeave name={name} taken={taken} phone={phone} disabled={busy} onChange={(choice) => onTake?.(tile.key, choice)} />}</span>
            </div>
          );
        })}
      </div>
      {note ? <p data-testid="use-this-note" role="status" style={QUIET}>{note}</p> : null}
      <div data-testid="use-this-choices" style={{ display: "flex", flexWrap: "wrap", gap: SPACE.xs }}>
        <RecipeButton small phone={phone} variant="primary" disabled={busy} data-testid="use-taken" onClick={() => onUseTaken?.()}>
          {USE_THIS_COPY.useTaken}
        </RecipeButton>
        <RecipeButton small phone={phone} disabled={busy} data-testid="use-close" onClick={onClose}>
          {USE_THIS_COPY.keepMine}
        </RecipeButton>
      </div>
      <p style={{ ...QUIET, fontSize: 13 }}>{USE_THIS_COPY.afterTiles(place, who)}</p>
    </section>
  );
}
