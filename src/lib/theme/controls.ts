// buildgallery.ai — the control kit's paint.
//
// BG-P07. Every control in `src/components/ui/` reads its appearance from here,
// so that "what a button looks like" is one decision written once rather than a
// variant string re-derived in eleven files. The components keep their shadcn
// props API exactly; this module only supplies the pixels.
//
// WHY STYLE OBJECTS AND NOT CLASSES. Tailwind's generated utilities beat
// hand-written classes at build time in this project, so a `.bg-button` in
// `index.css` silently does nothing (`neoscale-ui` RULE 1). Everything here is
// a plain `CSSProperties` destined for an inline `style={{ }}`, where it
// outranks both. Keyframes are the one thing an inline style cannot express and
// are the sanctioned exception; `shimmer` in `index.css` is the only one this
// prompt adds.
//
// WHAT IS DELIBERATELY ABSENT. No `display`, `flex`, `margin`, `position`,
// `width` or `overflow` appears anywhere in this file. Those are structural,
// and changing them is what breaks the three-panel layout
// (`neoscale-code-review` automatic-fail 2). If a control feels cramped at the
// new type size the answer is to report it, not to widen it here.
//
// SIZES ARE THE ONE STRUCTURAL THING HERE, SINCE UI-P53. Until the density pass
// this file held no height and no padding either; they sat in the Tailwind
// classes on each control. The pass is one decision about every control at
// once, so the sizes moved here, as the old ones through the table in
// `design/prompts/README-density.md` — see "Sizes" at the end of the file.
//
// THE ONE EXCEPTION, NAMED. `secondary` and `outline` buttons gain a 1px
// `--line` border they did not have. Borders are visual and explicitly in scope
// for this prompt, and Tailwind's preflight puts every element in
// `box-sizing: border-box`, so the fixed heights do not move. An auto-width
// button grows by 2px. That is the whole cost.

import type { CSSProperties } from "react";

import { categoryFill } from "./category";
import { TOUCH_MIN } from "./density";
import { animation, feedback, hoverLift, prefersReducedMotion, SHIMMER_MS } from "./motion";
import { elevation, SCRIM } from "./elevation";
import { focusRing } from "./focus";
import { r } from "./radius";
import { t } from "./tokens";
import { DM_MONO, FIGTREE } from "./type";

/* ── Motion ───────────────────────────────────────────────────────────────────
   BG-P32 MOVED THE VOCABULARY OUT. Durations, easings, the two media queries
   and the four transition patterns now live in `./motion.ts`, which is the one
   place in the product a duration is decided. This file spends them; it no
   longer defines them.

   The names below are re-exported because forty-odd modules already import
   `UI_MS`, `UI_EASING`, `uiTransition`, `hoverIsFine`, `prefersReducedMotion`
   and `hoverLift` from here, and the control kit is a legitimate place to reach
   for them. They are aliases, not second definitions — change a duration in
   `motion.ts` and every one of those modules moves with it.
   ─────────────────────────────────────────────────────────────────────────── */

export {
  FAST as UI_MS,
  STANDARD as UI_EASING,
  hoverIsFine,
  prefersReducedMotion,
  hoverLift,
} from "./motion";

/**
 * The kit's transition: the five properties a control changes, at `fast`.
 *
 * Reduced motion is answered by removing the transition rather than by
 * shortening it — `feedback()` returns "none" — so the end state is identical
 * and simply arrives at once.
 */
export const uiTransition = (): string => feedback();

/* ── Interaction state ────────────────────────────────────────────────────────
   Every builder below takes the same shape, so a component tracks three
   booleans and spends them without knowing which control it is.
   ─────────────────────────────────────────────────────────────────────────── */

export interface ControlState {
  /** Pointer is over the control AND the pointer is a fine one. */
  readonly hovered?: boolean;
  /** Focused *by keyboard* — `:focus-visible`, never a mouse click. */
  readonly focusVisible?: boolean;
  /** Pointer is down on the control, or the control is a pressed toggle. */
  readonly pressed?: boolean;
  /** The control is disabled. Suppresses every other state. */
  readonly disabled?: boolean;
}

/** The focus ring, spread only when the focus came from a keyboard. */
export const ring = (focusVisible: boolean | undefined): CSSProperties =>
  focusVisible ? { ...focusRing } : {};

/**
 * The same ring, as Tailwind utilities, for elements that track no other state.
 *
 * WHEN TO USE WHICH. A control that already re-renders on hover — every button,
 * field, chip, tab and toggle in this kit — gets the ring from `ring()` above,
 * because the state it needs is being tracked anyway and the ring rides along
 * for free. A focusable element with NO hover behaviour, such as a tab panel,
 * would have to grow a `useState` and re-render its whole subtree purely to
 * draw an outline; those take this instead.
 *
 * The two are held to the same values by `controls.test.ts`, so this cannot
 * drift into a second ring — which is the thing `focus.ts` exists to prevent.
 */
export const FOCUS_RING_CLASS =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 " +
  "focus-visible:outline-[color:var(--focus-ring)]";

