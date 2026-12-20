/* CN-00 Part 2 (H1): one read of every link between pieces.

   The links live in seven stores (design/audits/cn/cn-00-before.md). The view `piece_relations`
   (supabase/migrations/20270102120000_cn00_relations_reads_watches.sql) reads them all as rows of kind, from, to, when and who, with
   CS-06's addresses at both ends. Every later CN prompt reads its links here, through `relationsOf` and `useRelations`.

   Pure: no reads. The view writes keys raw (SQL has no encodeURIComponent), so an address is read back through `parseAddress` and
   written again with `pieceHash` before two are compared. */

import { parseAddress, pieceHash } from "@/lib/build/addresses";

/** Every kind of link, as the view names them. */
export const RELATION_KINDS = ["rebuilt_from", "quoted_in", "suggested_in", "used_in", "discussed_in", "answers", "mentioned_in"] as const;
export type RelationKind = (typeof RELATION_KINDS)[number];

/** One row of `piece_relations`. The build ids are what a read filters on; a post's end has none. */
export interface RelationRow {
  kind: string;
  from_address: string;
  to_address: string;
  at: string | null;
  by: string | null;
  from_build_id?: string | null;
  to_build_id?: string | null;
}

/** A link seen from one address: `out` when the address is its `from` end, `in` when it is its `to` end. */
export interface Relation {
  kind: RelationKind;
  from: string;
  to: string;
  at: string | null;
  by: string | null;
  direction: "out" | "in";
  /** The address at the other end. */
  other: string;
}

export const isRelationKind = (value: string): value is RelationKind => (RELATION_KINDS as readonly string[]).includes(value);

/**
 * One spelling per address: no origin, no trailing slash, and a build piece's hash read back and written as `pieceHash` writes it,
 * so `/b2/crumb#session-a b` and `/b2/crumb#session-a%20b` are one address. A hash that is not a piece's (`#reply-…`) is kept.
 */
export function normalizeAddress(address: string): string {
  let url: URL;
  try {
    url = new URL(address.trim(), "https://openbuilds.invalid");
  } catch {
    return address.trim();
  }
  const path = url.pathname.replace(/\/+$/, "") || "/";
  const hash = url.hash;
  if (!hash || hash === "#") return path;
  const piece = path.startsWith("/b2/") ? parseAddress(hash) : null;
  return `${path}${piece ? pieceHash(piece) : hash}`;
}

/**
 * An address as the database stores it (`watches.address`, `thread_reads.thread_key`, the view's ends): a piece's key unencoded,
 * as SQL writes it. Rows are written in this spelling so one thread is one row; they are compared with `normalizeAddress`.
 */
export function storedAddress(address: string): string {
  const one = normalizeAddress(address);
  const cut = one.indexOf("#");
  if (cut < 0 || !one.startsWith("/b2/")) return one;
  const piece = parseAddress(one.slice(cut));
  return piece && piece.kind !== "comments" ? `${one.slice(0, cut)}#${piece.kind}-${piece.id}` : one;
}

/** The path of an address: `/b2/crumb` for `/b2/crumb#node-b4`. */
export const pathOf = (address: string): string => normalizeAddress(address).split("#")[0];

export interface RelationsOptions {
  /** Also the links of every piece inside the address (a build's steps, sessions, parts and comments). */
  inside?: boolean;
  /** Only these kinds. */
  kinds?: readonly RelationKind[];
}

const at = (address: string, target: string, inside: boolean): boolean => address === target || (inside && !target.includes("#") && address.startsWith(`${target}#`));

/**
 * Every link of one address, from both ends, newest first (a link with no date last). A row of a kind the app does not know is
 * left out. A link from a piece to itself is listed once, as `out`.
 */
export function relationsOf(rows: readonly RelationRow[], address: string, options: RelationsOptions = {}): Relation[] {
  const target = normalizeAddress(address);
  const inside = options.inside === true;
  const out: Relation[] = [];
  for (const row of rows) {
    if (!isRelationKind(row.kind)) continue;
    if (options.kinds && !options.kinds.includes(row.kind)) continue;
    const from = normalizeAddress(row.from_address);
    const to = normalizeAddress(row.to_address);
    const base = { kind: row.kind, from, to, at: row.at, by: row.by };
    if (at(from, target, inside)) out.push({ ...base, direction: "out", other: to });
    else if (at(to, target, inside)) out.push({ ...base, direction: "in", other: from });
  }
  return out.sort((a, b) => (b.at ?? "").localeCompare(a.at ?? ""));
}

/** How many links of each kind and direction, for a count row ("3 rebuilds" is `in` of `rebuilt_from`). */
export function countRelations(relations: readonly Relation[]): Record<`${RelationKind}:${Relation["direction"]}`, number> {
  const counts = {} as Record<`${RelationKind}:${Relation["direction"]}`, number>;
  for (const kind of RELATION_KINDS) for (const direction of ["out", "in"] as const) counts[`${kind}:${direction}`] = 0;
  for (const one of relations) counts[`${one.kind}:${one.direction}`] += 1;
  return counts;
}
