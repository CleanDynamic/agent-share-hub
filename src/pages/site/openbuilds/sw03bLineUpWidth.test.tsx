// SW-03b P3: Line up steps never widens the page.
//
// The claim: the table's scroller is the containing block of the cells' visually hidden words (absolute), so they scroll with the
// table inside it. Unpositioned, they took a containing block outside the scroller, escaped its clip and widened the page to the
// table's full width (1458 at 1440). The page's width at every size is checked by the dev page's shots script.

import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { lineUpOfFixture } from "@/pages/dev/ConnectedGrouped";

import { LineUpTable } from "./LineUpSteps";

describe("SW-03b P3: Line up steps keeps inside its own scroller", () => {
  it("the scroller is positioned, and every absolute word in the table is inside it", () => {
    render(
      <MemoryRouter>
        <LineUpTable lineUp={lineUpOfFixture()} />
      </MemoryRouter>,
    );
    const scroller = screen.getByTestId("line-up-scroll");
    expect(scroller.style.overflowX).toBe("auto");
    expect(scroller.style.position).toBe("relative");
    const absolute = [...document.querySelectorAll<HTMLElement>("section *")].filter((el) => el.style.position === "absolute");
    expect(absolute.length).toBeGreaterThan(0);
    for (const el of absolute) expect(scroller.contains(el)).toBe(true);
  });
});
