/* MV-07: the build editor's tools for the Map by moments (design/prompts/mv-series/source/MomentMapEditor.tsx.txt), made from
   the parts the build editor's own Map uses, so the two read as one editor: the toolbar above the canvas (`TOOLBAR`, 28px
   ghost buttons), the Background popover (`BACKGROUND_MENU`), and the floating bar over a selection (`FLOATING_BAR_STYLE`, its
   name at the left, a rule between groups, the rest under More). A refusal is one line in the `REFUSAL` style under the bar.

   One place per level: the toolbar holds what applies to the whole Map; the floating bar what applies to the box or step that
   is selected. Groups of at most three, ruled apart. Choices rarely changed (fill, the words) sit under More. The order of
   steps can't be broken from here: a move that would is refused, with the reason (README decisions 2 and 12). */
import * as Menu from "@radix-ui/react-dropdown-menu";
import * as Popover from "@radix-ui/react-popover";
import { MoreHorizontal } from "lucide-react";
import { useEffect, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type ReactNode } from "react";

import { Button } from "@/components/brand/Button";
import { IconButton } from "@/components/brand/IconButton";
import { Segmented } from "@/components/brand/Segmented";
import { MAP_BACKGROUNDS, MAP_FILLS, type MapFill } from "@/lib/build/mapLayout";
import type { MapBoxAlign, MapPictureSize, PictureSide } from "@/lib/build/mapMoments";
import { normaliseHex } from "@/lib/theme/partColour";
import { t } from "@/lib/theme/tokens";
import { DM_MONO, textStep } from "@/lib/theme/type";
import { BACKGROUND_MENU, backgroundOf, CANVAS_BACKGROUNDS, canvasReadable, fillFor, FLOATING_BAR_STYLE, FLOATING_NAME, FLOATING_RULE, REFUSAL, swatchStyle, TOOLBAR, TOOLBAR_GROUP, ZOOM, type CanvasBackground } from "@/pages/site/compose/canvasRecipes";
import { MenuContent } from "@/pages/site/compose/ComposeMenu";
import { iconButtonSide, RecipeButton } from "@/pages/site/compose/modalRecipes";
import { menuItem, menuSurface, text, tnum } from "@/pages/site/compose/refinedStyles";


const FILL_NAMES: Record<MapFill, string> = { none: "No", grey: "Grey", green: "Green", amber: "Amber", blue: "Blue", violet: "Violet" };
const BACKGROUND_NAMES: Record<CanvasBackground, string> = { grey: "Grey", dusk: "Dusk", slate: "Slate", paper: "Paper" };

export const MOMENT_EDITOR_COPY = {
  toolbar: "Map tools",
  background: "Background",
  hex: "Hex colour",
  hexPlaceholder: "#RRGGBB",
  useHex: "Use",
  badHex: "Enter a colour as #RRGGBB.",
  unreadable: "Text wouldn't be readable on that colour.",
  openAll: "Open all",
  collapseAll: "Collapse all",
  zoomOut: "Zoom out",
  zoomIn: "Zoom in",
  zoom: "Zoom",
  /** The hint line, while nothing is selected. */
  hints: ["Select a box: its tools float above it", "Select a step: Earlier and Later move it a row"],
  steps: "Steps",
  aligns: { left: "Steps on the left", centre: "Steps in the centre", right: "Steps on the right", full: "Steps full width" },
  addPicture: "Add picture",
  replacePicture: "Replace picture",
  picture: "Picture",
  pictures: { left: "Left", right: "Right", none: "None" },
  size: "Picture size",
  sizes: { s: "S", m: "M", l: "L" },
  more: (name: string) => `More for ${name}`,
  editTitle: "Edit title",
  editDescription: "Edit description",
  title: "Title",
  addDescription: "Add a description",
  description: "Description",
  fill: "Fill",
  fillName: (fill: MapFill) => (fill === "none" ? "No fill" : `${FILL_NAMES[fill]} fill`),
  bar: (name: string) => `Tools for ${name}`,
  earlier: "Earlier",
  later: "Later",
  ownRow: "On its own row",
  sameRow: (names: string) => `At the same time as ${names}`,
  selected: (name: string) => `${name} selected`,
} as const;

