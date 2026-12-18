// CA-06 P4 — where a maker's colour shows: a tile's border and a session's line in the List, the Map's box, the dot in
// Sources and Details, the build page; that nested tiles never take their parent's; and the colour buttons' names.

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { createElement } from "react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LINKS_COLOURS, LINKS_S1, LINKS_S2, linksBuild } from "@/dev/fixtures/postLinks";
import { buildStepsFixture } from "@/dev/fixtures/buildSteps";
import { shapeDetailsProps, shapeListProps, type ShapeSource } from "@/dev/fixtures/shapes";
import { StepsList } from "@/pages/site/build/BuildSteps";

import { BuildList, partName } from "./BuildList";
import { DetailsPanel } from "./DetailsPanel";
import { SourcesPanel } from "./SourcesPanel";
import { sourceSessions } from "./sourcesModel";
import { openSessions } from "@/test/openSessions";

vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));

afterEach(cleanup);

const build = linksBuild();
const source: ShapeSource = { tree: build.tree, making: build.making, selected: "o-p2" };
const inRouter = (element: ReturnType<typeof createElement>) => render(createElement(MemoryRouter, null, element));

/** A colour as jsdom writes it back in a style. */
const rgb = (hex: string) => hex.toLowerCase();

describe("the List", () => {
  it("draws a coloured tile's border in its colour, and a nested tile keeps its own, never its parent's", () => {
    inRouter(createElement(BuildList, shapeListProps("one-sitting", source)));
    const prompt = screen.getByRole("group", { name: /^Step 2:/ });
    expect(prompt.style.borderColor).toBe(rgb(LINKS_COLOURS.prompt));
    const [code, file] = within(prompt).getAllByTestId("sent-with-tile");
    expect(code.getAttribute("data-kind")).toBe("code");
    expect(code.style.borderColor).toBe(rgb(LINKS_COLOURS.code));
    expect(file.getAttribute("data-kind")).toBe("file");
    expect(file.style.borderColor).not.toBe(rgb(LINKS_COLOURS.code));
    expect(screen.getByRole("group", { name: /^Step 1:/ }).style.borderColor).toBe("");
  });

  it("draws a coloured session's line round its head and tiles, with room inside it only then", () => {
    const { container } = inRouter(createElement(BuildList, shapeListProps("one-sitting", source)));
    const coloured = container.querySelector(`[data-session-colour="${LINKS_COLOURS.session}"]`) as HTMLElement;
    expect(coloured.style.border).toBe(`1.5px solid ${rgb(LINKS_COLOURS.session)}`); // Synth 16: maker colours are 1.5px
    expect(coloured.style.borderRadius).toBe("12px");
    expect(coloured.style.padding).toBe("12px");
    expect(within(coloured).getByRole("group", { name: /^Session 2/ })).toBeTruthy();
    expect(container.querySelectorAll("[data-session-colour]")).toHaveLength(1);
  });

  it("draws a colour button only on a part that has a colour; the others give one from their ⋯ menu (CA-14 P2)", async () => {
    const onColour = vi.fn();
    const sessionOps = { onTitle: vi.fn(), onMove: vi.fn(), onRemove: vi.fn() };
    inRouter(createElement(BuildList, { ...shapeListProps("one-sitting", source), onColour, sessionOps }));
    expect(screen.getByRole("button", { name: `Step 2 colour` })).toBeTruthy();
    expect(screen.getByRole("button", { name: `Session 2 colour` })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Step 1 colour" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Session 1 colour" })).toBeNull();
    // SW-02: a tile inside Step 2 is named by its number in it.
    const code = screen.getByRole("button", { name: `Step 2.2 colour` });
    fireEvent.click(code);
    expect(onColour).toHaveBeenCalledWith("node:o-c1", code, "Step 2.2", LINKS_COLOURS.code);

    fireEvent.keyDown(screen.getByRole("button", { name: /^Step 1( · .+)? options$/ }), { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Colour…" }));
    expect(onColour).toHaveBeenLastCalledWith("node:o-p1", expect.anything(), "Step 1", null);

    fireEvent.keyDown(screen.getByRole("button", { name: "Session 1 options" }), { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Colour…" }));
    expect(onColour).toHaveBeenLastCalledWith(`session:${LINKS_S1}`, expect.anything(), "Session 1", null);
    cleanup();
    inRouter(createElement(BuildList, shapeListProps("one-sitting", source)));
    expect(screen.queryAllByTestId("colour-button")).toHaveLength(0);
  });

  it("draws a set colour as a filled circle, and no circle at all for none", () => {
    inRouter(createElement(BuildList, { ...shapeListProps("one-sitting", source), onColour: vi.fn() }));
    expect(document.querySelectorAll('[data-colour-dot="none"]')).toHaveLength(0);
    const set = screen.getByRole("button", { name: `Step 2 colour` }).querySelector("[data-colour-dot]") as HTMLElement;
    expect(set.style.background).toBe("rgb(201, 168, 107)");
  });

  it("names a step by its number, or by its kind and title when it has none", () => {
    const [, two] = build.steps;
    expect(partName(two)).toBe("Step 2");
    expect(partName(two.sentWith?.[0] as never)).toBe("Step 2.2");
  });
});

it("Sources puts a 7px dot before a coloured session's name", () => {
  const sessions = sourceSessions(build.groups, build.steps);
  render(createElement(SourcesPanel, { phone: false, fine: true, status: "ready", onRetry: vi.fn(), sessions, files: [], library: [], reminders: [], selectedId: null, onSelect: vi.fn(), onAddSession: vi.fn(), onDropFiles: vi.fn(), onPick: vi.fn() } as never));
  const dot = document.querySelector(`[data-colour-dot="${LINKS_COLOURS.session}"]`) as HTMLElement;
  expect(dot.style.width).toBe("7px");
  expect(sessions.find((row) => row.key === LINKS_S1)?.colour).toBeUndefined();
});

it("Details puts an 8px dot before its line, and has no colour button (CA-18: the colour is set from the tile's menu)", () => {
  const onPick = vi.fn();
  render(createElement(DetailsPanel, { ...shapeDetailsProps("one-sitting", "o-p2", source), colour: { what: "Prompt 2", colour: LINKS_COLOURS.prompt, onPick } }));
  const line = screen.getByTestId("details-line");
  expect((line.querySelector("[data-colour-dot]") as HTMLElement).style.width).toBe("8px");
  expect(screen.queryByRole("button", { name: / colour$/ })).toBeNull();
  expect(onPick).not.toHaveBeenCalled();
});

it("the build page draws the same tiles and session line, and no colour button", () => {
  const { title: _t, outcome: _o, ...view } = buildStepsFixture("links");
  const { container } = render(createElement(StepsList, { view, phone: false, announce: () => undefined }));
  openSessions();
  // CS-02: the composer's tile: the builder's colour is its edge, and a coloured session's outline is its colour.
  const card = Array.from(container.querySelectorAll<HTMLElement>('[data-testid="step-card"]')).find((entry) => /^\D+ 2:/.test(entry.getAttribute("aria-label") ?? "")) as HTMLElement;
  expect(card.style.cssText.toLowerCase()).toMatch(new RegExp(`${LINKS_COLOURS.prompt.toLowerCase()}|${rgb(LINKS_COLOURS.prompt).replace(/[()]/g, "\\$&")}`));
  const session = container.querySelector(`[data-session-colour="${LINKS_COLOURS.session}"]`) as HTMLElement;
  expect(session.style.cssText.toLowerCase()).toMatch(new RegExp(`${LINKS_COLOURS.session.toLowerCase()}|${rgb(LINKS_COLOURS.session).replace(/[()]/g, "\\$&")}`));
  expect(container.querySelector('[data-testid="colour-button"]')).toBeNull();
  expect(LINKS_S2).toBeTruthy();
});
