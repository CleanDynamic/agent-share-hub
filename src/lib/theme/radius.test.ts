// BG-P04 — the radius scale and the focus ring.
//
// `css-parity.test.ts` proves the two theme blocks in index.css declare the
// scale this module describes. What is proved here is the shape of the scale
// itself: the steps and no eighth, one circular step that is not a default, and
// an accessor that hands out `var()` references rather than pixels.
//
// BG-P09 added the seventh, `r-thread`, and with it the scale's first pair of
// names sharing a value. The distinctness assertion below became an assertion
// about that ONE pair rather than being dropped.
//
// UI-P81 added `r-window` and the refined look's own, tighter scale, which UI-P99
// made the only one: 4 tag, 6 control and media, 8 card, 10 surface, 12 window.

import { readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import {
  RADIUS,
  RADIUS_NAMES,
  r,
  radiusVar,
  type RadiusName,
} from "./radius";
import { FOCUS_RING_OFFSET, FOCUS_RING_WIDTH, focusRing } from "./focus";
import { TOKEN_NAMES } from "./semantics";

const SRC = join(process.cwd(), "src");

/** A radius in pixels. */
function pixels(name: RadiusName): number {
  return parseInt(RADIUS[name], 10);
}

/** Every .ts/.tsx file under src/, as [repo-relative path, contents]. */
function sourceFiles(dir = SRC): Array<[string, string]> {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(full);
    if (!/\.tsx?$/.test(entry.name)) return [];
    return [[relative(process.cwd(), full), readFileSync(full, "utf8")] as [string, string]];
  });
}

describe("the radius scale", () => {
  it("is exactly the Synth draft's steps (SY-01), plus the field and the text area", () => {
    expect(RADIUS).toEqual({
      "r-chip": "12px",
      "r-media": "16px",
      "r-control": "6px",
      "r-thread": "10px",
      "r-card": "10px",
      "r-panel": "12px",
      "r-window": "16px",
      "r-full": "999px",
      "r-field": "20px",
      "r-area": "10px",
    });
  });

  it("resolves every step through the accessor, in both themes", () => {
    // One value per step, theme-independent by design, so "in both themes"
    // is the claim that the accessor names a token the blocks declare — which
    // css-parity.test.ts checks against the stylesheet itself.
    for (const name of RADIUS_NAMES) {
      const key = name.slice(2) as keyof typeof r;
      expect(r[key], `r.${key} is not --${name}`).toBe(`var(--${name})`);
      expect(radiusVar(name)).toBe(`var(--${name})`);
    }
  });

  it("hands out var() references, never pixels", () => {
    for (const value of Object.values(r)) expect(value).toMatch(/^var\(--r-[a-z]+\)$/);
  });

  it("makes no control a pill: no control step is half its control's height or more (WD-02)", () => {
    // WD-02 (Decision 2): `--r-control` is 6px, so a 32px control is a rounded rectangle. A radius of half the
    // height is a pill. The tallest control a window draws is `size.touch` (44), the shortest 24 (`size.controlSmall`).
    const shortestControl = 24;
    expect(pixels("r-control")).toBe(6);
    expect(pixels("r-control") * 2).toBeLessThan(shortestControl);
  });


  it("is pixels throughout, and the window is its own step, 4px above the panel", () => {
    for (const name of RADIUS_NAMES) expect(RADIUS[name]).toMatch(/^\d+px$/);
    expect(pixels("r-window")).toBe(pixels("r-panel") + 4);
    expect(r.window).toBe("var(--r-window)");
  });

  it("ties only the roles that share a size by design", () => {
    // The chip and the panel (12), the picture and the window (16), and the thread box, the card and the text area (10)
    // are different roles, and the day one of them moves the others must not follow. Any OTHER tie is a name for a size
    // the scale already has.
    const byValue = new Map<string, RadiusName[]>();
    for (const name of RADIUS_NAMES) {
      byValue.set(RADIUS[name], [...(byValue.get(RADIUS[name]) ?? []), name]);
    }
    const shared = [...byValue.values()].filter((names) => names.length > 1);
    expect(shared).toEqual([
      ["r-chip", "r-panel"],
      ["r-media", "r-window"],
      ["r-thread", "r-card", "r-area"],
    ]);
  });

  it("keeps --r-full for circular things, far above the rectangular steps", () => {
    // Not a "very rounded" step: the gap between the largest rectangular radius
    // and this one is what stops it being reached for as one.
    const panel = parseInt(RADIUS["r-panel"], 10);
    expect(parseInt(RADIUS["r-full"], 10)).toBeGreaterThan(panel * 10);
  });

  it("does not collide with the colour tokens sharing the root block", () => {
    for (const name of RADIUS_NAMES) {
      expect(TOKEN_NAMES as readonly string[]).not.toContain(name);
    }
  });

  it("never adopts the legacy pill tokens as steps of the scale", () => {
    // BG-P07 repointed --radius-btn and --radius-badge at --r-control and
    // --r-chip, so the pill is gone from the running app. BG-P29 DELETED
    // --radius-badge, which by then had no consumer at all; --radius-btn
    // survives because three consumers of it sit in files neither prompt was
    // allowed to edit, and the exemption below records them.
    // Neither is a step of this scale and neither may become one — a fourth
    // name for a radius the scale already has is how a six-step vocabulary
    // turns back into sixteen. --radius-badge stays named here so re-adding it
    // as a step is still caught after the declaration has gone.
    expect(RADIUS_NAMES).not.toContain("radius-btn" as RadiusName);
    expect(RADIUS_NAMES).not.toContain("radius-badge" as RadiusName);
  });
});

