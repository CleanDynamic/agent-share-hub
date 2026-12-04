// UI-P12 — line, step, histogram and spark charts and the timeline (CS-14: no activity grid or rank rungs).
//
// Geometry is asserted on SSR markup (jsdom's cssstyle drops var() values) and
// on the rendered tree.

import { render, screen } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { Histogram, LineChart, MiniBars, StepChart } from "./charts";
import { Timeline } from "./Timeline";

const markup = (node: React.ReactElement) => renderToStaticMarkup(node);

describe("LineChart", () => {
  const values = Array.from({ length: 64 }, (_, i) => i / 63);
  const html = markup(<LineChart width={360} height={120} values={values} markerIndex={23} />);

  it("draws 101 ticks, every fifth 10px tall and the rest 6px, in --line", () => {
    const ticks: string[] = html.match(/<line [^>]*stroke="var\(--line\)"><\/line>/g) ?? [];
    expect(ticks).toHaveLength(101);
    expect(ticks.filter((t) => t.includes('y1="110"'))).toHaveLength(21);
    expect(ticks.filter((t) => t.includes('y1="114"'))).toHaveLength(80);
    expect(ticks[0]).toContain('x1="0.0"');
    expect(ticks[1]).toContain('x1="3.6"');
  });

  it("maps values into 14px from the bottom to 8px from the top", () => {
    const flat = markup(<LineChart width={360} height={120} values={[0, 1]} markerIndex={0} />);
    expect(flat).toContain("0.0,106.0");
    expect(flat).toContain("360.0,8.0");
  });

  it("puts the dashed --text marker at the marker point, 1.4px", () => {
    expect(html).toContain('x1="131.4" y1="0" x2="131.4" y2="120" stroke="var(--text)" stroke-width="1.4" stroke-dasharray="3 3"');
  });

  it("draws no marker and no before-series when nothing changed in the window (UI-P35)", () => {
    const none = markup(<LineChart width={360} height={120} values={values} markerIndex={null} />);
    expect(none).not.toContain('stroke-dasharray="3 3"');
    expect(none).not.toMatch(/stroke="var\(--label\)"/);
    const polylines = none.match(/<polyline points="([^"]+)"/g) ?? [];
    expect(polylines).toHaveLength(1);
    expect(polylines[0].slice(18, -1).split(" ")).toHaveLength(64);
    expect(none).toMatch(/<path d="M0.0,110 L0.0,/);
  });

  it("is decorative unless named", () => {
    expect(html).toContain('aria-hidden="true"');
    expect(markup(<LineChart width={10} height={20} values={[0.5]} markerIndex={0} label="Runs" />)).toContain(
      'role="img" aria-label="Runs"',
    );
  });
});

describe("StepChart", () => {
  const points = [
    { at: 0, value: 0.18 },
    { at: 0.1, value: 0.42 },
    { at: 0.28, value: 0.6 },
    { at: 0.52, value: 0.66 },
    { at: 0.74, value: 0.82 },
  ];
  const html = markup(<StepChart width={360} height={90} points={points} />);

  it("draws six gridlines at sevenths", () => {
    expect((html.match(/stroke="var\(--hairline\)"/g) ?? []).length).toBe(6);
    expect(html).toContain('x1="51.4"');
    expect(html).toContain('x1="308.6"');
  });
});

describe("Histogram", () => {
  const html = markup(<Histogram width={300} height={120} values={[0.04, 0.5, 1, 0.5]} fromIndex={2} />);

  it("draws a bar per value at width/n, inset 2px each side, min 4px tall, on the bottom edge", () => {
    expect(html).toContain('<rect x="2.0" y="115.4" width="71.0" height="4.6"');
    expect(html).toContain('<rect x="152.0" y="6.0" width="71.0" height="114.0"');
    expect(markup(<Histogram width={100} height={50} values={[0]} fromIndex={1} />)).toContain('height="4.0"');
  });

  it("colours the bars before --bar-base and from fromIndex on salmon, in both themes", () => {
    expect(html).toContain('fill="var(--bar-base)"');
    expect(html.match(/fill="#E8A283"/g)).toHaveLength(2);
  });

  it("lays a violet band from fromIndex to the right edge, behind the bars", () => {
    expect(html).toContain('<rect x="150.0" y="0" width="150.0" height="120" fill="rgba(140,120,196,.14)"');
    expect(html.indexOf("rgba(140,120,196,.14)")).toBeLessThan(html.indexOf("var(--bar-base)"));
  });
});

describe("Timeline", () => {
  const events = [
    { kind: "prompt", at: "00:00", text: "Wrote the outcome" },
    { kind: "milestone", at: "04:12", text: "First routed invoice" },
    { kind: "breakage", at: "11:40", text: "Failed on euro totals" },
    { kind: "note", at: "15:02", text: "Tolerance should be a setting" },
    { kind: "deploy", at: "26:30", text: "Running on the shared inbox" },
  ] as const;
  const html = markup(<Timeline events={events} />);

  it("is a named list", () => {
    render(<Timeline events={events} />);
    expect(screen.getByRole("list", { name: "Events" }).children).toHaveLength(5);
    expect(screen.getByText("Failed on euro totals")).toBeTruthy();
  });
});

describe("refined charts and timeline (UI-P85)", () => {
  const refined = (node: React.ReactElement) =>
    markup(<MemoryRouter initialEntries={["/dev/kit/components"]}>{node}</MemoryRouter>);
  const values = Array.from({ length: 20 }, (_, i) => i / 19);

  it("LineChart and StepChart draw a 1.4 line over a flat area, on a dashed hairline grid, with no gradient", () => {
    const line = refined(<LineChart width={360} height={120} values={values} markerIndex={null} />);
    const step = refined(<StepChart width={360} height={90} points={[{ at: 0, value: 0.2 }, { at: 0.5, value: 0.6 }]} />);
    for (const html of [line, step]) {
      expect(html).not.toContain("linearGradient");
      expect(html).not.toContain("url(#");
      expect(html).toContain('stroke-width="1.4"');
      expect(html).toContain('stroke-dasharray="2 3"');
      expect(html).toMatch(/fill-opacity="0\.0[78]"/);
    }
  });

  it("MiniBars are 3 wide, 2 apart, radius 1", () => {
    const html = markup(<MiniBars values={[0.2, 0.5, 1]} />);
    expect(html).toContain('width="13"');
    expect(html.match(/width="3"/g)).toHaveLength(3);
    expect(html).toContain('x="5"');
    expect(html).toContain('x="10"');
    expect(html).toContain('rx="1"');
  });

  it("Timeline has 7px dots in a 3px ring of --surface, a 1px --line spine, the kind as an eyebrow, no glow", () => {
    const html = refined(
      <Timeline
        events={[
          { kind: "breakage", at: "11:40", text: "Failed" },
          { kind: "deploy", at: "26:30", text: "Running" },
        ]}
      />,
    );
    expect(html).toContain("width:7px;height:7px");
    expect(html).toContain("box-shadow:0 0 0 3px var(--surface)");
    expect(html).toContain("width:1px;background:var(--line)");
    expect(html).toContain("grid-template-columns:8px 48px minmax(0, 1fr)");
    expect(html).toContain("color:var(--breakage)");
    expect(html).toContain("text-transform:none");
    expect(html).not.toContain("0 0 10px");
    expect(html).not.toContain("var(--lit)");
  });
});
