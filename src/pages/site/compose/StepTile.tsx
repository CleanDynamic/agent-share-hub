/* MS-05 — the map's tile: the List's own card (README Decision 14), drawn through `ListTile` with `variant="map"`.

   No markup lives here. `BuildList.tsx` exports the card dispatcher the List itself draws with (`ListTile`), the Result's
   card (`ListResultTile`) and `TileVariantContext`, which tells a card it is on the map: it then leaves out the drag handle,
   the List's menu, the colour button, the footer link, Uses chips and nest buttons, shows the map's number, and draws only
   the parts in `show`. The List's handlers the map has no use for are no-ops: nothing on the map edits a step.

   LC-07 (LC-03's Maps, R4): a tile that is an output a later step takes in wears its colour on the map: a 2px left edge (drawn
   here, over the card, so the card keeps its size), its title in the colour and "Used in …" at the right of its kind line
   (`TileHeader`). The colour is the List's, from the one reader of a step's ins and outs (`outputUseOf`). */

import { SaidAboveProvider } from "@/lib/build/saidAbove";
import { saidByStep } from "@/lib/build/saidSources";
import { useMemo, type ReactNode } from "react";

import { useResolvedTheme } from "@/contexts/ThemeContext";
import type { Step } from "@/lib/build/graph";
import type { MapTilePart } from "@/lib/build/mapLayout";
import { outputUseOf } from "@/lib/build/stepEdges";
import { r } from "@/lib/theme/radius";

import { fileInk } from "./canvasRecipes";

import { ListResultTile, ListTile, TileVariantContext, type BuildListProps, type TileVariant } from "./BuildList";
import type { ListResult } from "./buildListModel";

const none = () => undefined;
const no = async () => false;
const NO_DIVIDERS = new Map();
const NO_IDS: ReadonlySet<string> = new Set();

export interface StepTileProps {
  /** A top-level step, or a Result (which isn't a step: `ListResult`). */
  tile: { step: Step } | { result: ListResult };
  /** The build's top-level steps, for the numbers a tile's foot names ("made by prompt 1"). */
  steps: readonly Step[];
  /** File and tool names by node id, as the List has them. */
  names?: Readonly<Record<string, string>>;
  variant?: TileVariant["variant"];
  show?: readonly MapTilePart[];
  badge?: string;
  menu?: ReactNode;
  /** MS-10: the tile's indent level in its box: an indented tile's title is one step smaller. */
  level?: number;
  selected?: boolean;
  onSelect?: (id: string) => void;
  /** SW-03 P1: the files each step made, by step id, which the map's tile counts in its foot ("2 outputs"). */
  outputs?: BuildListProps["outputs"];
  /** LC-07: room at the right of the kind line for what the map draws over the tile's top right corner. */
  headRoom?: number;
}

/** LC-07: what a map tile says of itself as an output: its colour, its colour's place and where it is used. Undefined when nothing takes it in. */
function mapOutputOf(step: Step, steps: readonly Step[], names: Readonly<Record<string, string>>, theme: Parameters<typeof fileInk>[1]): { ink: string; usedIn: string; order: number } | undefined {
  const use = outputUseOf(step, { steps, names }, [], step.id);
  return use ? { ink: fileInk(use.order, theme), usedIn: use.line, order: use.order } : undefined;
}

/** One tile as the List draws it, for the map. */
const NO_NAMES: Readonly<Record<string, string>> = {};

export function StepTile({ tile, steps, names = NO_NAMES, variant = "map", show, badge, menu, level, selected = false, onSelect = none, outputs, headRoom }: StepTileProps) {
  const id = "step" in tile ? tile.step.id : tile.result.id;
  const props = useMemo<BuildListProps>(
    () => ({
      phone: false,
      steps,
      dividers: NO_DIVIDERS,
      names,
      suggestions: [],
      intoResult: NO_IDS,
      results: [],
      selectedId: selected ? id : null,
      onSelect,
      onRename: none,
      onMove: none,
      onRemove: none,
      onAccept: none,
      onDismiss: none,
      onAddPrompt: no,
      onAddAgentPrompt: no,
      onAddAgentTo: none,
      outputs,
    }),
    [steps, names, selected, id, onSelect, outputs],
  );
  const theme = useResolvedTheme();
  const step = "step" in tile ? tile.step : null;
  const output = useMemo(() => (variant === "map" && step ? mapOutputOf(step, steps, names, theme) : undefined), [variant, step, steps, names, theme]);
  const context = useMemo<TileVariant>(() => ({ variant, show, badge, menu, level, output, headRoom }), [variant, show, badge, menu, level, output, headRoom]);
  const card = step ? (
    <SaidAboveProvider said={saidByStep(step)}>
      <ListTile step={step} index={0} last props={props} />
    </SaidAboveProvider>
  ) : "result" in tile ? <ListResultTile result={tile.result} selected={selected} onSelect={onSelect} /> : null;
  return (
    <TileVariantContext.Provider value={context}>
      {output ? (
        <div data-output-tile="" data-output-order={output.order} style={{ position: "relative" }}>
          {card}
          <span aria-hidden="true" data-testid="map-output-edge" data-output-ink={output.ink} style={{ position: "absolute", inset: 0, borderRadius: r.panel, boxShadow: `inset 2px 0 0 ${output.ink}`, pointerEvents: "none" }} />
        </div>
      ) : (
        card
      )}
    </TileVariantContext.Provider>
  );
}
