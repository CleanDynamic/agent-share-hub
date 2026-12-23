/* CN-04 — /dev/kit/pages/connected?shot=embed: the card `/embed/b2/<slug>#node-<id>` serves, for the bakery's Step 4. DEV ONLY. */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useMemo } from "react";

import { BAKERY, seedBakery } from "@/dev/fixtures/connectedRecord";
import { EmbedCard } from "@/pages/site/embed/EmbedPiece";

export function EmbedShot() {
  const client = useMemo(() => {
    const made = new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnMount: false, staleTime: Infinity } } });
    seedBakery(made);
    return made;
  }, []);
  return (
    <QueryClientProvider client={client}>
      <EmbedCard slug={BAKERY.slug} hash="#node-b4" />
    </QueryClientProvider>
  );
}
