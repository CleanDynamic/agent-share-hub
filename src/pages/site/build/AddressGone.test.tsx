import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/components/build/PieceView", () => ({ PieceView: ({ testId }: { testId: string }) => <div data-testid={testId} /> }));

import type { StepCopy } from "@/lib/build/goneStep";
import { AddressGone } from "./AddressGone";

afterEach(() => cleanup());
const copy = { slug: "loaf", title: "Loaf", nodeId: "n1", snapshot: {} } as unknown as StepCopy;

describe("AddressGone (CN-12)", () => {
  it("is the one line when nothing else is known", () => {
    render(<MemoryRouter><AddressGone kind="node" step={{ nearest: null, copies: [] }} /></MemoryRouter>);
    expect(screen.getByRole("status")).toHaveTextContent("That step is no longer in this build");
    expect(screen.queryByTestId("address-gone-ways")).toBeNull();
  });

  it("goes to the nearest step and the builds that still have it, and shows the step on request", () => {
    render(<MemoryRouter><AddressGone kind="node" step={{ nearest: { place: "Step 3", to: "/b2/x#step-n3" }, copies: [copy] }} /></MemoryRouter>);
    expect(screen.getByRole("link", { name: /Step 3/ })).toHaveAttribute("href", "/b2/x#step-n3");
    expect(screen.getByRole("link", { name: "Loaf" }).getAttribute("href")).toContain("/b2/loaf");
    expect(screen.queryByTestId("address-gone-step")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Show the step" }));
    expect(screen.getByTestId("address-gone-step")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Hide the step" })).toHaveAttribute("aria-expanded", "true");
  });
});
