/* MS-08b — selecting a line, and its style and label (README Decision 18).

   SELECTING. A line or two-way arrow drawn on the canvas has a 9 px invisible hit stroke: a click selects it (Shift adds),
   drawing it 2 px wider in `t.evidence` with its floating bar; Escape or a click on the canvas clears it. By key: with a tile
   selected, L moves through the lines that touch it (each drawn as selected and said), Enter selects the one reached. A
   line's name is its sentences, then its label: "Prompt 3 uses Prompt 4: feeds the rules".

   THE BAR (Decision 16): the line's name, then Label. In ···: Colour (six swatches, "Green line"), Thickness (Thin, Regular,
   Thick, Heavy), Copy style, Paste style (once a style is copied, onto every line selected), Reset style (when it has one).
   Label opens a field on the line, 40 characters at most: Enter or leaving it sets the label, Escape leaves it as it was.
   Each change is one step through `editor.apply`, so it is saved and undone like any other. Style never changes a dash.

   MS-11 adds Hide and moving a line's middle segment to this selection. */

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { Button } from "@/components/brand/Button";
import { MAP_LIMITS, MAP_LINE_COLOURS, MAP_LINE_WIDTHS, type MapEnd, type MapLayout, type MapLineColour, type MapLineStyle, type MapLineWidth } from "@/lib/build/mapLayout";
import { lineKeyOf, lineStyleAt, styleOfLine, withLineStyle, type LineKey, type MapLine, type Point } from "@/lib/build/mapLines";
import { t } from "@/lib/theme/tokens";

import { LINE_COLOUR_NAMES, LINE_LABEL, lineColourFor, READOUT } from "./canvasRecipes";
import type { DrawnLines } from "./MapCanvas";
import type { MoreItem } from "./MapShaping";
import type { MapEditor } from "./useMapEditor";

const WIDTH_NAMES: Record<MapLineWidth, string> = { 1: "Thin", 1.3: "Regular", 2: "Thick", 3: "Heavy" };

/** Every string the line tools say. */
export const MAP_LINE_COPY = {
  label: "Label",
  labelField: (name: string) => `Label for ${name}`,
  labelled: (text: string) => `Label set: ${text}.`,
  unlabelled: "Label removed.",
  colour: "Colour",
  swatch: (name: string) => `${name} line`,
  coloured: (name: string) => `Line colour: ${name}.`,
  thickness: "Thickness",
  widthName: (width: MapLineWidth) => WIDTH_NAMES[width],
  thickened: (name: string) => `Line thickness: ${name}.`,
  copy: "Copy style",
  copied: "Style copied.",
  paste: "Paste style",
  pasted: (count: number) => (count === 1 ? "Style pasted onto 1 line." : `Style pasted onto ${count} lines.`),
  reset: "Reset style",
  wasReset: "Line style reset.",
  lines: (count: number) => `${count} lines`,
  named: (sentences: readonly string[], label?: string) => `${sentences.join(". ")}${label ? `: ${label}` : ""}`,
  twoWay: (a: string, b: string, label?: string) => `Two-way arrow between ${a} and ${b}${label ? `: ${label}` : ""}`,
  reached: (name: string, at: number, of: number) => `${name}. Line ${at} of ${of}. Enter selects it.`,
  noLines: "No lines touch this tile.",
};

export interface LineToolsInput {
  editor: MapEditor;
  /** The lines as the canvas drew them (`MapCanvas`'s `onLines`). */
  drawn: DrawnLines | null;
  /** "Prompt 4", or a box's title, for a two-way arrow's ends. */
  endName: (end: MapEnd) => string;
  announce: (message: string) => void;
}

export interface LineTools {
  /** The keys: L and Enter with a tile selected, Escape with a line selected. True when one was used. */
  onKey: (event: { key: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean; shiftKey: boolean }, tile: string | null) => boolean;
  /** The line L has reached, drawn as selected until Enter selects it or the tile changes. */
  current: string | null;
  /** The floating bar for the lines selected: where it goes and what it holds. Null when no line is selected. */
  bar: { rect: { x: number; y: number; right: number; bottom: number }; name: string; tools: ReactNode; more: MoreItem[] } | null;
  /** The label field, over the canvas in canvas px, while it is open. */
  field: ReactNode;
}

/** A line's name: its sentences then its label, or a two-way arrow's ends then its label. */
function nameOfKey(key: LineKey, layout: MapLayout, lines: readonly MapLine[], endName: (end: MapEnd) => string): string {
  if ("twoWay" in key) {
    const pair = layout.twoWay[key.twoWay];
    return pair ? MAP_LINE_COPY.twoWay(endName(pair.a), endName(pair.b), pair.style?.label) : "";
  }
  const line = lines.find((one) => one.id === key.line);
  return line ? MAP_LINE_COPY.named(line.sentences, styleOfLine(layout.lineStyles, line).label) : "";
}

