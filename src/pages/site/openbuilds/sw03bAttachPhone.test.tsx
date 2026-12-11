// SW-03b P1: the attach picker on a phone is the site's phone menu; at 768 and up it is a popover kept inside the window.
//
// The claims: under 768 the list renders in the bottom sheet, each step and then its tiles indented, and the sheet's body is its one
// scroller; Escape closes it and focus goes back to "Attach work"; at 1280 there is no sheet, and the popover keeps 16 inside the
// window.

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

const popoverProps: Record<string, unknown>[] = [];
vi.mock("@/components/ui/popover", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/components/ui/popover")>();
  const { forwardRef, createElement } = await import("react");
  const Content = forwardRef<HTMLDivElement, Record<string, unknown>>((props, ref) => {
    popoverProps.push(props);
    return createElement(original.PopoverContent as never, { ...props, ref });
  });
  return { ...original, PopoverContent: Content };
});

import type { LabelledWork } from "@/lib/openbuilds";

import { attachableKey } from "@/lib/openbuilds";
import { ATTACH_COLLISION_PADDING, AttachPicker } from "./AttachPicker";

let width = 1280;
beforeEach(() => {
  popoverProps.length = 0;
  vi.stubGlobal("matchMedia", (query: string) => {
    const min = /min-width:\s*(\d+)px/.exec(query);
    const max = /max-width:\s*(\d+)px/.exec(query);
    const matches = (!min || width >= Number(min[1])) && (!max || width <= Number(max[1]));
    return { matches, media: query, onchange: null, addListener: () => undefined, removeListener: () => undefined, addEventListener: () => undefined, removeEventListener: () => undefined, dispatchEvent: () => false };
  });
});
afterEach(() => vi.unstubAllGlobals());

const entry = (nodeId: string, number: string, label: string, partOf: string | null): LabelledWork =>
  ({ size: "step", origin: "draft", buildId: "b1", buildTitle: "Ticket router", nodeId, partKey: null, sessionKey: null, title: "", makerId: "me", handle: null, label, context: partOf ? `Part of Step ${partOf}` : "Ticket router", number, partOf }) as LabelledWork;
const ROWS = [entry("g1", "1", "Step 1 · Prompt · Plan the ticket router", null), entry("g2", "1.2", "Step 1.2 · Dataset · tickets.csv", "1"), entry("g8", "2", "Step 2 · Prompt · Fix the router", null), entry("g9", "2.2", "Step 2.2 · Code · Traceback", "2")];

function show(at: number) {
  width = at;
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity, refetchOnMount: false } } });
  client.setQueryData(attachableKey("me", "step", ""), ROWS);
  return render(
    <QueryClientProvider client={client}>
      <AttachPicker userId="me" onPick={() => undefined} size="step" />
    </QueryClientProvider>,
  );
}

const open = async () => {
  const button = screen.getByRole("button", { name: "Attach work" });
  await act(async () => fireEvent.click(button));
  return button;
};

describe("SW-03b P1: the attach picker on a phone", () => {
  it("under 768 the list is in the phone menu, each step then its tiles indented, with the sheet as its one scroller", async () => {
    show(390);
    await open();
    const sheet = await screen.findByTestId("bottom-sheet");
    const rows = within(sheet).getAllByTestId("attach-row");
    expect(rows.map((row) => row.getAttribute("data-part-of"))).toEqual([null, "1", null, "2"]);
    expect(rows.map((row) => row.textContent?.startsWith(" "))).toEqual([false, true, false, true]);
    expect(within(sheet).getByTestId("attach-list").style.overflowY).toBe("");
    expect(sheet.getAttribute("data-height")).toBe("half");
  });

  it("Escape closes it and focus goes back to Attach work", async () => {
    show(390);
    const button = await open();
    const sheet = await screen.findByTestId("bottom-sheet");
    await act(async () => fireEvent.keyDown(sheet, { key: "Escape" }));
    expect(screen.queryByTestId("bottom-sheet")).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(button));
  });

  it("its own close button closes it too", async () => {
    show(390);
    await open();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Close Attach work" })));
    expect(screen.queryByTestId("bottom-sheet")).toBeNull();
  });

  it("at 1280 it is a popover kept 16 inside the window, with its own scroller", async () => {
    show(1280);
    await open();
    expect(screen.queryByTestId("bottom-sheet")).toBeNull();
    const dialog = await screen.findByRole("dialog", { name: "Attach work" });
    expect(within(dialog).getAllByTestId("attach-row")).toHaveLength(4);
    expect(within(dialog).getByTestId("attach-list").style.overflowY).toBe("auto");
    expect(ATTACH_COLLISION_PADDING).toBe(16);
    expect(popoverProps.at(-1)?.collisionPadding).toBe(16);
  });
});
