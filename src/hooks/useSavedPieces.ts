// What the signed-in reader has saved in one published build, and the one Save that adds or removes it (SV-25, CS-05).
//
// The build page, an OpenBuilds post and the Library all save a step, a session or a part through this, so the piece menu's Save is
// one thing everywhere. Null while the reader is signed out, the build is a draft, or there is no build.

import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";

import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { SAVE_FAILED } from "@/lib/copy/copy";
import { reportError } from "@/lib/errors/report";
import { saveItem, savedInBuild, unsaveItem } from "@/lib/library/savedItems";

export type SavedKind = "part" | "step" | "session";

export interface SavedPieces {
  isSaved: (kind: SavedKind, ref: string) => boolean;
  toggle: (kind: SavedKind, ref: string) => void;
}

export const UNSAVE_FAILED = "Couldn't remove it from your Library. Try again.";

/** RP-10: a page of pieces asks for all of theirs before it draws them (usePieceReads). */
export const savedInBuildQuery = (buildId: string, userId: string) => queryOptions<Map<string, string>>({ queryKey: ["library", "savedInBuild", buildId, userId], queryFn: () => savedInBuild(buildId), staleTime: 60_000 });

export function useSavedPieces(buildId: string | null | undefined, published: boolean): SavedPieces | null {
  const { user, isLoggedIn } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const query = savedInBuildQuery(buildId ?? "", user?.id ?? "");
  const key = query.queryKey;
  const saved = useQuery({ ...query, enabled: published && isLoggedIn && Boolean(buildId) });
  const data = saved.data;
  return useMemo(
    () =>
      published && isLoggedIn && buildId
        ? {
            isSaved: (kind, ref) => data?.has(`${kind}:${ref}`) ?? false,
            toggle: (kind, ref) => {
              const entry = `${kind}:${ref}`;
              const existing = data?.get(entry);
              // The glyph changes on the press; a failure puts it back.
              queryClient.setQueryData<Map<string, string>>(key, (map) => {
                const next = new Map(map ?? []);
                if (existing) next.delete(entry);
                else next.set(entry, "pending");
                return next;
              });
              const write = existing ? unsaveItem(existing) : saveItem({ kind, buildId, ref });
              void write
                .catch((error: unknown) => {
                  reportError(error, { source: "query", context: existing ? "unsaveItem" : "saveItem" });
                  toast({ title: existing ? UNSAVE_FAILED : SAVE_FAILED, variant: "destructive" });
                })
                .finally(() => void queryClient.invalidateQueries({ queryKey: key }));
            },
          }
        : null,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data, published, isLoggedIn, buildId],
  );
}
