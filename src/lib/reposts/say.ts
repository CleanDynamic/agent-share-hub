// RP-03: what a refused repost says. The database's own plain refusals ("That post is hidden, so it can't be reposted.") and the check's
// words are said as they are; anything else is a failure, and the window has its own words for that.

import { PostError } from "@/lib/openbuilds/types";

/** Codes whose words are for the reader: a raised refusal, a policy's, and no code at all where the site wrote the sentence itself. */
const SAID = new Set(["P0001", "42501"]);

export const sayOf = (error: unknown): string | null => (error instanceof PostError && error.code !== null && SAID.has(error.code) ? error.message : null);
