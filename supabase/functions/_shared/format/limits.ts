// =============================================================================
// openbuilds-build: its name, version and limits (MC-04)
// =============================================================================
// _shared/ cannot import mcp/constants.ts (Lovable bundles _shared/ into
// functions that have no mcp/ folder), so these live here and constants.ts
// re-exports them. Typed once. The values are the reference README's starting
// limits ("Limits, starting values").
// =============================================================================

/** The format's name, as a document's `format` carries it. */
export const FORMAT_NAME = "openbuilds-build";

/** The current major version. The server reads this one and the one before it (decision 4); v1 is the first. */
export const FORMAT_VERSION = 1;

/** The versions the checker reads. */
export const FORMAT_VERSIONS_READ: readonly number[] = [FORMAT_VERSION];

/** Where the format's files are served on the site, under its address. */
export const FORMAT_PUBLIC_PATH = `/format/${FORMAT_NAME}/v${FORMAT_VERSION}/`;

/** Composed document size, in characters of its JSON. */
export const MAX_COMPOSED_CHARS = 400_000;

/** Files per draft. */
export const MAX_FILES_PER_DRAFT = 20;
