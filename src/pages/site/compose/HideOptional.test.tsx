import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { beforeEach, describe, expect, it } from "vitest";

import { forgetHidden, type OptionalSectionSpec } from "@/lib/build/optionalSections";

import { HideButton, HiddenRow, HideScope, HideSection } from "./HideOptional";

const SECTIONS: OptionalSectionSpec[] = [
  { id: "prompt", name: "Prompt", needed: true },
  { id: "response", name: "Response" },
  { id: "outputs", name: "Outputs" },
  { id: "facts", name: "Facts" },
];

function Window({ enabled = true, startFilled = [] as string[], scopeKey }: { enabled?: boolean; startFilled?: string[]; scopeKey?: string }) {
  const [text, setText] = useState<Record<string, string>>(Object.fromEntries(startFilled.map((id) => [id, "x"])));
  const values = Object.fromEntries(SECTIONS.map((section) => [section.id, Boolean(text[section.id]?.trim())]));
  return (
    <HideScope sections={SECTIONS} values={values} scopeKey={scopeKey} enabled={enabled}>
      <div style={{ display: "flex", flexDirection: "column" }}>
        {SECTIONS.map((section) => (
          <HideSection key={section.id} id={section.id}>
            <label>
              {section.name}
              <input aria-label={`${section.name} field`} value={text[section.id] ?? ""} onChange={(event) => setText({ ...text, [section.id]: event.target.value })} />
            </label>
          </HideSection>
        ))}
        <HideButton />
        <HiddenRow />
      </div>
    </HideScope>
  );
}

const order = () => [...document.querySelectorAll<HTMLElement>('[data-testid="hide-section-box"], [data-testid="hide-button-box"]')].sort((a, b) => Number(a.style.order) - Number(b.style.order)).map((element) => element.dataset.section ?? "button");
const shown = (element: HTMLElement) => element.style.display !== "none";

describe("Hide optional: the button and the count", () => {
  beforeEach(() => forgetHidden());
  it("says how many optional sections are empty", () => {
    render(<Window />);
    expect(screen.getByTestId("hide-optional").textContent).toBe("Hide 3 optional");
  });
  it("counts what is left once one is filled", () => {
    render(<Window startFilled={["response"]} />);
    expect(screen.getByTestId("hide-optional").textContent).toBe("Hide 2 optional");
  });
  it("sits under the needed and filled sections, the empty ones below it", () => {
    render(<Window startFilled={["facts"]} />);
    expect(order().slice(0, 4)).toEqual(["prompt", "facts", "button", "response"]);
  });
  it("has no Hide on the needed section, and none on a filled one", () => {
    render(<Window startFilled={["facts"]} />);
    const hides = screen.getAllByTestId("hide-section").filter((button) => !(button as HTMLButtonElement).disabled);
    expect(hides.map((button) => button.getAttribute("aria-label"))).toEqual(["Hide Response", "Hide Outputs"]);
  });
});