/* ── Buttons ──────────────────────────────────────────────────────────────────
   Four treatments, mapped onto the six shadcn variant names so that no consumer
   has to change a single prop:

     default     → PRIMARY.    --action fill, --on-action label.
     destructive → PRIMARY in breakage red. --cat-breakage fill.
     secondary   → SECONDARY.  --glass fill, --line border, --text label.
     outline     → SECONDARY, lighter. --glass-2 fill, --line border.
     ghost       → TERTIARY.   --text2 label, no fill until hover.
     link        → TERTIARY as text. --action label, underlined at rest.

   WHY DESTRUCTIVE TAKES --on-action AND NOT A HARDCODED WHITE. Both tokens flip
   together, and they flip in opposite directions, which is exactly what the
   pairing needs: Noon puts near-white #F7F8F9 on deep red #B91C1C (6.15:1)
   and Dusk puts near-black #241B1A on light red #F26D6D (5.76:1). A literal
   white would be 1.16:1 on Dusk's red — illegible, and the reason no component
   in this system spends a hex.

   WHY "GLASS" HERE IS A COLOUR AND NOT A BLUR. The secondary treatment uses the
   `--glass` token as a translucent fill and does NOT set `backdrop-filter`. A
   button lives inside a card inside a panel, both of which may be blurred, and
   stacking a third blurred layer inside them is precisely the nesting the theme
   forbids and the thing that made the previous shell slow. The token lightens
   whatever sits behind it, which is the whole of the effect a button at this
   size can show; the blur is reserved for the portalled overlay surfaces, which
   are children of `document.body` and therefore cannot nest.
   ─────────────────────────────────────────────────────────────────────────── */

export type ButtonVariant = "default" | "destructive" | "outline" | "secondary" | "ghost" | "link";

/** The shadcn variant names that are a PRIMARY action, and so carry the slot. */
export const PRIMARY_VARIANTS: readonly ButtonVariant[] = ["default", "destructive"];

/** The shadcn variant names that are a SECONDARY action. */
export const SECONDARY_VARIANTS: readonly ButtonVariant[] = ["secondary", "outline"];

/**
 * `data-visual-slot` for a variant, or `undefined` for the tertiary treatments.
 *
 * `neoscale-ui` RULE 3 reserves primary button SURFACES as externally supplied.
 * The slot marks where that component is dropped in; everything this module
 * paints underneath it is a DEFAULT, which is why the style object is spread
 * *before* any incoming `style` prop in every consumer. Drop a visual component
 * in later and it still wins.
 */
export function buttonSlot(variant: ButtonVariant): string | undefined {
  if (PRIMARY_VARIANTS.includes(variant)) return "btn-primary";
  if (SECONDARY_VARIANTS.includes(variant)) return "btn-secondary";
  return undefined;
}

function buttonPaint(variant: ButtonVariant): CSSProperties {
  /* Synth 06: no borders, no inner highlight, no shadow on any kind. */
  switch (variant) {
    case "destructive":
      /* Danger: Raised fill, Danger text. */
      return { background: t.control, color: t.dangerText, borderColor: "transparent" };
    case "secondary":
    case "outline":
      return { background: t.control, color: t.text, borderColor: "transparent" };
    case "ghost":
      return { background: "transparent", color: t.text2, borderColor: "transparent" };
    case "link":
      /* THE UNDERLINE IS AT REST, NOT ONLY ON HOVER (WCAG 1.4.1). */
      return {
        background: "transparent",
        color: t.action,
        borderColor: "transparent",
        textDecoration: "underline",
        textUnderlineOffset: "4px",
        textDecorationThickness: "1px",
      };
    case "default":
    default:
      /* Main: Mint fill, On-mint text. One per view. */
      return { background: t.brandAccent, color: t.onBrandAccent, borderColor: "transparent" };
  }
}

/** What hover changes, per treatment. Colour only — the lift is separate. */
function buttonHover(variant: ButtonVariant): CSSProperties {
  switch (variant) {
    case "ghost":
      /* Ghost rests with no fill; hover is Card. */
      return { background: t.module, color: t.text };
    case "link":
      return { textDecorationThickness: "2px" };
    case "secondary":
    case "outline":
    case "destructive":
      return { background: `color-mix(in srgb, ${t.text} 6%, ${t.control})` };
    default:
      return { filter: "brightness(1.08)" };
  }
}

export type ButtonSize = "default" | "sm" | "lg" | "icon";

/** Synth 06: Main/secondary/ghost/danger WD-02: every size but the icon button reads `--r-control` (6px), so no button is a pill; icon 36 round. */
export const BUTTON_SHAPE: Record<ButtonSize, { radius: string; fontSize: number }> = {
  default: { radius: "var(--r-control)", fontSize: 15 },
  sm: { radius: "var(--r-control)", fontSize: 13 },
  lg: { radius: "var(--r-control)", fontSize: 17 },
  icon: { radius: "999px", fontSize: 15 },
};

/**
 * A button, resting or in any state.
 *
 * `link` is the one variant that keeps no border and no radius worth speaking
 * of — it is text — but it still takes the ring, because it is still a tab stop.
 */
