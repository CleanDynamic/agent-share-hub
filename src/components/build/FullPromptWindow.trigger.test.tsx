// SW-05a Part 5: the Prompt window's folded line "Started by an event" writes `payload.trigger.event`.

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { buildSteps } from "@/lib/build/graph";
import { STEP_KIND_COPY, instructionWord } from "@/lib/build/stepKind";
import { cleanExtras } from "@/lib/build/tileExtras";
import type { NodeTree } from "@/lib/build/types";

import { fieldNamed, openRow } from "@/pages/site/compose/optionalKit";

import { FullPromptWindow, type FullPromptWindowProps } from "./FullPromptWindow";

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: /min-width/.test(query), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const node = (payload: Record<string, unknown>): NodeTree =>
  ({ id: "p1", build_id: "b", parent_id: null, position: 1, type: "prompt", title: null, note: null, payload, source_ref: null, event_id: null, is_gap: false, created_at: "", children: [] }) as NodeTree;

function open(payload: Record<string, unknown>) {
  const props: FullPromptWindowProps = { steps: buildSteps([node(payload)]), openId: "p1", mode: "maker", onTitle: vi.fn(), onExtras: vi.fn(), onText: vi.fn(), onClose: vi.fn() };
  render(
    <MemoryRouter>
      <FullPromptWindow {...props} />
    </MemoryRouter>,
  );
  return props;
}

/** What a save would store: the patch through the prompt's cleaners, onto the payload, as `setExtras` does. */
const stored = (payload: Record<string, unknown>, patch: Record<string, unknown>) => {
  const next = { ...payload };
  for (const [key, value] of Object.entries(cleanExtras("prompt", patch))) {
    if (value === null) delete next[key];
    else next[key] = value;
  }
  return next;
};

describe("writing a trigger (SW-05a Part 5)", () => {
  it("setting the event makes the step a Trigger titled by the event, with the prompt text optional", () => {
    const props = open({ text: "" });
    openRow(STEP_KIND_COPY.startedBy);
    expect(fieldNamed(STEP_KIND_COPY.startedBy)).toBeTruthy();
    const field = screen.getByRole("textbox", { name: STEP_KIND_COPY.whatStarted });
    fireEvent.change(field, { target: { value: "  New ticket in Zendesk " } });
    fireEvent.blur(field);
    expect(props.onExtras).toHaveBeenCalledWith("p1", { trigger: { event: "New ticket in Zendesk" } });
    const payload = stored({ text: "" }, { trigger: { event: "New ticket in Zendesk" } });
    expect(payload.trigger).toEqual({ event: "New ticket in Zendesk" });
    const [step] = buildSteps([node(payload)]);
    expect(instructionWord(step)).toBe("Trigger");
    expect(step.defaultTitle).toBe("New ticket in Zendesk");
  });

  it("clearing the field removes payload.trigger, and the step reads Prompt again", () => {
    const props = open({ text: "Route it", trigger: { event: "New ticket" } });
    openRow(STEP_KIND_COPY.startedBy);
    const field = screen.getByRole("textbox", { name: STEP_KIND_COPY.whatStarted }) as HTMLInputElement;
    expect(field.value).toBe("New ticket");
    fireEvent.change(field, { target: { value: "" } });
    fireEvent.blur(field);
    expect(props.onExtras).toHaveBeenCalledWith("p1", { trigger: null });
    const payload = stored({ text: "Route it", trigger: { event: "New ticket" } }, { trigger: null });
    expect("trigger" in payload).toBe(false);
    expect(instructionWord(buildSteps([node(payload)])[0])).toBe("Prompt");
  });

  it("an import with no trigger is unchanged, and an unchanged field saves nothing", () => {
    const [step] = buildSteps([node({ text: "Write a welcome email." })]);
    expect(step.trigger).toBeUndefined();
    expect(instructionWord(step)).toBe("Prompt");
    const props = open({ text: "Write a welcome email." });
    openRow(STEP_KIND_COPY.startedBy);
    fireEvent.blur(screen.getByRole("textbox", { name: STEP_KIND_COPY.whatStarted }));
    expect(props.onExtras).not.toHaveBeenCalled();
  });
});