/** A toolbar button, as the build editor's own: ghost, 28 tall, its words at the meta size. */
function ToolButton({ children, pressed, testId, ...rest }: { children: ReactNode; pressed?: boolean; testId?: string } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children">) {
  return (
    <Button variant={pressed ? "secondary" : "ghost"} size={28} fontSize={textStep.meta} aria-pressed={pressed} data-testid={testId} {...rest} style={{ padding: "0 10px" }}>
      {children}
    </Button>
  );
}

const clampZoom = (z: number) => Math.round(Math.min(ZOOM.max, Math.max(ZOOM.min, z)) * 10) / 10;

/* ── the toolbar above the canvas ── */

export function MomentToolbar({ canvas, onCanvas, allOpen, onExpand, zoom, onZoom, hint, phone }: { canvas: string; onCanvas: (c: string) => void; allOpen: boolean; onExpand: () => void; zoom: number; onZoom: (z: number) => void; hint: boolean; phone: boolean }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8, minWidth: 0 }}>
      <div role="toolbar" aria-label={MOMENT_EDITOR_COPY.toolbar} data-testid="moment-toolbar" style={{ ...TOOLBAR, justifyContent: "space-between" }}>
        <div style={TOOLBAR_GROUP}>
          <BackgroundMenu canvas={canvas} onCanvas={onCanvas} />
          <ToolButton testId="moment-expand" pressed={allOpen} onClick={onExpand}>
            {allOpen ? MOMENT_EDITOR_COPY.collapseAll : MOMENT_EDITOR_COPY.openAll}
          </ToolButton>
        </div>
        {!phone ? (
          <div role="group" aria-label={MOMENT_EDITOR_COPY.zoom} style={TOOLBAR_GROUP}>
            <ToolButton testId="moment-zoom-out" aria-label={MOMENT_EDITOR_COPY.zoomOut} disabled={zoom <= ZOOM.min + 0.001} onClick={() => onZoom(clampZoom(zoom - ZOOM.step))}>
              −
            </ToolButton>
            <span data-testid="moment-zoom" style={{ ...text(textStep.meta, 400, t.text2), fontFamily: DM_MONO, ...tnum, minWidth: 40, textAlign: "center" }}>
              {Math.round(zoom * 100)}%
            </span>
            <ToolButton testId="moment-zoom-in" aria-label={MOMENT_EDITOR_COPY.zoomIn} disabled={zoom >= ZOOM.max - 0.001} onClick={() => onZoom(clampZoom(zoom + ZOOM.step))}>
              +
            </ToolButton>
          </div>
        ) : null}
      </div>
      {hint ? (
        <p data-testid="moment-hint" style={{ ...text(textStep.meta, 400, t.text2), margin: 0 }}>
          {MOMENT_EDITOR_COPY.hints.join(". ")}
        </p>
      ) : null}
    </div>
  );
}

