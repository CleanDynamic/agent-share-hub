/* MS-12 — style and helpers in the editor (`09-style-and-helpers.png`). The pure sums are `mapLayout.ts` (`setStyle`,
   `setCollapsed`, `collapseAll`, `openAll`, `tidy`) and `canvasRecipes.ts` (`canvasReadable`); this is the editor's side.

   BOX STYLE. A selected box or region's ··· menu holds Fill (the six tints as named radio items, each with its swatch, the
   chosen one ringed), Border (Line, Dashed, None), Corners (4, 8, 12, 16), Copy style and Paste style, and Collapse or Open.
   README Decision 16 puts these in the ··· menu rather than on the bar. Each choice applies to every selected box at once,
   as one step.

   BACKGROUND. The toolbar's Background opens a popover: the four presets as named swatches, a hex field (`normaliseHex`),
   accepted only when every fill still reads on it (`canvasReadable`), and the dot grid on or off.

   TIDY previews its result in place of the layout with a line under the toolbar ("Tidy: 4 edges, 2 sizes, 1 empty box"),
   Apply and Cancel; nothing is stored until Apply, one step. COLLAPSE ALL BOXES and OPEN ALL are one step each.

   Every change goes through `editor.apply`, so the order check, undo, saving and the live region are the editor's. */

import * as Popover from "@radix-ui/react-popover";
import { useCallback, useEffect, useMemo, useRef, useState, type ButtonHTMLAttributes, type KeyboardEvent, type ReactNode, type Ref } from "react";

import { Button } from "@/components/brand/Button";
import { fitsOf, geometryOf, type MapGeometry } from "@/lib/build/mapGeometry";
import { collapseAll, MAP_BACKGROUNDS, MAP_FILLS, nodeById, openAll, setCollapsed, setStyle, tidy, type MapFill, type MapLayout, type MapStyle, type TidyResult } from "@/lib/build/mapLayout";
import { mapLinks, routeLines, type LineResult } from "@/lib/build/mapLines";
import type { Step } from "@/lib/build/graph";
import type { MapPieceLike } from "@/lib/build/sessionMap";
import { normaliseHex } from "@/lib/theme/partColour";
import { t } from "@/lib/theme/tokens";
import { DM_MONO, FIGTREE, textStep } from "@/lib/theme/type";

import { BACKGROUND_MENU, backgroundOf, CANVAS_BACKGROUNDS, canvasReadable, DEFAULT_FILL, fillFor, swatchStyle, type CanvasBackground } from "./canvasRecipes";
import type { MoreItem } from "./MapShaping";
import { RecipeButton } from "./modalRecipes";
import { menuSurface, text } from "./refinedStyles";
import type { MapEditor } from "./useMapEditor";

const FILL_NAMES: Record<MapFill, string> = { none: "No", grey: "Grey", green: "Green", amber: "Amber", blue: "Blue", violet: "Violet" };
const BACKGROUND_NAMES: Record<CanvasBackground, string> = { grey: "Grey", dusk: "Dusk", slate: "Slate", paper: "Paper" };
const BORDERS = ["line", "dashed", "none"] as const;
const BORDER_NAMES: Record<(typeof BORDERS)[number], string> = { line: "Line", dashed: "Dashed", none: "None" };
const CORNERS = [4, 8, 12, 16] as const;
const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

