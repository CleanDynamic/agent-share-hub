// CL-07: a reader's window: the same answers, read only, with no line that a correction disagrees with the steps.

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { emptyClassification } from "@/lib/classify/facets";
import type { Classification } from "@/lib/classify/types";

import ClassificationWindow, { type ClassificationWindowProps } from "./ClassificationWindow";

beforeEach(() => vi.stubGlobal("matchMedia", (query: string) => ({ matches: /min-width/.test(query), media: query, addEventListener: () => undefined, removeEventListener: () => undefined })));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const sample = (): Classification => {
  const c = emptyClassification();
  c.declared.field = [{ id: "sales" }];
  c.declared.setting = [{ id: "education.lecturer" }];
  c.derived.technique = { values: ["tool-use", "rag"], from: ["s1", "s2"] };
  c.derived.autonomy = { values: ["fully-autonomous"], from: ["s1"], actions: [{ group: "sends-messages", approval: "without", from: ["s1"] }] } as unknown as NonNullable<Classification["derived"]["autonomy"]>;
  c.disputes.autonomy = { values: ["ai-suggests-and-you-approve"], reason: "I approve each", at: "2026-12-01T00:00:00Z" };
  return c;
};

const Where = () => {
  const { pathname, hash } = useLocation();
  return <output data-testid="where">{`${pathname}${hash}`}</output>;
};

function mount(over: Partial<ClassificationWindowProps> = {}) {
  const onOpenChange = vi.fn();
  render(
    <MemoryRouter initialEntries={["/builds"]}>
      <ClassificationWindow open onOpenChange={onOpenChange} build={{ title: "Account research brief", slug: "brief", handle: "mira", sessions: 6, steps: 26, classification: sample() }} {...over} />
      <Where />
    </MemoryRouter>,
  );
  return onOpenChange;
}

describe("CL-07 · the reader's window", () => {
  it("names the build, where it is from and who labelled it", () => {
    mount();
    expect(screen.getByTestId("modal-eyebrow").textContent).toBe("Classification · Build");
    expect(screen.getByRole("dialog", { name: "Account research brief" })).toBeTruthy();
    expect(screen.getByTestId("modal-place").textContent).toBe("@mira · 6 sessions · 26 steps");
    expect(screen.getByTestId("classification-labelled-by").textContent).toBe("Labelled by @mira");
  });

  it("never says that a correction disagrees with the steps, and never asks to choose again", () => {
    mount();
    const window = screen.getByTestId("classification-window");
    expect(screen.getByTestId("row-autonomy-mark").textContent).toBe("Corrected");
    expect(window.textContent).not.toMatch(/The steps show/);
    expect(window.textContent).not.toMatch(/Choose again/);
    expect(within(window).queryByRole("button", { name: "Correct this" })).toBeNull();
    expect(screen.getByTestId("row-use-context-value").textContent).not.toBe("");
  });

  it("says Not recorded for a row with no answer", () => {
    mount();
    expect(screen.getByTestId("row-code-changes-value").textContent).toBe("Not recorded");
  });

  it("opens a row's steps when the page knows them, and only then", () => {
    mount();
    expect(within(screen.getByTestId("row-technique")).queryByRole("button")).toBeNull();
    cleanup();
    mount({ stepOf: (id) => (id === "s1" ? { label: "Step 7 · Search the web", to: "/b2/brief#node-s1" } : null) });
    fireEvent.click(within(screen.getByTestId("row-technique")).getByRole("button"));
    expect(screen.getByRole("link", { name: "Step 7 · Search the web" }).getAttribute("href")).toBe("/b2/brief#node-s1");
  });

  it("goes to the build's comments for Suggest an edit", () => {
    const onOpenChange = mount();
    fireEvent.click(screen.getByRole("button", { name: "Suggest an edit" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(screen.getByTestId("where").textContent).toBe("/b2/brief#comments");
  });

  it("moves to the builds either side when it was opened from a list", () => {
    const next = vi.fn();
    mount({ nav: { previous: null, next: { label: "Inbox triage", go: next } } });
    fireEvent.click(within(screen.getByTestId("classification-window")).getByRole("button", { name: /Inbox triage/ }));
    expect(next).toHaveBeenCalledTimes(1);
  });
});
