/**
 * MV-07, MV-08: the Map editor's changes, one at a time, as the composer saves them (design/prompts/mv-series/README.md,
 * decision 8). Each change is one step of the build's history, named in `MAP_EDIT_COPY`'s words, and writes only the key it
 * changes, through MV-01's writers: a move writes `map_moments`; a box's alignment, picture, picture side and size, fill and
 * description write `map_boxes[sessionKey]`; the background writes `map_canvas`. A box's title stays in
 * `sessions_meta[sessionKey].title`, where the composer keeps it, and is saved by the composer's own title edit. Zoom is the
 * viewer's own and is never saved.
 */
import { setMapBox, setMapCanvas, setMapMoments, type MapBox } from "./mapMoments";

export const MAP_EDIT_COPY = {
  moved: (step: number, dir: -1 | 1) => `Moved Step ${step} ${dir < 0 ? "earlier" : "later"}`,
  align: (session: number) => `Changed how Session ${session}'s steps sit`,
  addedPicture: (session: number) => `Added a picture to Session ${session}`,
  replacedPicture: (session: number) => `Replaced Session ${session}'s picture`,
  side: (session: number) => `Changed where Session ${session}'s picture sits`,
  size: (session: number) => `Changed Session ${session}'s picture size`,
  fill: (session: number) => `Changed Session ${session}'s fill`,
  description: (session: number) => `Changed Session ${session}'s description`,
  canvas: "Changed the Map's background",
  pictureFailed: "Couldn't add the picture. Try again.",
  saveFailed: "Couldn't save the Map. Try again.",
} as const;

export type BoxPatch = Readonly<{ [K in keyof MapBox]?: MapBox[K] | undefined }>;

/** One change the editor makes. */
export type MapEdit =
  /** Every tile's row after a move (`moveStep`'s `moments`). */
  | { kind: "moments"; sentence: string; moments: Readonly<Record<string, number>> }
  /** One box's dress. */
  | { kind: "box"; sentence: string; session: string; patch: BoxPatch }
  /** The Map's background: a preset or `#RRGGBB`. */
  | { kind: "canvas"; sentence: string; canvas: string }
  /** A box's title: the composer's own title edit saves it in `sessions_meta`. */
  | { kind: "title"; session: string; title: string }
  /** A picture to keep: the small copy, uploaded by the composer, then written to the box with `patch`. */
  | { kind: "picture"; sentence: string; session: string; file: File; patch: BoxPatch };

/** The edit as it changes `making` here and now, for the editor to draw before the save lands. A title or a picture to upload changes nothing of `making` here. */
export function applyMapEdit(making: unknown, edit: MapEdit): Record<string, unknown> {
  const base = making !== null && typeof making === "object" && !Array.isArray(making) ? (making as Record<string, unknown>) : {};
  if (edit.kind === "moments") return setMapMoments(base, edit.moments);
  if (edit.kind === "box") return setMapBox(base, edit.session, edit.patch);
  if (edit.kind === "canvas") return setMapCanvas(base, edit.canvas);
  return base;
}

/** The one key an edit writes, worked out from `making` as it is stored when the write's step starts. */
export function mapEditPatch(making: unknown, edit: Exclude<MapEdit, { kind: "title" | "picture" }>): Record<string, unknown> {
  const next = applyMapEdit(making, edit);
  const key = edit.kind === "moments" ? "map_moments" : edit.kind === "box" ? "map_boxes" : "map_canvas";
  return { [key]: next[key] };
}

/** The width the Map's copy of a picture is kept at, at most, and its JPEG quality (MV-07 Part 3). */
export const MAP_PICTURE = { width: 640, quality: 0.8 } as const;

/** The size a picture is copied at: its own ratio, never wider than `MAP_PICTURE.width`. */
export function smallSizeOf(width: number, height: number): { width: number; height: number } {
  const scale = width > 0 ? Math.min(1, MAP_PICTURE.width / width) : 1;
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/** A picture copied small in the browser before it is kept: at most 640px wide, JPEG at 0.8. The original when it can't be read. */
export async function smallCopyOf(file: File): Promise<File> {
  if (typeof createImageBitmap !== "function" || typeof document === "undefined") return file;
  try {
    const bitmap = await createImageBitmap(file);
    const size = smallSizeOf(bitmap.width, bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, size.width, size.height);
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", MAP_PICTURE.quality));
    if (!blob) return file;
    const name = `${file.name.replace(/\.[^.]+$/, "") || "picture"}.jpg`;
    return new File([blob], name, { type: "image/jpeg" });
  } catch {
    return file;
  }
}
