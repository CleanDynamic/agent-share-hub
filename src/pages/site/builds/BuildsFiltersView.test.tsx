// BF-07, CL-08: the Filters window's contents, drawn from the sample through the window the page uses (`BuildsFilters`). The
// claims: the filters are listed by group, a group says how many of its filters hold a value, "About the build" is six filters
// and the rest behind More, and "Find a filter" finds a filter, a value of any list, or what the register says a search means.

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { visionBuildsTableProps } from "@/dev/fixtures/vision/builds-table";

import { BuildsFilters, type BuildsFiltersViewProps } from "./BuildsFiltersView";

beforeEach(() => {
  // Radix's slider measures its thumbs; jsdom has no ResizeObserver.
  globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;
  window.matchMedia = ((query: string) => ({ matches: query.includes("min-width"), media: query, addEventListener: () => undefined, removeEventListener: () => undefined, addListener: () => undefined, removeListener: () => undefined, onchange: null, dispatchEvent: () => false })) as unknown as typeof window.matchMedia;
});

function draw(change: (props: BuildsFiltersViewProps) => BuildsFiltersViewProps = (p) => p, onOpenChange = vi.fn()) {
  const props = change(visionBuildsTableProps().filters);
  const drawn = render(
    <MemoryRouter>
      <BuildsFilters {...props} open onOpenChange={onOpenChange} />
    </MemoryRouter>,
  );
  return { ...drawn, props, onOpenChange };
}

const groups = () => within(screen.getByRole("group", { name: "Filter groups" })).getAllByRole("button");
const shownNames = () => Array.from(screen.getByTestId("builds-filters").querySelectorAll("[data-section-head]")).map((node) => node.textContent?.split("·")[0].trim());

const find = (words: string) => fireEvent.change(screen.getByRole("searchbox", { name: "Find a filter" }), { target: { value: words } });
const boxes = (within_: HTMLElement) => within(within_).getAllByRole("checkbox").map((box) => box.closest("label")?.textContent);

/* ── CL-08 P1 ── */

describe("the window", () => {
  it('heads with "Builds · 120", Filters and "6 on" with Clear all, and foots with the count and Apply', () => {
    const onClear = vi.fn();
    draw((p) => ({ ...p, onClear }));
    const dialog = screen.getByRole("dialog", { name: "Filters" });
    expect(within(dialog).getByText("Builds · 120")).toBeTruthy();
    expect(within(dialog).getByText("6 on")).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("button", { name: "Clear all" }));
    expect(onClear).toHaveBeenCalled();
    expect(within(dialog).getByRole("status").textContent).toBe("18 builds match");
    expect(within(dialog).getByRole("button", { name: "Apply" })).toBeTruthy();
    expect(within(dialog).queryByRole("button", { name: "Cancel" })).toBeNull();
  });

  it("the groups are buttons, About the build first, each with how many of its filters are on; Saved is last", () => {
    draw();
    expect(groups().map((button) => button.textContent)).toEqual(["About the build3", "Rebuilds and likes2", "Structure1", "Saved2"]);
    expect(groups()[0].getAttribute("aria-current")).toBe("true");
    fireEvent.click(groups()[1]);
    expect(shownNames()).toEqual(["Rebuilds", "Likes", "Requests for help"]);
    expect(groups()[1].getAttribute("aria-current")).toBe("true");
  });

  it('"Add a column for each filter" is the body\'s last row', () => {
    draw();
    expect(boxes(screen.getByTestId("builds-filters")).at(-1)).toBe("Add a column for each filter");
  });

  it("the search and the group go back to the start when the window closes", () => {
    const { rerender, props, onOpenChange } = draw();
    find("mod");
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    for (const open of [false, true]) {
      rerender(
        <MemoryRouter>
          <BuildsFilters {...props} open={open} onOpenChange={onOpenChange} />
        </MemoryRouter>,
      );
    }
    expect((screen.getByRole("searchbox", { name: "Find a filter" }) as HTMLInputElement).value).toBe("");
  });
});

/* ── CL-08 P2 ── */

