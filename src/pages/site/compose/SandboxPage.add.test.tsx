// CA-10 Part 3 — the composer, mounted for real (SandboxPage behind supabase-js, only the network faked by CA-08's
// fakeSupabase), on a draft and on /compose/new, at a computer's width and a phone's. Press Add, then Prompt: the
// add-prompt field is document.activeElement straight away and still is 600 ms later, it was scrolled to the middle
// in the same tap, and it is ringed. Every other Add item opens its dialog or draws its tile. jsdom draws nothing, so
// where on the screen it lands is measured in the browser by docs/audits/ca-10/scripts/add-items.mjs.

import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", async () => (await import("@/lib/build/__audit__/fakeSupabase")).clientModule);

import { ConnectorDialogProvider } from "@/components/connect/ConnectorDialog";
import { AuthProvider } from "@/contexts/AuthContext";
import { PG, REPO_SCHEMA, startAuditBackend, type Fault } from "@/lib/build/__audit__/fakeSupabase";
import { toast } from "sonner";

import { openAddRow } from "./ca20Harness";
import { SandboxPage } from "./SandboxPage";

const DRAFT = "0d0d0d0d-0000-4000-8000-000000000001";

function stubWidth(px: number) {
  vi.stubGlobal("matchMedia", (query: string) => {
    const min = /min-width:\s*(\d+)px/.exec(query);
    const max = /max-width:\s*(\d+)px/.exec(query);
    const matches = min ? px >= Number(min[1]) : max ? px <= Number(max[1]) : false;
    return { matches, media: query, addEventListener: () => undefined, removeEventListener: () => undefined, addListener: () => undefined, removeListener: () => undefined };
  });
}

const scrolled: { element: Element; options: unknown }[] = [];

beforeEach(() => {
  scrolled.length = 0;
  Element.prototype.scrollIntoView = function scrollIntoView(this: Element, options?: unknown) {
    scrolled.push({ element: this, options });
  };
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function mount(path: string, faults: Fault[] = []) {
  startAuditBackend({ schema: REPO_SCHEMA, faults });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });
  render(
    <MemoryRouter initialEntries={[path]}>
      <QueryClientProvider client={client}>
        <HelmetProvider>
          <AuthProvider>
            <ConnectorDialogProvider>
              <Routes>
                <Route path="/compose/new" element={<SandboxPage />} />
                <Route path="/compose/:buildId" element={<SandboxPage />} />
              </Routes>
            </ConnectorDialogProvider>
          </AuthProvider>
        </HelmetProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  );
}

const field = () => screen.getByRole("textbox", { name: "Add a prompt" });

/** UX-02 P7: Add is a session's "+ Add step" (the header's Add is gone); on a new post, its first session is started first. */
async function openAdd(phone: boolean) {
  const opened = await openAddRow(phone);
  return phone ? within(opened) : null;
}

/** TR-10: on a computer the steps are on the first screen. These builds have no step a piece could go inside, so the pieces sit with
    every other type under More types, opened first. Prompt 24: a phone's Add sheet lists every entry at once. */
const FIRST_SCREEN = /^(Prompt|Manual step|Code prompt|Check|Approval)\b/;
async function openMore(phone: boolean, sheet: ReturnType<typeof within> | null, name: RegExp) {
  if (FIRST_SCREEN.test(name.source.replace(/^\^/, ""))) return;
  if (sheet) return;
  fireEvent.click(await screen.findByTestId("add-more-types"));
  void phone;
}

async function choose(phone: boolean, name: RegExp) {
  const sheet = await openAdd(phone);
  await openMore(phone, sheet, name);
  if (sheet) fireEvent.click(sheet.getByRole("button", { name }));
  else fireEvent.click(await screen.findByRole("menuitem", { name }));
}

const cases = [
  { where: "a draft", path: `/compose/${DRAFT}` },
  { where: "a new post", path: "/compose/new" },
];

