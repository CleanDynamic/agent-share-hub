// WD-10: hiding what a builder won't fill in, in the prompt window. Readers never see it.

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { buildSteps } from "@/lib/build/graph";
import { forgetHidden } from "@/lib/build/optionalSections";
import type { NodeTree } from "@/lib/build/types";

import { FullPromptWindow, type FullPromptWindowProps } from "./FullPromptWindow";

beforeEach(() => {
  forgetHidden();
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: /min-width/.test(query), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const node = (payload: Record<string, unknown>): NodeTree =>
  ({ id: "p1", build_id: "b", parent_id: null, position: 1, type: "prompt", title: "Plan", note: null, payload, source_ref: null, event_id: null, is_gap: false, created_at: "", children: [] }) as NodeTree;

const maker = { mode: "maker", onTitle: vi.fn(), onReply: vi.fn(), onReplyKind: vi.fn(), onExtras: vi.fn(), onText: vi.fn() } as const;

function open(payload: Record<string, unknown>, over: Partial<FullPromptWindowProps> = {}) {
  const props: FullPromptWindowProps = { steps: buildSteps([node({ text: "Plan the router.", ...payload })]), openId: "p1", mode: "reader", onClose: vi.fn(), ...over };
  return render(
    <MemoryRouter>
      <FullPromptWindow {...props} />
    </MemoryRouter>,
  );
}

const hideLabels = () => screen.getAllByTestId("hide-section").filter((button) => !(button as HTMLButtonElement).disabled).map((button) => button.getAttribute("aria-label"));
const box = (id: string) => document.querySelector(`[data-section="${id}"]`) as HTMLElement;
const shown = (id: string) => box(id).style.display !== "none";

describe("the prompt window's Hide (maker)", () => {
  it("offers Hide on the empty optional sections, not on the prompt, and counts them under the prompt", () => {
    open({}, { ...maker });
    expect(hideLabels()).toEqual(expect.arrayContaining(["Hide Response", "Hide More details"]));
    expect(hideLabels()).not.toContain("Hide Prompt");
    expect(screen.getByTestId("hide-optional").textContent).toMatch(/^Hide \d+ optional$/);
  });

  it("a Response that holds words is filled: no Hide on it, and it is not counted", () => {
    open({ reply: "Route on the subject first." }, { ...maker });
    expect(hideLabels()).not.toContain("Hide Response");
  });

  it("hides the Response, lists it, and brings it back by name", () => {
    open({}, { ...maker });
    const before = Number(screen.getByTestId("hide-optional").textContent?.match(/\d+/)?.[0]);
    fireEvent.click(screen.getByRole("button", { name: "Hide Response" }));
    expect(shown("response")).toBe(false);
    expect(screen.getByTestId("hidden-head").textContent).toBe("Hidden · 1");
    expect(screen.getByTestId("hide-optional").textContent).toBe(`Hide ${before - 1} optional`);
    fireEvent.click(screen.getByRole("button", { name: "Bring back Response" }));
    expect(shown("response")).toBe(true);
    expect(screen.getByTestId("hide-optional").textContent).toBe(`Hide ${before} optional`);
  });

  it("hides all of them with the button and shows all again", () => {
    open({}, { ...maker });
    fireEvent.click(screen.getByTestId("hide-optional"));
    expect(shown("response")).toBe(false);
    expect(shown("prompt")).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Show all" }));
    expect(shown("response")).toBe(true);
  });

  it("More details is one section: one Hide, and its rows have none of their own", () => {
    open({}, { ...maker });
    expect(hideLabels()).toContain("Hide More details");
    expect(within(box("details")).getAllByTestId("hide-section")).toHaveLength(1);
  });
});

describe("the prompt window's Hide (reader)", () => {
  it("never shows Hide, the button or the Hidden row", () => {
    open({ reply: "words" });
    expect(screen.queryByTestId("hide-section")).toBeNull();
    expect(screen.queryByTestId("hide-optional")).toBeNull();
    expect(screen.queryByTestId("hidden-row")).toBeNull();
  });
});
