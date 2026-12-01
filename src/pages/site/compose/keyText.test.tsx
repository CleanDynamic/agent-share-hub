// CS-01 Part 2: every kind with key text draws it on the notepad layer (`KeyText`), on the List and on the map, and a prompt's
// Response stays outside the layer.

import { cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { Json } from "@/integrations/supabase/types";
import { buildSteps, type Step } from "@/lib/build/graph";
import type { NodeTree } from "@/lib/build/types";

import { StepTile } from "./StepTile";

vi.mock("@/lib/build/media", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/lib/build/media")>()), getMediaById: vi.fn(() => Promise.resolve(null)) }));

afterEach(cleanup);

const node = (id: string, type: string, payload: Record<string, unknown>, position: number): NodeTree =>
  ({ id, build_id: "b", parent_id: null, type, title: null, note: null, payload: payload as Json, position, source_ref: null, event_id: null, is_gap: false, created_at: "2026-10-06T09:00:00Z", children: [] }) as NodeTree;

const SUMMARY = "This session is being continued from a previous conversation that ran out of context. The homepage is built.";

const steps: Step[] = buildSteps([
  node("p1", "prompt", { text: "Build the homepage from this copy.", reply: "Built app/page.tsx." }, 1),
  node("s1", "prompt", { text: SUMMARY }, 2),
  node("sp1", "system_prompt", { step: true, text: "Write in plain British English." }, 3),
  node("a1", "agent_config", { system_prompt: "Check the menu and reply with any item that has no price.", model: "opus-5-5" }, 4),
  node("m1", "manual_step", { text: "Opened the file\nExported the logo", tool: "Figma" }, 5),
  node("c1", "eval_run", { tested: "The homepage loads", passing: "No layout shift", passed: 1, total: 1 }, 6),
]);

/** Each kind and the text its layer holds. */
const KINDS: { id: string; kind: string; words: string }[] = [
  { id: "p1", kind: "prompt", words: "Build the homepage from this copy." },
  { id: "s1", kind: "summary", words: "This session is being continued" },
  { id: "sp1", kind: "system_prompt", words: "Write in plain British English." },
  { id: "a1", kind: "agent", words: "Check the menu and reply with any item that has no price." },
  { id: "m1", kind: "manual", words: "Exported the logo" },
  { id: "c1", kind: "check", words: "No layout shift" },
];

function tile(id: string, variant: "list" | "map") {
  const step = steps.find((one) => one.id === id) as Step;
  render(
    <MemoryRouter>
      <StepTile tile={{ step }} steps={steps} variant={variant} />
    </MemoryRouter>,
  );
  return screen.getByTestId("step-card");
}

describe("the notepad layer on a tile (CS-01)", () => {
  it("the fixture holds one step of each kind", () => {
    expect(steps.map((step) => (step.summary ? "summary" : step.kind))).toEqual(["prompt", "summary", "system_prompt", "agent", "manual", "check"]);
  });

  for (const variant of ["list", "map"] as const) {
    for (const { id, kind, words } of KINDS) {
      it(`${kind} on the ${variant}: its key text sits inside the layer`, () => {
        const card = tile(id, variant);
        const layers = within(card).getAllByTestId("key-text");
        expect(layers).toHaveLength(1);
        expect(layers[0].textContent).toContain(words);
        // jsdom drops a `background` written with var(); the ring is the layer's other paint (the recipe test holds both).
        expect(layers[0].getAttribute("style")).toContain("var(--notepad-edge)");
      });
    }
  }

  it("keeps a prompt's Response outside the layer", () => {
    const card = tile("p1", "list");
    const layer = within(card).getByTestId("key-text");
    expect(card.textContent).toContain("Built app/page.tsx.");
    expect(layer.textContent).not.toContain("Built app/page.tsx.");
  });
});
