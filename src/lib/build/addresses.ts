/* CS-06: the address of every piece of a build, written and read in one place (CONNECTIVITY.md section 4).

   /b2/<slug>#node-<id>        a step
   /b2/<slug>#session-<key>    a session
   /b2/<slug>#part-<key>       a part (`#workstream-<key>` is the older spelling, still read)
   /b2/<slug>#comment-<id>     one comment
   /b2/<slug>#comments         the comments

   Pure: no router, no DOM. */

export type AddressKind = "node" | "session" | "part" | "comment";

/** What an address names: a piece, or the comments as a whole. */
export type Address = { kind: AddressKind; id: string } | { kind: "comments" };

/** The piece an address is written for. */
export type AddressPiece = { kind: AddressKind; id: string } | { kind: "comments" };

/** The path of a build, with no address. */
export const buildPath = (slug: string): string => `/b2/${slug}`;

/** The hash written for a piece, with its `#`. Ids are encoded, so a key with a space or a slash still reads back. */
export function pieceHash(piece: AddressPiece): string {
  return piece.kind === "comments" ? "#comments" : `#${piece.kind}-${encodeURIComponent(piece.id)}`;
}

/** `/b2/<slug>#…`: where a link to a piece goes. Null when there is nothing to point at (no slug, or an empty id). */
export function pieceAddress(slug: string | null | undefined, piece: AddressPiece): string | null {
  if (!slug) return null;
  if (piece.kind !== "comments" && !piece.id) return null;
  return `${buildPath(slug)}${pieceHash(piece)}`;
}

const PREFIXES: readonly (readonly [string, AddressKind])[] = [
  ["#node-", "node"],
  ["#session-", "session"],
  ["#part-", "part"],
  ["#workstream-", "part"],
  ["#comment-", "comment"],
];

/** What a location's hash names, or null for no hash or one that is not an address. `#comments` is tested first: it is not `#comment-`. */
export function parseAddress(hash: string | null | undefined): Address | null {
  if (!hash) return null;
  if (hash === "#comments") return { kind: "comments" };
  for (const [prefix, kind] of PREFIXES) {
    if (!hash.startsWith(prefix)) continue;
    const raw = hash.slice(prefix.length);
    if (!raw) return null;
    try {
      return { kind, id: decodeURIComponent(raw) };
    } catch {
      return null;
    }
  }
  return null;
}
