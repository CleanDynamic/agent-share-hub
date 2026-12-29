/* RE-12: builds you're making, on Library: what is drawn and when, what each part says, and that nothing about it reaches anyone else. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { visionMakings, visionMakingState } from "@/dev/fixtures/vision/library";

const auth = vi.hoisted(() => ({ user: { id: "reader-1" } as { id: string } | null, profile: { username: "reader" } }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: auth.user, profile: auth.profile, isLoggedIn: auth.user !== null }) }));
const rpc = vi.hoisted(() => vi.fn<(fn: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: unknown }>>());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc, from: vi.fn(), auth: { getSession: vi.fn(async () => ({ data: { session: null } })), oauth: { listGrants: vi.fn(async () => ({ data: [], error: null })) } }, storage: { from: () => ({ createSignedUrl: vi.fn() }) } } }));
vi.mock("@/lib/errors/report", () => ({ reportError: vi.fn() }));
vi.mock("@/lib/social", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/lib/social")>()), listMySavedBuilds: vi.fn(async () => ({ items: [], nextBefore: null })) }));
vi.mock("@/lib/library", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/lib/library")>()), listCollections: vi.fn(async () => []), getLibraryOwner: vi.fn(async () => ({ id: "kit-1", username: "kit" })) }));
vi.mock("@/lib/library/savedItems", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/library/savedItems")>()),
  listSavedItems: vi.fn(async () => ({ items: [], next: null })),
  countSavedItems: vi.fn(async () => ({ part: 0, session: 0, step: 0, request: 0, filter_set: 0, collection: 0 })),
  savedItemsUses: vi.fn(async () => new Map()),
}));

import LibraryPage from "./LibraryPage";
import { MAKING_COPY, makingLine, makingPanel, outcomeLine } from "./makingModel";

const NOW = Date.now();
const rows = visionMakings(NOW);
const answers = (over: Record<string, unknown> = {}) =>
  rpc.mockImplementation(async (fn: string, args: Record<string, unknown>) => {
    const given = { list_makings: { items: rows, hidden: 0 }, making_state: visionMakingState(NOW), set_making: rows[0], ...over }[fn];
    if (given instanceof Error) return { data: null, error: given };
    return typeof given === "function" ? (given as (args: Record<string, unknown>) => { data: unknown; error: unknown })(args) : { data: given ?? null, error: null };
  });

function Where() {
  const location = useLocation();
  return <span data-testid="where">{`${location.pathname}${location.search}`}</span>;
}
function open(path = "/library") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Where />
        <Routes>
          <Route path="/library" element={<LibraryPage />} />
          <Route path="/library/:handle" element={<LibraryPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
const size = (width: number) =>
  vi.stubGlobal("matchMedia", (query: string) => {
    const min = Number(/min-width:\s*([\d.]+)px/.exec(query)?.[1] ?? 0);
    const max = Number(/max-width:\s*([\d.]+)px/.exec(query)?.[1] ?? Infinity);
    return { matches: width >= min && width <= max, media: query, addEventListener: () => undefined, removeEventListener: () => undefined };
  });

beforeEach(() => {
  vi.clearAllMocks();
  size(1440);
  auth.user = { id: "reader-1" };
  answers();
});

describe("builds you're making", () => {
  it("lists each with where it is being made and the step it is on, and says who can see them", async () => {
    open();
    const section = await screen.findByTestId("library-making");
    expect(within(section).getByRole("heading", { name: "3 builds you're making" })).toBeInTheDocument();
    expect(section).toHaveTextContent("Only you can see these.");
    const drawn = within(section).getAllByTestId("making-row").map((row) => row.textContent);
    expect(drawn[0]).toContain("by @amara · Claude Code · Today 11:42Step 8 of 15Carry on");
    expect(drawn[1]).toContain("On this page · YesterdayStep 3 of 9");
    expect(drawn[2]).toContain("FinishedPost your version");
    expect(within(section).getByRole("link", { name: "Post your version of Lead scoring from call notes" })).toHaveAttribute("href", "/rebuild/lead-scoring-from-call-notes?making=vm3".replace("lead-scoring-from-call-notes", rows[2].slug as string));
  });

  it("a finished one links to its draft, then to the post, whatever became of the build (RE-15)", async () => {
    const version = (over: object) => answers({ list_makings: { items: [{ ...rows[2], served: false, slug: null, version: { id: "d1", slug: "mine", posted: false, ...over } }], hidden: 0 } });
    version({});
    const draft = open();
    expect(await screen.findByRole("link", { name: "Open your draft of Lead scoring from call notes" })).toHaveAttribute("href", "/compose/d1");
    draft.unmount();
    version({ posted: true });
    open();
    expect(await screen.findByRole("link", { name: "See your version of Lead scoring from call notes" })).toHaveAttribute("href", "/b2/mine");
  });

  it("the panel says what is next, what they changed, and each Check in words", async () => {
    open();
    const panel = await screen.findByTestId("making-panel");
    expect(within(panel).getByRole("heading", { name: "Step 8 is next" })).toBeInTheDocument();
    expect(panel).toHaveTextContent("Draw the gift timeline");
    expect(panel).toHaveTextContent("3 things you changed");
    expect(panel).toHaveTextContent("Compare 40 estates worked by hand: as expected");
    expect(panel).toHaveTextContent("not as expected, your AI says, you went on");
    expect(panel).toHaveTextContent("@amara changed this build since you started.");
    expect(panel.textContent).not.toMatch(/pass|fail|score|%/i);
  });

  it("is not there for nobody making anything, before its migration, or on another kind", async () => {
    answers({ list_makings: { items: [], hidden: 0 } });
    const first = open();
    await screen.findByText("Nothing saved yet");
    expect(screen.queryByTestId("library-making")).toBeNull();
    first.unmount();
    answers({ list_makings: Object.assign(new Error("none"), { code: "PGRST202" }) });
    const second = open();
    await screen.findByText("Nothing saved yet");
    expect(screen.queryByTestId("library-making")).toBeNull();
    expect(screen.queryByText(/Couldn't load/)).toBeNull();
    second.unmount();
    answers();
    open("/library?kind=steps");
    await screen.findByText("Nothing kept here yet.");
    expect(screen.queryByTestId("library-making")).toBeNull();
  });

  it("is never asked for on someone else's library, and says so when it doesn't load on yours", async () => {
    const other = open("/library/kit");
    await screen.findByText("0 public collections");
    expect(rpc).not.toHaveBeenCalledWith("list_makings", expect.anything());
    other.unmount();
    answers({ list_makings: Object.assign(new Error("down"), { code: "500" }) });
    open();
    expect(await screen.findByText(/Couldn't load the builds you're making/)).toBeInTheDocument();
  });

  it("Put away puts it away and can be undone; Carry on opens the choices at the step they are on", async () => {
    open();
    fireEvent.click(await screen.findByRole("button", { name: "Put away" }));
    await waitFor(() => expect(rpc).toHaveBeenCalledWith("set_making", { _id: "vm1", _to: { state: "put_away" } }));
    fireEvent.keyDown(screen.getByRole("button", { name: "Carry on with Inheritance tax desk calculator" }), { key: "Enter" });
    const menu = await screen.findByRole("menu");
    expect(within(menu).getByRole("menuitem", { name: /Follow on this page/ })).toHaveAttribute("href", "/b2/inheritance-tax-desk-calculator?follow=vm1");
    expect(decodeURIComponent(within(menu).getByRole("menuitem", { name: /^Claude/ }).getAttribute("href") ?? "")).toContain("Carry on making this build with me, from step 8: https://");
  });

  it("on a phone a row opens its panel as a page, with a way back", async () => {
    size(390);
    open();
    fireEvent.click(await screen.findByRole("button", { name: "Show Inheritance tax desk calculator" }));
    await waitFor(() => expect(screen.getByTestId("where")).toHaveTextContent("/library?making=vm1"));
    expect(await screen.findByTestId("making-panel")).toBeInTheDocument();
    expect(screen.queryByTestId("library-making")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: MAKING_COPY.back }));
    expect(await screen.findByTestId("library-making")).toBeInTheDocument();
  });

  it("a build that can't be opened keeps only the steps reached, and has no Carry on", () => {
    const state = visionMakingState(NOW);
    const facts = makingPanel({ ...state, served: false, slug: null, build_id: null });
    expect(facts.gone).toBe("This build can't be opened any more. The 8 steps you reached are still yours; the rest can't be fetched.");
    expect(facts.reached).toHaveLength(8);
    expect(facts.buildChanged).toBeNull();
    expect(makingLine({ ...rows[0], what: "part", what_name: "The letters" }, NOW).title).toBe("The letters, from Inheritance tax desk calculator");
    expect(outcomeLine({ title: "Totals", outcome: "skipped", said_by: "you", went_on: false })).toBe("Totals: skipped");
  });
});
