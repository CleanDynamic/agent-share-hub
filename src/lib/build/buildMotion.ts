// CA-21: the build page's timings, in one place. Moving, the skeleton and adding a session read these; `motion.ts` keeps its
// three durations (`FAST` 150, `BASE` 200 and the rest), and everything here that is not one of them is named for what it times.
//
// Everything moves with `transform` and `opacity` only, in `STANDARD` easing, and under reduced motion nothing moves at all:
// every builder in `motion.ts` answers "none", and the code that animates by hand asks `prefersReducedMotion()` first.

import { BASE, FAST } from "@/lib/theme/motion";

/** The skeleton fades in behind the build once something is held. */
export const SKELETON_IN = 120;

/** Things around the place slide to open room and close it again. */
export const SLIDE_MS = FAST;
/** The held copy settles into its place, and Esc puts everything back. */
export const SETTLE_MS = BASE;
/** The skeleton fades out after the drop, and after the last prompt lands. */
export const SKELETON_OUT = BASE;

/** Holding a tile over a folded session's head this long opens it. */
export const DWELL_OPEN_MS = 500;
/** Holding a tile over the middle third of a tile that can take it this long turns that tile into the target. */
export const DWELL_SEND_MS = 500;

/* ── adding a session: prompts fall into place ── */

/** The + in Sources fades out, and "In this draft" fades in. */
export const PLUS_OUT_MS = 120;
export const WORDS_IN_MS = 160;
/** The new session's lane opens, and everything below slides down by its height. */
export const LANE_OPEN_MS = BASE;
/** The empty sockets fade in, starting this long after the lane starts to open. */
export const SOCKETS_IN_MS = 160;
export const SOCKETS_AFTER_MS = 80;
/** The session's head falls into place this long after the lane starts to open, over `FALL_MS`. */
export const HEAD_AFTER_MS = 260;
/** A head or a prompt falls from this far above, fully see-through, to its place. */
export const FALL_SHIFT = 20;
export const FALL_MS = 240;
/** Each prompt starts this long after the one before (closer together for more than 4: `staggerStep`). */
export const PROMPT_STEP_MS = 110;
/** The skeleton fades this long after the last prompt lands. */
export const FADE_AFTER_MS = 200;

/** When prompt `n` (from 0) of `count` starts falling, counted from when the head starts to fall. */
export const promptStart = (n: number, count: number): number => PROMPT_STEP_MS + n * staggerStep(count, PROMPT_STEP_MS, PROMPT_SPREAD_MAX);

/* ── CA-22: motion across the build page ──

   One language for sixteen moments: sockets and lanes for structure, a slide to open or close a gap, a drop for anything arriving,
   a lift for anything leaving, a crossfade for words that change, and an outline once for what just moved or was found.

   `motion.ts` keeps its three durations and its 200 ms ceiling for feedback. Two timings below are longer BECAUSE they carry
   something to a new place and are not feedback: `DROP` (240) and `MAP_MORPH` (300). A scroll is the browser's own smooth scroll
   (SV-06 P7, `pageScroll.ts`). Everything else is `FAST` or `BASE`, or a pause between two of them. */

/** Opening or closing a gap, moving, undo and redo, a part or lane resizing: the shortest, for a move of no distance (`slideMs`). */
export const SLIDE = FAST;
/** Anything leaving fades out and rises `LIFT_RISE`. */
export const LIFT = BASE;
export const LIFT_RISE = 8;
/** Anything arriving fades in and falls `DROP_FALL` from above. Longer than the ceiling: it carries the thing to its place. */
export const DROP = FALL_MS;
export const DROP_FALL = FALL_SHIFT;
/** Between items when several leave or arrive together (closer together for more than 6: `staggerStep`). */
export const STAGGER = 60;
/** Words and labels that change, Details, counts. */
export const CROSSFADE = FAST;
/** The outline once: in, hold, out. */
export const OUTLINE_IN = 150;
export const OUTLINE_HOLD = 500;
export const OUTLINE_OUT = 300;
/** Go to it: the same ring, held longer so the eye has time to arrive. */
export const GOTO_HOLD = 800;
export const GOTO_OUT = 600;
/** Folding: the tiles rise `FOLD_RISE` behind the head. */
export const FOLD = BASE;
export const FOLD_RISE = 24;
/** Between tiles coming down when a session unfolds; for more than 8, closer together, so the spread stays 280. */
export const UNFOLD_STAGGER = 40;
export const UNFOLD_SPREAD_MAX = UNFOLD_STAGGER * 7;
/** The selection bar rises this far and fades in. */
export const BAR_RISE = 16;
/** Selection rings fade in and out. */
export const RING_IN = 100;
export const RING_OUT = 150;
/* ── CA-28: a window's Optional fields, on demand ──
   Opening: the frame grows over `BASE` about its fixed centre; `OPTIONAL_DROP_AFTER` after the press each field falls `DROP_FALL` and
   fades in over `DROP`, `STAGGER` apart, over `STAGGER_SPREAD_MAX` at most. Closing: the fields lift (`LIFT_RISE`, `OPTIONAL_LIFT`),
   last first, `OPTIONAL_LIFT_STAGGER` apart; then the frame closes over `BASE`. */