describe.each([
  { device: "a computer", width: 1280, phone: false },
  { device: "a phone", width: 390, phone: true },
])("CA-10 · Add › Prompt on $device", ({ width, phone }) => {
  it.each(cases)("on $where: the add field has the caret at 0 ms and at 600 ms, was scrolled to the middle in the tap, and is ringed", async ({ path }) => {
    stubWidth(width);
    mount(path);
    // CA-24 P2: an empty build shows "Add your first session". The Build panel's head is the sign the page has loaded (UX-02 P7).
    await screen.findByTestId("sandbox-build-head-row", undefined, { timeout: 10_000 });
    await choose(phone, /^Prompt/);
    // 0 ms: in the same tap.
    expect(document.activeElement).toBe(field());
    expect(scrolled.some((call) => call.element === field() && (call.options as { block?: string })?.block === "center")).toBe(true);
    expect(screen.getByTestId("add-prompt").getAttribute("data-lit")).toBe("true");
    await act(() => new Promise((resolve) => setTimeout(resolve, 600)));
    expect(document.activeElement).toBe(field());
    expect(screen.queryByRole("menu")).toBeNull();
    expect(screen.queryByTestId("add-sheet")).toBeNull();
  });
});

describe.each([
  { device: "a computer", width: 1280, phone: false },
  { device: "a phone", width: 390, phone: true },
])("CA-10 · every other Add item visibly does something, on $device", ({ width, phone }) => {
  const dialogs: [RegExp, RegExp][] = [
    // AG-02: Add an agent's window is named by what it asks first.
    [/^Agent/, /what are you recording/i],
    // SW-07 P1: the Tool progression's window is named by its first question.
    [/^Tool/, /which tool/i],
    // SW-08 P2: the Manual step progression's window is named by its first question.
    [/^Manual step/, /who did it/i],
    [/^Code prompt/, /code/i],
    // TR-04: Code asks for its place first.
    [/^Code(?! prompt)/, /where does it go/i],
    [/^System prompt/, /system prompt/i],
    [/^Dataset/, /dataset/i],
    [/^Repository/, /github repository/i],
  ];
  it.each(dialogs)("%s opens its dialog", async (item, title) => {
    stubWidth(width);
    mount(`/compose/${DRAFT}`);
    // CA-24 P2: an empty build shows "Add your first session". The Build panel's head is the sign the page has loaded (UX-02 P7).
    await screen.findByTestId("sandbox-build-head-row", undefined, { timeout: 10_000 });
    await choose(phone, item);
    const dialog = await screen.findByRole("dialog", { name: title }, { timeout: 5_000 });
    expect(dialog).toBeTruthy();
  });

  it.each(cases)("Result on $where draws a tile at once, scrolls it into view, then rings the new Result", async ({ path }) => {
    stubWidth(width);
    mount(path);
    // CA-24 P2: an empty build shows "Add your first session". The Build panel's head is the sign the page has loaded (UX-02 P7).
    await screen.findByTestId("sandbox-build-head-row", undefined, { timeout: 10_000 });
    const before = screen.queryAllByTestId("result-card").length;
    await choose(phone, /^Result/);
    fireEvent.change(await screen.findByLabelText("URL"), { target: { value: "plumandrye.example" } });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    // In the tap: the stand-in tile, scrolled to.
    const pending = screen.getByTestId("add-pending");
    expect(pending.textContent).toContain("Adding a result");
    expect(scrolled.some((call) => call.element === pending && (call.options as { block?: string })?.block === "center")).toBe(true);
    await waitFor(() => expect(screen.getAllByTestId("result-card").length).toBe(before + 1), { timeout: 10_000 });
    expect(screen.queryByTestId("add-pending")).toBeNull();
    const added = screen.getAllByTestId("result-card").at(-1) as HTMLElement;
    await waitFor(() => expect(scrolled.some((call) => call.element === added)).toBe(true));
    expect(added.style.outlineStyle).toBe("solid");
  });

  it("File opens the file picker", async () => {
    stubWidth(width);
    const picked = vi.spyOn(HTMLInputElement.prototype, "click").mockImplementation(() => undefined);
    mount(`/compose/${DRAFT}`);
    // CA-24 P2: an empty build shows "Add your first session". The Build panel's head is the sign the page has loaded (UX-02 P7).
    await screen.findByTestId("sandbox-build-head-row", undefined, { timeout: 10_000 });
    await choose(phone, /^File/);
    expect(picked).toHaveBeenCalled();
    expect((picked.mock.contexts[0] as HTMLInputElement).type).toBe("file");
  });

  it("Check opens its dialog, or is shown disabled saying why", async () => {
    stubWidth(width);
    mount(`/compose/${DRAFT}`);
    // CA-24 P2: an empty build shows "Add your first session". The Build panel's head is the sign the page has loaded (UX-02 P7).
    await screen.findByTestId("sandbox-build-head-row", undefined, { timeout: 10_000 });
    const sheet = await openAdd(phone);
    await openMore(phone, sheet, /^Check/);
    const row = sheet ? sheet.getByRole("button", { name: /^Check/ }) : await screen.findByRole("menuitem", { name: /^Check/ });
    const disabled = row.hasAttribute("disabled") || row.getAttribute("aria-disabled") === "true";
    if (disabled) {
      expect(row.textContent).toContain("Add an agent or code first");
    } else {
      fireEvent.click(row);
      expect(await screen.findByRole("dialog", { name: /check/i })).toBeTruthy();
    }
  });
});