describe("About the build", () => {
  const region = (name: string) => screen.getByRole("region", { name: new RegExp(`^${name}`) });

  it("draws the six filters with their counts, as the picture has them", () => {
    draw();
    expect(shownNames()).toEqual(["Result", "Subject", "Tools", "To rebuild", "Actions without approval", "AI when used"]);
    expect(boxes(region("Result"))).toEqual(["Web app11", "Automation workflow9", "Assistant configuration6", "Document or report5"]);
    expect(boxes(region("Tools"))).toEqual(["Claude Code34", "Cursor21", "Supabase12"]);
    expect(boxes(region("To rebuild"))).toEqual(["No code changes needed41", "No paid service required38", "No setup beyond an account27"]);
    expect(boxes(region("Actions without approval"))).toEqual(["Sends nothing52", "Sends messages6", "Changes files or records14", "Spends money1"]);
    expect(boxes(region("AI when used"))).toEqual(["Needs AI61", "AI optional12", "No AI needed47"]);
    expect(within(region("Subject")).getByRole("heading").textContent).toMatch(/^Subject\s*· 1$/);
  });

  it("Show all lists every result, and Show fewer goes back", () => {
    draw();
    fireEvent.click(screen.getByRole("button", { name: /^Show all \d+: Result$/ }));
    expect(boxes(region("Result")).length).toBeGreaterThan(30);
    fireEvent.click(screen.getByRole("button", { name: "Show fewer: Result" }));
    expect(boxes(region("Result"))).toHaveLength(4);
  });

  it("Search opens a field over the subject headings", () => {
    draw();
    fireEvent.click(screen.getByRole("button", { name: /^Search \d+: Subject$/ }));
    fireEvent.change(screen.getByRole("searchbox", { name: "Search Subject" }), { target: { value: "law" } });
    expect(boxes(region("Subject")).some((label) => /^Law/.test(label ?? ""))).toBe(true);
    fireEvent.change(screen.getByRole("searchbox", { name: "Search Subject" }), { target: { value: "zzzz" } });
    expect(within(region("Subject")).queryAllByRole("checkbox")).toHaveLength(0);
  });

  it("Tools: Any or All selected", () => {
    const onToolsAll = vi.fn();
    draw((p) => ({ ...p, onToolsAll }));
    expect(screen.getByRole("button", { name: "Any selected" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "All selected" }));
    expect(onToolsAll).toHaveBeenCalledWith(true);
  });

  it("More names the other lists, the ML ones under their own words, and a name opens its list in place", () => {
    const onToggleOption = vi.fn();
    draw((p) => ({ ...p, onToggleOption }));
    const more = screen.getByTestId("filters-more");
    expect(within(more).getByText("More · 11")).toBeTruthy();
    expect(within(within(more).getByRole("group", { name: "For ML builds" })).getAllByRole("button").map((button) => button.textContent)).toEqual(["Training", "Weights access"]);
    const inputs = within(more).getByRole("button", { name: "Inputs and outputs" });
    fireEvent.click(inputs);
    expect(inputs.getAttribute("aria-expanded")).toBe("true");
    expect(within(region("Inputs and outputs")).getAllByRole("checkbox")).toHaveLength(3);
    fireEvent.click(within(region("Inputs and outputs")).getAllByRole("checkbox")[0]);
    expect(onToggleOption).toHaveBeenCalledWith("inputs-outputs", "input:text");
    fireEvent.click(inputs);
    expect(screen.queryByRole("region", { name: "Inputs and outputs" })).toBeNull();
  });

  it("a filter with no builds yet says so", () => {
    draw((p) => ({ ...p, sections: p.sections.map((section) => (section.kind === "word" && section.id === "field" ? { ...section, options: [] } : section)) }));
    expect(within(region("Subject")).getByText("No builds have a value yet.")).toBeTruthy();
  });
});

/* ── CL-08 P4 ── */

describe("Find a filter", () => {
  it("a filter's name finds it in any group, and no group is current; clearing goes back", () => {
    draw();
    fireEvent.click(screen.getByRole("button", { name: /^Structure/ }));
    find("rebuilds");
    expect(shownNames()).toContain("Rebuilds");
    expect(groups().some((button) => button.getAttribute("aria-current") === "true")).toBe(false);
    find("");
    expect(screen.getByRole("button", { name: /^Structure/ }).getAttribute("aria-current")).toBe("true");
  });

  it('a search that matches nothing says "No filter has that name."', () => {
    draw();
    find("zzz");
    expect(screen.getByRole("dialog").textContent).toContain("No filter has that name.");
    expect(shownNames()).toEqual([]);
  });

  it("LoRA shows its three choices and sets nothing until one is pressed", () => {
    const onToggleKeys = vi.fn();
    draw((p) => ({ ...p, onToggleKeys }));
    find("LoRA");
    const lora = screen.getByRole("region", { name: "LoRA" });
    expect(within(lora).getAllByRole("checkbox").map((box) => (box as HTMLInputElement).checked)).toEqual([false, false, false]);
    expect(boxes(lora)).toEqual(["Training an adapter2", "Applying an adapter0", "The adapter file0"]);
    expect(onToggleKeys).not.toHaveBeenCalled();
    fireEvent.click(within(lora).getAllByRole("checkbox")[0]);
    expect(onToggleKeys).toHaveBeenCalledWith(["technique:lora-training"]);
  });

  it("a pair is one row that sets both", () => {
    const onToggleKeys = vi.fn();
    draw((p) => ({ ...p, onToggleKeys }));
    find("supabase auth");
    fireEvent.click(screen.getByRole("checkbox", { name: "Supabase · Authentication" }));
    expect(onToggleKeys).toHaveBeenCalledWith(["stack:data-storage.supabase", "tool-role:authentication"]);
  });
});

/* ── BF-09 P2 (A10) ── */