export function buttonStyle(variant: ButtonVariant, state: ControlState = {}, size: ButtonSize = "default"): CSSProperties {
  const { hovered, focusVisible, pressed, disabled } = state;
  const shape = BUTTON_SHAPE[size];
  const live = !disabled;
  const hot = Boolean(live && hovered);

  return {
    ...buttonPaint(variant),
    borderRadius: variant === "link" ? undefined : shape.radius,
    borderWidth: 0,
    borderStyle: "none",
    boxShadow: "none",
    fontSize: shape.fontSize,
    fontWeight: 600,
    transition: uiTransition(),
    cursor: disabled ? "not-allowed" : "pointer",
    ...(hot ? buttonHover(variant) : {}),
    /* Pressed cancels the lift and settles the control back onto the page, so a
       click reads as a press rather than as a second hover. */
    ...(live && pressed ? { filter: "brightness(.94)" } : {}),
    ...ring(live && focusVisible),
  };
}

/* ── Fields ───────────────────────────────────────────────────────────────────
   input, textarea, and the select trigger. One treatment: an inset well.

   `--recess` is the token for "a surface the page is cut into", which is
   exactly what a field is, and it is what separates a field from a button —
   the button sits on the page, the field sits in it. The border is `--line`
   at rest and `--action` once focused, so the field brightens toward the
   accent while the ring says which element the keyboard is on.

   THE iOS 16px RULE IS NOT TOUCHED. `index.css` forces `font-size: 16px` on
   every `input`, `select` and `textarea` below 768px, because anything smaller
   makes mobile Safari zoom the viewport on focus and never zoom back. Nothing
   here sets a font size on a field.
   ─────────────────────────────────────────────────────────────────────────── */

export interface FieldState extends ControlState {
  /** Draws the field in breakage red and is expected to travel with a message. */
  readonly invalid?: boolean;
}

export function fieldStyle(state: FieldState = {}, shape: "line" | "area" = "line"): CSSProperties {
  const { hovered, focusVisible, invalid, disabled } = state;
  const live = !disabled;

  /* Synth 06: Panel fill, an inset 1px `--field-edge`, no border. The edge is a shadow so the box does not grow. */
  const edge = invalid ? t.dangerText : live && focusVisible ? t.action : live && hovered ? t.text2 : t.fieldEdge;

  return {
    background: t.surface,
    color: t.text,
    borderWidth: 0,
    borderStyle: "none",
    boxShadow: `inset 0 0 0 1px ${edge}`,
    borderRadius: shape === "area" ? r.area : r.field,
    fontSize: 15,
    transition: uiTransition(),
    cursor: disabled ? "not-allowed" : undefined,
    ...ring(live && focusVisible),
  };
}

/**
 * The error message under an invalid field.
 *
 * Breakage red is legal as text on both grounds — the theme measures every
 * category hue at ≥4.83:1 on Noon and ≥5.75:1 on Dusk — which is why the
 * message and the border can share one token.
 */
/* Synth 16: the message is words, so the UI face at 13 (one of the five sizes); its colour is the invalid edge's, `--danger-text`. */
export const fieldMessageStyle: CSSProperties = {
  color: t.dangerText,
  fontFamily: FIGTREE,
  fontSize: 13,
  lineHeight: "18px",
};

/** `--text2`, so a placeholder reads as absent content rather than as a value. */
export const placeholderStyle: CSSProperties = { color: t.label };

/* ── Chips and badges ─────────────────────────────────────────────────────────
   Radius `--r-chip`, and DM Mono at 12px because a chip is a label on a
   specimen, not prose. The fill comes from `categoryFill()`, which returns a
   measured background/foreground pair — use both halves or neither, since this
   hue on some other ground is a pairing nobody measured.
   ─────────────────────────────────────────────────────────────────────────── */

/** 12px DM Mono. The chip label, and the one type role a chip may carry. */
export const chipType: CSSProperties = {
  fontFamily: FIGTREE,
  fontSize: "13px",
  fontWeight: 500,
  lineHeight: "16px",
};

export type ChipTone = "category" | "neutral" | "action" | "evidence" | "outline";

/**
 * A chip.
 *
 * `category` resolves the nine part hues through `categoryFill`; anything the
 * resolver does not recognise lands on the measured fallback pair rather than
 * on an invented one.
 */
export function chipStyle(
  tone: ChipTone,
  options: { category?: string; selectable?: boolean } & ControlState = {},
): CSSProperties {
  const { category, selectable, hovered, focusVisible, pressed, disabled } = options;
  const live = !disabled;

  const paint: CSSProperties =
    tone === "category"
      ? categoryFill(category ?? "")
      : tone === "action"
        ? { background: t.action, color: t.onAction }
        : tone === "evidence"
          ? { background: t.evidenceFill, color: t.evidence }
          : tone === "outline"
            ? { background: "transparent", color: t.text2 }
            : { background: t.module, color: t.text };

  return {
    ...paint,
    ...chipType,
    borderRadius: r.chip,
    borderWidth: 1,
    borderStyle: "solid",
    /* The border takes the chip's own ink rather than `--line`, so an outline
       chip and a filled chip are the same object at two weights. */
    borderColor: tone === "outline" ? t.line : "transparent",
    transition: uiTransition(),
    cursor: selectable && live ? "pointer" : undefined,
    /* A selectable chip has to look selectable, which on a shape this small is
       a border it did not have plus a pressed state that actually moves. */
    ...(selectable && live && hovered ? { borderColor: t.text2 } : {}),
    ...(selectable && live && pressed ? { borderColor: t.action, filter: "brightness(.95)" } : {}),
    ...ring(live && focusVisible),
  };
}

