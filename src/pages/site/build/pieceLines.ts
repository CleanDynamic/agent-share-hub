/* TR-04 Part 4: the Map's piece lines. A piece a step made is joined to each step that takes it in, by the piece's own id, from its tab
   on its step's bottom edge to its tab on the other step's top edge. PURE: what joins what, and a line's path between two points. */

export interface PieceJoin {
  piece: string;
  /** The step that made it. */
  maker: string;
  /** The step that takes it in. */
  user: string;
}

export interface PieceLine extends PieceJoin {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/** Every join on the Map: one for each piece a step takes in. */
export function pieceJoins(takes: ReadonlyMap<string, readonly { id: string }[]>, madeBy: ReadonlyMap<string, string>): PieceJoin[] {
  return [...takes].flatMap(([user, pieces]) =>
    pieces.flatMap(({ id }) => {
      const maker = madeBy.get(id);
      return maker ? [{ piece: id, maker, user }] : [];
    }),
  );
}

/** The joins of the step picked: what it takes in, and where what it made goes. None picked: none, so the Map stays readable. */
export const linesOf = (lines: readonly PieceLine[], picked: string | null): PieceLine[] => (picked ? lines.filter((line) => line.maker === picked || line.user === picked) : []);

/** Down out of the piece's tab, across, and down into the other step's tab. */
export function piecePath({ x1, y1, x2, y2 }: Pick<PieceLine, "x1" | "y1" | "x2" | "y2">): string {
  const reach = Math.max(12, Math.min(48, Math.abs(y2 - y1) / 2));
  return `M ${x1} ${y1} C ${x1} ${y1 + reach}, ${x2} ${y2 - reach}, ${x2} ${y2}`;
}
