// UI-P82 — the glyph set and the Icon switch.
//
// Attributes are read off the rendered tree. The look is chosen the way a dev page chooses it: `?look=refined` on a
// `/dev/*` route (UI-P78); with no router the unit-test setup pins the current look (UI-P98).

import { render } from "@testing-library/react";
import { Bell, Search, Sparkles } from "lucide-react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { Glyph } from "./Glyph";
import { Icon } from "./Icon";
import { GLYPHS, GLYPH_NAMES, type GlyphName } from "./glyphs";

/** The UI-P82 table, spelled out so that a path cannot change without this file changing too. */
const TABLE: Record<GlyphName, string> = {
  chev: "M6.5 4 10.5 8l-4 4",
  chevd: "M4 6.5 8 10.5l4-4",
  chevl: "M9.5 4 5.5 8l4 4",
  search: "M10.25 10.25 13.5 13.5M11.25 7a4.25 4.25 0 1 1-8.5 0 4.25 4.25 0 0 1 8.5 0z",
  bell: "M4.5 11V7.5a3.5 3.5 0 0 1 7 0V11l1 1.25h-9zM6.75 14.25h2.5",
  moon: "M12.75 9.75A5.25 5.25 0 0 1 6.25 3.25a5.25 5.25 0 1 0 6.5 6.5z",
  sun: "M8 5.25a2.75 2.75 0 1 1 0 5.5 2.75 2.75 0 0 1 0-5.5zM8 1.75v1.5M8 12.75v1.5M1.75 8h1.5M12.75 8h1.5M3.6 3.6l1 1M11.4 11.4l1 1M3.6 12.4l1-1M11.4 4.6l1-1",
  plus: "M8 3.5v9M3.5 8h9",
  x: "M4.5 4.5l7 7M11.5 4.5l-7 7",
  pencil: "M10.5 3.5l2 2L6 12H4v-2z",
  file: "M4 2.5h5.5L12 5v8.5H4zM9.5 2.5V5H12",
  layers: "M8 2.5 13.5 5.5 8 8.5 2.5 5.5zM2.5 8.5 8 11.5l5.5-3M2.5 11.25 8 14.25l5.5-3",
  panel: "M2.5 3h11v10h-11zM6 3v10M8.5 6.5 10 8l-1.5 1.5",
  larr: "M13 8H3.5M7 4.5 3.5 8 7 11.5",
  rarr: "M3 8h9.5M9 4.5 12.5 8 9 11.5",
  check: "M3.5 8.5 6.5 11.5 12.5 4.5",
  more: "M3.5 8h.01M8 8h.01M12.5 8h.01",
  up: "M8 13V3.5M4.5 7 8 3.5 11.5 7",
  image: "M2.5 3.5h11v9h-11zM2.5 10.5l3-3 3 3 2-2 3 3M10.5 6h.01",
  play: "M5 3.5v9l7-4.5z",
  expand: "M9.5 2.5h4v4M13.5 2.5l-5 5M6.5 13.5h-4v-4M2.5 13.5l5-5",
  grid: "M2.5 2.5h4.5v4.5H2.5zM9 2.5h4.5v4.5H9zM2.5 9h4.5v4.5H2.5zM9 9h4.5v4.5H9z",
  globe:
    "M13.5 8a5.5 5.5 0 1 1-11 0 5.5 5.5 0 0 1 11 0zM2.5 8h11M8 2.5c1.5 1.5 2.3 3.4 2.3 5.5S9.5 12 8 13.5M8 2.5C6.5 4 5.7 5.9 5.7 8s.8 4 2.3 5.5",
  mail: "M2.5 4h11v8h-11zM2.5 4.5 8 9l5.5-4.5",
  heart: "M8 13s-5-3-5-6.5A2.75 2.75 0 0 1 8 5a2.75 2.75 0 0 1 5 1.5C13 10 8 13 8 13z",
  comment: "M2.75 3.75h10.5v7H7l-3 2.5v-2.5H2.75z",
  save: "M4.5 2.75h7v10.5L8 10.75l-3.5 2.5z",
  share: "M8 2.5v8M5 5.5l3-3 3 3M3.5 9.5v4h9v-4",
  rebuild: "M8 6.4a1.7 1.7 0 1 0 0-3.4 1.7 1.7 0 0 0 0 3.4ZM3.9 13.4a1.7 1.7 0 1 0 0-3.4 1.7 1.7 0 0 0 0 3.4ZM12.1 13.4a1.7 1.7 0 1 0 0-3.4 1.7 1.7 0 0 0 0 3.4ZM8 6.4v1.1M3.9 10V9.2c0-1 .7-1.7 1.7-1.7h4.8c1 0 1.7.7 1.7 1.7v.8",
  repost: "M2.5 7.2V5.9c0-1 .8-1.8 1.8-1.8h8.2M10.4 2l2.1 2.1-2.1 2.1M13.5 8.8v1.3c0 1-.8 1.8-1.8 1.8H3.5M5.6 14l-2.1-2.1 2.1-2.1",
  listBullet: "M6.5 4.5h7M6.5 8h7M6.5 11.5h7M3 4.25h.5v.5H3zM3 7.75h.5v.5H3zM3 11.25h.5v.5H3z",
  listNumber: "M6.5 4.5h7M6.5 8h7M6.5 11.5h7M2.75 3.25v2.5M2.25 7h1.5l-1.5 2h1.5M2.25 10.75h1.5l-.75 1 .75 1h-1.5",
  italic: "M9.5 3.5h-3M9.5 12.5h-3M9 3.5l-2 9",
  link: "M7 9a2.5 2.5 0 0 0 3.5 0l2-2A2.5 2.5 0 0 0 9 3.5l-.75.75M9 7a2.5 2.5 0 0 0-3.5 0l-2 2A2.5 2.5 0 0 0 7 12.5l.75-.75",
  grip: "M6 4h.01M10 4h.01M6 8h.01M10 8h.01M6 12h.01M10 12h.01",
  at: "M10.25 8a2.25 2.25 0 1 1-4.5 0 2.25 2.25 0 0 1 4.5 0zM10.25 5.75v3a1.5 1.5 0 0 0 3 0V8A5.25 5.25 0 1 0 11 12.3",
  crop: "M4.5 1.5v10h10M1.5 4.5h10v10",
  flag: "M3.5 14V2.5M3.5 3h8l-1.5 3 1.5 3h-8",
  zoomIn: "M10.25 10.25 13.5 13.5M11.25 7a4.25 4.25 0 1 1-8.5 0 4.25 4.25 0 0 1 8.5 0zM7 5v4M5 7h4",
  zoomOut: "M10.25 10.25 13.5 13.5M11.25 7a4.25 4.25 0 1 1-8.5 0 4.25 4.25 0 0 1 8.5 0zM5 7h4",
  shapeWide: "M1.5 4.5h13v7h-13z",
  shapeSquare: "M3.5 3.5h9v9h-9z",
  step: "M2.5 2.5h11v11h-11zM7 6l1.25-1v6",
  fit: "M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10",
  undo: "M5.5 4 3 6.5 5.5 9M3 6.5h6.25a3.5 3.5 0 0 1 0 7H7",
  redo: "M10.5 4 13 6.5 10.5 9M13 6.5H6.75a3.5 3.5 0 0 0 0 7H9",
  reference: "M12.5 8a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0zM9.75 8a1.75 1.75 0 1 1-3.5 0 1.75 1.75 0 0 1 3.5 0zM8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2",
  eyedropper: "M10.5 2.75l2.75 2.75-1.5 1.5-2.75-2.75zM9.75 5.75 4.5 11v1.5H6l5.25-5.25M3 13l1.5-1.5",
};

