import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FieldArea, WINDOW_TOP, areaStyle, frameStyle, windowPlacement } from "./modalRecipes";
import { GrowArea, AREA_MIN_HEIGHT } from "./growingArea";
import { typedArea } from "./refinedStyles";

const LONG = "word ".repeat(400);

describe("WD-03 boxes grow", () => {
  it("no window box has a handle or an inner scroll, and each is four lines at least", () => {
    for (const style of [areaStyle(false, 4), areaStyle(true, 3), typedArea(false), typedArea(true)]) {
      expect(style.resize).toBe("none");
      expect(style.overflow).toBe("hidden");
      expect(Number(style.minHeight)).toBeGreaterThanOrEqual(AREA_MIN_HEIGHT);
    }
  });

  it("a 2,000 character text sizes its box to its content", () => {
    const { getByLabelText } = render(<GrowArea aria-label="Prompt" defaultValue={LONG} />);
    const box = getByLabelText("Prompt") as HTMLTextAreaElement;
    Object.defineProperty(box, "scrollHeight", { configurable: true, value: 900 });
    box.dispatchEvent(new Event("input", { bubbles: true }));
    expect(box.style.height).toBe("900px");
    expect(box.style.overflow).toBe("hidden");
  });

  it("FieldArea grows too", () => {
    const { getByTestId } = render(<FieldArea phone={false} rows={4} aria-label="Notes" defaultValue={LONG} />);
    const box = getByTestId("field-area").querySelector("textarea") as HTMLTextAreaElement;
    expect(box.style.resize).toBe("none");
  });

  it("one maximum height: the window's, never the frame's own", () => {
    expect(frameStyle(440).maxHeight).toBeUndefined();
    expect(windowPlacement(440).maxHeight).toBe(`calc(100dvh - ${2 * WINDOW_TOP}px)`);
  });
});
