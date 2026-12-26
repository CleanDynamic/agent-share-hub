// RP-07 Part 3: a step read whole: what each tile adds, and the one way a long text is folded.
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";

import { PieceView } from "@/components/build/PieceView";
import { view } from "@/components/build/stepViewer/testing";
import { nestNodes } from "@/lib/build/nodes";
import type { NodeTree } from "@/lib/build/types";
import { readerViewOf } from "@/pages/site/build/readerView";
import { LONG, PRINTED, WROTE, longBuild, longStep } from "../../../../e2e/reposts/longBuild";

import { StepsFullContext } from "./stepFull";
import { LongLines, READING_HEAD, READING_TAIL, StepReadingContext } from "./stepReading";

afterEach(cleanup);
const lines = (count: number) => Array.from({ length: count }, (_, at) => `line ${at + 1}`).join("\n");

describe("a long text", () => {
  it("is whole up to 200 lines", () => {
    render(<LongLines text={lines(200)} label="Output" />);
    expect(screen.queryByTestId("long-lines-folded")).toBeNull();
    expect(screen.getByRole("region", { name: "Output" }).textContent).toContain("line 200");
  });

  it("over that, shows the first 40 and the last 20, says how many are folded, and Show all opens it", () => {
    render(<LongLines text={lines(5000)} label="Output" numbered />);
    expect(screen.getByTestId("long-lines-folded").textContent).toBe("4,940 lines folded here");
    expect(screen.getByTestId("long-lines-head").textContent?.split("\n")).toHaveLength(READING_HEAD);
    const tail = screen.getByTestId("long-lines-tail").textContent?.split("\n");
    expect(tail).toHaveLength(READING_TAIL);
    expect(tail?.[0]).toBe("line 4981");
    expect(screen.getByTestId("long-lines-numbers").textContent).toContain("4981");
    fireEvent.click(screen.getByRole("button", { name: "Show all" }));
    expect(screen.queryByTestId("long-lines-folded")).toBeNull();
    expect(screen.getByTestId("long-lines-head").textContent?.split("\n")).toHaveLength(5000);
    // The button went: the keyboard is on the lines.
    expect(document.activeElement).toBe(screen.getByRole("region", { name: "Output" }));
  });
});

describe("a tile read whole", () => {
  const { build, nodes } = longBuild("someone");
  const long = readerViewOf({ making: build.making as never }, nestNodes(nodes as never) as NodeTree[], new Map())!;
  const draw = (id: string, reading: boolean, from = long) =>
    render(
      <MemoryRouter>
        <StepsFullContext.Provider value={{ isFull: () => true, toggle: () => undefined, all: true }}>
          <StepReadingContext.Provider value={reading}>
            <PieceView piece={{ kind: "step", id }} build={{ id: LONG.id, slug: LONG.slug }} reader={from} noLink />
          </StepReadingContext.Provider>
        </StepsFullContext.Provider>
      </MemoryRouter>,
    );

  it("has what a command printed and every line of a file, folded by the same rule", () => {
    draw(longStep(2), true);
    const printed = screen.getByTestId("command-output-whole");
    expect(printed.dataset.longLines).toBe(String(PRINTED));
    expect(within(printed).getByTestId("long-lines-folded").textContent).toBe("4,940 lines folded here");
    const code = screen.getByTestId("code-whole");
    expect(code.dataset.longLines).toBe(String(WROTE));
    expect(within(code).getByTestId("long-lines-folded").textContent).toBe("200 lines folded here");
  });

  it("has a check's own words and what to do when it fails", () => {
    draw(longStep(3), true);
    expect(screen.getAllByTestId("check-words").map((one) => one.textContent)).toEqual(["Counts the months each meter has a reading for", "Failure notes: Meters 9 and 31 had eleven. Their December came in January's file."]);
  });

  it("is the build page's tile everywhere else", () => {
    draw(longStep(2), false);
    expect(screen.queryByTestId("command-output-whole")).toBeNull();
    expect(screen.queryByTestId("code-whole")).toBeNull();
    cleanup();
    draw(longStep(3), false);
    expect(screen.queryByTestId("check-words")).toBeNull();
  });

  it("never starts a video or a sound", () => {
    for (const { step } of [...long.steps, ...view.steps].slice(0, 12)) {
      const { container, unmount } = draw(step.id, true, view.steps.some((entry) => entry.step.id === step.id) ? view : long);
      expect(container.querySelector("video[autoplay], audio[autoplay]")).toBeNull();
      unmount();
    }
  });
});