const REFINED_URL = "/dev/kit/components";
const CURRENT_URL = "/dev/kit/components?look=current";
const at = (url: string, node: React.ReactElement) => <MemoryRouter initialEntries={[url]}>{node}</MemoryRouter>;
const svgOf = (container: HTMLElement) => container.querySelector("svg") as SVGSVGElement;

describe("the glyph table", () => {
  it("is the 24 glyphs of the UI-P82 table, the ones added for posts, CA-06's @, CA-07, CA-17's fit, CA-19's and RP-01's repost, in its order", () => {
    expect(GLYPH_NAMES).toHaveLength(48);
    expect(GLYPH_NAMES).toEqual(Object.keys(TABLE));
  });

  it.each(Object.entries(TABLE))("%s keeps the table's path", (name, d) => {
    expect(GLYPHS[name as GlyphName]).toBe(d);
  });
});

describe("Glyph", () => {
  it.each(GLYPH_NAMES)("%s renders one path, and nothing else", (name) => {
    const { container } = render(<Glyph name={name} />);
    const svg = svgOf(container);
    expect(svg.children).toHaveLength(1);
    const paths = svg.querySelectorAll("path");
    expect(paths).toHaveLength(1);
    expect(paths[0].getAttribute("d")).toBe(TABLE[name]);
  });

  it("is a 16px square-cap line drawing in currentColor, hidden from assistive technology", () => {
    const svg = svgOf(render(<Glyph name="search" />).container);
    expect(svg).toHaveAttribute("width", "16");
    expect(svg).toHaveAttribute("height", "16");
    expect(svg).toHaveAttribute("viewBox", "0 0 16 16");
    expect(svg).toHaveAttribute("fill", "none");
    expect(svg).toHaveAttribute("stroke", "currentColor");
    expect(svg).toHaveAttribute("stroke-width", "1.3");
    expect(svg).toHaveAttribute("stroke-linecap", "square");
    expect(svg).toHaveAttribute("aria-hidden", "true");
  });

  it("draws every glyph at stroke 1.3 but `more` and `grip`, which are dots only and take 2, and CA-19's reference and CA-20's undo and redo at 1.4", () => {
    for (const name of GLYPH_NAMES) {
      const svg = svgOf(render(<Glyph name={name} />).container);
      expect(svg.getAttribute("stroke-width"), name).toBe(name === "more" || name === "grip" ? "2" : ["reference", "undo", "redo"].includes(name) ? "1.4" : "1.3");
    }
  });

  it("scales the drawing with `size`: width and height change, the viewBox does not", () => {
    const svg = svgOf(render(<Glyph name="globe" size={19} />).container);
    expect(svg).toHaveAttribute("width", "19");
    expect(svg).toHaveAttribute("height", "19");
    expect(svg).toHaveAttribute("viewBox", "0 0 16 16");
  });

  it("draws `listBullet` at 1.3: its dots are tiny squares, not zero-length segments", () => {
    expect(svgOf(render(<Glyph name="listBullet" />).container)).toHaveAttribute("stroke-width", "1.3");
  });

  it("takes a fill only when asked, for the on state of a toggle", () => {
    expect(svgOf(render(<Glyph name="heart" fill="currentColor" />).container)).toHaveAttribute("fill", "currentColor");
    expect(svgOf(render(<Glyph name="heart" />).container)).toHaveAttribute("fill", "none");
  });

  it("takes a colour for the stroke, and no fill unless one is given", () => {
    const svg = svgOf(render(<Glyph name="mail" color="var(--text2)" />).container);
    expect(svg).toHaveAttribute("stroke", "var(--text2)");
    expect(svg).toHaveAttribute("fill", "none");
  });
});

