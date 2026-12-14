// BP-07: the Map with Details beside it (BP README Decision 13). At 1024 and up a click on a Map tile fills Details and a double
// click opens the step's window; under 1024 a click opens it. While the Map shows, the side column is Details alone and stays in
// view. The example build is e2e/build-page/build.ts, the build the BP pictures were made from. MV-06: the Map is `MomentMap`.

import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { buildFixture } from "@/dev/fixtures/build";
import { buildStepsFixture } from "@/dev/fixtures/buildSteps";
import { nestNodes } from "@/lib/build/nodes";
import { HEADER_HEIGHT, PANEL_GUTTER } from "@/components/shell/chromeSize";

import { N, build, nodes } from "../../../../e2e/build-page/build";
import { MAP_HINT_COPY } from "./BuildSteps";
import type { BuildStepsView } from "./buildModel";
import { BuildView, SIDE_COLUMN_COPY, type BuildViewProps } from "./BuildView";
import { stepTabs } from "./buildModel";
import { readerViewOf } from "./readerView";

/** The window's width, read by every `min-width` and `max-width` query. */
let width = 1440;
const matches = (query: string): boolean => {
  const min = /min-width:\s*(\d+)px/.exec(query);
  const max = /max-width:\s*(\d+)px/.exec(query);
  if (min) return width >= Number(min[1]);
  if (max) return width <= Number(max[1]);
  return query.includes("hover") || query.includes("pointer: fine");
};

let scrolled: string[] = [];
beforeEach(() => {
  width = 1440;
  scrolled = [];
  window.matchMedia = ((query: string) => ({ matches: matches(query), media: query, addEventListener: () => undefined, removeEventListener: () => undefined })) as unknown as typeof window.matchMedia;
  Element.prototype.scrollIntoView = function (this: Element) {
    scrolled.push(this.id);
  };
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

function mount() {
  const base = buildFixture("desktop");
  const props: BuildViewProps = { ...base, viewer: { ...base.viewer, tabs: stepTabs(false), tab: "anatomy" }, steps: view() };
  render(
    <MemoryRouter>
      <BuildView {...props} />
    </MemoryRouter>,
  );
}

const side = () => screen.getByTestId("build-side-column");
const lens = (name: "List" | "Map") => within(screen.getByRole("group", { name: "How to look at the build" })).getByRole("button", { name });
const toMap = async () => {
  fireEvent.click(lens("Map"));
  await waitFor(() => expect(document.querySelector("[data-moment-map]")).not.toBeNull(), { timeout: 5000 });
};
const toList = () => fireEvent.click(lens("List"));
const tile = (id: string) => document.querySelector(`[data-moment-map] [data-tile-wrap="${id}"]`) as HTMLElement;
const card = (id: string) => tile(id).querySelector(`[data-node-id="${id}"], [data-tile-id="${id}"]:not(li)`) as HTMLElement;
const dialog = () => document.querySelector('[role="dialog"]');

describe("Part 1: a click picks, a double click opens", () => {
  it("fills Details with a click on a Map tile, rings it, and opens no window", async () => {
    mount();
    await toMap();
    fireEvent.click(card(N[2]));
    expect(dialog()).toBeNull();
    expect(within(side()).getByTestId("reader-details").getAttribute("data-step")).toBe(N[2]);
    expect(card(N[2]).getAttribute("data-selected")).toBe("true");
  });

  it("opens the step's window on a double click", async () => {
    mount();
    await toMap();
    fireEvent.click(card(N[2]));
    fireEvent.doubleClick(card(N[2]));
    await waitFor(() => expect(dialog()).not.toBeNull());
  });

  it("picks with Enter, for a prompt too", async () => {
    mount();
    await toMap();
    for (const id of [N[1], N[6]]) {
      card(id).focus();
      fireEvent.keyDown(card(id), { key: "Enter" });
      expect(dialog()).toBeNull();
      expect(within(side()).getByTestId("reader-details").getAttribute("data-step")).toBe(id);
    }
  });

  it("opens the window with a click under 1024, where Details is not drawn", async () => {
    width = 900;
    mount();
    await toMap();
    expect(screen.getByText(MAP_HINT_COPY.click)).toBeTruthy();
    fireEvent.click(card(N[2]));
    await waitFor(() => expect(dialog()).not.toBeNull());
  });

  it("says how at 1024 and up", async () => {
    mount();
    await toMap();
    expect(screen.getByText("Click a tile for its details, double-click to read it")).toBeTruthy();
  });

  it("opens the picked step in the List when the List shows: its session opens, and it is scrolled to", async () => {
    mount();
    await toMap();
    fireEvent.click(card(N[9]));
    toList();
    await waitFor(() => expect(scrolled).toContain(`step-${N[9]}`));
    expect(document.querySelector(`[data-node-id="${N[9]}"]`)?.getAttribute("data-selected")).toBe("true");
  });
});

describe("Part 2: Details beside the Map", () => {
  it("is Details alone with the Map, and What you need with the List", async () => {
    mount();
    expect(side().getAttribute("aria-label")).toBe(SIDE_COLUMN_COPY.need);
    expect(within(side()).getByTestId("build-need")).toBeTruthy();
    await toMap();
    expect(side().getAttribute("aria-label")).toBe(SIDE_COLUMN_COPY.details);
    expect(within(side()).queryByTestId("build-need")).toBeNull();
    expect(within(side()).getByTestId("reader-details")).toBeTruthy();
    toList();
    expect(side().getAttribute("aria-label")).toBe(SIDE_COLUMN_COPY.need);
    expect(within(side()).getByTestId("build-need")).toBeTruthy();
  });

  it("stays in view under the site's header while the Map shows", async () => {
    mount();
    expect(side().style.position).toBe("");
    await toMap();
    expect(side().style.position).toBe("sticky");
    expect(side().style.top).toBe(`${HEADER_HEIGHT + PANEL_GUTTER}px`);
  });

  it("opens the step's window from Details' Open Step n", async () => {
    mount();
    await toMap();
    fireEvent.click(card(N[2]));
    fireEvent.click(within(side()).getByRole("button", { name: /^Open Step/ }));
    await waitFor(() => expect(dialog()).not.toBeNull());
  });

  it("lights on the Map the steps a What you need row picked", async () => {
    mount();
    fireEvent.click(within(screen.getByTestId("build-need")).getAllByTestId("need-row").find((row) => row.textContent?.startsWith("Claude Code"))!.querySelector("button")!);
    await toMap();
    const light = document.querySelector('[data-testid="pick-light"]')?.textContent ?? "";
    expect(light).toContain(`[data-node-id="${N[9]}"]`);
    expect(card(N[9])).toBeTruthy();
    await act(async () => undefined);
  });
});

void vi;
