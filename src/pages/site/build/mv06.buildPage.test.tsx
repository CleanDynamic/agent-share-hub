// MV-06: the build page draws the Map by moments (`MomentMap`) in its List and Map switch, with Details beside it (BP-07). The
// page opens on the List; Map draws `MomentMap`; a click on a tile shows its Details; a double click opens its window; back on
// the List the step stays selected. The example build is e2e/build-page/build.ts.

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { buildFixture } from "@/dev/fixtures/build";
import { buildStepsFixture } from "@/dev/fixtures/buildSteps";
import { MOMENT_MAP_COPY } from "@/lib/build/mapMoments";
import { nestNodes } from "@/lib/build/nodes";

import { N, build, nodes } from "../../../../e2e/build-page/build";
import { MAP_HINT_COPY, StepsList, placesSessions } from "./BuildSteps";
import type { BuildStepsView } from "./buildModel";
import { BuildView, type BuildViewProps } from "./BuildView";
import { stepTabs } from "./buildModel";
import { readerViewOf } from "./readerView";

let width = 1440;
const matches = (query: string): boolean => {
  const min = /min-width:\s*(\d+)px/.exec(query);
  const max = /max-width:\s*(\d+)px/.exec(query);
  if (min) return width >= Number(min[1]);
  if (max) return width <= Number(max[1]);
  return query.includes("hover") || query.includes("pointer: fine");
};

beforeEach(() => {
  width = 1440;
  window.matchMedia = ((query: string) => ({ matches: matches(query), media: query, addEventListener: () => undefined, removeEventListener: () => undefined })) as unknown as typeof window.matchMedia;
  Element.prototype.scrollIntoView = () => undefined;
});
afterEach(() => {
  cleanup();
  delete (window as { matchMedia?: unknown }).matchMedia;
});

function view(): BuildStepsView {
  const read = readerViewOf({ making: build.making } as never, nestNodes(nodes as never), new Map());
  if (!read) throw new Error("the example build has no reader view");
  const { title: _t, outcome: _o, ...rest } = buildStepsFixture("list");
  return { ...rest, ...read, groups: read.map.groups, focus: null } as BuildStepsView;
}

function mount(focus: BuildStepsView["focus"] = null) {
  const base = buildFixture("desktop");
  const props = (at: BuildStepsView["focus"]): BuildViewProps => ({ ...base, viewer: { ...base.viewer, tabs: stepTabs(false), tab: "anatomy" }, steps: { ...view(), focus: at } });
  const page = (at: BuildStepsView["focus"]) => (
    <MemoryRouter>
      <BuildView {...props(at)} />
    </MemoryRouter>
  );
  const { rerender } = render(page(focus));
  return { address: (at: BuildStepsView["focus"]) => rerender(page(at)) };
}

const side = () => screen.getByTestId("build-side-column");
const lens = (name: "List" | "Map") => within(screen.getByRole("group", { name: "How to look at the build" })).getByRole("button", { name });
const momentMap = () => document.querySelector<HTMLElement>("[data-moment-map]");
const toMap = async () => {
  fireEvent.click(lens("Map"));
  await waitFor(() => expect(momentMap()).not.toBeNull(), { timeout: 5000 });
};
const card = (id: string) => momentMap()?.querySelector(`[data-tile-wrap="${id}"]`)?.querySelector<HTMLElement>(`[data-node-id="${id}"], [data-tile-id="${id}"]:not(li)`) as HTMLElement;
const dialog = () => document.querySelector('[role="dialog"]');

describe("MV-06: the build page draws the Map", () => {
  it("opens on the List, with no Map drawn", () => {
    mount();
    expect(lens("List").getAttribute("aria-pressed")).toBe("true");
    expect(momentMap()).toBeNull();
    expect(screen.queryByTestId("reader-map")).toBeNull();
  });

  it("draws MomentMap when Map is chosen, not the old Map, with the bar's hint once", async () => {
    mount();
    await toMap();
    expect(screen.getByRole("region", { name: MOMENT_MAP_COPY.label })).toBe(momentMap());
    expect(screen.queryByTestId("reader-map")).toBeNull();
    expect(screen.getByTestId("moment-bar")).toBeTruthy();
    expect(screen.getAllByText(MAP_HINT_COPY.pick)).toHaveLength(1);
  });

  it("shows a tile's Details on a click, and opens no window", async () => {
    mount();
    await toMap();
    fireEvent.click(card(N[9]));
    expect(dialog()).toBeNull();
    expect(within(side()).getByTestId("reader-details").getAttribute("data-step")).toBe(N[9]);
    expect(card(N[9]).getAttribute("data-selected")).toBe("true");
  });

  it("opens the step's window on a double click", async () => {
    mount();
    await toMap();
    fireEvent.doubleClick(card(N[9]));
    await waitFor(() => expect(dialog()).not.toBeNull());
  });

  it("keeps the selection on the way back to the List, and on the Map again", async () => {
    mount();
    await toMap();
    fireEvent.click(card(N[9]));
    fireEvent.click(lens("List"));
    await waitFor(() => expect(document.querySelector(`[data-node-id="${N[9]}"]`)?.getAttribute("data-selected")).toBe("true"));
    expect(momentMap()).toBeNull();
    await toMap();
    expect(card(N[9]).getAttribute("data-selected")).toBe("true");
    expect(within(side()).getByTestId("reader-details").getAttribute("data-step")).toBe(N[9]);
  });

  it("under 1024 a click reads the step, and the bar says so", async () => {
    width = 900;
    mount();
    await toMap();
    expect(screen.getAllByText(MAP_HINT_COPY.click)).toHaveLength(1);
    fireEvent.click(card(N[9]));
    await waitFor(() => expect(dialog()).not.toBeNull());
  });

  it("selects on the Map the step an address names, and Details shows it", async () => {
    const { address } = mount();
    await toMap();
    address({ id: N[9], n: 1 });
    await waitFor(() => expect(card(N[9]).getAttribute("data-selected")).toBe("true"));
    expect(within(side()).getByTestId("reader-details").getAttribute("data-step")).toBe(N[9]);
  });

  it("lights the Map's tiles a What you need row picked", async () => {
    mount();
    fireEvent.click(within(screen.getByTestId("build-need")).getAllByTestId("need-row").find((row) => row.textContent?.startsWith("Claude Code"))!.querySelector("button")!);
    await toMap();
    expect(document.querySelector('[data-testid="pick-light"]')?.textContent ?? "").toContain(`[data-node-id="${N[9]}"]`);
    expect(card(N[9])).toBeTruthy();
  });
});

describe("MV-06: ReaderMap stays for a view with no sessions to place", () => {
  it("places sessions for every build offered the Map", () => {
    expect(placesSessions(view())).toBe(true);
    expect(placesSessions({ map: { ...view().map, groups: [] } })).toBe(false);
  });

  it("draws the old Map where there are no session groups", async () => {
    const fixture = buildStepsFixture("list");
    render(
      <MemoryRouter>
        <StepsList view={{ ...fixture, map: { ...fixture.map, groups: [] }, mapAvailable: true }} phone={false} announce={() => undefined} />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Map" }));
    expect(await screen.findByTestId("reader-map", undefined, { timeout: 5000 })).toBeTruthy();
    expect(momentMap()).toBeNull();
  });
});
