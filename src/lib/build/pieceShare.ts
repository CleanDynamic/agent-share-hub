/* CN-04 (H21): what a piece's own address says when it is shared: its name with the build after it, and its words. A build's address
   keeps what `shareMeta.ts` gives it. The picture is the page's to find: the piece's own, else the build's cover. Pure. */

import { plainPreview } from "./graph";
import { cutAtWord } from "./shareMeta";

export interface SharedPiece {
  /** LC's name: "Step 4 · Build the homepage", "Session 2", "Part 1 · Design". */
  name: string;
  /** A session's or a part's own title, when its name does not hold it. */
  title?: string | null;
  /** A step's words. */
  text?: string | null;
  /** The titles of the steps inside a session or a part. */
  inside?: readonly string[];
}

export interface PieceShare {
  title: string;
  /** Null: the piece has no words, so the build's description stands. */
  description: string | null;
}

export function pieceShare(piece: SharedPiece, buildTitle: string | null | undefined): PieceShare {
  const own = piece.title?.trim();
  const name = own && !piece.name.includes(own) ? `${piece.name} · ${own}` : piece.name;
  const words = plainPreview(piece.text ?? "").trim() || (piece.inside ?? []).map((title) => title.trim()).filter(Boolean).join(", ");
  return { title: `${name} · ${(buildTitle ?? "").trim() || "Untitled build"}`, description: words ? cutAtWord(words) : null };
}
