/* RE-12: the limits of a build being made. The database holds the counted ones (20270120120000_re12_makings.sql names each); a
 * test reads both. PURE: no imports. */

/** Builds one person is making at once. */
export const MAX_OPEN_MAKINGS = 50;
/** Things changed in one step. */
export const MAX_STEP_CHANGES = 20;
/** Values kept for a build's variables. */
export const MAX_MAKING_VARIABLES = 100;
/** Steps in one read. */
export const MAX_STEPS_PER_READ = 20;

export const MAX_WANTS_CHARS = 2_000;
export const MAX_CHANGE_CHARS = 600;
/** RE-15: a step's words as they were sent. */
export const MAX_CHANGE_TEXT_CHARS = 40_000;
export const MAX_GOT_CHARS = 1_000;
export const MAX_VARIABLE_CHARS = 2_000;
export const MAX_VARIABLE_NAME_CHARS = 100;
