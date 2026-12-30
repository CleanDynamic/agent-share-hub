// =============================================================================
// openbuilds-build: its name, version and limits (MC-04)
// =============================================================================
// _shared/ cannot import mcp/constants.ts (Lovable bundles _shared/ into
// functions that have no mcp/ folder), so these live here and constants.ts
// re-exports them. Typed once. The values are the reference README's starting
// limits ("Limits, starting values").
// =============================================================================

import { MAX_RAW_TEXT_CHARS } from "../intake/parsers/transcript.ts";

/** The format's name, as a document's `format` carries it. */
export const FORMAT_NAME = "openbuilds-build";

/** The current major version. The server reads this one and the one before it (decision 4); v1 is the first. */
export const FORMAT_VERSION = 1;

/** The versions the checker reads. */
export const FORMAT_VERSIONS_READ: readonly number[] = [FORMAT_VERSION];

/** Where the format's files are served on the site, under its address. */
export const FORMAT_PUBLIC_PATH = `/format/${FORMAT_NAME}/v${FORMAT_VERSION}/`;

/**
 * Composed document size, in characters of its JSON. The same ceiling as every
 * other text the site takes in (MAX_RAW_TEXT_CHARS, and the connector's
 * MAX_TOTAL_CHARS), read from the intake's own constant so it cannot drift. It
 * is counted after the request is read; the request's byte cap
 * (MAX_REQUEST_BYTES) only stops abuse.
 */
export const MAX_COMPOSED_CHARS = MAX_RAW_TEXT_CHARS;

/**
 * RE-06: how big a draft can grow, sent in parts. Measured in
 * design/audits/re/re-06-before.md: above these the composer is too slow.
 * public.draft_limits() says the same in the database, which decides.
 */
export const MAX_DRAFT_CHARS = 800_000;
/** Steps and pieces a draft can grow to. */
export const MAX_DRAFT_NODES = 600;
export const MAX_DRAFT_SESSIONS = 100;

/** Files per draft. */
export const MAX_FILES_PER_DRAFT = 100;
/** A draft's files together: what twenty of the largest came to before RE-06. */
export const MAX_DRAFT_FILES_BYTES = 20 * 20 * 1024 * 1024;