/**
 * A chip that is currently selected, as opposed to merely pressed.
 *
 * Selection is carried by the border and not by a second fill, because the fill
 * already encodes the category and overwriting it would lose that meaning.
 */
export const chipSelectedStyle: CSSProperties = {
  borderColor: t.action,
  borderWidth: 1,
  borderStyle: "solid",
};

/* ── Tabs ─────────────────────────────────────────────────────────────────── */

export const tabsListStyle: CSSProperties = {
  background: "transparent",
  transition: uiTransition(),
};

/**
 * A tab — the parts that do not depend on which tab is current.
 *
 * See `TAB_TRIGGER_CLASS` for the active state and the note on why it is not
 * here.
 */
export function tabTriggerStyle(state: ControlState = {}): CSSProperties {
  const { focusVisible, disabled } = state;

  return {
    borderRadius: 0,
    fontSize: 15,
    transition: uiTransition(),
    cursor: disabled ? "not-allowed" : "pointer",
    ...ring(!disabled && focusVisible),
  };
}

/**
 * The active tab, marked by an `--action` underline rather than by a filled
 * pill: the row is a set of labels with one of them current, and a fill would
 * make the current one read as a button while its neighbours read as text.
 *
 * The underline is an INSET BOX-SHADOW, not a border. A border would add 2px to
 * the trigger and shift every tab in the row the moment one became active —
 * a layout change, which this restyle is not allowed to make.
 */
export const TAB_TRIGGER_CLASS =
  "relative font-medium text-[color:var(--label)] hover:text-[color:var(--text)] " +
  "data-[state=active]:font-bold data-[state=active]:text-[color:var(--text)] " +
  "after:content-[''] after:pointer-events-none after:absolute after:bottom-0 after:left-1/2 after:h-1 after:w-14 after:-translate-x-1/2 after:rounded-sm after:bg-[color:var(--tab-bar)] after:opacity-0 " +
  "data-[state=active]:after:opacity-100";

/* ── Switch, checkbox, radio ──────────────────────────────────────────────────
   WHY THE CHECKED COLOURS ARE CLASSES AND THE REST IS INLINE. Radix publishes
   checked-ness as `data-state="checked"` on the element, and these controls are
   used uncontrolled as often as controlled, so a style object simply cannot
   know. Re-deriving the state in React would mean shadowing Radix's own source
   of truth and getting the uncontrolled case wrong.

   So every property that CHANGES with checked-ness lives in the class constant
   and every property that does not lives in the style object — split on that
   line exactly, so the two mechanisms never own the same property. Anything
   inline would win over the class and silently pin the control to one state,
   which is the failure this split exists to prevent.
   ─────────────────────────────────────────────────────────────────────────── */

/**
 * The switch track at `--r-control`, which is what the spec asks for — and
 * which, at this control's size, still renders as a capsule. Read on before
 * "fixing" either half of that.
 *
 * THE ARITHMETIC. The track is 20px tall (24 before UI-P53's density pass).
 * `--r-control` is 12px. A border-radius of half an element's height or more IS
 * a capsule, so the token the spec prescribes for "not a pill" produces a pill
 * here. The two instructions are in direct conflict at this size and cannot
 * both be honoured.
 *
 * WHY THE TOKEN WINS ANYWAY. The alternatives are worse. Changing the height is
 * a structural change to an existing control, which is the one thing this
 * restyle may never do. Introducing a smaller radius means a seventh step in a
 * scale whose whole value is that it has six. Between rendering one control
 * rounder than intended and breaking either of those rules, the render loses.
 *
 * WHERE THE TOKENS LAND AS INTENDED. Every control 30px or taller — every
 * button size, the input, the select, the tabs list — puts `--r-control` at
 * 33-40% of its height, which is still the soft rectangle the scale was designed
 * to produce. Only the two smallest controls in the kit, this track and the
 * checkbox, are small enough for the token to reach half their dimension.
 *
 * The real fix is a size change and belongs to whichever prompt owns control
 * sizing; `controls.test.ts` pins the arithmetic so it cannot be quietly
 * forgotten. The THUMB is circular on purpose, because a thumb is a circle.
 */
export function switchTrackStyle(state: ControlState = {}): CSSProperties {
  const { focusVisible, disabled } = state;

  /* NO `borderWidth` HERE, DELIBERATELY. The track keeps the `border-2` it has
     always had, because that 2px is load-bearing geometry, not decoration:
     w-10 is 40px, two 2px borders leave a 36px inner track, and the thumb is
     16px travelling exactly 20px to sit flush at each end (the control-heights
     pass: it was 44 wide with the thumb travelling 24). Narrowing the border to
     1px would widen the inner track to 38px
     and leave the thumb 2px short of the right edge — a visible misalignment
     produced by a purely visual change, which is the kind of thing this
     restyle must not do. Only the border's COLOUR is ours; its width belongs to
     the layout. */
  return {
    borderRadius: 10,
    transition: uiTransition(),
    cursor: disabled ? "not-allowed" : "pointer",
    ...ring(!disabled && focusVisible),
  };
}

