/* UI-P93 — the composer's refined styles, shared by its forks (`SandboxView`, `SourcesPanel`,
   `BuildList`, `DetailsPanel`).

   Recipes from the series rules: the module (a prompt, an agent, the result, Details), the tile (an agent's
   instructions, a reference chip), the well (a field, the prompt's text), the selected recipe (an edge and a ring,
   never a colour) and the window (a menu). The components that spend them are in `refinedPieces.tsx`. Nothing here
   is a literal colour: every paint is a token. */

import { LAYER } from "./layers";
import type { CSSProperties } from "react";
import { AREA_MIN_HEIGHT, GROWS } from "./growingArea";

import { SELECTED, WELL } from "@/lib/theme/refinedControl";
import { t } from "@/lib/theme/tokens";
import { TITLE_LINE } from "@/lib/theme/truncate";
import { FIGTREE, textStep } from "@/lib/theme/type";
import { space, size } from "@/lib/theme/space";
import { r } from "@/lib/theme/radius";

/* ── type ── */

export const text = (px: number, weight: 400 | 500, color: string, extra: CSSProperties = {}): CSSProperties => ({
  fontFamily: FIGTREE,
  fontSize: px,
  fontWeight: weight,
  lineHeight: "normal",
  color,
  ...extra,
});

export const tnum: CSSProperties = { fontVariantNumeric: "tabular-nums" };

/**
 * CA-03: the eyebrow, as the board draws it over a Details title ("Prompt 3"): Geist 10.5/500, `--label`, capitals by
 * CSS, .06em. The one upper-case style on the composer: the Map's captions and dates spend it too.
 */
export const EYEBROW: CSSProperties = {
  fontFamily: FIGTREE,
  fontSize: textStep.meta,
  fontWeight: 500,
  lineHeight: "normal",
  color: t.label,
  letterSpacing: ".06em",
  textTransform: "none",
};

export const ellipsis: CSSProperties = TITLE_LINE;

/** The indent that lines text up under a step's title: the 24 tile and its 12 gap. */
export const INDENT = 36;

export const bareButton: CSSProperties = {
  appearance: "none",
  background: "none",
  border: 0,
  margin: 0,
  padding: 0,
  color: "inherit",
  font: "inherit",
  cursor: "pointer",
  textAlign: "left",
};

/* ── recipes ── */

/** A module, the selected recipe over it when it is the selection. */
export const moduleStyle = (selected = false, padding: number | string = 16): CSSProperties => ({
  background: t.module,
  border: `1px solid ${t.moduleBorder}`,
  borderRadius: 8,
  boxShadow: t.moduleShadow,
  padding,
  boxSizing: "border-box",
  minWidth: 0,
  ...(selected ? SELECTED : null),
});

export const tileStyle: CSSProperties = {
  background: t.inset,
  border: `1px solid ${t.tileBorder}`,
  borderRadius: 6,
  boxSizing: "border-box",
  minWidth: 0,
};

/** The well recipe for a field. The global field rule already paints `--recess`, which is `--well` under refined. */
export const wellField: CSSProperties = {
  ...WELL,
  borderRadius: r.control,
  boxSizing: "border-box",
  width: "100%",
  /* No inline `outline`: the global field rule is `outline: none` at rest and rings the field on :focus-visible, and an
     inline `none` would delete that ring (UI-P97). */
  ...text(textStep.body, 400, t.text),
};

/** A reference: 22 high, the tile's fill, radius 4, 11.5. */
export const chipStyle: CSSProperties = {
  ...tileStyle,
  display: "inline-flex",
  alignItems: "center",
  gap: space[2],
  height: size.tag,
  padding: `0 ${space[2]}px`,
  borderRadius: r.chip,
  ...text(textStep.meta, 400, t.text),
  whiteSpace: "nowrap",
  maxWidth: "100%",
  overflow: "hidden",
  textOverflow: "ellipsis",
};

/** A tag: 20 high, radius 4, `--tag-fill`, 11.5 `--text2`. */
export const tagStyle: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: space[2],
  height: size.tag,
  padding: `0 ${space[2]}px`,
  boxSizing: "border-box",
  borderRadius: r.chip,
  background: t.tagFill,
  ...text(textStep.meta, 400, t.text2),
  whiteSpace: "nowrap",
  maxWidth: "100%",
  overflow: "hidden",
  textOverflow: "ellipsis",
};

/**
 * A menu: the window recipe, radius 8, no blur. CA-10 (CA-09 F1): never taller than the room Radix leaves it (the
 * viewport less the collision padding), scrolling inside itself, and a scroll that reaches its end stays in it.
 */
export const menuSurface = (width?: number): CSSProperties => ({
  /* Synth 09: over every window a menu can open from (the prompt window, a confirmation). */
  zIndex: LAYER.floating,
  /* UX-02 P6: the cap below is the room Radix measured, so the padding and the border are inside it: a menu that reaches the cap
     stays inside the window (with content-box sizing it stood 10px taller than its room, past the window's edge). */
  boxSizing: "border-box",
  ...(width ? { width, maxWidth: "calc(100vw - 32px)" } : { minWidth: 180 }),
  maxHeight: "var(--radix-dropdown-menu-content-available-height)",
  overflowY: "auto",
  overscrollBehavior: "contain",
  padding: space[1],
  borderRadius: r.window,
  background: t.window,
  border: `1px solid ${t.windowBorder}`,
  boxShadow: t.windowShadow,
  color: t.text,
});

/**
 * CA-03: a dialog, on the window recipe: `--window`, 1px `--window-border`, radius 12, `--window-shadow`, padding 20,
 * over the scrim. Its title is 15/500.
 */
export const windowStyle = (width: number): CSSProperties => ({
  width,
  maxWidth: "calc(100vw - 32px)",
  maxHeight: "90dvh",
  overflowY: "auto",
  boxSizing: "border-box",
  padding: 20,
  borderRadius: 12,
  background: t.window,
  border: `1px solid ${t.windowBorder}`,
  boxShadow: t.windowShadow,
  color: t.text,
  fontFamily: FIGTREE,
});

export const dialogTitle: CSSProperties = { ...text(textStep.section, 500, t.text), margin: "0 0 16px" };

/** CA-03: a field you type in, on the well: 30 high (44 on a phone), 13 (16 on a phone, so iOS does not zoom). */
export const typedField = (phone: boolean, extra: CSSProperties = {}): CSSProperties => ({
  ...wellField,
  height: phone ? size.touch : size.control,
  padding: `0 ${space[3]}px`,
  fontSize: phone ? 16 : 13,
  ...extra,
});

/** CA-03: a well you type several lines in: the same, growing with its rows. */
export const typedArea = (phone: boolean, extra: CSSProperties = {}): CSSProperties => ({
  ...wellField,
  minHeight: AREA_MIN_HEIGHT,
  padding: `${space[2]}px ${space[3]}px`,
  fontSize: phone ? 16 : 13,
  lineHeight: "20px",
  ...GROWS,
  ...extra,
});

export const menuItem = (enabled: boolean, phone: boolean): CSSProperties => ({
  display: "flex",
  alignItems: "center",
  minHeight: phone ? size.touch : size.control,
  padding: `0 ${space[3]}px`,
  borderRadius: r.control,
  ...text(textStep.body, 400, t.text),
  cursor: enabled ? "pointer" : "default",
  filter: enabled ? undefined : t.dimFilter,
  outline: "none",
});