export function useLineTools({ editor, drawn, endName, announce }: LineToolsInput): LineTools {
  const { layout } = editor;
  const lines = useMemo(() => drawn?.lines ?? [], [drawn]);
  const [cursor, setCursor] = useState<{ tile: string; at: number } | null>(null);
  const [copied, setCopied] = useState<Pick<MapLineStyle, "color" | "width"> | null>(null);
  const [editing, setEditing] = useState<string | null>(null);

  /** The keys of the lines and arrows drawn touching a tile, in the order drawn. */
  const touching = useCallback(
    (tile: string): string[] => {
      if (!drawn) return [];
      const own = drawn.routes.filter((route) => route.from === tile || route.to === tile).map((route) => `line:${route.id}`);
      const arrows = drawn.twoWay.filter((two) => {
        const pair = layout.twoWay[two.index];
        return pair && [pair.a, pair.b].some((end) => "tile" in end && end.tile === tile);
      });
      return [...own, ...arrows.map((two) => two.key)];
    },
    [drawn, layout.twoWay],
  );

  // A new selection ends where L had got to.
  const selectedKey = editor.selected.join("|");
  useEffect(() => setCursor((was) => (was && editor.selected.length === 1 && editor.selected[0] === was.tile ? was : null)), [selectedKey, editor.selected]);
  // A label field closes when its line is no longer the one selected.
  useEffect(() => setEditing((was) => (was && editor.lines.length === 1 && editor.lines[0] === was ? was : null)), [editor.lines]);

  const current = cursor ? (touching(cursor.tile)[cursor.at] ?? null) : null;
  const name = (key: string) => {
    const parsed = lineKeyOf(key);
    return parsed ? nameOfKey(parsed, layout, lines, endName) : "";
  };

  const onKey: LineTools["onKey"] = (event, tile) => {
    const plain = !event.ctrlKey && !event.metaKey && !event.altKey;
    if (event.key === "Escape" && editor.lines.length) {
      editor.selectLine(null);
      return true;
    }
    if (plain && !event.shiftKey && event.key.toLowerCase() === "l" && tile) {
      const keys = touching(tile);
      if (!keys.length) {
        announce(MAP_LINE_COPY.noLines);
        return true;
      }
      const at = cursor && cursor.tile === tile ? (cursor.at + 1) % keys.length : 0;
      setCursor({ tile, at });
      announce(MAP_LINE_COPY.reached(name(keys[at]), at + 1, keys.length));
      return true;
    }
    if (event.key === "Enter" && current) {
      editor.selectLine(current);
      setCursor(null);
      announce(name(current));
      return true;
    }
    return false;
  };

  /* ── the bar ── */
  const chosen = editor.lines.filter((key) => lineKeyOf(key));
  const apply = (next: MapLayout, sentence: string) => editor.apply({ ok: true, layout: next, changed: [] }, sentence);
  /** One step for every line selected; `patch` may differ per line (a two-way arrow stores Ink, a build line stores nothing for it). */
  const restyle = (patch: Parameters<typeof withLineStyle>[2] | ((key: LineKey) => Parameters<typeof withLineStyle>[2]), sentence: string) => {
    let next = layout;
    for (const key of chosen) {
      const parsed = lineKeyOf(key) as LineKey;
      next = withLineStyle(next, parsed, typeof patch === "function" ? patch(parsed) : patch);
    }
    apply(next, sentence);
  };
  const rect = useMemo(() => {
    if (!drawn || !chosen.length) return null;
    const points: Point[] = [];
    for (const key of chosen) {
      const parsed = lineKeyOf(key) as LineKey;
      if ("line" in parsed) points.push(...(drawn.routes.find((route) => route.id === parsed.line)?.points ?? []));
      else {
        const two = drawn.twoWay.find((each) => each.index === parsed.twoWay);
        if (two) points.push(two.from, two.to);
      }
    }
    if (!points.length) return null;
    const xs = points.map((point) => point.x);
    const ys = points.map((point) => point.y);
    return { x: Math.min(...xs), y: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys) };
    // `chosen` is derived from `editor.lines` each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawn, editor.lines]);

  let bar: LineTools["bar"] = null;
  if (rect && chosen.length) {
    const first = lineKeyOf(chosen[0]) as LineKey;
    const style = lineStyleAt(layout, lines, first);
    const one = chosen.length === 1;
    const more: MoreItem[] = [
      ...MAP_LINE_COLOURS.map(
        (colour: MapLineColour): MoreItem => ({
          key: `colour-${colour}`,
          label: MAP_LINE_COPY.swatch(LINE_COLOUR_NAMES[colour]),
          testId: `map-line-colour-${colour}`,
          reason: null,
          group: MAP_LINE_COPY.colour,
          checked: (style.color ?? ("line" in first ? "ink" : null)) === colour,
          swatch: lineColourFor(colour, layout.background, true),
          // Ink is a build line's default, so it stores nothing there; a two-way arrow's default is `t.evidence`, so Ink is stored.
          onSelect: () => restyle((key) => ({ color: colour === "ink" && "line" in key ? undefined : colour }), MAP_LINE_COPY.coloured(LINE_COLOUR_NAMES[colour])),
        }),
      ),
      ...MAP_LINE_WIDTHS.map(
        (width): MoreItem => ({
          key: `width-${width}`,
          label: MAP_LINE_COPY.widthName(width),
          testId: `map-line-width-${String(width).replace(".", "-")}`,
          reason: null,
          group: MAP_LINE_COPY.thickness,
          checked: (style.width ?? 1.3) === width,
          onSelect: () => restyle({ width: width === 1.3 ? undefined : width }, MAP_LINE_COPY.thickened(MAP_LINE_COPY.widthName(width))),
        }),
      ),
      {
        key: "copy-style",
        label: MAP_LINE_COPY.copy,
        testId: "map-line-copy-style",
        reason: null,
        onSelect: () => {
          setCopied({ color: style.color, width: style.width });
          announce(MAP_LINE_COPY.copied);
        },
      },
    ];
    if (copied) more.push({ key: "paste-style", label: MAP_LINE_COPY.paste, testId: "map-line-paste-style", reason: null, onSelect: () => restyle({ color: copied.color, width: copied.width }, MAP_LINE_COPY.pasted(chosen.length)) });
    if (chosen.some((key) => Object.keys(lineStyleAt(layout, lines, lineKeyOf(key) as LineKey)).length)) {
      more.push({ key: "reset-style", label: MAP_LINE_COPY.reset, testId: "map-line-reset-style", reason: null, onSelect: () => restyle(null, MAP_LINE_COPY.wasReset) });
    }
    bar = {
      rect,
      name: one ? name(chosen[0]) : MAP_LINE_COPY.lines(chosen.length),
      tools: one ? (
        <Button variant="ghost" size={28} fontSize={13} data-testid="map-line-label-button" aria-expanded={editing === chosen[0]} onClick={() => setEditing(chosen[0])} style={{ padding: "0 8px", color: t.text }}>
          {MAP_LINE_COPY.label}
        </Button>
      ) : null,
      more,
    };
  }

  /* ── the label field ── */
  const field = (() => {
    if (!editing || !drawn) return null;
    const parsed = lineKeyOf(editing);
    if (!parsed) return null;
    const place = drawn.labels.find((each) => each.id === editing);
    const at = place ? { x: place.x, y: place.y } : rect ? { x: (rect.x + rect.right) / 2 - 80, y: (rect.y + rect.bottom) / 2 - LINE_LABEL.height / 2 } : { x: 0, y: 0 };
    const was = lineStyleAt(layout, lines, parsed).label ?? "";
    const close = (value: string | null) => {
      setEditing(null);
      if (value === null) return;
      const text = value.trim();
      if (text === was) return;
      apply(withLineStyle(layout, parsed, { label: text || undefined }), text ? MAP_LINE_COPY.labelled(text) : MAP_LINE_COPY.unlabelled);
    };
    return <LabelField key={editing} at={at} initial={was} name={name(editing)} onClose={close} />;
  })();

  return { onKey, current, bar, field };
}

/** The label's field, on the line: Enter or leaving sets it, Escape leaves it as it was. */
function LabelField({ at, initial, name, onClose }: { at: { x: number; y: number }; initial: string; name: string; onClose: (value: string | null) => void }) {
  const input = useRef<HTMLInputElement | null>(null);
  const done = useRef(false);
  useEffect(() => {
    input.current?.focus();
    input.current?.select();
  }, []);
  const finish = (value: string | null) => {
    if (done.current) return;
    done.current = true;
    onClose(value);
  };
  return (
    <input
      ref={input}
      data-testid="map-line-label-field"
      aria-label={MAP_LINE_COPY.labelField(name)}
      defaultValue={initial}
      maxLength={MAP_LIMITS.label}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          finish(event.currentTarget.value);
        } else if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          finish(null);
        }
      }}
      onBlur={(event) => finish(event.currentTarget.value)}
      style={{ ...READOUT, color: t.text, pointerEvents: "auto", left: Math.max(0, at.x), top: Math.max(0, at.y), width: 200, fontSize: LINE_LABEL.font, fontFamily: "inherit" }}
    />
  );
}