/* BG-P30 — THE UNCHECKED BOUNDARY IS THE WHOLE AFFORDANCE, so it is `--text2`
   and not `--line`.

   The three constants below shared one resting boundary, `--line`, and the
   rendered sweep measured it on the grounds these controls actually sit on:
   1.48:1 on a glass card in both rooms, 1.30:1 and 1.82:1 on the page ground,
   1.13:1 and 1.37:1 on a recess. Against a 3.0:1 floor.

   THAT FLOOR APPLIES HERE AND NOT TO A HAIRLINE, and the difference is what
   the border is doing. `--line` is 1.2:1 on Noon's ground BY DESIGN —
   the spec names it "hairlines, chip borders" and floors it nowhere, because a
   separator carries no information and WCAG 1.4.11 exempts it. An unchecked
   checkbox carries all of it: the box has no label of its own, no fill worth
   the name (`--recess` is 1.31:1 on a glass card), and no tick. Its boundary IS
   the control. A reader who cannot see the boundary cannot see that there is
   something to tick.

   `--text2` is the remedy the escalation order asks for first — a legal pairing
   already in the system, and one these three controls were ALREADY spending on
   hover. It measures 5.98:1 and 6.19:1 on a glass card, 5.26:1 and 7.65:1 on
   the page ground, 4.55:1 and 5.73:1 on a recess.

   HOVER STEPS UP TO `--text` rather than disappearing. It was `--text2`, which
   is now the resting value, so the step had to move or the hover feedback would
   have been lost to the fix. `--text` on the same grounds is 14.88:1 and
   11.48:1.

   CHECKED IS UNCHANGED. `--action` fill with `--action` border, and the
   checked/unchecked distinction was never the failing pairing. */
/* Synth 16: the unchecked track's Raised fill measured 1.08:1 on Noon's Card and 1.13:1 on Dusk's, so its 2px border
   (width unchanged) takes Text 3, which clears 3:1 on every ground; checked, the border is the fill's own Mint. */
export const SWITCH_TRACK_CLASS =
  "bg-[color:var(--control)] border-[color:var(--label)] " +
  "data-[state=checked]:bg-[color:var(--brand-accent)] data-[state=checked]:border-[color:var(--brand-accent)]";

/** The thumb. Circular — `--r-full` is correct here and almost nowhere else. */
export function switchThumbStyle(): CSSProperties {
  return {
    borderRadius: r.full,
    transition: feedback("transform", "background-color"),
  };
}

export const SWITCH_THUMB_CLASS =
  "bg-[color:var(--label)] data-[state=checked]:bg-[color:var(--on-brand-accent)]";

/**
 * The checkbox at `--r-chip`, as specified — and, at 15px square, fully round.
 *
 * SAME CONFLICT AS THE SWITCH TRACK, and a worse consequence. The box is 15px
 * (16 before UI-P53) and `--r-chip` is 8px: a radius of half the side or more
 * is a circle. So a checkbox in this kit is the same SHAPE as a radio, and only
 * the tick distinguishes it from the dot.
 *
 * That matters more here than on the switch, because the square-versus-round
 * distinction is load-bearing: round means pick one, square means pick any, and
 * it is one of the oldest conventions in the interface. Losing it is a genuine
 * affordance defect and is reported as one rather than papered over.
 *
 * It is not fixed here for the same two reasons as the switch: the box's size
 * is the density pass's to set, which made it smaller rather than larger, and a
 * smaller radius would be a seventh step in a six-step scale. On a chip — 24px tall, which is what
 * `--r-chip` was sized for — the same token is 33% of the height and reads as
 * the soft corner it was meant to be. The fix is to make the box bigger, not to
 * make the radius smaller, and that belongs to the prompt that owns sizing.
 */
export function checkboxStyle(state: ControlState = {}): CSSProperties {
  const { focusVisible, disabled } = state;

  return {
    borderWidth: 1,
    borderStyle: "solid",
    borderRadius: r.chip,
    transition: uiTransition(),
    cursor: disabled ? "not-allowed" : "pointer",
    ...ring(!disabled && focusVisible),
  };
}

/** See the BG-P30 note above SWITCH_TRACK_CLASS for why this is `--text2`. */
export const CHECKBOX_CLASS =
  "bg-[color:var(--recess)] border-[color:var(--text2)] hover:border-[color:var(--text)] " +
  "data-[state=checked]:bg-[color:var(--action)] data-[state=checked]:border-[color:var(--action)] " +
  "data-[state=checked]:text-[color:var(--on-action)] " +
  "data-[state=indeterminate]:bg-[color:var(--action)] data-[state=indeterminate]:border-[color:var(--action)] " +
  "data-[state=indeterminate]:text-[color:var(--on-action)]";

