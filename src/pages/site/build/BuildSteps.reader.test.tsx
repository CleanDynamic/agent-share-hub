// CS-02 — the build page draws the composer's List, read only: no maker controls, a menu that holds Copy, selection and the
// step's window as in the composer, and what opens the window at each width (README Decision 7).

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { buildFixture } from "@/dev/fixtures/build";
import { buildStepsFixture } from "@/dev/fixtures/buildSteps";
import { CONNECTED_NAMES, connectedBuild } from "@/dev/fixtures/connected";
import { PartRegistryProvider } from "@/components/build/partNav";

import { BuildList, type BuildListProps } from "../compose/BuildList";
import { dividers } from "../compose/buildListModel";
import { GroupLabelsProvider } from "../compose/groupLabels";
import { listPartsOf } from "../compose/partsModel";
import { stepTabs } from "./buildModel";
import { BuildView, type BuildViewProps } from "./BuildView";
import { READER_DETAILS_COPY } from "./ReaderDetails";
import { openSessions } from "@/test/openSessions";

const none = () => undefined;
const no = async () => false;

/** A viewport `width` wide, as `matchMedia` answers the page's min-width and max-width queries. */
function width(px: number) {
  window.matchMedia = ((query: string) => {
    const min = /min-width:\s*(\d+)px/.exec(query);
    const max = /max-width:\s*(\d+)px/.exec(query);
    const matches = min ? px >= Number(min[1]) : max ? px <= Number(max[1]) : false;
    return { matches, media: query, addEventListener: none, removeEventListener: none };
  }) as unknown as typeof window.matchMedia;
}

beforeEach(() => {
  Element.prototype.scrollIntoView = none;
});
afterEach(() => {
  cleanup();
  delete (window as { matchMedia?: unknown }).matchMedia;
});

describe("BuildList, read only (CS-02 Part 1)", () => {
  function mountList(over: Partial<BuildListProps> = {}) {
    width(1440);
    const { steps, groups, making } = connectedBuild();
    const parts = listPartsOf(making, groups, "dusk");
    const props = {
      phone: false,
      reader: true,
      steps,
      groups,
      dividers: dividers(steps, groups, {}, {}, "reader"),
      names: CONNECTED_NAMES,
      suggestions: [{ stepId: "b4", kind: "output", node_id: "b2", label: "Step 2" }],
      intoResult: new Set<string>(),
      results: [],
      selectedId: null,
      parts: parts ? { parts: parts.list, withAbove: parts.withAbove } : undefined,
      onSelect: vi.fn(),
      onRename: none,
      onMove: none,
      onRemove: none,
      onAccept: none,
      onDismiss: none,
      onAddPrompt: no,
      onAddAgentPrompt: no,
      onAddAgentTo: none,
      ...over,
    } as unknown as BuildListProps;
    render(
      <MemoryRouter>
        <PartRegistryProvider registry={new Map()}>
          <GroupLabelsProvider making={making}>
            <BuildList {...props} />
          </GroupLabelsProvider>
        </PartRegistryProvider>
      </MemoryRouter>,
    );
    return props;
  }

  it("draws no drag handle, rename, colour button, Add row, prompt box or suggestion to accept", () => {
    mountList();
    expect(screen.queryByTestId("drag-handle")).toBeNull();
    expect(screen.queryByTestId("workstream-drag-handle")).toBeNull();
    expect(screen.queryByTestId("session-drag-handle")).toBeNull();
    expect(screen.queryAllByRole("textbox")).toHaveLength(0);
    expect(screen.queryByTestId("colour-button")).toBeNull();
    expect(screen.queryByRole("button", { name: /^(Add|Accept|Dismiss|Move)/ })).toBeNull();
    expect(screen.queryByText(/Add a prompt to this session/)).toBeNull();
    expect(screen.queryByRole("button", { name: /^Part .* options$/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Session .* options$/ })).toBeNull();
  });

  it("keeps the part heads and session heads, with their fold, count and date", () => {
    mountList();
    expect(screen.getAllByTestId("workstream-head").length).toBeGreaterThanOrEqual(2);
    const heads = screen.getAllByTestId("session-head");
    expect(heads.length).toBeGreaterThanOrEqual(2);
    expect(within(heads[0]).getByTestId("session-date")).toBeTruthy();
    expect(within(heads[0]).getByRole("button", { name: /^Collapse Session/ })).toBeTruthy();
  });

  it("keeps the tile's ··· with Copy and nothing a maker uses", async () => {
    const onCopyStep = vi.fn();
    mountList({ onCopyStep });
    fireEvent.keyDown(screen.getAllByRole("button", { name: /Step \d+ options/ })[0], { key: "Enter" });
    const items = await screen.findAllByRole("menuitem");
    expect(items.map((item) => item.textContent)).toEqual(["Copy"]);
    fireEvent.click(items[0]);
    expect(onCopyStep).toHaveBeenCalledTimes(1);
  });

  it("selects on a click (the accent ring) and opens the step's window on Enter and on a double click", () => {
    const onSelect = vi.fn();
    const onOpenPrompt = vi.fn();
    const onEditTile = vi.fn();
    mountList({ onSelect, onOpenPrompt, onEditTile, selectedId: "b4" });
    const prompt = document.querySelector('[data-node-id="b4"]') as HTMLElement;
    expect(prompt.getAttribute("data-selected")).toBe("true");
    fireEvent.click(prompt);
    expect(onSelect).toHaveBeenCalledWith("b4");
    expect(onOpenPrompt).not.toHaveBeenCalled();
    fireEvent.keyDown(prompt, { key: "Enter" });
    fireEvent.doubleClick(prompt);
    expect(onOpenPrompt).toHaveBeenCalledTimes(2);
    // Any other kind opens through onEditTile, on Enter and on a double click.
    const code = document.querySelector('[data-node-id="b7"]') as HTMLElement;
    fireEvent.keyDown(code, { key: "Enter" });
    fireEvent.doubleClick(code);
    expect(onEditTile).toHaveBeenCalledTimes(2);
  });

  it("opens the window on a click when there is no Details beside it (openOnClick)", () => {
    const onEditTile = vi.fn();
    mountList({ openOnClick: true, onEditTile });
    fireEvent.click(document.querySelector('[data-node-id="b4"]') as HTMLElement);
    expect(onEditTile).toHaveBeenCalledWith("b4");
  });

  it("draws a build's titled box rows, and a press asks for that box", () => {
    const onOpenBox = vi.fn();
    mountList({ onOpenBox });
    const rows = within(document.querySelector('[data-node-id="b4"]') as HTMLElement).getAllByTestId("tile-box-row");
    // LC-04: b4 draws its Response line, so its Response box ("What it built") is not a row as well.
    expect(rows.map((row) => row.getAttribute("data-field"))).toEqual(["Model settings"]);
    fireEvent.click(rows[0]);
    expect(onOpenBox).toHaveBeenCalledWith("b4", "Model settings");
  });
});