function BackgroundMenu({ canvas, onCanvas }: { canvas: string; onCanvas: (c: string) => void }) {
  const [open, setOpen] = useState(false);
  const custom = canvas.startsWith("#") ? canvas.toUpperCase() : "";
  const [hex, setHex] = useState(custom);
  const [refusal, setRefusal] = useState<string | null>(null);
  useEffect(() => {
    if (open) {
      setHex(custom);
      setRefusal(null);
    }
  }, [open, custom]);
  const takeHex = () => {
    const colour = normaliseHex(hex);
    const why = !colour ? MOMENT_EDITOR_COPY.badHex : canvasReadable(colour) ? null : MOMENT_EDITOR_COPY.unreadable;
    setRefusal(why);
    if (!why && colour) onCanvas(colour);
  };
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <ToolButton testId="moment-background">{MOMENT_EDITOR_COPY.background}</ToolButton>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={4}
          data-testid="moment-background-menu"
          aria-label={MOMENT_EDITOR_COPY.background}
          onKeyDown={(e) => e.stopPropagation()}
          style={{ ...menuSurface(BACKGROUND_MENU.width), padding: BACKGROUND_MENU.padding, display: "flex", flexDirection: "column", gap: 12, zIndex: 60 }}
        >
          <div role="radiogroup" aria-label={MOMENT_EDITOR_COPY.background} style={{ display: "flex", gap: BACKGROUND_MENU.gap }}>
            {MAP_BACKGROUNDS.map((key) => (
              <button key={key} type="button" role="radio" aria-checked={canvas === key} data-canvas={key} onClick={() => onCanvas(key)} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4, padding: 0, border: 0, background: "transparent", cursor: "pointer", ...text(textStep.meta, 400, t.text) }}>
                <span aria-hidden="true" style={{ ...swatchStyle(CANVAS_BACKGROUNDS[key], canvas === key), width: BACKGROUND_MENU.swatch, height: BACKGROUND_MENU.swatch / 1.4 }} />
                {BACKGROUND_NAMES[key]}
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              takeHex();
            }}
            style={{ display: "flex", flexDirection: "column", gap: 4 }}
          >
            <label htmlFor="moment-background-hex" style={text(textStep.meta, 400, t.text2)}>
              {MOMENT_EDITOR_COPY.hex}
            </label>
            <span style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <span aria-hidden="true" style={swatchStyle(backgroundOf(custom || canvas), Boolean(custom))} />
              <input
                id="moment-background-hex"
                data-testid="moment-background-hex"
                value={hex}
                placeholder={MOMENT_EDITOR_COPY.hexPlaceholder}
                maxLength={7}
                spellCheck={false}
                autoComplete="off"
                onChange={(e) => {
                  setHex(e.target.value);
                  setRefusal(null);
                }}
                style={{ flex: "1 1 0", minWidth: 0, boxSizing: "border-box", height: 28, padding: "0 8px", fontFamily: DM_MONO, fontSize: textStep.meta, color: t.text, background: t.well, border: `1px solid ${t.wellBorder}`, borderRadius: 6 }}
              />
              <RecipeButton small type="submit" data-testid="moment-background-use">
                {MOMENT_EDITOR_COPY.useHex}
              </RecipeButton>
            </span>
            {refusal ? (
              <p role="alert" style={{ ...REFUSAL, whiteSpace: "normal" }}>
                {refusal}
              </p>
            ) : null}
          </form>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

/* ── the floating bar over a selection ── */

function FloatingBar({ name, top, right, children, below }: { name: string; top: number; right: number; children: ReactNode; below?: ReactNode }) {
  return (
    <div data-moment-floating="" style={{ position: "absolute", zIndex: 8, top, right, display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 4, pointerEvents: "none" }}>
      <div role="toolbar" aria-label={MOMENT_EDITOR_COPY.bar(name)} data-testid="moment-floating-bar" onClick={(e) => e.stopPropagation()} style={{ ...FLOATING_BAR_STYLE, position: "relative", pointerEvents: "auto" }}>
        <span data-testid="moment-floating-name" style={FLOATING_NAME}>
          {name}
        </span>
        {children}
      </div>
      {below}
    </div>
  );
}

const Rule = () => <span aria-hidden="true" style={FLOATING_RULE} />;