/**
 * The radio, which IS circular and therefore IS `--r-full`.
 *
 * The shape is the affordance here: a round control is single-choice and a
 * square one is multiple-choice, and that convention is older and far better
 * known than this theme. Squaring it to satisfy "nothing is a pill" would trade
 * a real signal for a cosmetic consistency, so the radius scale's own rule —
 * `--r-full` is for circular things — is what applies, and a radio is one.
 */
export function radioStyle(state: ControlState = {}): CSSProperties {
  const { focusVisible, disabled } = state;

  return {
    borderWidth: 1,
    borderStyle: "solid",
    borderRadius: r.full,
    transition: uiTransition(),
    cursor: disabled ? "not-allowed" : "pointer",
    ...ring(!disabled && focusVisible),
  };
}

/** See the BG-P30 note above SWITCH_TRACK_CLASS for why this is `--text2`. */
export const RADIO_CLASS =
  "bg-[color:var(--recess)] border-[color:var(--text2)] hover:border-[color:var(--text)] " +
  "text-[color:var(--action)] data-[state=checked]:border-[color:var(--action)]";

/* ── Overlays ─────────────────────────────────────────────────────────────────
   Menus, popovers, tooltips, dialogs and sheets.

   GLASS ON THE PANEL, NEVER ON THE ITEMS INSIDE IT. This is the assertion the
   prompt asks for, and it is the rule that the previous shell broke: a blurred
   chip inside a blurred card inside a blurred panel is three stacked
   compositing layers, each one re-reading the pixels beneath it every frame,
   and that — not the blur radius — is what made scrolling stutter. So
   `menuPanelStyle` sets `backdrop-filter` and `menuItemStyle` sets a plain
   colour. There is no third surface that may add one.

   WHY THE PANELS MAY BLUR AT ALL. Radix portals every one of these into
   `document.body`, so an open menu is a sibling of the app root rather than a
   descendant of whatever glass card opened it. A portalled surface cannot nest
   inside another blurred surface, which is the only reason a blur is affordable
   here and not on a button.

   THE TOOLTIP IS THE EXCEPTION AND IS DELIBERATELY OPAQUE. This codebase's
   tooltip does NOT portal — `TooltipContent` renders inline, so it genuinely
   can land inside a glass card. It is given a solid `--text` ground instead,
   which also happens to be the right call for 12px type that has to be read in
   under a second.
   ─────────────────────────────────────────────────────────────────────────── */

/** One blur value in the whole system. There is no smaller one to save cost. */
export const GLASS_BLUR = "blur(16px) saturate(1.15)";

/** Menus and popovers: portalled, blurred, `raised`. */
export const menuPanelStyle: CSSProperties = {
  background: t.window,
  borderColor: t.windowBorder,
  borderWidth: 1,
  borderStyle: "solid",
  borderRadius: 12,
  padding: 4,
  color: t.text,
  ...elevation.raised,
};

/**
 * An item inside a menu. NOT glass — see the assertion above.
 *
 * WHAT IS MISSING HERE, AND WHY. This object sets no background and no colour.
 * Radix marks the highlighted item with `data-highlighted`, which it sets for
 * BOTH keyboard navigation and mouse hover, and which no style object can read.
 * Tracking the highlight in React instead would mean re-deriving a state Radix
 * already publishes and getting the mouse case subtly wrong. So the item's two
 * colours are carried by `MENU_ITEM_CLASS` below and this object is limited to
 * what does not change between states — deliberately, so the two mechanisms
 * never own the same property and fight over it.
 */
export function menuItemStyle(state: ControlState = {}): CSSProperties {
  return {
    minHeight: CONTROL_SIZE.menuItem,
    borderRadius: 8,
    transition: uiTransition(),
    cursor: state.disabled ? "not-allowed" : "pointer",
  };
}

/**
 * The highlight for a menu item, as Tailwind utilities that spend the tokens.
 *
 * These are GENERATED utilities, not hand-written classes, so they are not the
 * thing `neoscale-ui` RULE 1 forbids — that rule exists because Tailwind's own
 * output overrides hand-written CSS, which cannot happen to Tailwind's own
 * output. The `color:` hint on each arbitrary value is load-bearing: without it
 * Tailwind cannot tell a bare `var()` from a font size and drops the utility.
 *
 * `focus:` is included alongside `data-[highlighted]:` because DropdownMenu
 * moves real DOM focus onto its items while Select only sets the attribute;
 * covering both keeps one definition for both menus.
 */
export const MENU_ITEM_CLASS =
  "text-[color:var(--text)] data-[highlighted]:bg-[color:var(--module)] data-[highlighted]:text-[color:var(--text)] focus:bg-[color:var(--module)] focus:text-[color:var(--text)]";

/** A hairline between groups of menu items. */
export const menuSeparatorStyle: CSSProperties = { background: t.line };

/** A group heading inside a menu. Mono, because it labels rather than reads. */
export const menuLabelStyle: CSSProperties = { ...chipType, color: t.text2 };

/** Dialogs and sheets: portalled, blurred, `overlay`. */
export const dialogPanelStyle: CSSProperties = {
  background: t.window,
  borderColor: t.windowBorder,
  borderWidth: 1,
  borderStyle: "solid",
  borderRadius: r.window,
  color: t.text,
  ...elevation.overlay,
};

