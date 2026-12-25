/* CN-03 H8, H15, H26: what a step knows of where it travelled, on its count row, and the step in each rebuild under it.

   The page that read the step's links hands them down (`StepReachProvider`, the build page): its unseen comments, its posts and the
   rebuilds that changed it. Where no page gives them (the composer, the dev pages without `reach`), nothing changes: the row is
   today's.

   - THE ROW (`StepCountRow`) is drawn inside `TileFooter`'s facts span: the same element, the same mono meta type and colour. Its new
     parts are links, underlined and nothing more; Rebuilds opens the rebuilds in place, so it is a button drawn as the row's link,
     with aria-expanded.
   - THE REBUILDS (`StepRebuildsPanel`) are CS-08's version columns (`PieceView` with the words marked, as `UseThisPanel` lays them
     out), read only: no line and no buttons. One column per rebuild, oldest first, three at a time, then "<n> more". Each column's
     step has its own piece menu, with only Add to a draft and Rebuild from here, acting on the rebuild. The count row is its heading
     (F6), so it has none. */

import { createContext, useContext, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { Link } from "react-router-dom";

import { PieceMenu } from "@/components/build/PieceMenu";
import { PieceView } from "@/components/build/PieceView";
import { PieceActionsProvider, type PieceActions } from "@/components/build/pieceActions";
import { pieceAddress } from "@/lib/build/addresses";
import { EDGE_TABS_LAYER } from "@/lib/build/edgeStack";
import { NO_REACH, STEP_REACH_COPY, countRowParts, reachOf, type CountPart, type StepReach, type Unseen } from "@/lib/build/stepReach";
import { REBUILD_COLUMNS, STEP_REBUILDS_COPY, type StepRebuild } from "@/lib/build/stepRebuilds";
import type { PieceCount } from "@/lib/social/work";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { SPACE_COMPACT as SPACE } from "@/lib/theme/space";
import { FOOT_FACTS } from "@/pages/site/compose/tileRecipes";

export interface StepReachValue {
  slug: string;
  /** Each step's comments the reader has not seen, oldest first. Absent: not known (signed out, or no read points yet). */
  unseen?: ReadonlyMap<string, readonly Unseen[]>;
  /** Each step's posts, newest first. */
  posts?: ReadonlyMap<string, readonly string[]>;
  /** Each step's rebuilds that changed it, oldest first. */
  rebuilds?: ReadonlyMap<string, readonly StepRebuild[]>;
  /** The reader opens a step's thread at a comment: its read point moves (Decision 8). */
  onOpenThread?: (nodeId: string) => void;
  /** VW-02: "1 suggestion" pressed: the suggestion viewer, on the first open one of these steps. Absent: the count is words. */
  onOpenSuggestions?: (nodeIds: readonly string[], from: HTMLElement) => void;
  /** What a column's menu does: Add to a draft and Rebuild from here, on the rebuild. */
  actionsFor?: (rebuild: StepRebuild) => PieceActions;
  /** The step whose rebuilds start open: the dev page's `&rebuilds=<id>`, so the fit check can film them. */
  openRebuilds?: string;
}

const Context = createContext<StepReachValue | null>(null);

export function StepReachProvider({ value, children }: { value: StepReachValue | null; children: ReactNode }) {
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export const useStepReachValue = (): StepReachValue | null => useContext(Context);

/** The reach of a step's group (`groupCountIds`, the step first). Nothing where no page gives it. */
export function useStepReach(ids: readonly string[]): StepReach {
  const value = useContext(Context);
  const key = ids.join("|");
  return useMemo(() => (value ? reachOf(key ? key.split("|") : [], value) : NO_REACH), [value, key]);
}

/* Underlined and nothing more; one layer above the tile's edge tabs (see `EDGE_TABS_LAYER`). */
const LINK: CSSProperties = { color: "inherit", font: "inherit", textDecoration: "underline", textUnderlineOffset: 3, borderRadius: 4, position: "relative", zIndex: EDGE_TABS_LAYER + 1 };

function PartLink({ part, slug, stepId, onOpen }: { part: Extract<CountPart, { key: "newComments" | "posts" }>; slug: string; stepId: string; onOpen?: (nodeId: string) => void }) {
  const { state, handlers } = useInteractive<HTMLAnchorElement>();
  const to = part.key === "posts" ? part.to : pieceAddress(slug, { kind: "comment", id: part.commentId });
  if (!to) return <>{part.words}</>;
  return (
    <Link
      to={to}
      title={part.title}
      aria-label={`${part.words}. ${part.title}`}
      data-testid={`step-reach-${part.key === "posts" ? "posts" : "new-comments"}`}
      onClick={(event) => {
        event.stopPropagation();
        if (part.key === "newComments") onOpen?.(stepId);
      }}
      {...handlers}
      style={{ ...LINK, ...ring(state.focusVisible) }}
    >
      {part.words}
    </Link>
  );
}

function RebuildsToggle({ part, open, controls, onToggle }: { part: Extract<CountPart, { key: "rebuilds" }>; open: boolean; controls: string; onToggle: () => void }) {
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  return (
    <button
      type="button"
      title={part.title}
      aria-expanded={open}
      aria-controls={controls}
      data-testid="step-reach-rebuilds"
      onClick={(event) => {
        event.stopPropagation();
        onToggle();
      }}
      {...handlers}
      style={{ ...LINK, background: "none", border: 0, padding: 0, margin: 0, cursor: "pointer", ...ring(state.focusVisible) }}
    >
      {part.words}
    </button>
  );
}

function SuggestionsButton({ words, onOpen }: { words: string; onOpen: (from: HTMLElement) => void }) {
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  return (
    <button
      type="button"
      title={STEP_REACH_COPY.suggestionsTitle}
      data-testid="step-reach-suggestions"
      onClick={(event) => {
        event.stopPropagation();
        onOpen(event.currentTarget);
      }}
      {...handlers}
      style={{ ...LINK, background: "none", border: 0, padding: 0, margin: 0, cursor: "pointer", ...ring(state.focusVisible) }}
    >
      {words}
    </button>
  );
}

/**
 * The count row's words, its new parts as links, " · " between: drawn inside the footer's facts span, so it keeps that span's type,
 * colour, line and place. `lead` is what the row already says before it (the step's own facts), plain. `ids`: the steps the row counts.
 */
export function StepCountRow({ parts, lead, stepId, ids = [stepId], open, controls, onToggle }: { parts: readonly CountPart[]; lead: readonly string[]; stepId: string; ids?: readonly string[]; open: boolean; controls: string; onToggle: () => void }) {
  const value = useStepReachValue();
  const words: ReactNode[] = [...lead];
  for (const part of parts) {
    if ((part.key === "newComments" || part.key === "posts") && value) words.push(<PartLink key={part.key} part={part} slug={value.slug} stepId={stepId} onOpen={value.onOpenThread} />);
    else if (part.key === "rebuilds") words.push(<RebuildsToggle key={part.key} part={part} open={open} controls={controls} onToggle={onToggle} />);
    else if (part.key === "suggestions" && value?.onOpenSuggestions) words.push(<SuggestionsButton key={part.key} words={part.words} onOpen={(from) => value.onOpenSuggestions?.(ids, from)} />);
    else words.push(part.words);
  }
  return (
    <span data-testid="step-count-row" style={{ display: "contents" }}>
      {/* Each part whole: where the row takes two lines, it breaks between parts, never inside one. */}
      {words.map((word, at) => (
        <span key={at} style={{ display: "contents" }}>
          {at > 0 ? " · " : null}
          <span style={{ whiteSpace: "nowrap" }}>{word}</span>
        </span>
      ))}
    </span>
  );
}

/** The parts of a tile's row, from its counts and its reach. */
export function useCountRowParts(input: { count: PieceCount | null; used: boolean; ids: readonly string[]; onMap: boolean }): CountPart[] {
  const reach = useStepReach(input.ids);
  return useMemo(() => countRowParts({ count: input.count, used: input.used, reach, onMap: input.onMap }), [input.count, input.used, reach, input.onMap]);
}

/** One rebuild's copy of the step: its own tile, the words marked against this build's, and its own menu. */
function RebuildColumn({ rebuild, place, phone }: { rebuild: StepRebuild; place: string; phone: boolean }) {
  const value = useStepReachValue();
  const eyebrow = STEP_REBUILDS_COPY.column(rebuild.handle, rebuild.at);
  const actions = useMemo<PieceActions>(() => ({ ...(value?.actionsFor?.(rebuild) ?? {}), only: ["addToDraft", "rebuild"] }), [value, rebuild]);
  const name = `${place}, ${eyebrow}`;
  return (
    <div data-testid="step-rebuild" style={{ minWidth: 0, flex: "1 1 0", display: "flex", flexDirection: "column", gap: SPACE.xs }}>
      <PieceActionsProvider value={actions}>
        <PieceView
          testId={`step-rebuild-${rebuild.buildId}`}
          piece={{ kind: "step", id: rebuild.nodeId }}
          build={{ id: rebuild.buildId, slug: rebuild.slug, title: rebuild.title }}
          saved={rebuild.snapshot}
          prefer="saved"
          badge={rebuild.number ?? place.replace(/^Step /, "")}
          name={name}
          mark={eyebrow}
          marked={rebuild.marked}
          phone={phone}
          noLink
          menu={<PieceMenu size="step" piece={{ id: rebuild.nodeId, name }} build={{ id: rebuild.buildId, slug: rebuild.slug, title: rebuild.title }} phone={phone} />}
        />
      </PieceActionsProvider>
    </div>
  );
}

/** The step in each rebuild that changed it, under the step: three columns at a time, then "<n> more". */
export function StepRebuildsPanel({ id, rebuilds, place, phone, indent = 0 }: { id: string; rebuilds: readonly StepRebuild[]; place: string; phone: boolean; indent?: number }) {
  const [shown, setShown] = useState(REBUILD_COLUMNS);
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  const left = rebuilds.length - shown;
  const rows: StepRebuild[][] = [];
  for (let at = 0; at < Math.min(shown, rebuilds.length); at += REBUILD_COLUMNS) rows.push(rebuilds.slice(at, Math.min(at + REBUILD_COLUMNS, shown)));
  return (
    <section id={id} data-testid="step-rebuilds" role="group" aria-label={STEP_REBUILDS_COPY.panel(place)} style={{ display: "flex", flexDirection: "column", gap: SPACE.sm, minWidth: 0, paddingLeft: indent }}>
      {rows.map((row, at) => (
        <div key={at} data-testid="step-rebuilds-row" style={{ display: "flex", flexDirection: phone ? "column" : "row", gap: SPACE.sm, minWidth: 0 }}>
          {row.map((rebuild) => (
            <RebuildColumn key={rebuild.buildId} rebuild={rebuild} place={place} phone={phone} />
          ))}
          {!phone ? Array.from({ length: REBUILD_COLUMNS - row.length }, (_, gap) => <div key={`gap-${gap}`} aria-hidden="true" style={{ flex: "1 1 0", minWidth: 0 }} />) : null}
        </div>
      ))}
      {left > 0 ? (
        <div>
          <button
            type="button"
            data-testid="step-rebuilds-more"
            onClick={(event) => {
              event.stopPropagation();
              setShown((was) => was + REBUILD_COLUMNS);
            }}
            {...handlers}
            style={{ ...FOOT_FACTS, flexGrow: 0, textDecoration: "underline", textUnderlineOffset: 3, background: "none", border: 0, padding: 0, borderRadius: 4, cursor: "pointer", ...ring(state.focusVisible) }}
          >
            {STEP_REBUILDS_COPY.more(left)}
          </button>
        </div>
      ) : null}
    </section>
  );
}
