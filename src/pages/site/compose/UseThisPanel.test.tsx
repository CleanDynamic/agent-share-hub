import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { UseThisShot } from "@/pages/dev/ConnectedUseThis";
import { UseThisPanel } from "./UseThisPanel";

describe("Use this panel", () => {
  it("two versions: the step now and the suggestion, one way to take it", () => {
    render(<UseThisShot versions={2} merge phone={false} />);
    expect(screen.getByTestId("use-this-versions").getAttribute("data-versions")).toBe("2");
    expect(screen.getByLabelText(/Step 4 now/)).toBeTruthy();
    expect(screen.getByLabelText(/@kofi's suggestion/)).toBeTruthy();
    expect(screen.getByTestId("use-use")).toBeTruthy();
    expect(screen.queryByTestId("use-mine")).toBeNull();
  });

  it("three versions: all three, and the three ways to take it", () => {
    render(<UseThisShot versions={3} merge phone={false} />);
    expect(screen.getByTestId("use-this-versions").getAttribute("data-versions")).toBe("3");
    expect(screen.getByLabelText(/when @kofi suggested/)).toBeTruthy();
    expect(screen.getByTestId("use-both").textContent).toBe("Use the suggestion and keep my later edit");
    expect(screen.getByTestId("use-only").textContent).toBe("Use the suggestion only");
    expect(screen.getByTestId("use-mine").textContent).toBe("Keep mine");
  });

  it("the combined choice is not offered when both edits touch the same words", () => {
    render(<UseThisShot versions={3} merge={false} phone={false} />);
    expect(screen.queryByTestId("use-both")).toBeNull();
    expect(screen.getByTestId("use-only")).toBeTruthy();
  });

  it("each button hands back its own choice, and Keep mine writes nothing", () => {
    render(<UseThisShot versions={3} merge phone={false} />);
    fireEvent.click(screen.getByTestId("use-both"));
    expect(screen.getByTestId("use-this-chosen").textContent).toMatch(/^both: .*Tailwind 4\..*logo in the header/);
    fireEvent.click(screen.getByTestId("use-mine"));
    expect(screen.getByTestId("use-this-chosen").textContent).toBe("mine: nothing written");
  });

  it("a step that is gone says so and offers only a way out", () => {
    const close = vi.fn();
    render(<UseThisPanel versions={null} place={null} badge="·" who="kofi" phone={false} onChoose={vi.fn()} onClose={close} />);
    expect(screen.getByTestId("use-this-gone")).toBeTruthy();
    fireEvent.click(screen.getByText("Keep mine"));
    expect(close).toHaveBeenCalled();
  });

  it("CN-02 H22: a rebuild's source changed the step: the same panel, with only its words changed", () => {
    render(<UseThisShot versions={3} merge phone={false} source />);
    expect(screen.getByTestId("use-this-line").textContent).toBe("Corner café changed Step 4 after you rebuilt it.");
    expect(screen.getByLabelText(/when you rebuilt/)).toBeTruthy();
    expect(screen.getByLabelText(/Corner café now/)).toBeTruthy();
    expect(screen.getByLabelText(/Step 4, yours/)).toBeTruthy();
    expect(screen.getByTestId("use-both").textContent).toBe("Take it, keep my edit");
    expect(screen.getByTestId("use-both").getAttribute("data-variant") ?? "primary").toBeTruthy();
    expect(screen.getByTestId("use-only").textContent).toBe("Take it");
    expect(screen.getByTestId("use-mine").textContent).toBe("Keep mine");
    expect(screen.queryByText(/After posting/)).toBeNull();
  });
});