describe("number fields", () => {
  /** the Rebuilds: 0 to 20, chosen 3 to no limit, 164 counted. */
  const reproductions = (onRange = vi.fn(), change: (props: BuildsFiltersViewProps) => BuildsFiltersViewProps = (p) => p) => {
    draw((p) => change({ ...p, onRange }));
    fireEvent.click(screen.getByRole("button", { name: /^Rebuilds and likes/ }));
    return { onRange, region: within(screen.getByRole("region", { name: "Rebuilds" })) };
  };

  it('a range filter has two number fields, "At least" and "At most", showing the range, empty for no limit', () => {
    const { region } = reproductions();
    const least = region.getByRole("spinbutton", { name: "At least" }) as HTMLInputElement;
    const most = region.getByRole("spinbutton", { name: "At most" }) as HTMLInputElement;
    expect(least.value).toBe("3");
    expect(most.value).toBe("");
    expect(most.placeholder).toBe("20+");
    expect(least.placeholder).toBe("0");
  });

  it("typing 3 in At least and pressing Enter calls onChange with [3, max]", () => {
    const { onRange, region } = reproductions(vi.fn(), (p) => ({ ...p, sections: p.sections.map((section) => (section.kind === "range" && section.id === "rebuilds" ? { ...section, value: [0, 20] as const } : section)) }));
    const least = region.getByRole("spinbutton", { name: "At least" });
    fireEvent.focus(least);
    fireEvent.change(least, { target: { value: "3" } });
    fireEvent.keyDown(least, { key: "Enter" });
    expect(onRange).toHaveBeenCalledWith("rebuilds", [3, 20]);
  });

  it("clearing At least and leaving the field calls onChange with [0, <high>]", () => {
    const { onRange, region } = reproductions(vi.fn(), (p) => ({ ...p, sections: p.sections.map((section) => (section.kind === "range" && section.id === "rebuilds" ? { ...section, value: [3, 15] as const } : section)) }));
    const least = region.getByRole("spinbutton", { name: "At least" });
    fireEvent.focus(least);
    fireEvent.change(least, { target: { value: "" } });
    fireEvent.blur(least);
    expect(onRange).toHaveBeenCalledWith("rebuilds", [0, 15]);
  });

  it("a value above the cap is held to the cap; a low above the high is held to the high", () => {
    const { onRange, region } = reproductions(vi.fn(), (p) => ({ ...p, sections: p.sections.map((section) => (section.kind === "range" && section.id === "rebuilds" ? { ...section, value: [3, 15] as const } : section)) }));
    const most = region.getByRole("spinbutton", { name: "At most" });
    fireEvent.focus(most);
    fireEvent.change(most, { target: { value: "99" } });
    fireEvent.keyDown(most, { key: "Enter" });
    expect(onRange).toHaveBeenLastCalledWith("rebuilds", [3, 20]);
    const least = region.getByRole("spinbutton", { name: "At least" });
    fireEvent.focus(least);
    fireEvent.change(least, { target: { value: "30" } });
    fireEvent.keyDown(least, { key: "Enter" });
    expect(onRange).toHaveBeenLastCalledWith("rebuilds", [15, 15]);
  });

  it("with fewer than five builds counted the histogram is not drawn; the slider and fields are", () => {
    const { region } = reproductions(vi.fn(), (p) => ({ ...p, sections: p.sections.map((section) => (section.kind === "range" ? { ...section, counted: 4 } : section)) }));
    const group = region.getByRole("group", { name: /^Rebuilds,/ });
    expect(group.querySelector('[aria-hidden="true"] > span')).toBeNull();
    expect(region.getAllByRole("slider")).toHaveLength(2);
    expect(region.getByRole("spinbutton", { name: "At least" })).toBeTruthy();
    cleanup();
    const drawn = reproductions();
    expect(drawn.region.getByRole("group", { name: /^Rebuilds,/ }).querySelectorAll('[aria-hidden="true"] > span').length).toBeGreaterThan(0);
  });
});

/* ── BF-09 P3 (A8) ── */

describe("saved sets as a group", () => {
  it("signed in: the last group is Saved, showing how many sets the reader has; choosing it shows the saved sets and no filters", () => {
    draw();
    expect(groups().at(-1)?.textContent).toBe("Saved2");
    expect(screen.getByRole("button", { name: /^About the build/ }).getAttribute("aria-current")).toBe("true");
    expect(screen.queryByRole("region", { name: "Saved filter sets" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /^Saved/ }));
    expect(screen.getByRole("region", { name: "Saved filter sets" })).toBeTruthy();
    expect(screen.getByRole("link", { name: /Sales on Claude Code/ })).toBeTruthy();
    expect(shownNames()).toEqual([]);
  });

  it("signed out: there is no Saved group", () => {
    draw((p) => ({ ...p, savedSets: undefined }));
    expect(screen.queryByRole("button", { name: /^Saved/ })).toBeNull();
    expect(groups()[0].textContent).toMatch(/^About the build/);
  });

  it("Saved is not matched by the filter name search", () => {
    draw();
    fireEvent.change(screen.getByRole("searchbox", { name: "Find a filter" }), { target: { value: "saved f" } });
    expect(screen.getByText("No filter has that name.")).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Saved filter sets" })).toBeNull();
  });
});