describe("CA-10 · a new post whose draft cannot be made says so once (CA-08 F6)", () => {
  // UX-02 P7: a step is added from a session's row, so on a new post the first write that makes the draft is the session's.
  it("New empty session on /compose/new, with the draft refused: exactly one toast", async () => {
    stubWidth(1280);
    const said = vi.spyOn(toast, "error");
    mount("/compose/new", [{ method: "POST", path: /^\/rest\/v1\/builds(\?|$)/, answer: PG.rlsInsert("builds") }]);
    fireEvent.click(await screen.findByTestId("empty-build-new", undefined, { timeout: 10_000 }));
    await waitFor(() => expect(said).toHaveBeenCalled(), { timeout: 5_000 });
    await act(() => new Promise((resolve) => setTimeout(resolve, 300)));
    expect(said.mock.calls.map(([line]) => line)).toEqual(["Couldn't start the build. Try again."]);
  });
});


describe.each([
  { device: "a computer", width: 1280, phone: false },
  { device: "a phone", width: 390, phone: true },
])("CA-15 P9 · the new tiles are saved and drawn, on $device", ({ width, phone }) => {
  const addFrom = async (item: RegExp, dialog: RegExp) => {
    stubWidth(width);
    mount(`/compose/${DRAFT}`);
    // CA-24 P2: an empty build shows "Add your first session". The Build panel's head is the sign the page has loaded (UX-02 P7).
    await screen.findByTestId("sandbox-build-head-row", undefined, { timeout: 10_000 });
    await choose(phone, item);
    return within(await screen.findByRole("dialog", { name: dialog }, { timeout: 5_000 }));
  };

  it("a system prompt added from the menu is drawn as a tile with its title and text", async () => {
    const dialog = await addFrom(/^System prompt/, /system prompt/i);
    fireEvent.change(dialog.getByLabelText("Name"), { target: { value: "Brand voice" } });
    fireEvent.change(dialog.getByLabelText("Text"), { target: { value: "Write in plain English." } });
    fireEvent.click(dialog.getByRole("button", { name: "Add" }));
    const tile = await screen.findByRole("group", { name: /^Step \d+: Brand voice$/ }, { timeout: 5_000 });
    expect(within(tile).getByTestId("system-prompt-text").textContent).toBe("Write in plain English.");
    expect(screen.queryByRole("dialog", { name: /system prompt/i })).toBeNull();
  });

  it("a dataset added from the menu is drawn as a tile with its description", async () => {
    const dialog = await addFrom(/^Dataset/, /dataset/i);
    fireEvent.change(dialog.getByLabelText("Name"), { target: { value: "Tickets" } });
    // WD-07: a dataset needs a name and a source, never a description; this one is recorded without sharing its data.
    fireEvent.click(dialog.getByRole("radio", { name: /Record without sharing data/ }));
    fireEvent.change(dialog.getByLabelText("What is this data, and what did you use it for here?"), { target: { value: "Support tickets from 2025" } });
    fireEvent.click(dialog.getByRole("button", { name: "Add" }));
    const tile = await screen.findByRole("group", { name: /^Step \d+: Tickets$/ }, { timeout: 5_000 });
    expect(within(tile).getByTestId("dataset-description").textContent).toBe("Support tickets from 2025");
  });
});
