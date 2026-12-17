// CM-08 Part 1: the Compare window: its header, its choices, the Changes well, the facts, and Use this in a draft for the builder only.

import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { CompareWindow } from "./CompareWindow";
import type { CompareView } from "./compareModel";
import { lineChanges } from "./compareModel";

const version = (text: string) => ({ title: "Add the redirect URL", wordsLabel: "Prompt", text, model: null, harness: null, tiles: [] });
const view = (extra: Partial<CompareView> = {}): CompareView => ({
  postId: "ana",
  position: 0,
  eyebrow: "Step 2 · Prompt",
  step: "Step 2",
  title: "Add the redirect URL",
  inReplyTo: "Maya Chen",
  builder: "Maya",
  builderId: "maya-id",
  author: "@testviewer",
  originalAt: "2026-12-16T09:12:00Z",
  suggestedAt: "2026-12-16T11:40:00Z",
  state: "same",
  original: version("After sign-in, send people back to /bookings."),
  suggested: version("After sign-in, send people back to SITE_URL + /bookings."),
  now: null,
  changes: [{ field: "prompt", label: "Prompt", lines: lineChanges("After sign-in, send people back to /bookings.", "After sign-in, send people back to SITE_URL + /bookings.") }],
  fields: ["prompt"],
  buildId: "b-maya",
  slug: "booking-widget",
  ...extra,
});

let landed = "";
function Landed() {
  const location = useLocation();
  landed = `${location.pathname}${location.search}`;
  return null;
}

function mount(props: Partial<Parameters<typeof CompareWindow>[0]> = {}) {
  return render(
    <MemoryRouter initialEntries={["/openbuilds/topics/p1"]}>
      <Routes>
        <Route path="/openbuilds/topics/p1" element={<CompareWindow view={view()} isBuilder={false} used={false} onClose={vi.fn()} {...props} />} />
        <Route path="/compose/:id" element={<Landed />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("CM-08: the Compare window", () => {
  it("has the eyebrow, the title, the place line, and Changes first", () => {
    mount();
    const window = screen.getByTestId("compare-window");
    expect(within(window).getByTestId("modal-eyebrow")).toHaveTextContent("Step 2 · Prompt");
    expect(within(window).getByTestId("modal-title")).toHaveTextContent("Add the redirect URL");
    expect(within(window).getByTestId("modal-place")).toHaveTextContent("Suggested edit in reply to Maya Chen");
    expect(within(window).getAllByRole("radio").map((radio) => radio.textContent)).toEqual(["Changes", "Original", "Suggested"]);
    expect(within(window).getByRole("radio", { name: "Changes" })).toHaveAttribute("aria-checked", "true");
  });

  it("draws the removed line struck through and the added line, then the facts", () => {
    mount();
    expect(screen.getByTestId("compare-removed")).toHaveTextContent("After sign-in, send people back to /bookings.");
    expect(screen.getByTestId("compare-added")).toHaveTextContent("SITE_URL + /bookings.");
    expect(screen.getByTestId("compare-against-original")).toHaveTextContent("Step 2 as Maya posted it");
    expect(screen.getByTestId("compare-against-suggested")).toHaveTextContent("@testviewer's edit");
    expect(screen.getByTestId("compare-against-changed")).toHaveTextContent("The prompt");
    expect(screen.getByTestId("modal-status")).toHaveTextContent("Original unchanged until Maya uses it");
  });

  it("shows each version on its choice", () => {
    mount();
    fireEvent.click(screen.getByRole("radio", { name: "Suggested" }));
    expect(screen.getByTestId("compare-suggested")).toHaveTextContent("SITE_URL + /bookings.");
    fireEvent.click(screen.getByRole("radio", { name: "Original" }));
    expect(screen.getByTestId("compare-original")).toHaveTextContent("back to /bookings.");
  });

  it("offers Use this in a draft to the builder only, as CS-08's Use this on their build", () => {
    mount();
    expect(screen.queryByRole("button", { name: "Use this in a draft" })).toBeNull();
    mount({ isBuilder: true });
    fireEvent.click(screen.getByRole("button", { name: "Use this in a draft" }));
    expect(landed).toBe("/compose/b-maya?use=reply%3Aana%3A0");
  });

  it("offers three choices when the step changed since", () => {
    mount({ view: view({ state: "changed", now: version("After sign-in, go to /home.") }) });
    expect(screen.getAllByRole("radio").map((radio) => radio.textContent)).toEqual(["Changes", "Original as it was", "Suggested", "Original now"]);
    fireEvent.click(screen.getByRole("radio", { name: "Original now" }));
    expect(screen.getByTestId("compare-now")).toHaveTextContent("go to /home.");
  });

  it("says a removed step was removed, and offers nothing to use", () => {
    mount({ view: view({ state: "gone", buildId: null }), isBuilder: true });
    expect(screen.getByTestId("compare-gone")).toHaveTextContent("This step has since been removed");
    expect(screen.queryByRole("button", { name: "Use this in a draft" })).toBeNull();
  });
});
