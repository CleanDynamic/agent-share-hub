// RP-10 Part 5: what the cards of reposted steps and sessions read, asked for all at once by the page they are on. A card asks for the same
// under the same keys, and finds it on its way: twenty cards from twenty builds are two requests.

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { buildRecordQuery } from "@/components/build/useBuildReader";
import { useAuth } from "@/contexts/AuthContext";
import { savedInBuildQuery } from "@/hooks/useSavedPieces";

export function usePieceReads(pieces: readonly { build: { id: string; slug: string } }[]): void {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const reader = user?.id ?? null;
  useEffect(() => {
    for (const { build } of pieces) {
      void queryClient.prefetchQuery(buildRecordQuery(queryClient, build.slug));
      if (reader) void queryClient.prefetchQuery(savedInBuildQuery(build.id, reader));
    }
  }, [queryClient, pieces, reader]);
}
