import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { forgetHidden } from "@/lib/build/optionalSections";

import { OptionalField, OptionalSection, summaryOf } from "./OptionalSection";

beforeEach(() => {
  forgetHidden();
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const rows = () => screen.queryAllByTestId("optional-field");

function section(over: { notesSummary?: string | null; scopeKey?: string } = {}) {
  return render(
    <OptionalSection scopeKey={over.scopeKey}>
      <OptionalField name="Failure notes" description="What went wrong, and what changed before it ran again" summary={over.notesSummary}>
        <textarea aria-label="Failure notes field" />
      </OptionalField>
      <OptionalField name="Reviewer">
        <input aria-label="Reviewer field" />
      </OptionalField>
      {false}
      {null}
    </OptionalSection>,
  );
}

describe("OptionalSection (WD-10)", () => {
  it("shows every field as a closed row, with Hide on each, and one button counting the empty ones", () => {
    section();
    expect(rows()).toHaveLength(2);
    expect(screen.getAllByTestId("hide-section")).toHaveLength(2);
    expect(screen.getByTestId("hide-optional").textContent).toBe("Hide 2 optional");
    expect(screen.getByTestId("optional-count").textContent).toBe("2 optional details");
  });

  it("has no Hide on a field that holds a value, and counts only the empty ones", () => {
    section({ notesSummary: "The total showed 0.00" });
    expect(screen.getByTestId("hide-optional").textContent).toBe("Hide 1 optional");
    const hides = screen.getAllByTestId("hide-section").filter((button) => !(button as HTMLButtonElement).disabled);
    expect(hides.map((button) => button.getAttribute("aria-label"))).toEqual(["Hide Reviewer"]);
    expect(screen.getByTestId("optional-count").textContent).toBe("2 optional details · 1 filled");
  });

  it("puts the filled row above the button and the empty one below it", () => {
    section({ notesSummary: "The total showed 0.00" });
    const order = [...document.querySelectorAll<HTMLElement>('[data-section], [data-testid="hide-button-box"]')].sort((a, b) => Number(a.style.order) - Number(b.style.order)).map((element) => element.dataset.section ?? "button");
    expect(order).toEqual(["Failure notes", "button", "Reviewer"]);
  });

  it("hides a row, lists it by name, and the heading counts what shows", () => {
    section();
    fireEvent.click(screen.getByRole("button", { name: "Hide Reviewer" }));
    expect(screen.getByTestId("hidden-head").textContent).toBe("Hidden · 1");
    expect(screen.getByTestId("optional-count").textContent).toBe("1 optional detail");
    expect(screen.getByTestId("hide-optional").textContent).toBe("Hide 1 optional");
  });

  it("hides every empty row with the button, then the heading and the button go", () => {
    section();
    fireEvent.click(screen.getByTestId("hide-optional"));
    expect(screen.getByTestId("hidden-head").textContent).toBe("Hidden · 2");
    expect(screen.queryByTestId("optional-count")).toBeNull();
  });

  it("brings one back by name and all back with Show all", () => {
    section();
    fireEvent.click(screen.getByTestId("hide-optional"));
    fireEvent.click(screen.getByRole("button", { name: "Bring back Reviewer" }));
    expect(screen.getByTestId("hidden-head").textContent).toBe("Hidden · 1");
    fireEvent.click(screen.getByRole("button", { name: "Show all" }));
    expect(screen.getByTestId("hide-optional").textContent).toBe("Hide 2 optional");
  });

  it("keeps what is hidden for the tile while the app is open", () => {
    const first = section({ scopeKey: "tile-1" });
    fireEvent.click(screen.getByRole("button", { name: "Hide Reviewer" }));
    first.unmount();
    section({ scopeKey: "tile-1" });
    expect(screen.getByTestId("hidden-head").textContent).toBe("Hidden · 1");
  });

  it("opens a row in place to its field", () => {
    section();
    fireEvent.click(within(rows()[0]).getByRole("button", { name: /^Failure notes/ }));
    expect(screen.getByLabelText("Failure notes field")).toBeTruthy();
  });

  it("draws nothing when it has no field", () => {
    render(
      <OptionalSection>
        {false}
        {null}
      </OptionalSection>,
    );
    expect(screen.queryByTestId("hide-optional")).toBeNull();
  });
});

describe("summaryOf", () => {
  it("reads what a field holds as one line; null when it holds nothing", () => {
    expect(summaryOf("  a  ", ["b", " "], null, 3)).toBe("a · b · 3");
    expect(summaryOf("", [], undefined)).toBeNull();
  });
});
