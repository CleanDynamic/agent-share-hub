/* MV-04 Part 1 — the same-time line (design/prompts/mv-series/README.md, decision 3; source/MomentMap.tsx.txt, `measure`).

   Steps on one row in neighbouring boxes are joined across the gap between the boxes, never over a tile. From what the Map
   measured, in its own coordinates (already divided by its zoom): for each row, the tiles left to right by their box; each pair
   of neighbours in different boxes, level within `level` px and with at least `apart` px between their boxes, gets one line from
   `inset` px inside the left box's right edge to `inset` px inside the right box's left edge, `drop` px below the tiles' top. */

export interface SameTimeRect {
  top: number;
  left: number;
  right: number;
}

/** One step as measured: its row, its session, its tile and its session's box. */
export interface SameTimeTile {
  id: string;
  session: string;
  moment: number;
  tile: SameTimeRect;
  box: SameTimeRect;
}

export interface SameTimeLine {
  x1: number;
  x2: number;
  y: number;
  /** The steps it joins, left then right. */
  from: string;
  to: string;
}

export interface SameTimeMeasure {
  inset: number;
  drop: number;
  level: number;
  apart: number;
}

export function sameTimeLines(tiles: readonly SameTimeTile[], m: SameTimeMeasure): SameTimeLine[] {
  const byMoment = new Map<number, SameTimeTile[]>();
  for (const tile of tiles) byMoment.set(tile.moment, [...(byMoment.get(tile.moment) ?? []), tile]);
  const out: SameTimeLine[] = [];
  for (const moment of [...byMoment.keys()].sort((a, b) => a - b)) {
    const row = [...(byMoment.get(moment) as SameTimeTile[])].sort((a, b) => a.box.left - b.box.left || a.tile.left - b.tile.left);
    for (let i = 1; i < row.length; i++) {
      const a = row[i - 1];
      const b = row[i];
      if (a.session === b.session) continue;
      if (Math.abs(a.tile.top - b.tile.top) > m.level || b.box.left - a.box.right < m.apart) continue;
      out.push({ x1: Math.round(a.box.right - m.inset), x2: Math.round(b.box.left + m.inset), y: Math.round(Math.min(a.tile.top, b.tile.top) + m.drop), from: a.id, to: b.id });
    }
  }
  return out;
}
