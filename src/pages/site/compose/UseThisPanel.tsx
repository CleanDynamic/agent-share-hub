/* CS-08: Use this. The builder's build, in the composer, with the suggested piece beside their own.

   Two versions when the step has not changed since the suggestion ("Step 4 now" and "@kofi's suggestion"); three when it has (as it
   was when suggested, the suggestion, as it is now), with three ways to take it. Each version is the shared piece tile with the
   notepad layer and the changes marked. The panel decides nothing: `versionsOf` and `choicesOf` (src/lib/build/useThis.ts) do, and the
   page writes the choice as one history step, so Undo works as for any edit. Nothing is overwritten silently: every outcome is a
   button that names it, and Keep mine writes the credit only. */

import { PieceView } from "@/components/build/PieceView";
import { RecipeButton } from "./modalRecipes";
import { USE_THIS_COPY, choicesOf, creditDay, type Choice, type Versions } from "@/lib/build/useThis";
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
}

const LABEL: Record<Choice, string> = { use: USE_THIS_COPY.use, both: USE_THIS_COPY.both, only: USE_THIS_COPY.suggestionOnly, mine: USE_THIS_COPY.keepMine };

const QUIET = { ...body, color: t.text2, margin: 0 } as const;

export function UseThisPanel({ versions, place, badge, who, suggestedAt, note, busy = false, phone, onChoose, onClose }: UseThisPanelProps) {
  if (!versions || !place) {
    return (
      <section data-testid="use-this" aria-label={USE_THIS_COPY.button} style={{ display: "flex", flexDirection: "column", gap: SPACE.sm, minWidth: 0 }}>
        <p data-testid="use-this-gone" role="status" style={QUIET}>
          {USE_THIS_COPY.gone}
        </p>
        <div>
          <RecipeButton small phone={phone} onClick={onClose}>
            {USE_THIS_COPY.keepMine}
          </RecipeButton>
        </div>
      </section>
    );
  }
  const three = versions.kind === "three";
  const choices = choicesOf(versions);
  const tile = (testId: string, snapshot: Versions["was"], eyebrow: string, marked: Versions["marked"] | null, foot?: string) => (
    <div key={testId} style={{ minWidth: 0, flex: "1 1 0", display: "flex", flexDirection: "column", gap: SPACE.xs }}>
      <PieceView testId={testId} piece={{ kind: "step", id: testId }} build={{ slug: null }} saved={snapshot} prefer="saved" badge={badge} name={`${place}, ${eyebrow}`} mark={eyebrow} marked={marked} phone={phone} noLink note={foot ? <span style={{ ...QUIET, fontFamily: "monospace", fontSize: 12 }}>{foot}</span> : null} />
    </div>
  );
  return (
    <section data-testid="use-this" aria-label={USE_THIS_COPY.button} style={{ display: "flex", flexDirection: "column", gap: SPACE.sm, minWidth: 0 }}>
      <p data-testid="use-this-line" role="status" style={{ ...body, color: t.text, margin: 0 }}>
        {three ? USE_THIS_COPY.threeLine(place, who) : USE_THIS_COPY.twoLine(place, who)}
      </p>
      <div data-testid="use-this-versions" data-versions={three ? 3 : 2} style={{ display: "flex", flexDirection: phone ? "column" : "row", gap: SPACE.sm, minWidth: 0 }}>
        {three
          ? [
              tile("version-was", versions.was, USE_THIS_COPY.asSuggested(who), null, creditDay(suggestedAt)),
              tile("version-suggestion", versions.suggestion, USE_THIS_COPY.suggestionOf(who), versions.marked, note ?? undefined),
              tile("version-now", versions.now, USE_THIS_COPY.now(place), versions.markedNow, USE_THIS_COPY.yourEdit("")),
            ]
          : [tile("version-now", versions.now, USE_THIS_COPY.now(place), null), tile("version-suggestion", versions.suggestion, USE_THIS_COPY.suggestionOf(who), versions.marked, note ?? undefined)]}
      </div>
      <div data-testid="use-this-choices" style={{ display: "flex", flexWrap: "wrap", gap: SPACE.xs }}>
        {choices.map((choice, index) => (
          <RecipeButton key={choice} small phone={phone} variant={index === 0 ? "primary" : "secondary"} disabled={busy} data-testid={`use-${choice}`} onClick={() => onChoose(choice)}>
            {LABEL[choice]}
          </RecipeButton>
        ))}
        {!three ? (
          <RecipeButton small phone={phone} disabled={busy} data-testid="use-close" onClick={onClose}>
            {USE_THIS_COPY.keepMine}
          </RecipeButton>
        ) : null}
      </div>
      <p style={{ ...QUIET, fontSize: 13 }}>{USE_THIS_COPY.after(place, who)}</p>
    </section>
  );
}
