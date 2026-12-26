// RP-03: what a refused repost says. The database's own plain refusals ("That post is hidden, so it can't be reposted.") and the check's
// words are said as they are; anything else is a failure, and the window has its own words for that.

import { KEPT_COPY } from "@/lib/openbuilds/copyKept";
import { PostError } from "@/lib/openbuilds/types";

/** Codes whose words are for the reader: a raised refusal, a policy's, a step whose copy couldn't be made, and work that can't be copied. */
const SAID = new Set(["P0001", "42501", "BGCPY", KEPT_COPY.code]);

export const sayOf = (error: unknown): string | null => (error instanceof PostError && error.code !== null && SAID.has(error.code) ? error.message : null);