function AlignIcon({ a }: { a: MapBoxAlign }) {
  const rows = a === "full" ? [[1, 15], [1, 15], [1, 15]] : a === "left" ? [[1, 10], [1, 13], [1, 8]] : a === "right" ? [[6, 15], [3, 15], [8, 15]] : [[3, 13], [1, 15], [4, 12]];
  return (
    <svg width="16" height="12" aria-hidden="true" style={{ display: "block" }}>
      {rows.map(([x1, x2], i) => (
        <line key={i} x1={x1} x2={x2} y1={2 + i * 4} y2={2 + i * 4} stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      ))}
    </svg>
  );
}

const SEG = { size: 28 as const, fontSize: textStep.meta, compact: true };

/** A box selected: how its steps sit, its picture, and under More its words and its fill. */
export function BoxBar({ name, top, right, align, onAlign, picture, side, onSide, size, onSize, onPicture, fill, ground, onFill, onEdit }: { name: string; top: number; right: number; align: MapBoxAlign; onAlign: (a: MapBoxAlign) => void; picture: boolean; side: PictureSide; onSide: (s: PictureSide) => void; size: MapPictureSize; onSize: (z: MapPictureSize) => void; onPicture: (file: File) => void; fill: MapFill; ground: string; onFill: (f: MapFill) => void; onEdit: (f: "title" | "description") => void }) {
  const file = useRef<HTMLInputElement>(null);
  return (
    <FloatingBar name={name} top={top} right={right}>
      <Segmented
        label={MOMENT_EDITOR_COPY.steps}
        {...SEG}
        value={align}
        onChange={onAlign}
        items={(Object.keys(MOMENT_EDITOR_COPY.aligns) as MapBoxAlign[]).map((a) => ({ value: a, label: <span data-align={a}><AlignIcon a={a} /></span>, ariaLabel: MOMENT_EDITOR_COPY.aligns[a] }))}
      />
      <Rule />
      <ToolButton testId="moment-picture" onClick={() => file.current?.click()}>
        {picture ? MOMENT_EDITOR_COPY.replacePicture : MOMENT_EDITOR_COPY.addPicture}
      </ToolButton>
      <input
        ref={file}
        type="file"
        accept="image/*"
        data-picture-input=""
        aria-hidden="true"
        tabIndex={-1}
        style={{ display: "none" }}
        onChange={(e) => {
          const chosen = e.target.files?.[0];
          if (chosen) onPicture(chosen);
          e.target.value = "";
        }}
      />
      {picture ? (
        <Segmented label={MOMENT_EDITOR_COPY.picture} {...SEG} value={side} onChange={onSide} items={(["left", "right", "none"] as PictureSide[]).map((s) => ({ value: s, label: MOMENT_EDITOR_COPY.pictures[s] }))} />
      ) : null}
      {picture && side !== "none" ? (
        <Segmented label={MOMENT_EDITOR_COPY.size} {...SEG} value={size} onChange={onSize} items={(["s", "m", "l"] as MapPictureSize[]).map((z) => ({ value: z, label: MOMENT_EDITOR_COPY.sizes[z] }))} />
      ) : null}
      <Rule />
      <More name={name} fill={fill} ground={ground} onFill={onFill} onEdit={onEdit} />
    </FloatingBar>
  );
}