describe("the focus ring", () => {
  it("is 2px of --focus-ring with a 2px offset", () => {
    expect(focusRing).toEqual({
      outlineWidth: "2px",
      outlineStyle: "solid",
      outlineColor: "var(--focus-ring)",
      outlineOffset: "2px",
    });
    expect(FOCUS_RING_WIDTH).toBe("2px");
    expect(FOCUS_RING_OFFSET).toBe("2px");
  });

  it("spends --focus-ring and nothing else", () => {
    expect(focusRing.outlineColor).toBe("var(--focus-ring)");
    const spent = Object.values(focusRing).filter((v) => v.startsWith("var("));
    expect(spent).toEqual(["var(--focus-ring)"]);
  });

  it("is an outline, so it cannot shift a layout when it appears", () => {
    const keys = Object.keys(focusRing);
    expect(keys.every((k) => k.startsWith("outline"))).toBe(true);
    expect(keys).not.toContain("border");
    expect(keys).not.toContain("boxShadow");
  });

  it("keeps the 2px band of --bg between the control and the ring", () => {
    // UI-P04 moved the ring's colour, not its geometry. The offset keeps the
    // ring off the control's own fill, so it is read against the ground the
    // control sits on, which is what state-contrast.test.ts measures it on.
    expect(focusRing.outlineOffset).not.toBe("0");
    expect(parseInt(focusRing.outlineOffset, 10)).toBeGreaterThan(0);
  });
});

/* ────────────────────────────────────────────────────────────────────────────
   BG-P07 — the retirement of the pill tokens.

   Acceptance for that prompt was "no --radius-btn or --radius-badge consumer
   remains — grep proves zero". It is met for every file the prompt was allowed
   to touch, and cannot be met for three lines that sit in files it was not:
   LeftPanel.tsx and RightPanelExplore.tsx are externally-supplied visual shells
   (`neoscale-ui` RULE 3), and the buttons carrying those three references are
   the reserved primary and secondary button SURFACES — two independent reasons
   each to leave them alone. Editing them would have been an automatic-fail in
   code review, so they are exempted here in the open rather than quietly
   changed, exactly as BG-P03 exempted LeftPanel from the retired-face sweep.

   The visual acceptance is met anyway, and that is the point of the exemption
   rather than an excuse for it: --radius-btn and --radius-badge are now
   declared as var(--r-control) and var(--r-chip), so the three exempt call
   sites render at 12px like everything else. Nothing in the running app is a
   pill. What survives is the NAME, in three lines of source.

   These tests are the ratchet. The list may only ever shrink.
   ──────────────────────────────────────────────────────────────────────────── */
describe("the legacy pill tokens", () => {
  // Every remaining reference, by file and by count. Nothing may be added.
  const EXEMPT: Record<string, number> = {
  };

  /* Built fresh per use, never shared. A /g regex carries `lastIndex` between
     calls, so a single shared instance used with .test() skips every other
     match and would quietly report a clean sweep over a dirty tree. */
  const legacy = () => /var\(--radius-(?:btn|badge)\)/g;

  it("has no consumer outside the exempt shell files", () => {
    const offenders = sourceFiles()
      .filter(([path]) => !(path in EXEMPT))
      .filter(([, text]) => legacy().test(text))
      .map(([path]) => path);
    expect(offenders).toEqual([]);
  });

  it("has an exemption list that is still doing work", () => {
    for (const [path, expected] of Object.entries(EXEMPT)) {
      const [, text] = sourceFiles().find(([p]) => p === path) ?? [];
      expect(text, `${path} is exempted but missing`).toBeDefined();
      const found = text?.match(legacy())?.length ?? 0;
      expect(found, `${path} no longer needs its exemption — remove the entry`).toBe(expected);
    }
  });

  it("declares the one surviving legacy name as the new scale, so no surface is a pill", () => {
    const css = readFileSync(join(process.cwd(), "src/index.css"), "utf8");
    expect(css).toMatch(/--radius-btn:\s*var\(--r-control\)/);
    // The 100px the pill rule was built on must be gone from the declaration.
    expect(css).not.toMatch(/--radius-(?:btn|badge):\s*100px/);
  });

  it("has deleted --radius-badge outright, because nothing read it", () => {
    // BG-P29. The ratchet tightens: --radius-badge had zero consumers across
    // src/ once BG-P07's sweep landed, so the name is gone rather than
    // repointed. Only --radius-btn is exempt now, and only because RULE 3
    // reserves the two shell files its three call sites live in.
    const css = readFileSync(join(process.cwd(), "src/index.css"), "utf8");
    const declared = css.match(/^\s*--radius-badge:/m);
    expect(declared, "--radius-badge is declared again — it had no consumers").toBeNull();
  });

  it("leaves no stylesheet rule reading a legacy name", () => {
    const css = readFileSync(join(process.cwd(), "src/index.css"), "utf8");
    // Comments explain the retirement and are allowed to name the tokens; a
    // declaration that USES one is what this forbids.
    const uses = css.match(/:\s*var\(--radius-(?:btn|badge)\)/g) ?? [];
    expect(uses).toEqual([]);
  });
});