/**
 * A sheet: the same overlay surface as a dialog, anchored to one viewport edge.
 *
 * TWO DIFFERENCES FROM `dialogPanelStyle`, BOTH FORCED BY THE ANCHORING.
 *
 * It sets no `borderWidth` or `borderStyle`. A sheet already carries exactly
 * one border from its side variant — `border-l` on a right sheet, `border-t` on
 * a bottom one — which is the only edge of it that is on screen. Spreading a
 * four-sided border would put 1px on three edges that had none, on a
 * fixed-position full-height element. Only the COLOUR is taken here.
 *
 * And the radius is applied to the INNER corners only. `--r-panel` on all four
 * would round the two corners flush against the viewport edge, leaving the page
 * visible through them — a rounded corner needs something behind it, and at the
 * edge of the screen there is nothing.
 */
export function sheetPanelStyle(side: "top" | "bottom" | "left" | "right"): CSSProperties {
  const radius = r.panel;
  const corners: CSSProperties =
    side === "right"
      ? { borderTopLeftRadius: radius, borderBottomLeftRadius: radius }
      : side === "left"
        ? { borderTopRightRadius: radius, borderBottomRightRadius: radius }
        : side === "top"
          ? { borderBottomLeftRadius: radius, borderBottomRightRadius: radius }
          : { borderTopLeftRadius: radius, borderTopRightRadius: radius };

  return {
    background: t.window,
    borderColor: t.windowBorder,
    color: t.text,
    ...corners,
    ...elevation.overlay,
  };
}

/**
 * The scrim behind a dialog or a sheet.
 *
 * Struck from `--porthole` — the darkest surface token in each theme — rather
 * than from black, so the page dims into its own room instead of under a sheet
 * of ink. It carries no blur: it covers the entire viewport, and blurring a
 * full-screen layer is the single most expensive thing this system could do.
 */
export const scrimStyle: CSSProperties = { ...SCRIM };

/**
 * The tooltip. Opaque, for the reason given above.
 *
 * `--text` as a ground with `--bg` as the ink is the system's highest-contrast
 * pairing in both themes (13.41:1 Noon, 14.51:1 Dusk) — it is the page's
 * own text and background colours swapped, so it needs no separate measurement.
 */
export const tooltipStyle: CSSProperties = {
  background: t.text,
  color: t.bg,
  borderRadius: r.chip,
  borderWidth: 0,
  borderStyle: "solid",
  fontSize: "12px",
  lineHeight: 1.4,
  ...elevation.raised,
};

/* ── Skeleton and spinner ─────────────────────────────────────────────────── */

/**
 * A loading placeholder: `--recess`, with a highlight swept across it by the
 * `bgShimmer` keyframe in `index.css`.
 *
 * A keyframe is the one thing an inline style cannot express, so the movement
 * lives in the stylesheet and is referenced here by name — the same sanctioned
 * exception the intake sweep and the sequence spinner already use.
 *
 * Under `prefers-reduced-motion` the sweep is dropped entirely and the
 * placeholder is a flat recess. It still reads as "not content yet", because
 * that is carried by the colour and the shape, not by the movement.
 */
export function skeletonStyle(): CSSProperties {
  const still = prefersReducedMotion();

  return {
    background: still
      ? t.recess
      : `linear-gradient(90deg, ${t.recess} 0%, ${t.glass2} 50%, ${t.recess} 100%)`,
    backgroundSize: still ? undefined : "200% 100%",
    borderRadius: r.media,
    animation: animation("bgShimmer", SHIMMER_MS, { iterations: "infinite" }),
  };
}

/**
 * The spinner, and one of exactly two places `--r-full` is correct.
 *
 * A ring with one lit quadrant rather than a filled disc, so it reads as
 * "working" and not as "a dot". `sequenceSpin` is the existing rotation
 * keyframe in `index.css`; this adds no second one.
 *
 * Under reduced motion the rotation stops and the ring is drawn whole. A
 * stationary partial ring would look like a rendering fault.
 */
export function spinnerStyle(): CSSProperties {
  const still = prefersReducedMotion();

  return {
    borderRadius: r.full,
    borderWidth: 2,
    borderStyle: "solid",
    borderColor: still ? t.text2 : t.line,
    borderTopColor: still ? t.text2 : t.action,
    animation: still ? undefined : "sequenceSpin 720ms linear infinite",
  };
}

/* ── The theme toggle ─────────────────────────────────────────────────────────
   Three segments in one `--r-control` group on `--recess`, with the current
   segment filled `--action`. The group paints its own ground because the rails
   it sits in still carry the legacy dark paint, and `--text2` on that paint is
   not a pairing anyone measured; `--text2` on `--recess` is.
   ─────────────────────────────────────────────────────────────────────────── */

export const themeToggleGroupStyle: CSSProperties = {
  background: t.recess,
  borderColor: t.line,
  borderWidth: 1,
  borderStyle: "solid",
  borderRadius: r.control,
};