function More({ name, fill, ground, onFill, onEdit }: { name: string; fill: MapFill; ground: string; onFill: (f: MapFill) => void; onEdit: (f: "title" | "description") => void }) {
  const row = (checked = false): CSSProperties => ({ ...menuItem(true, false), ...(checked ? { background: t.control } : null), gap: 8 });
  // Edit title or description opens a field that takes focus: it opens once the menu has closed, so the menu does not
  // take focus back to More and end the field as it goes.
  const pending = useRef<"title" | "description" | null>(null);
  const choose = (field: "title" | "description") => {
    pending.current = field;
  };
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger asChild>
        <IconButton style={iconButtonSide()} icon={MoreHorizontal} glyph="more" label={MOMENT_EDITOR_COPY.more(name)} size={28} data-testid="moment-more" />
      </Menu.Trigger>
      <Menu.Portal>
        <MenuContent align="end" sideOffset={4} data-testid="moment-more-menu"
          onKeyDown={(e) => e.stopPropagation()}
          onCloseAutoFocus={(e) => {
            const field = pending.current;
            pending.current = null;
            if (!field) return;
            e.preventDefault();
            onEdit(field);
          }} style={{ ...menuSurface(220), padding: 4, zIndex: 60 }}>
          <Menu.Item data-testid="moment-edit-title" onSelect={() => choose("title")} style={row()}>
            {MOMENT_EDITOR_COPY.editTitle}
          </Menu.Item>
          <Menu.Item data-testid="moment-edit-description" onSelect={() => choose("description")} style={row()}>
            {MOMENT_EDITOR_COPY.editDescription}
          </Menu.Item>
          <Menu.Group aria-labelledby="moment-more-fill">
            <Menu.Label id="moment-more-fill" style={{ ...text(textStep.meta, 500, t.text2), padding: "8px 12px 2px" }}>
              {MOMENT_EDITOR_COPY.fill}
            </Menu.Label>
            {MAP_FILLS.map((f) => (
              <Menu.CheckboxItem
                key={f}
                data-fill={f}
                checked={f === fill}
                onSelect={(e) => {
                  e.preventDefault();
                  onFill(f);
                }}
                style={row(f === fill)}
              >
                <span aria-hidden="true" style={swatchStyle(fillFor(f, ground), f === fill)} />
                {MOMENT_EDITOR_COPY.fillName(f)}
              </Menu.CheckboxItem>
            ))}
          </Menu.Group>
        </MenuContent>
      </Menu.Portal>
    </Menu.Root>
  );
}

/**
 * A step selected: a row earlier or later. A move that's off is disabled and says why: a floor's refusal in the `REFUSAL`
 * style; a move with nowhere to go as the note line, in the words of the check that turned it off (README decision 12).
 */
export function StepBar({ name, top, right, canEarlier, canLater, note, refusal, onMove }: { name: string; top: number; right: number; canEarlier: boolean; canLater: boolean; note: string; refusal: string | null; onMove: (dir: -1 | 1) => void }) {
  const line: CSSProperties = { background: t.window, padding: "2px 6px", borderRadius: 6, pointerEvents: "auto" };
  /* A move that leaves its own button off (the step can go no further) keeps focus in the bar, on the other button, so the
     keyboard is never dropped onto the page. */
  const pressed = useRef<-1 | 1 | null>(null);
  useEffect(() => {
    const was = pressed.current;
    if (was === null) return;
    const find = (id: string) => document.querySelector<HTMLButtonElement>(`[data-testid="${id}"]`);
    const own = find(was < 0 ? "moment-earlier" : "moment-later");
    const other = find(was < 0 ? "moment-later" : "moment-earlier");
    if (own?.disabled && other && !other.disabled) other.focus();
  }, [canEarlier, canLater]);
  const press = (dir: -1 | 1) => {
    pressed.current = dir;
    onMove(dir);
  };
  return (
    <FloatingBar
      name={name}
      top={top}
      right={right}
      below={
        <>
          {refusal ? (
            <p data-move-refusal="" style={{ ...REFUSAL, ...line }}>
              {refusal}
            </p>
          ) : null}
          <p data-move-note="" style={{ ...text(textStep.meta, 400, t.text2), lineHeight: "18px", margin: 0, whiteSpace: "nowrap", ...line }}>
            {note}
          </p>
        </>
      }
    >
      <ToolButton testId="moment-earlier" data-move="earlier" disabled={!canEarlier} onClick={() => press(-1)}>
        {MOMENT_EDITOR_COPY.earlier}
      </ToolButton>
      <ToolButton testId="moment-later" data-move="later" disabled={!canLater} onClick={() => press(1)}>
        {MOMENT_EDITOR_COPY.later}
      </ToolButton>
    </FloatingBar>
  );
}