/** Every sentence style and the helpers say. */
export const MAP_STYLE_COPY = {
  fill: "Fill",
  border: "Border",
  corners: "Corners",
  fillName: (fill: MapFill) => (fill === "none" ? "No fill" : `${FILL_NAMES[fill]} fill`),
  borderName: (border: (typeof BORDERS)[number]) => BORDER_NAMES[border],
  borderLabel: (border: (typeof BORDERS)[number]) => (border === "none" ? "No border" : `${BORDER_NAMES[border]} border`),
  cornersLabel: (px: number) => `Corners ${px}`,
  styled: (name: string) => `${name} restyled.`,
  copyStyle: "Copy style",
  pasteStyle: "Paste style",
  copied: (name: string) => `Style of ${name} copied.`,
  pasted: (count: number) => `Style pasted on ${plural(count, "box", "boxes")}.`,
  nothingCopied: "Copy a style first.",
  copyOne: "Select one box to copy its style.",
  collapse: "Collapse",
  open: "Open",
  collapsed: (name: string) => `${name} collapsed.`,
  opened: (name: string) => `${name} opened.`,
  collapseAll: "Collapse all boxes",
  openAll: "Open all",
  allCollapsed: "Every box collapsed.",
  allOpened: "Every box opened.",
  background: "Background",
  backgroundName: (key: CanvasBackground) => BACKGROUND_NAMES[key],
  hex: "Hex colour",
  hexPlaceholder: "#RRGGBB",
  useHex: "Use",
  badHex: "Enter a colour as #RRGGBB.",
  unreadable: "Text wouldn't be readable on that colour.",
  dotGrid: "Dot grid",
  backgroundSet: (name: string) => `Background ${name}.`,
  dotsOn: "Dot grid on.",
  dotsOff: "Dot grid off.",
  tidy: "Tidy",
  tidyBar: "Tidy preview",
  /** "Tidy: 4 edges, 2 sizes, 1 empty box". */
  tidyCount: (result: Pick<TidyResult, "edges" | "sizes" | "lines" | "empty">) =>
    `Tidy: ${[
      result.edges ? plural(result.edges, "edge") : null,
      result.sizes ? plural(result.sizes, "size") : null,
      result.lines ? plural(result.lines, "line") : null,
      result.empty ? plural(result.empty, "empty box", "empty boxes") : null,
    ]
      .filter(Boolean)
      .join(", ")}`,
  tidied: (count: string) => `${count.replace(/^Tidy: /, "Tidied: ")}.`,
  nothingToTidy: "Nothing to tidy.",
  apply: "Apply",
  cancel: "Cancel",
  close: "Close",
};

export interface StyleInput {
  editor: MapEditor;
  /** What a sentence calls a box or region ("Refund rules", "Session 3"). */
  nameOf: (id: string) => string;
  announce: (message: string) => void;
  /** The build, for Tidy's line check (`routeLines`). */
  steps: readonly Step[];
  files: readonly MapPieceLike[];
  results: readonly LineResult[];
}

export interface StyleTools {
  /** The ··· menu's style group, Copy and Paste style, and Collapse or Open, for a selected box or region. */
  more: MoreItem[];
  /** The toolbar's group: Background, Tidy, Collapse all boxes, Open all. */
  toolbar: ReactNode;
  /** Tidy's line under the toolbar, while its result is drawn in place. */
  banner: ReactNode;
}

