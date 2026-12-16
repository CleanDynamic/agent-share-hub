// viewerRecipe: every measure of the picture viewer, in one place (PV-00 Part 1).
//
// The numbers are design/reference/picture-viewer/README.md's, which takes the phone's from X's own media viewer. Nothing
// here is a colour: the backdrop, the round buttons and the shade under the bottom block come from `shade.ts`, and the
// pills, the panel and its rules from the page's tokens. The viewer draws two layouts, the phone's below `VIEWER_DESKTOP_FROM`
// and the desktop's from it.

import { BASE } from "@/lib/theme/motion";

/** From this width the viewer draws the desktop layout; below it, the phone's (README Decision 1). */
export const VIEWER_DESKTOP_FROM = 768;

/** The round Close, previous and next: the existing viewer's round recipe. */
export const VIEWER_ROUND = 44;
/** Where the round Close sits, from the top and the left. */
export const VIEWER_CLOSE_INSET = 16;
/** The glyph inside a round button (`Glyph`, `x`, `chevl`, `chev`). */
export const VIEWER_ROUND_ICON = 20;
/** The ALT badge, in from the picture's top left. */
export const VIEWER_ALT_INSET = 8;

/** The phone layout. */
export const VIEWER_PHONE = {
  /** The picture is fitted to the screen's width and to its height less this at the top and the bottom, then centred on the whole screen. */
  pictureRoom: 72,
  /** The bottom block's side margins. */
  side: 20,
  /** The comment box, up from the screen's bottom. */
  commentBottom: 12,
  /** The actions, above the comment box. */
  actionsAbove: 12,
  /** The step line, above the pills. */
  stepAbove: 16,
  /** The caption, above the step line. */
  captionAbove: 12,
  /** The action pills: Comment, Rebuild and Like share the width; Save and Share are rounds this size. */
  pillHeight: 40,
  pillGap: 8,
  /** `MobileIcon` (`reply`, `rebuild`, `heart`, `save`, `share`). */
  icon: 20,
  /** A count beside its icon; a count of 0 is not drawn. */
  countSize: 16,
  countWeight: 600,
  /** The caption: 16 on 22 at 600, at most three lines with an ellipsis until it is opened. */
  captionSize: 16,
  captionLine: 22,
  captionWeight: 600,
  captionLines: 3,
  /** How far past the last item a swipe gives before it settles (the reference film's 70). */
  endGive: 70,
  /** The Map is fitted to the screen's width less twice this, and starts at the top room. */
  mapSide: 12,
  /** The Map's pinch: how far it zooms in, and the scale under which it snaps back to rest. */
  mapZoomMax: 4,
  mapRest: 1.02,
  /** A finger must move this far before a press becomes a swipe. */
  dragStart: 8,
  /** The distance down at which the scrim has faded to its least while a swipe down closes. */
  closeFade: 320,
  /** The scrim's least opacity while closing. */
  closeScrimLeast: 0.2,
  /** A caption opened is at most this share of the screen's height; a taller one scrolls inside. */
  captionOpenMax: 0.5,
} as const;

/** The desktop layout. */
export const VIEWER_DESKTOP = {
  /** The panel of the post's words, actions and comments, on the right. */
  panelWidth: 400,
  panelPadding: 24,
  /** The panel's left rule. */
  rule: 1,
  /** Each picture fits the stage less this at each side... */
  stageSide: 88,
  /** ...and this at the top and the bottom. */
  stageEnd: 64,
  /** The caption, below the byline. */
  captionBelow: 12,
  /** The caption: 17 on 24, in full. */
  captionSize: 17,
  captionLine: 24,
  /** The step line, below the caption. */
  stepBelow: 8,
  /** The action bar: below the step line, the panel's full width, a rule above and below with this inside each. */
  barBelow: 16,
  barInset: 4,
  /** Rebuild, Like, Save and Share, spread evenly: phone icons at 22 on 44 targets, counts 15. */
  barIcon: 22,
  barTarget: 44,
  barCount: 15,
  /** The comments, below the bar. */
  commentsBelow: 16,
  /** The counter "2 / 5", from the stage's top. */
  counterTop: 16,
  /** PV-05: the Map card in the stage: this at the sides, at the top and at the bottom, and this padding inside. */
  mapSide: 48,
  mapTop: 72,
  mapBottom: 32,
  mapPadding: 16,
} as const;

/** The timings: each change 200 to 300 ms in the composer's easing (`STANDARD`); under reduced motion, none. */
export const VIEWER_TIMING = {
  /** The viewer opens. */
  open: 240,
  /** One item slides to the next (both layouts). */
  slide: 260,
  /** The phone's caption opens upwards and closes. */
  caption: BASE,
  /** The desktop panel's lines: the old fade out over the first half, the new fade in over the second, the height eases over the whole. */
  panel: 260,
  /** The swipe past the last item settles back. */
  settle: BASE,
} as const;

/** A swipe this far moves to the next item; down this far, it closes (the existing viewer's 50 and 80). */
export const VIEWER_SWIPE = 50;
export const VIEWER_SWIPE_CLOSE = 80;
