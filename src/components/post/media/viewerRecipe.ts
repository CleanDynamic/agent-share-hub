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

/**
 * The step viewer (ST-00): the same frame with a step's card in the picture's place. The numbers are
 * design/reference/step-viewer/README.md's; what it takes from the picture viewer unchanged (the round Close, the pills, the
 * comment box's place, the panel, the action bar, the timings) is read from the groups above and not written again.
 */
export const STEP = {
  /** The step card on the phone: in the picture's place, as tall as its content up to its space, and centred in it. */
  phoneCard: {
    side: 16,
    /** From the screen's top, and above the bottom block. */
    top: 72,
    aboveBlock: 16,
    radius: 12,
    padding: 16,
    gap: 12,
    /** The number badge, then the kind and the model. */
    headSize: 13,
    headGap: 8,
    /** The prompt box, and the hairline box every other kind's words sit in. */
    textSize: 15,
    textLine: 22,
    boxPaddingY: 12,
    boxPaddingX: 14,
    /** The Response, or the check's result, when an agent runs, a decision's answer. */
    responseLabel: 13,
    responseSize: 14,
    responseLine: 20,
    responseGap: 4,
    codeSize: 11,
    codeLine: 17,
    /** The line numbers' column, and the room after it. */
    codeNumbers: 30,
    codeNumbersGap: 10,
    filePadding: 16,
  },
  /** The step card in the desktop stage. */
  desktopCard: {
    maxWidth: 720,
    /** The stage less this at each side, and less this at the top and the bottom. */
    stageSide: 104,
    stageEnd: 64,
    radius: 12,
    paddingY: 24,
    paddingX: 28,
    gap: 16,
    headSize: 14,
    headGap: 8,
    textSize: 17,
    textLine: 26,
    boxPaddingY: 16,
    boxPaddingX: 18,
    responseLabel: 14,
    responseSize: 15,
    responseLine: 22,
    responseGap: 4,
    codeSize: 13,
    codeLine: 20,
    codeNumbers: 40,
    codeNumbersGap: 14,
    filePadding: 24,
  },
  /** The hairline frame round code, a file and every box that is not a prompt's. */
  frame: { radius: 8, rule: 1, codePaddingY: 10, fileGap: 10, fileSize: 12 },
  /** A card taller than its space scrolls inside, and its last 40 fade until the end is reached. */
  cardFade: 40,
  /** The phone's bottom block: the title, the place line, the links, the pills, the comment box. */
  phoneBlock: { side: 20, gap: 12, titleSize: 16, titleLine: 22, titleWeight: 600, titleLines: 2, placeSize: 13 },
  /** The lines above the desktop panel's action bar: the place line, the title, the links; then the conversation's heading. */
  panel: { placeSize: 13, titleBelow: 8, titleSize: 17, titleLine: 24, titleWeight: 600, linksBelow: 16, headingBelow: 16, headingSize: 16, headingLine: 22, headingWeight: 600 },
  /** Sent with it, Made, Made by and Used in: a label column and the pieces wrapping beside it. */
  links: { labelPhone: 12, labelDesktop: 13, line: 24, columnGap: 12, rowGap: 8, pieceGap: 6 },
  /** The phone's conversation sheet. */
  sheet: { height: 0.72, radius: 16, handleWidth: 36, handleHeight: 4, side: 20, headingSize: 16, headingLine: 22, headingWeight: 600, topFade: 12 },
  /** The Result's card, the last item. The desktop's sizes are the prototype's: the README gives the phone's only. */
  result: { weight: 600, phoneSize: 20, phoneLine: 28, phonePadding: 20, desktopSize: 26, desktopLine: 34, desktopPadding: 40 },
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