export const OPTIONAL_LIFT = 160;
export const OPTIONAL_LIFT_STAGGER = 40;
/** The first field starts to fall this long after the press, while the frame is still opening. */
export const OPTIONAL_DROP_AFTER = 100;
/** List to Map: the tiles fold behind their heads, each head morphs into its box, the lines draw in. */
export const MAP_FOLD = 180;
/** Longer than the ceiling: a head travels to a new place. */
export const MAP_MORPH = 300;
export const MAP_LINES = 200;
/** Map to List: the lines retract first. */
export const MAP_LINES_BACK = 100;
/** With more sessions than this, or boxes that do not fit on screen, the two views crossfade instead of morphing. */
export const MAP_MORPH_MAX = 30;

/* ── SV-06: sequences ── */

/** The longest any sequence of steps runs (a lift, the slide after it, the skeleton fading): past it, everything goes to its end. */
export const SEQUENCE_CAP = 1200;

/* ── SV-06 P5: duration by distance, stagger by count ── */

export const SLIDE_MIN = FAST;
/**
 * `motion.ts` calls 200 ms the ceiling for UI feedback. A slide goes past it because it carries something to its place rather than
 * answering a click, as `DROP` (240) already does.
 */
export const SLIDE_MAX = 300;
/** How long a slide of `distance` px takes: 150 for none, a quarter of a millisecond more per px, 300 at most. */
export const slideMs = (distance: number) => Math.round(Math.min(SLIDE_MAX, Math.max(SLIDE_MIN, 150 + distance * 0.25)));

/** The longest spread from the first prompt's start to the last's: today's spacing for up to 4 prompts. */
export const PROMPT_SPREAD_MAX = PROMPT_STEP_MS * 3;
/** The longest spread for a list stagger: today's spacing for up to 6 items. */
export const STAGGER_SPREAD_MAX = STAGGER * 5;
/** Between one of `count` items and the next: `step`, closer for a set whose spread would pass `spreadMax`, so the spread never grows. */
export const staggerStep = (count: number, step: number, spreadMax: number) =>
  count < 2 ? 0 : Math.min(step, Math.floor(spreadMax / (count - 1)));

/* ── Prompt 6: the shake ──

   A held tile gives a short sideways shake when it is picked up, each time its landing place changes, and when it settles. Transform
   only; it plays through the list's animator (`shakeOnce` in `listMotion.ts`), one at a time on an element, and not at all under
   reduced motion. */

/** How long the shake lasts. */
export const SHAKE_MS = BASE;
/** Where it goes sideways, in px, evenly spaced over `SHAKE_MS` after rest, ending at rest. */
export const SHAKE_STEPS = [-3, 3, -2, 2, 0] as const;
/** The shake's keyframes: from rest, through `SHAKE_STEPS`, back to rest. */
export const shakeFrames = (): Keyframe[] => [{ transform: "none" }, ...SHAKE_STEPS.map((x) => ({ transform: x === 0 ? "none" : `translateX(${x}px)` }))];

/* WD-10 (Decision 16): hiding and bringing back optional sections. The content fades over the first half of the time, then the
   height closes; bringing back is the same in reverse. `REVEAL` (450) is the site's value nearest to the 420 of the pictures. Moving
   above the button has no site value near 550, so it is added here once. Each hide in "Hide n optional" starts 90 after the last,
   each one brought back by Show all 70. */
export const HIDE_MOVE = 550;
export const HIDE_ALL_STAGGER = 90;
export const SHOW_ALL_STAGGER = 70;
