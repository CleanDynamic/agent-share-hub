// SW-05 Part 1 and Part 3: the Setup row under a session's facts line, and Made in this session below its steps, on the List.

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { sandboxListProps } from "@/dev/fixtures/sandbox";
import type { Step } from "@/lib/build/graph";
import type { BuiltPiece, SetupEntry } from "@/lib/build/placement";

import { BuildList, type BuildListProps } from "./BuildList";

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const entry = (id: string, name: string, repo = false): SetupEntry => ({ id, name, kind: repo ? "GitHub repository" : "Instructions", repo });
const agent = (id: string, title: string): Step => ({ id, kind: "agent", number: "", title, defaultTitle: title, text: "Route tickets", words: 2, model: null, sessionId: null, tool: null, runs: null, uses: [], children: [] }) as unknown as Step;

function list(over: (base: BuildListProps, key: string) => Partial<BuildListProps>) {
  const base = sandboxListProps("bakery");
  const key = [...base.dividers.values()][0].key;
  const props: BuildListProps = { ...base, onSelect: vi.fn(), ...over(base, key) };
  render(
    <MemoryRouter>
      <BuildList {...props} />
    </MemoryRouter>,
  );
  return { props, key };
}

describe("the Setup row (SW-05 Part 1)", () => {
  it("is not drawn with no setup", () => {
    list(() => ({}));
    expect(screen.queryByTestId("setup-row")).toBeNull();
  });

  it("names one item, and opens it", () => {
    const onOpenSetupItem = vi.fn();
    const { key } = list((_, key) => ({ setupEntries: { [key]: [entry("s1", "CLAUDE.md")] }, onOpenSetupItem }));
    const row = screen.getByTestId("setup-row");
    expect(row.textContent).toMatch(/Setup\s*CLAUDE\.md/);
    fireEvent.click(within(row).getByRole("button", { name: "CLAUDE.md" }));
    expect(onOpenSetupItem).toHaveBeenCalledWith(key, expect.objectContaining({ id: "s1" }));
    // The head no longer says "Setup 1" on its own: the row says it.
    expect(screen.queryByRole("button", { name: /^Setup of session/ })).toBeNull();
  });

  it("cuts many with and 3 more", () => {
    list((_, key) => ({ setupEntries: { [key]: ["a", "b", "c", "d", "e", "f"].map((name) => entry(name, name)) }, onOpenSetupItem: vi.fn() }));
    const row = screen.getByTestId("setup-row");
    expect(within(row).getAllByTestId("setup-row-item").map((item) => item.textContent)).toEqual(["a", "b", "c"]);
    expect(within(row).getByTestId("setup-row-more").textContent).toBe("and 3 more");
  });
});

describe("Made in this session (SW-05 Part 3)", () => {
  it("draws each built piece below the session's steps, unnumbered, with the step it was made in, which selects that step", () => {
    const { props } = list((base, key) => {
      const maker = base.steps[0];
      const piece: BuiltPiece = { step: agent("b1", "Ticket router"), madeBy: { id: maker.id, number: maker.number }, session: key, version: 1 };
      return { built: { [key]: [piece] } };
    });
    const section = screen.getByTestId("built-in-session");
    expect(within(section).getByTestId("built-label").textContent).toBe("Made in this session");
    const tile = within(section).getByTestId("built-tile");
    expect(tile.getAttribute("aria-label")).toBe(`Agent · v1, made in Step ${props.steps[0].number}: Ticket router`);
    expect(within(tile).queryByTestId("inner-card-number")).toBeNull();
    fireEvent.click(within(tile).getByRole("button", { name: new RegExp(`made in Step ${props.steps[0].number}`) }));
    expect(props.onSelect).toHaveBeenCalledWith(props.steps[0].id);
    fireEvent.click(tile);
    expect(props.onSelect).toHaveBeenCalledWith("b1");
  });

  it("says Made in Session n when no step names it", () => {
    list((_, key) => ({ built: { [key]: [{ step: agent("b2", "Support team"), madeBy: null, session: key }] } }));
    expect(screen.getByTestId("built-tile").getAttribute("aria-label")).toBe("Agent · Made in Session 1: Support team");
  });
});
