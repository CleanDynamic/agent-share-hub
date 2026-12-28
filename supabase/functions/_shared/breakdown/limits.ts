/* RE-02: the breakdown's limits. The database holds the counted ones (20270116120000_re02_breakdowns.sql names each); a test
 * reads both. PURE: no imports. */

/** Units in one breakdown: a large real project once its dependencies are set aside in groups. */
export const MAX_BREAKDOWN_UNITS = 5_000;
export const MAX_BREAKDOWN_DETAILS = 5_000;
export const MAX_BREAKDOWN_QUESTIONS = 200;
/** Breakdowns one builder has in progress at once. */
export const MAX_OPEN_BREAKDOWNS = 5;
/** A breakdown goes this many days after it was last worked on. */
export const BREAKDOWN_TTL_DAYS = 90;
/** How long a pass is lent to the AI that asked for it. */
export const PASS_LENT_MINUTES = 30;
/** Units, details, questions, answers and homes in one call. */
export const MAX_FINDINGS_PER_CALL = 200;

export const MAX_DETAIL_CHARS = 600;
export const MAX_EXACT_VALUES = 10;
export const MAX_EXACT_CHARS = 500;
/** Units a detail was read from, or that say otherwise. */
export const MAX_DETAIL_UNITS = 50;
export const MAX_UNIT_NAME_CHARS = 300;
export const MAX_AREA_CHARS = 80;
export const MAX_QUESTION_CHARS = 600;
export const MAX_ANSWER_CHARS = 2_000;
/** Why a detail was kept back or isn't needed; which side of a disagreement holds. */
export const MAX_REASON_CHARS = 300;