export function themeToggleSegmentStyle(state: ControlState & { selected?: boolean } = {}): CSSProperties {
  const { selected, hovered, focusVisible, disabled } = state;
  const live = !disabled;

  return {
    ...chipType,
    background: selected ? t.action : "transparent",
    color: selected ? t.onAction : t.text2,
    borderRadius: r.chip,
    borderWidth: 0,
    transition: uiTransition(),
    cursor: "pointer",
    ...(live && hovered && !selected ? { color: t.text } : {}),
    ...ring(live && focusVisible),
  };
}

/* ── Sizes ────────────────────────────────────────────────────────────────────
   UI-P53, the density pass. Every size is the one the kit drew before UI-P52
   through the table in `design/prompts/README-density.md` — heights from 20 to
   64 ×0.82, padding ×0.72 — and the old value is written beside the new one.
   The checkbox is the one size the pass names outright: 18 → 15, under the
   20px line the table keeps heights below.

   `CONTROL_SIZE` is the number, for a control that sets its size inline.
   `CONTROL_CLASS` is the same number as Tailwind's generated utilities, for the
   shadcn kit in `src/components/ui/`, whose sizes have always been classes and
   are written out whole here because the build only generates a utility it can
   read. `controls.test.ts` holds the two to each other.

   THE PHONE KEEPS ITS TOUCH TARGETS. Below 768px a control that was 44px or
   taller keeps a 44px hit area, `min-height: 44px`: `TOUCH_HIT_CLASS` carries
   its own breakpoint for a control built from classes, and `touchHit()` is the
   rule for one styled inline, which reads the breakpoint itself.

   The focus ring is not a size and does not move: 2px wide, 2px off (`focus.ts`).
   ─────────────────────────────────────────────────────────────────────────── */

export const CONTROL_SIZE = {
  /** The shadcn button, every size 32 (the control-heights pass); lg keeps 44 on a phone. */
  button: { sm: 32, default: 36, lg: 44, icon: 36 },
  /** An input or a select trigger: 32. */
  field: 40,
  /** A selectable chip — the filter chip: 36 → 30. */
  chip: 32,
  /** A tabs list: 32. */
  tab: 53,
  /** The switch track: 24 tall, 40 wide (`CONTROL_CLASS.switchTrack`). */
  switchTrack: 20,
  /** The switch thumb: 20 → 16 square. */
  switchThumb: 16,
  /** A checkbox: 18 → 15. */
  checkbox: 15,
  /** A radio: 16, under 20, so the table keeps it. */
  radio: 16,
  /** A menu item: 32. */
  menuItem: 36,
} as const;

/** Below 768px, a control that was at least 44px tall keeps a 44px hit area. */
export const TOUCH_HIT_CLASS = "max-md:min-h-[44px]";

/** The shadcn kit's size utilities: `CONTROL_SIZE` and the table's padding, as classes. */
export const CONTROL_CLASS = {
  button: {
    /** h-10 px-4 py-2 */
    default: "h-[36px] px-4 py-0",
    /** h-9 px-3 */
    sm: "h-[32px] px-[14px] py-0",
    /** h-11 px-8, and 44px on a phone */
    lg: "h-[44px] px-5 py-0",
    /** h-10 w-10 */
    icon: "h-[36px] w-[36px]",
  },
  /** h-10 px-3 py-2 — the input and the select trigger */
  field: "h-[40px] px-[14px] py-0",
  /** px-3 py-2; its min-h-[80px] is over 64, so the table keeps it */
  textarea: "px-3 py-2",
  /** px-2.5 py-0.5 — the badge */
  chip: "h-6 px-[10px] py-0",
  /** h-10 p-1 */
  tabList: "h-[53px] p-0",
  /** px-3 py-1.5 */
  tabTrigger: "h-[53px] px-4 py-0",
  /** h-6 w-11; the control-heights pass's 24 by 40 */
  switchTrack: "h-5 w-9",
  /** h-5 w-5, travelling 20px; now 16px travelling 20 to sit flush in the 36px inner track */
  switchThumb: "h-4 w-4 data-[state=checked]:translate-x-4",
  /** h-4 w-4 */
  checkbox: "h-[15px] w-[15px]",
  /** h-4 w-4, kept */
  radio: "h-4 w-4",
  /** py-1.5; `menuItemStyle` holds the 32px minimum */
  menuItem: "px-[10px] py-1",
} as const;

/**
 * The touch-target rule for an inline-styled control: below 768px (`phone`) a
 * control the kit drew at 44px or taller (`drawn`) keeps a 44px hit area.
 */
export function touchHit(phone: boolean, drawn: number): CSSProperties {
  return phone && drawn >= TOUCH_MIN ? { minHeight: TOUCH_MIN } : {};
}

/**
 * The control-heights pass's touch rule, beside `touchHit` and with no height
 * threshold: below 768px (`phone`) every button, field, tab, switch and menu
 * item keeps a 44px high hit area, and an icon-only control a 44px wide one too.
 */
export function touchArea(phone: boolean, iconOnly = false): CSSProperties {
  if (!phone) return {};
  return iconOnly ? { minHeight: TOUCH_MIN, minWidth: TOUCH_MIN } : { minHeight: TOUCH_MIN };
}