export function useStyleTools({ editor, nameOf, announce, steps, files, results }: StyleInput): StyleTools {
  const { layout, selected } = editor;
  const styled = useMemo(() => selected.filter((id) => { const kind = nodeById(layout, id)?.kind; return kind === "box" || kind === "region"; }), [layout, selected]);
  const first = styled.length ? nodeById(layout, styled[0]) : null;
  const dressed = first && first.kind !== "split" ? first : null;

  /* ── box style ── */
  const restyle = (change: (style: MapStyle | undefined) => MapStyle | undefined) =>
    editor.apply(setStyle(layout, styled, change), MAP_STYLE_COPY.styled(styled.length === 1 ? nameOf(styled[0]) : plural(styled.length, "box", "boxes")));
  const more: MoreItem[] = [];
  if (dressed) {
    const style = dressed.style ?? {};
    const fill = style.fill ?? (dressed.kind === "box" ? DEFAULT_FILL : "none");
    const border = style.border ?? "line";
    const corners = style.corners ?? (dressed.kind === "box" ? 12 : null);
    for (const each of MAP_FILLS) {
      more.push({
        key: `fill-${each}`,
        label: MAP_STYLE_COPY.fillName(each),
        testId: "map-style-fill",
        group: MAP_STYLE_COPY.fill,
        swatch: fillFor(each, layout.background),
        checked: fill === each,
        reason: null,
        keepOpen: true,
        onSelect: () => restyle((was) => ({ ...was, fill: each })),
      });
    }
    for (const each of BORDERS) {
      more.push({ key: `border-${each}`, label: MAP_STYLE_COPY.borderName(each), ariaLabel: MAP_STYLE_COPY.borderLabel(each), testId: "map-style-border", group: MAP_STYLE_COPY.border, checked: border === each, reason: null, keepOpen: true, onSelect: () => restyle((was) => ({ ...was, border: each })) });
    }
    for (const each of CORNERS) {
      more.push({ key: `corners-${each}`, label: String(each), ariaLabel: MAP_STYLE_COPY.cornersLabel(each), testId: "map-style-corners", group: MAP_STYLE_COPY.corners, checked: corners === each, reason: null, keepOpen: true, onSelect: () => restyle((was) => ({ ...was, corners: each })) });
    }
    more.push({
      key: "copy-style",
      label: MAP_STYLE_COPY.copyStyle,
      testId: "map-copy-style",
      reason: styled.length === 1 ? null : MAP_STYLE_COPY.copyOne,
      onSelect: () => {
        if (styled.length !== 1) return announce(MAP_STYLE_COPY.copyOne);
        editor.setStyleClip({ ...style });
        announce(MAP_STYLE_COPY.copied(nameOf(styled[0])));
      },
    });
    const clip = editor.styleClip;
    more.push({
      key: "paste-style",
      label: MAP_STYLE_COPY.pasteStyle,
      testId: "map-paste-style",
      reason: clip ? null : MAP_STYLE_COPY.nothingCopied,
      onSelect: () => {
        if (!clip) return announce(MAP_STYLE_COPY.nothingCopied);
        editor.apply(setStyle(layout, styled, () => ({ ...clip })), MAP_STYLE_COPY.pasted(styled.length));
      },
    });
    const folded = Boolean(dressed.collapsed);
    more.push({
      key: "collapse",
      label: folded ? MAP_STYLE_COPY.open : MAP_STYLE_COPY.collapse,
      testId: "map-collapse",
      reason: null,
      onSelect: () => {
        const name = styled.length === 1 ? nameOf(styled[0]) : plural(styled.length, "box", "boxes");
        editor.apply(setCollapsed(layout, styled, !folded), folded ? MAP_STYLE_COPY.opened(name) : MAP_STYLE_COPY.collapsed(name));
      },
    });
  }

  /* ── Tidy ── */
  const [tidying, setTidying] = useState<{ result: TidyResult; of: MapLayout } | null>(null);
  const geometries = useRef(new WeakMap<MapLayout, MapGeometry>());
  const routedBends = useCallback(
    (each: MapLayout, link: string): number | null => {
      const measure = editor.measure;
      if (!measure) return null;
      let geometry = geometries.current.get(each);
      if (!geometry) {
        geometry = geometryOf(each, measure);
        geometries.current.set(each, geometry);
      }
      const route = routeLines(geometry, mapLinks(steps, files, each, results), each).find((line) => line.id === link);
      return route ? route.points.length - 2 : null;
    },
    [editor.measure, steps, files, results],
  );
  const leaveTidy = useCallback(() => {
    setTidying(null);
    editor.setPreview(null);
  }, [editor]);
  const startTidy = () => {
    if (!editor.geometry) return;
    const result = tidy(layout, editor.geometry, {
      fits: fitsOf,
      refusal: (next) => {
        const checked = editor.check({ ok: true, layout: next, changed: [] });
        return checked.ok === false ? checked.reason : null;
      },
      bends: routedBends,
    });
    const changes = result.edges + result.sizes + result.lines + result.empty;
    editor.setPreview(changes ? result.layout : null);
    setTidying({ result, of: layout });
    announce(changes ? MAP_STYLE_COPY.tidyCount(result) : MAP_STYLE_COPY.nothingToTidy);
  };
  const applyTidy = () => {
    if (!tidying) return;
    const sentence = MAP_STYLE_COPY.tidied(MAP_STYLE_COPY.tidyCount(tidying.result));
    setTidying(null);
    editor.apply({ ok: true, layout: tidying.result.layout, changed: [] }, sentence);
  };
  // Any change the preview wasn't worked out on ends it.
  useEffect(() => {
    if (tidying && tidying.of !== layout) leaveTidy();
  }, [layout, tidying, leaveTidy]);
  useEffect(() => {
    if (!tidying) return;
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      leaveTidy();
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [tidying, leaveTidy]);
  const tidyChanges = tidying ? tidying.result.edges + tidying.result.sizes + tidying.result.lines + tidying.result.empty : 0;
  const banner = tidying ? (
    <div role="group" aria-label={MAP_STYLE_COPY.tidyBar} data-testid="map-tidy-preview" style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
      <p data-testid="map-tidy-count" style={{ ...text(textStep.meta, 400, t.text), margin: 0, flex: "1 1 0", minWidth: 0 }}>
        {tidyChanges ? MAP_STYLE_COPY.tidyCount(tidying.result) : MAP_STYLE_COPY.nothingToTidy}
      </p>
      {tidyChanges ? (
        <RecipeButton small data-testid="map-tidy-apply" onClick={applyTidy}>
          {MAP_STYLE_COPY.apply}
        </RecipeButton>
      ) : null}
      <RecipeButton small data-testid="map-tidy-cancel" onClick={leaveTidy}>
        {tidyChanges ? MAP_STYLE_COPY.cancel : MAP_STYLE_COPY.close}
      </RecipeButton>
    </div>
  ) : null;

  /* ── Collapse all boxes, Open all ── */
  const allCollapsed = collapseAll(layout);
  const allOpened = openAll(layout);
  const canCollapse = allCollapsed.ok && allCollapsed.changed.length > 0;
  const canOpen = allOpened.ok && allOpened.changed.length > 0;

  const toolbar = (
    <>
      <BackgroundMenu editor={editor} announce={announce} />
      <ToolButton testId="map-tidy" pressed={Boolean(tidying)} disabled={!editor.geometry} onClick={tidying ? leaveTidy : startTidy}>
        {MAP_STYLE_COPY.tidy}
      </ToolButton>
      <ToolButton testId="map-collapse-all" disabled={!canCollapse} onClick={() => editor.apply(allCollapsed, MAP_STYLE_COPY.allCollapsed)}>
        {MAP_STYLE_COPY.collapseAll}
      </ToolButton>
      <ToolButton testId="map-open-all" disabled={!canOpen} onClick={() => editor.apply(allOpened, MAP_STYLE_COPY.allOpened)}>
        {MAP_STYLE_COPY.openAll}
      </ToolButton>
    </>
  );

  return { more, toolbar, banner };
}

/** A toolbar button, as the editor's own. Any other prop (a trigger's ref and handlers) reaches the button. */
function ToolButton({ children, pressed, testId, ...rest }: { children: ReactNode; pressed?: boolean; testId: string } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> & { ref?: Ref<HTMLButtonElement> }) {
  return (
    <Button variant={pressed ? "secondary" : "ghost"} size={28} fontSize={textStep.meta as 12 | 13} aria-pressed={pressed} data-testid={testId} {...rest} style={{ padding: "0 10px" }}>
      {children}
    </Button>
  );
}

/* ── Background ── */

function BackgroundMenu({ editor, announce }: { editor: MapEditor; announce: (message: string) => void }) {
  const { layout } = editor;
  const [open, setOpen] = useState(false);
  const custom = layout.background.startsWith("#") ? layout.background.toUpperCase() : "";
  const [hex, setHex] = useState(custom);
  const [refusal, setRefusal] = useState<string | null>(null);
  const radios = useRef<(HTMLButtonElement | null)[]>([]);
  useEffect(() => {
    if (open) {
      setHex(custom);
      setRefusal(null);
    }
  }, [open, custom]);

  const choose = (background: string, name: string) => {
    if (background === layout.background) return;
    editor.apply({ ok: true, layout: { ...layout, background }, changed: [] }, MAP_STYLE_COPY.backgroundSet(name));
  };
  const takeHex = () => {
    const colour = normaliseHex(hex);
    const why = !colour ? MAP_STYLE_COPY.badHex : canvasReadable(colour) ? null : MAP_STYLE_COPY.unreadable;
    setRefusal(why);
    if (why) return announce(why);
    choose(colour as string, colour as string);
  };
  const onRadioKey = (event: KeyboardEvent<HTMLButtonElement>, at: number) => {
    const step = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    event.stopPropagation();
    const next = (at + step + MAP_BACKGROUNDS.length) % MAP_BACKGROUNDS.length;
    radios.current[next]?.focus();
    choose(MAP_BACKGROUNDS[next], MAP_STYLE_COPY.backgroundName(MAP_BACKGROUNDS[next]));
  };
  const checked = (MAP_BACKGROUNDS as readonly string[]).includes(layout.background) ? layout.background : null;

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <ToolButton testId="map-background">{MAP_STYLE_COPY.background}</ToolButton>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={4}
          data-testid="map-background-menu"
          aria-label={MAP_STYLE_COPY.background}
          // The editor's keys (Ctrl Z, Delete) are the canvas's; inside here they belong to the field.
          onKeyDown={(event) => event.stopPropagation()}
          style={{ ...menuSurface(BACKGROUND_MENU.width), padding: BACKGROUND_MENU.padding, display: "flex", flexDirection: "column", gap: 12 }}
        >
          <div role="radiogroup" aria-label={MAP_STYLE_COPY.background} style={{ display: "flex", gap: BACKGROUND_MENU.gap }}>
            {MAP_BACKGROUNDS.map((key, at) => (
              <button
                key={key}
                ref={(el) => {
                  radios.current[at] = el;
                }}
                type="button"
                role="radio"
                aria-checked={checked === key}
                tabIndex={checked === key || (checked === null && at === 0) ? 0 : -1}
                data-testid="map-background-preset"
                data-key={key}
                onClick={() => choose(key, MAP_STYLE_COPY.backgroundName(key))}
                onKeyDown={(event) => onRadioKey(event, at)}
                style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4, padding: 0, border: 0, background: "transparent", cursor: "pointer", ...text(textStep.meta, 400, t.text) }}
              >
                <span aria-hidden="true" style={{ ...swatchStyle(CANVAS_BACKGROUNDS[key], checked === key), width: BACKGROUND_MENU.swatch, height: BACKGROUND_MENU.swatch / 1.4 }} />
                {MAP_STYLE_COPY.backgroundName(key)}
              </button>
            ))}
          </div>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              takeHex();
            }}
            style={{ display: "flex", flexDirection: "column", gap: 4 }}
          >
            <label htmlFor="map-background-hex" style={text(textStep.meta, 400, t.text2)}>
              {MAP_STYLE_COPY.hex}
            </label>
            <span style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <span aria-hidden="true" style={swatchStyle(backgroundOf(custom || layout.background), Boolean(custom))} />
              <input
                id="map-background-hex"
                data-testid="map-background-hex"
                value={hex}
                placeholder={MAP_STYLE_COPY.hexPlaceholder}
                maxLength={7}
                spellCheck={false}
                autoComplete="off"
                aria-invalid={refusal ? true : undefined}
                aria-describedby={refusal ? "map-background-why" : undefined}
                onChange={(event) => {
                  setHex(event.target.value);
                  setRefusal(null);
                }}
                style={{ flex: "1 1 0", minWidth: 0, boxSizing: "border-box", height: 28, padding: "0 8px", fontFamily: DM_MONO, fontSize: textStep.meta, color: t.text, background: t.well, border: `1px solid ${t.wellBorder}`, borderRadius: 6 }}
              />
              <RecipeButton small type="submit" data-testid="map-background-use">
                {MAP_STYLE_COPY.useHex}
              </RecipeButton>
            </span>
            {refusal ? (
              <p id="map-background-why" role="alert" data-testid="map-background-refusal" style={{ margin: 0, fontFamily: FIGTREE, fontSize: textStep.meta, lineHeight: "18px", color: t.lit }}>
                {refusal}
              </p>
            ) : null}
          </form>
          <label style={{ display: "flex", alignItems: "center", gap: 8, ...text(textStep.body, 400, t.text), cursor: "pointer" }}>
            <input
              type="checkbox"
              data-testid="map-dot-grid"
              checked={layout.dotGrid}
              onChange={(event) => editor.apply({ ok: true, layout: { ...layout, dotGrid: event.target.checked }, changed: [] }, event.target.checked ? MAP_STYLE_COPY.dotsOn : MAP_STYLE_COPY.dotsOff)}
            />
            {MAP_STYLE_COPY.dotGrid}
          </label>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
