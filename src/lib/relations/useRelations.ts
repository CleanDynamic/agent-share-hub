/* CN-00 Part 2: the one hook every CN prompt reads its links through.

   One query per build (`['relations', 'listRelations', buildId]`), shared by every piece of that build, and `relationsOf` picks the
   address's links from it. */

import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";

import { LIST_STALE_MS } from "@/lib/query/client";

import { listRelations } from "./listRelations";
import { relationsOf, type Relation, type RelationsOptions } from "./relations";

export const relationsKey = (buildId: string | null | undefined) => ["relations", "listRelations", buildId ?? null] as const;

export interface UseRelations {
  relations: Relation[];
  loading: boolean;
  failed: boolean;
}

const NONE: Relation[] = [];

/** The links of `address` (a build or a piece of it) from both ends. `buildId` is the build the address is in. */
export function useRelations(buildId: string | null | undefined, address: string | null | undefined, options: RelationsOptions = {}): UseRelations {
  const query = useQuery({
    queryKey: relationsKey(buildId),
    queryFn: () => listRelations(buildId as string),
    enabled: Boolean(buildId && address),
    staleTime: LIST_STALE_MS,
  });
  const kinds = options.kinds?.join(",") ?? "";
  const inside = options.inside === true;
  const relations = useMemo(
    () => (query.data && address ? relationsOf(query.data, address, { inside, kinds: kinds ? (kinds.split(",") as RelationsOptions["kinds"]) : undefined }) : NONE),
    [query.data, address, inside, kinds],
  );
  return { relations, loading: query.isLoading, failed: query.isError };
}
