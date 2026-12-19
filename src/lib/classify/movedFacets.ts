/* CL-04 Part 4: the facet keys a moved value's builds lack. PURE.

   CL-03 put some values under a new heading and kept their ids: the Tools and stack values marked `regrouped` and the
   Field values marked `moved` in `migration.csv`. A build saved before then holds the value's key and its old ancestors,
   not the new ones, so filtering by the new heading misses it until it is saved again. The migration
   `<timestamp>_cl04_facets_moved_values.sql` adds them; `scripts/classify/build-cl04-migration.ts` writes its `VALUES`
   from this list, and `movedFacets.test.ts` checks the file against it.

   Only rows whose successor is the same id in the same list: a value moved to another list (`moved to AI function`) is
   worked out again by the rules, and a value in another list is not an ancestor. Legacy headings are never added. */

import { MIGRATION_ROWS } from "./data/register.generated";
import { ancestorsOf, isList, valueOf } from "./taxonomy";

/** The outcomes that keep an id in its list under a new heading. */
const MOVED = /^(moved|regrouped)$/;

/** `[value key, ancestor key]`: a build whose `facets` hold the first gains the second. Sorted, each pair once. */
export function movedAncestorKeys(): [string, string][] {
  const out = new Set<string>();
  for (const row of MIGRATION_ROWS) {
    if (!MOVED.test(row.outcome) || !isList(row.list)) continue;
    for (const id of row.newIds) {
      if (id.includes(":") || !valueOf(row.list, id) || valueOf(row.list, id)?.legacy) continue;
      for (const ancestor of ancestorsOf(id, row.list)) {
        if (valueOf(row.list, ancestor)?.legacy) continue;
        out.add(`${row.list}:${id}\t${row.list}:${ancestor}`);
      }
    }
  }
  return [...out].sort().map((pair) => pair.split("\t") as [string, string]);
}

/** The migration rows this reads: those whose outcome says moved or regrouped, in any list. */
export const movedRows = () => MIGRATION_ROWS.filter((row) => /^(moved|regrouped)/.test(row.outcome));
