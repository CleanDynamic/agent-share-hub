// RE-16: who can suggest an edit of a step, `builds.suggestions_from` (20270121120000_re16_suggestions.sql): anyone, people the
// builder follows, or nobody for now. The builder's own, in Build details, beside UX-07's Posts and saved the same way
// (topicSource.ts). The database keeps to it for every suggestion, the site's own box included; comments are not touched by it.

import { supabase } from "@/integrations/supabase/client";

import { buildLayerError, type BuildPatch } from "./types";

export type SuggestionsFrom = "anyone" | "following" | "paused";

export const SUGGESTIONS_FROM_COPY = {
  name: "Suggestions",
  description: "Who can suggest an edit of a step",
  note: "People can still comment. Suggestions you have already had stay.",
  choice: { anyone: "Anyone", following: "People you follow", paused: "Paused" } satisfies Record<SuggestionsFrom, string>,
} as const;

/** Null until the column is there: Build details then has no such row. */
export async function getSuggestionsFrom(buildId: string): Promise<SuggestionsFrom | null> {
  const { data, error } = await supabase.from("builds").select("suggestions_from" as "id").eq("id", buildId).limit(1).maybeSingle();
  if ((error as { code?: string } | null)?.code === "42703") return null;
  if (error) throw buildLayerError("getSuggestionsFrom", error);
  return (data as { suggestions_from?: SuggestionsFrom } | null)?.suggestions_from ?? null;
}

/** The header patch that sets it: what the composer's `edit` writes. The generated types are older than the column. */
export const suggestionsFromPatch = (from: SuggestionsFrom) => ({ suggestions_from: from }) as BuildPatch;
