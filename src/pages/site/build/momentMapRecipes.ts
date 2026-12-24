/* MV-02: the Map's measures (design/prompts/mv-series/source/MomentMap.tsx.txt). Colours are tokens, read where they are drawn. */
import type { MapPictureSize } from "@/lib/build/mapMoments";

export const MOMENT_MAP = {
  /** Inside a box, around its head and tiles. */
  pad: 20,
  /** Between two boxes side by side, and between one row of boxes and the next. */
  gutter: 24,
  /** Between two tiles in a box. */
  tileGap: 10,
  /** A part's heading sits this far in from the Map's edge. */
  partIndent: 36,
  /** The frame the Map scrolls in. */
  frameRadius: 18,
  framePad: 24,
  frameMaxHeight: "min(76vh, 1000px)",
  /** MV-05 (README decision 5): a phone lays the Map out at this width, the desktop's, and shrinks it to the screen's. */
  deskWidth: 1120,
  /** A phone's frame padding, round the shrunk Map. */
  phonePad: 12,
  boxRadius: 16,
  /** The harness's square in a box head, and its mark. */
  markBox: 32,
  markRadius: 8,
  mark: 20,
  /** The hatched corner of a box. */
  hatch: 34,
  pictureRadius: 6,
  /** A stacked box's picture, beside its title: at most this tall, and at most this share of the head. */
  stackedPicture: { s: 64, m: 88, l: 120 } satisfies Record<MapPictureSize, number>,
  stackedPictureWidth: "34%",
  /** A box alone on its row: its picture's share of the aside. */
  asidePicture: { s: "60%", m: "80%", l: "100%" } satisfies Record<MapPictureSize, string>,
  /** Decision 6: a single-session stage, steps : description and picture. */
  alone: "minmax(0, 1.7fr) minmax(0, 1fr)",
  /** MV-07: the same split with the picture on the left (README decision 10). */
  aloneLeft: "minmax(0, 1fr) minmax(0, 1.7fr)",
  /** A tile not set to Full: its width across the box. */
  narrow: "min(100%, max(340px, 66%))",
  /** A compact agent or team tile is cut to this height. */
  compactMax: 92,
  /** The expand button on a tile's top-right corner. */
  expand: { inset: 8, width: 26, height: 24, radius: 6, glyph: 14 },
  /** A "Made" or "Sent with" chip under a tile. */
  chip: { height: 24, radius: 6, gap: 6, pad: 8 },
  descriptionMax: 560,
  /** MV-03: a file tab on a tile's edge (README decision 4). Its height, overlap and reach are `edgeStack`'s. */
  tab: { radius: 5, font: 10, pad: 6, gap: 4, nameCut: 132, nameMin: 16, inset: 12, listInset: 16 },
  /** The key's two outlined tabs. */
  keyTab: { width: 11, height: 8, radius: 2, stroke: 1.5 },
  /**
   * MV-04: the same-time line (README decision 3). Drawn `inset` inside each box's facing edge, `drop` below the tiles' top, for
   * tiles level within `level` whose boxes are at least `apart`; a `line` stroke, a `dot` at each end, a `play` circle in the
   * middle. Opacity `on`, `dim` while another step is picked.
   */
  sameTime: { inset: 12, drop: 22, level: 4, apart: 8, line: 1.5, dot: 3, play: 6, on: 0.9, dim: 0.3 },
  /** The key's same-time line, drawn small: its width and its ends. */
  keySame: { width: 44, height: 12, from: 4, to: 40 },
  /**
   * LP-11: a group's lines, drawn outside the boxes and between them (`mapGroupLines`), at the same-time line's weight and opacity.
   * `dash` for what was set up. Under a step's tile, `stem` in from its edge and `drop` below it, with a `branch` to each row.
   */
  group: { rail: 8, step: 6, clear: 8, half: 12, boxDrop: 36, tileDrop: 24, turn: 9, radius: 6, line: 1.5, dash: "5 5", arrow: 4, stem: 18, drop: 10, branch: 12, pad: 10 },
  /** MV-04: a tile that is not picked, nor on the picked step's row, nor sharing a file with it. */
  dim: 0.3,
  /** MV-04: the bar above the Map. */
  bar: { radius: 14, pad: 8, gap: 8, rowGap: 14 },
} as const;
