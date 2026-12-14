import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { EdgeTab } from "@/lib/build/edgeStack";

import { EdgeTabs } from "./EdgeTabs";

const tabs = (n: number): EdgeTab[] => Array.from({ length: n }, (_, i) => ({ key: `k${i}`, name: `file-${i + 1}.md`, note: `Step ${i + 1}`, colour: "#0F6E56", open: `s${i + 1}` }));

describe("EdgeTabs", () => {
  it("draws up to three side by side, then a second row stacked away from the edge", () => {
    const { container } = render(<EdgeTabs edge="top" tabs={tabs(4)} label="Uses" />);
    const rows = [...container.querySelectorAll("[data-tab-row]")];
    /* On the top edge the further row is drawn first, the row on the border last and in front. */
    expect(rows.map((row) => row.getAttribute("data-tab-row"))).toEqual(["1", "0"]);
    expect(rows[1].querySelectorAll("button")).toHaveLength(3);
    expect(Number((rows[1] as HTMLElement).style.zIndex)).toBeGreaterThan(Number((rows[0] as HTMLElement).style.zIndex));
    expect((rows[1] as HTMLElement).style.marginTop).toBe("-3px");
  });

  it("sits 6px outside the tile and 10px on it", () => {
    const { container } = render(<EdgeTabs edge="bottom" tabs={tabs(1)} />);
    expect((container.querySelector('[data-edge-tabs="bottom"]') as HTMLElement).style.top).toBe("calc(100% - 10px)");
  });

  it("names a tab with its step in the title and label, and opens it on hover and on focus", () => {
    render(<EdgeTabs edge="top" tabs={tabs(1)} />);
    const tab = screen.getByRole("button", { name: "file-1.md, Step 1" });
    expect(tab.getAttribute("title")).toBe("file-1.md, Step 1");
    expect(tab.textContent).toBe("file-1.md");
    fireEvent.mouseEnter(tab);
    expect(tab.getAttribute("data-open")).toBe("true");
    expect(tab.textContent).toBe("file-1.mdStep 1");
    fireEvent.mouseLeave(tab);
    expect(tab.getAttribute("data-open")).toBe("false");
    fireEvent.focus(tab);
    expect(tab.getAttribute("data-open")).toBe("true");
    fireEvent.blur(tab);
    expect(tab.getAttribute("data-open")).toBe("false");
  });

  it("selects the step a tab points to on click", () => {
    const onSelect = vi.fn();
    render(<EdgeTabs edge="bottom" tabs={tabs(2)} onSelect={onSelect} />);
    fireEvent.click(screen.getByRole("button", { name: "file-2.md, Step 2" }));
    expect(onSelect).toHaveBeenCalledWith("s2");
  });

  it("ends the ninth place with +n more past nine", () => {
    render(<EdgeTabs edge="bottom" tabs={tabs(11)} />);
    expect(screen.getAllByRole("button")).toHaveLength(9);
    expect(screen.getByText("+3 more")).toBeTruthy();
  });
});
