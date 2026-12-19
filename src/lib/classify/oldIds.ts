/* CL-01 Part 3, CL-03: what an old id becomes (Decision 6 and 7).

   Read from the register's `migration.csv`, through `data/register.generated.ts`. The ids that carry on (kept, regrouped,
   renamed, or moved within their list) have no successors. The rest are kept only to label old builds: the splits, the
   values moved to another list, the old headings, the old age and cost bands, and the lists CL-04 recomputes.

   A successor in another list is written `<list>:<id>` there; here it is split into its list and id. Lists the code
   does not have yet (`payment`, `ai-function`, `execution`) are plain strings until CL-04 makes them. */

import { MIGRATION_ROWS } from "./data/register.generated";
import { isReadableOnly, REGISTER_FACETS, valueOf, type Facet } from "./taxonomy";

/** Where an old value may go: a list (today's facet, or a list CL-03 adds) and an id in it. */
export interface Successor {
  list: string;
  id: string;
}

const key = (list: string, id: string) => `${list}:${id}`;

const BY_KEY: ReadonlyMap<string, readonly Successor[]> = new Map(
  MIGRATION_ROWS.filter(isReadableOnly).map((row) => [
    key(row.list, row.oldId),
    row.newIds.map((one) => {
      const colon = one.indexOf(":");
      return colon >= 0 ? { list: one.slice(0, colon), id: one.slice(colon + 1) } : { list: row.list, id: one };
    }),
  ]),
);

/**
 * The values a split or moved old value may become, for the builder to choose from (a split never selects them all).
 * Empty for an id that carries on as it is, and for one whose successor is worked out again rather than chosen.
 */
export function successorsOf(list: Facet, id: string): Successor[] {
  return [...(BY_KEY.get(key(list, id)) ?? [])];
}

/**
 * True for a value kept only to label old builds: never offered, suggested or searched (Decision 7, and every split). In
 * a list the register holds, that is its `legacy` flag (an old id the register no longer holds, or a `legacy` row); in
 * the others, the migration's own answer.
 */
export function isLegacy(list: Facet, id: string): boolean {
  if (REGISTER_FACETS.includes(list)) return valueOf(list, id)?.legacy === true;
  return BY_KEY.has(key(list, id));
}
