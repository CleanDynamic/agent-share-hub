/**
 * MV-01: what the Map keeps in `builds.making`, beside the keys it already holds, and the rules that keep its order true.
 *
 * ORDER IS POSITION. Time runs down the Map: a moment is one row, and steps on one row happened at the same time and share
 * a number. A step is never placed before the step before it in its session, before a step whose output it takes in, or
 * above the box its session sits in.
 *
 * Readers never throw: a missing or malformed key reads as empty, a bad background as the default, an unknown fill as
 * `DEFAULT_FILL`. Writers return a new `making` and never touch another key.
 */
import { normaliseHex } from "@/lib/theme/partColour";
import { CANVAS_BACKGROUNDS, DEFAULT_FILL } from "@/pages/site/compose/canvasRecipes";

import { MAP_FILLS, type MapFill } from "./mapLayout";

export const MOMENT_MAP_COPY = {
  notEarlier: {
    session: (n: number) => `Can't be earlier: it comes after Step ${n} in its session.`,
    input: (name: string, n: number) => `Can't be earlier: it takes in ${name} from Step ${n}.`,
    box: (n: number) => `Can't be earlier: its box sits below Step ${n}.`,
  },
} as const;

/* ---------------------------------------------------------------- the shape */

export type MapBoxLayout = "picture" | "plain";
export type MapBoxAlign = "left" | "centre" | "right" | "full";
export type MapPictureSize = "s" | "m" | "l";

/** A box's dress: how a session is drawn on the Map (`making.map_boxes[sessionKey]`). */
export interface MapBox {
  description?: string;
  picture?: string;
  layout?: MapBoxLayout;
  align?: MapBoxAlign;
  fill?: MapFill;
  pictureSize?: MapPictureSize;
}

/** The Map's background when none is stored, or the stored one is not a preset or a hex. */
export const DEFAULT_MAP_CANVAS = "dusk";

type MakingLike = Readonly<Record<string, unknown>> | null | undefined;

const objectOf = (value: unknown): Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};

const ALIGNS: readonly MapBoxAlign[] = ["left", "centre", "right", "full"];
const SIZES: readonly MapPictureSize[] = ["s", "m", "l"];

/* ---------------------------------------------------------------- readers */

/** `map_moments`: each step's row. Only whole or half rows of 1 and up are kept; anything else reads as not stored. */
export function mapMomentsOf(making: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [id, value] of Object.entries(objectOf(objectOf(making).map_moments)))
    if (typeof value === "number" && Number.isFinite(value) && value >= 1) out[id] = value;
  return out;
}

/** `map_with`: a step drawn as "Sent with" on another's tile. A step sent with itself is dropped. */
export function mapWithOf(making: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [id, host] of Object.entries(objectOf(objectOf(making).map_with)))
    if (typeof host === "string" && host !== "" && host !== id) out[id] = host;
  return out;
}

/** `map_canvas`: a `CANVAS_BACKGROUNDS` key, or `#RRGGBB`; anything else is the default. */
export function mapCanvasOf(making: unknown): string {
  const raw = objectOf(making).map_canvas;
  if (typeof raw === "string" && (Object.keys(CANVAS_BACKGROUNDS) as string[]).includes(raw)) return raw;
  return normaliseHex(raw) ?? DEFAULT_MAP_CANVAS;
}

/**
 * One stored box, read into the shape. The source's layouts (`stack`, `centre`, `picture`, `picture-left`), which the
 * MV-00 fixtures carry, read as the nearest: `picture` and `picture-left` as `picture`, `stack` as `plain`, `centre` as
 * `plain` with its tiles centred when no alignment is stored.
 */
function boxOf(value: unknown): MapBox {
  const raw = objectOf(value);
  const box: MapBox = {};
  if (typeof raw.description === "string" && raw.description.trim() !== "") box.description = raw.description;
  if (typeof raw.picture === "string" && raw.picture.trim() !== "") box.picture = raw.picture;
  if (raw.layout === "picture" || raw.layout === "picture-left") box.layout = "picture";
  else if (raw.layout === "plain" || raw.layout === "stack" || raw.layout === "centre") box.layout = "plain";
  if (ALIGNS.includes(raw.align as MapBoxAlign)) box.align = raw.align as MapBoxAlign;
  else if (raw.layout === "centre") box.align = "centre";
  if (raw.fill !== undefined && raw.fill !== null) box.fill = MAP_FILLS.includes(raw.fill as MapFill) ? (raw.fill as MapFill) : DEFAULT_FILL;
  const size = raw.pictureSize ?? raw.picSize;
  if (SIZES.includes(size as MapPictureSize)) box.pictureSize = size as MapPictureSize;
  return box;
}

/** `map_boxes`: each session's box, by session key. */
export function mapBoxesOf(making: unknown): Record<string, MapBox> {
  const out: Record<string, MapBox> = {};
  for (const [key, value] of Object.entries(objectOf(objectOf(making).map_boxes))) out[key] = boxOf(value);
  return out;
}

/** One session's box; an empty dress when none is stored. */
export function mapBoxOf(making: unknown, sessionKey: string): MapBox {
  return mapBoxesOf(making)[sessionKey] ?? {};
}

/* ---------------------------------------------------------------- writers */

const withKey = (making: MakingLike, key: string, value: unknown): Record<string, unknown> => {
  const next: Record<string, unknown> = { ...objectOf(making) };
  if (value === undefined) delete next[key];
  else next[key] = value;
  return next;
};

/** Writes `map_moments`, keeping only rows of 1 and up. */
export function setMapMoments(making: MakingLike, moments: Readonly<Record<string, number>>): Record<string, unknown> {
  return withKey(making, "map_moments", mapMomentsOf({ map_moments: moments }));
}

/** Writes `map_with`. */
export function setMapWith(making: MakingLike, sentWith: Readonly<Record<string, string>>): Record<string, unknown> {
  return withKey(making, "map_with", mapWithOf({ map_with: sentWith }));
}

/** Writes `map_canvas`: a preset as it is, a hex normalised; anything else writes the default. */
export function setMapCanvas(making: MakingLike, canvas: string): Record<string, unknown> {
  return withKey(making, "map_canvas", mapCanvasOf({ map_canvas: canvas }));
}

/**
 * Changes one session's box. A field set to undefined is taken away; a box left with nothing is taken away; every other
 * box is kept as stored.
 */
export function setMapBox(making: MakingLike, sessionKey: string, patch: Readonly<{ [K in keyof MapBox]?: MapBox[K] | undefined }>): Record<string, unknown> {
  const boxes: Record<string, unknown> = { ...objectOf(objectOf(making).map_boxes) };
  const merged: Record<string, unknown> = { ...mapBoxOf(making, sessionKey) };
  for (const [field, value] of Object.entries(patch)) {
    if (value === undefined) delete merged[field];
    else merged[field] = value;
  }
  const box = boxOf(merged);
  if (Object.keys(box).length === 0) delete boxes[sessionKey];
  else boxes[sessionKey] = box;
  return withKey(making, "map_boxes", boxes);
}