describe("Icon", () => {

  it("leaves `aria-hidden` to the caller when the caller sets it", () => {
    const svg = svgOf(render(at(CURRENT_URL, <Icon lucide={Search} aria-hidden={false} />)).container);
    expect(svg).toHaveAttribute("aria-hidden", "false");
  });

  it("is the glyph under the refined look, drawn from `size` and `color` alone", () => {
    const svg = svgOf(
      render(at(REFINED_URL, <Icon lucide={Search} glyph="search" size={18} color="var(--label)" strokeWidth={1.6} />))
        .container,
    );
    expect(svg).not.toHaveClass("lucide");
    expect(svg).toHaveAttribute("viewBox", "0 0 16 16");
    expect(svg).toHaveAttribute("width", "18");
    expect(svg).toHaveAttribute("stroke", "var(--label)");
    expect(svg).toHaveAttribute("stroke-width", "1.3");
    expect(svg).toHaveAttribute("stroke-linecap", "square");
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg.querySelectorAll("path")).toHaveLength(1);
    expect(svg.querySelector("path")).toHaveAttribute("d", GLYPHS.search);
  });

  it("draws a glyph at 16 when no size is given", () => {
    expect(svgOf(render(at(REFINED_URL, <Icon lucide={Bell} glyph="bell" />)).container)).toHaveAttribute("width", "16");
  });

  it("draws a lucide icon with no glyph at stroke 1.3 with square caps, whatever stroke it was given", () => {
    const svg = svgOf(render(at(REFINED_URL, <Icon lucide={Sparkles} size={16} strokeWidth={1.6} />)).container);
    expect(svg).toHaveClass("lucide-sparkles");
    expect(svg).toHaveAttribute("viewBox", "0 0 24 24");
    expect(svg).toHaveAttribute("width", "16");
    expect(svg).toHaveAttribute("stroke-width", "1.3");
    expect(svg).toHaveAttribute("stroke-linecap", "square");
    expect(svg).toHaveAttribute("aria-hidden", "true");
  });
});