describe("the build page at each width (CS-02 Part 5)", () => {
  function props(viewport: "desktop" | "mobile" = "desktop"): BuildViewProps {
    const { title, outcome, ...steps } = buildStepsFixture("list");
    const base = buildFixture(viewport);
    return { ...base, hero: { ...base.hero, title, outcome }, viewer: { ...base.viewer, tabs: stepTabs(false), tab: "anatomy" }, steps };
  }
  const mount = (viewport: "desktop" | "mobile" = "desktop") => {
    render(
      <MemoryRouter initialEntries={["/b2/bakery-homepage"]}>
        <BuildView {...props(viewport)} />
      </MemoryRouter>,
    );
    openSessions();
  };
  const first = () => screen.getAllByTestId("step-card")[0];

  for (const px of [1440, 1280, 1180, 1024]) {
    it(`${px}: the List and Details side by side; a click selects and Details follows, Enter and Open Step 1 open the window`, () => {
      width(px);
      mount();
      expect(screen.getByTestId("reader-details").hasAttribute("data-empty")).toBe(true);
      fireEvent.click(first());
      expect(screen.queryByTestId("full-prompt-window")).toBeNull();
      expect(first().getAttribute("data-selected")).toBe("true");
      const details = screen.getByTestId("reader-details");
      expect(details.getAttribute("data-step")).toBeTruthy();
      fireEvent.click(within(details).getByRole("button", { name: READER_DETAILS_COPY.open("1") }));
      expect(screen.getByTestId("full-prompt-window")).toBeTruthy();
    });
  }

  it("1180: Enter on the selected step opens the window", () => {
    width(1180);
    mount();
    fireEvent.keyDown(first(), { key: "Enter" });
    expect(screen.getByTestId("full-prompt-window")).toBeTruthy();
  });

  for (const px of [1023, 900, 768]) {
    it(`${px}: one column, Details is not drawn, and a click opens the window straight away`, () => {
      width(px);
      mount();
      expect(screen.queryByTestId("reader-details")).toBeNull();
      fireEvent.click(first());
      expect(screen.getByTestId("full-prompt-window")).toBeTruthy();
    });
  }

  it("767: the phone view: no Details, and a tap opens the step's window", () => {
    width(390);
    mount("mobile");
    expect(screen.queryByTestId("reader-details")).toBeNull();
    fireEvent.click(first());
    expect(screen.getByTestId("full-prompt-window")).toBeTruthy();
  });
});

describe("a titled box row opens the notepad (CS-02 Part 3)", () => {
  it("shows the field's name, the box's title, the text and the count, with Copy and no Done", async () => {
    width(1440);
    const { title, outcome, ...steps } = buildStepsFixture("list");
    void title;
    void outcome;
    const view = {
      ...steps,
      steps: steps.steps.map((entry, at) => (at === 0 ? { ...entry, step: { ...entry.step, settings: { model: "", effort: "default" as const, instructions: "Built the page." }, boxTitles: [{ field: "Model settings", title: "What it built" }] } } : entry)),
    };
    const { StepsList } = await import("./BuildSteps");
    render(
      <MemoryRouter>
        <StepsList view={view} phone={false} announce={none} />
      </MemoryRouter>,
    );
    openSessions();
    fireEvent.click(screen.getByTestId("tile-box-row"));
    const dialog = screen.getByRole("dialog");
    expect((within(dialog).getByTestId("notepad-title") as HTMLInputElement).value).toBe("What it built");
    expect(dialog.textContent).toContain("Model settings");
    expect(dialog.textContent).toContain("Built the page.");
    expect(dialog.textContent).toContain("15 characters");
    expect(within(dialog).getByRole("button", { name: "Copy" })).toBeTruthy();
    expect(within(dialog).queryByRole("button", { name: "Done" })).toBeNull();
  });
});