describe("Hide optional: hiding and bringing back", () => {
  beforeEach(() => forgetHidden());
  it("hides one section, lists it by name and counts down", () => {
    render(<Window />);
    fireEvent.click(screen.getByRole("button", { name: "Hide Response" }));
    expect(shown(document.querySelector('[data-section="response"]') as HTMLElement)).toBe(false);
    expect(screen.getByTestId("hide-optional").textContent).toBe("Hide 2 optional");
    expect(screen.getByTestId("hidden-head").textContent).toBe("Hidden · 1");
    expect(screen.getByRole("button", { name: "Bring back Response" })).toBeTruthy();
  });
  it("hides every empty optional section with the button, and the button closes up", () => {
    render(<Window />);
    fireEvent.click(screen.getByTestId("hide-optional"));
    expect(screen.getByTestId("hidden-head").textContent).toBe("Hidden · 3");
    expect(shown(screen.getByTestId("hide-button-box"))).toBe(false);
  });
  it("brings one back by its name, and the button opens again as Hide 1 optional", () => {
    render(<Window />);
    fireEvent.click(screen.getByTestId("hide-optional"));
    fireEvent.click(screen.getByRole("button", { name: "Bring back Outputs" }));
    expect(shown(document.querySelector('[data-section="outputs"]') as HTMLElement)).toBe(true);
    expect(screen.getByTestId("hide-optional").textContent).toBe("Hide 1 optional");
    expect(screen.getByTestId("hidden-head").textContent).toBe("Hidden · 2");
  });
  it("brings every one back with Show all", () => {
    render(<Window />);
    fireEvent.click(screen.getByTestId("hide-optional"));
    fireEvent.click(screen.getByRole("button", { name: "Show all" }));
    expect(screen.getByTestId("hide-optional").textContent).toBe("Hide 3 optional");
    for (const id of ["response", "outputs", "facts"]) expect(shown(document.querySelector(`[data-section="${id}"]`) as HTMLElement)).toBe(true);
  });
  it("moves focus to the next section's control after Hide, and says so", async () => {
    render(<Window />);
    fireEvent.click(screen.getByRole("button", { name: "Hide Response" }));
    expect(document.activeElement).toBe(screen.getByLabelText("Outputs field"));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 80));
    });
    expect(screen.getByRole("status").textContent).toBe("Response hidden · 2 optional left to hide");
  });
  it("moves focus to the section's control when it is brought back", () => {
    render(<Window />);
    fireEvent.click(screen.getByTestId("hide-optional"));
    fireEvent.click(screen.getByRole("button", { name: "Bring back Facts" }));
    expect(document.activeElement).toBe(screen.getByLabelText("Facts field"));
  });
  it("keeps what is hidden for the tile while the app is open, not for another tile", () => {
    const first = render(<Window scopeKey="tile-1" />);
    fireEvent.click(screen.getByRole("button", { name: "Hide Response" }));
    first.unmount();
    const again = render(<Window scopeKey="tile-1" />);
    expect(screen.getByTestId("hidden-head").textContent).toBe("Hidden · 1");
    again.unmount();
    render(<Window scopeKey="tile-2" />);
    expect(shown(screen.getByTestId("hidden-row"))).toBe(false);
  });
});

describe("Hide optional: a filled section", () => {
  beforeEach(() => forgetHidden());
  it("loses its Hide when it gets a value, and is not counted", () => {
    render(<Window />);
    fireEvent.change(screen.getByLabelText("Response field"), { target: { value: "words" } });
    expect(screen.getByTestId("hide-optional").textContent).toBe("Hide 2 optional");
    const hide = document.querySelector('[data-section="response"] [data-testid="hide-section"]') as HTMLButtonElement;
    expect(hide.disabled).toBe(true);
  });
  it("moves above the button when focus leaves it, not while the builder types", () => {
    render(<Window />);
    const field = screen.getByLabelText("Response field");
    field.focus();
    fireEvent.change(field, { target: { value: "words" } });
    expect(order().indexOf("response")).toBeGreaterThan(order().indexOf("button"));
    act(() => field.blur());
    expect(order().indexOf("response")).toBeLessThan(order().indexOf("button"));
  });
  it("moves back below when it is emptied and focus leaves", () => {
    render(<Window startFilled={["response"]} />);
    const field = screen.getByLabelText("Response field");
    field.focus();
    fireEvent.change(field, { target: { value: "" } });
    act(() => field.blur());
    expect(order().indexOf("response")).toBeGreaterThan(order().indexOf("button"));
  });
});

describe("Hide optional: readers", () => {
  it("never see Hide, the button or the Hidden row", () => {
    render(<Window enabled={false} />);
    expect(screen.queryByTestId("hide-section")).toBeNull();
    expect(screen.queryByTestId("hide-optional")).toBeNull();
    expect(screen.queryByTestId("hidden-row")).toBeNull();
    expect(within(document.body).getByLabelText("Response field")).toBeTruthy();
  });
});

describe("Hide optional: reduced motion", () => {
  it("draws no animation: hiding closes at once", () => {
    // jsdom has no Element.animate, which is what motionOn() reads, so nothing here can animate.
    expect(typeof Element.prototype.animate).not.toBe("function");
    render(<Window />);
    fireEvent.click(screen.getByRole("button", { name: "Hide Response" }));
    expect((document.querySelector('[data-section="response"]') as HTMLElement).style.display).toBe("none");
  });
});
