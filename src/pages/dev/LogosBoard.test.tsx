// LG-04: /dev/logos lists every tool, model maker and stack value, draws each logo at 16 and 20, and counts the rows with none.
import { cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";

import { ThemeProvider } from "@/contexts/ThemeContext";
import { STACK_VALUES } from "@/lib/classify/taxonomy";
import { LABS } from "@/lib/models/registry";
import { TOOLS } from "@/lib/tools/registry";

import LogosBoard from "./LogosBoard";
import { boardLists, missingHeading } from "./logosBoardRows";

afterEach(cleanup);

const open = (url = "/dev/logos") =>
  render(
    <ThemeProvider>
      <MemoryRouter initialEntries={[url]}>
        <LogosBoard />
      </MemoryRouter>
    </ThemeProvider>,
  );

const lists = boardLists();
const rowsOf = (key: string) => lists.find((list) => list.key === key)!.groups.flatMap((group) => group.rows);

describe("/dev/logos", () => {
  it("has a row for every tool, model maker and stack value", () => {
    expect(rowsOf("tools").map((row) => row.id).sort()).toEqual(TOOLS.map((tool) => tool.id).sort());
    expect(rowsOf("makers").map((row) => row.id)).toEqual([...LABS]);
    expect(rowsOf("stack").map((row) => row.id).sort()).toEqual(STACK_VALUES.filter((value) => value.selectable).map((value) => value.id).sort());
  });

  it.each(lists.map((list) => list.key))("draws each %s row's logo at 16 and 20, and counts the rows with none", (key) => {
    open();
    const list = lists.find((one) => one.key === key)!;
    const section = screen.getByTestId(`logo-list-${key}`);
    const rows = within(section).getAllByTestId("logo-row");
    expect(rows).toHaveLength(rowsOf(key).length);
    for (const row of rows) {
      const logo = row.getAttribute("data-key");
      const marks = row.querySelectorAll("[data-mark]");
      if (logo) {
        expect([...marks].map((mark) => mark.getAttribute("data-mark"))).toEqual([logo, logo]);
        expect(row.textContent).toContain(logo);
      } else {
        expect(marks).toHaveLength(0);
      }
    }
    const missing = rowsOf(key).filter((row) => row.logo === null).length;
    if (missing === 0) {
      expect(screen.queryByTestId(`logo-missing-${key}`)).toBeNull();
    } else {
      const block = screen.getByTestId(`logo-missing-${key}`);
      expect(within(block).getByRole("heading").textContent).toBe(missingHeading(missing, list.noun));
      expect(within(block).getAllByTestId("logo-row")).toHaveLength(missing);
    }
  });
});
