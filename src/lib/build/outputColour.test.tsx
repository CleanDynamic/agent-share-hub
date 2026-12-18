// LC-03: one output, one colour, one name. The tag, the chip in prose, the window row and the output item share one colour and one
// name; an attached item carries no colour; a chip and an edge tag are the same size.
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { OutputProse } from "@/components/build/OutputProse";
import { groupedBuild } from "@/dev/fixtures/grouped";
import { sandboxListProps } from "@/dev/fixtures/sandbox";
import { BuildList } from "@/pages/site/compose/BuildList";
import { fileInk } from "@/pages/site/compose/canvasRecipes";

import { everyStep, mentionableOutputs, outputNameOf, outputUseOf, proseRuns, stepEdgesOf } from "./stepEdges";

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const outs = [
  { id: "a", name: "plan.md", order: 0 },
  { id: "b", name: "routing-plan.md", order: 1 },
];

describe("proseRuns", () => {
  it("matches whole file names, longest first", () => {
    const runs = proseRuns("Use routing-plan.md and plan.md.", outs);
    expect(runs.filter((r) => r.output).map((r) => r.output?.id)).toEqual(["b", "a"]);
    expect(runs.map((r) => r.text).join("")).toBe("Use routing-plan.md and plan.md.");
  });
  it("never matches inside a word, a longer name or code", () => {
    expect(proseRuns("myplan.md plan.mdx", outs).some((r) => r.output)).toBe(false);
    expect(proseRuns("```\nplan.md\n``` and `plan.md`", outs).some((r) => r.output)).toBe(false);
  });
});

describe("one output, one colour, one name", () => {
  it("names an output by its step as 'Step n · title'", () => {
    const { steps } = groupedBuild();
    const step = everyStep(steps)[0];
    expect(outputNameOf(step)).toBe(`Step ${step.number} · ${step.title ?? step.defaultTitle}`);
  });

  it("bakery: every step-output tag, window row and use line share the one colour order and name", () => {
    const props = sandboxListProps("bakery");
    const ctx = { steps: props.steps, names: props.names };
    let checked = 0;
    for (const step of everyStep(props.steps)) {
      const edges = stepEdgesOf(step, ctx, props.outputs?.[step.id] ?? []);
      for (const row of edges.outputs.filter((one) => one.usedIn.length > 0)) {
        const use = outputUseOf(step, ctx, props.outputs?.[step.id] ?? [], row.id);
        expect(use?.order, row.id).toBe(row.order);
        expect(use?.name, row.id).toBe(row.name);
        for (const user of everyStep(props.steps).filter((one) => row.usedInIds.includes(one.id))) {
          const taken = stepEdgesOf(user, ctx, props.outputs?.[user.id] ?? []).inputs.find((one) => one.id === row.id);
          expect(taken?.order, `${row.id} in ${user.number}`).toBe(row.order);
          expect(taken?.name, `${row.id} in ${user.number}`).toBe(row.name);
        }
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThan(0);
  });

  it("a chip in prose has the colour of the output and the size of an edge tag", () => {
    render(<OutputProse text="Open plan.md first." outputs={[outs[0]]} />);
    const chip = document.querySelector("[data-output-chip]") as HTMLElement;
    expect(chip.textContent).toBe("plan.md");
    expect(chip.style.color).toBe(fileInkAsStyle(0));
    expect(chip.style.height).toBe("16px");
    expect(chip.style.fontSize).toBe("10px");
  });

  it("an output item is coloured with a 2px left edge only when a later step uses it; an attached item is never coloured", () => {
    const props = sandboxListProps("bakery");
    render(
      <MemoryRouter>
        <BuildList {...props} onSelect={vi.fn()} />
      </MemoryRouter>,
    );
    for (const tile of document.querySelectorAll('[data-testid="output-tile"]')) {
      const ink = tile.getAttribute("data-output-ink");
      if (ink) expect((tile as HTMLElement).style.borderLeft).toContain("2px solid");
      else expect((tile as HTMLElement).style.borderLeft).toBe("");
    }
    for (const tile of document.querySelectorAll('[data-testid="attachment-tile"], [data-testid="sent-with-tile"]')) {
      expect(tile.getAttribute("data-output-ink")).toBeNull();
      expect((tile as HTMLElement).style.borderLeft).toBe("");
    }
    expect(screen).toBeDefined();
  });

  it("mentionable outputs are files only", () => {
    const props = sandboxListProps("bakery");
    const list = mentionableOutputs({ steps: props.steps, names: props.names }, props.outputs ?? {});
    for (const one of list) expect(one.name).not.toMatch(/^Step \d/);
  });
});

// jsdom normalises a colour to rgb() when read back from style, so compare the same way.
function fileInkAsStyle(order: number): string {
  const probe = document.createElement("span");
  probe.style.color = fileInk(order, "dusk");
  return probe.style.color;
}
