// CS-10 Part 1 and 2: an attached step is the composer's tile with its origin line and the piece menu; a reply's suggestion is marked
// against the step as it was, and its builder (and only its builder) sees Use this until it is used.

import { fireEvent, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

let me: string | null = "ana";
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: me ? { id: me } : null, isLoggedIn: me !== null, loading: false }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/hooks/useSavedPieces", () => ({ useSavedPieces: () => null }));
vi.mock("@/components/build/useBuildReader", () => ({ useBuildReader: () => ({ state: "found", view: null, published: true, build: null }) }));

import { NO_PIECE_STATE, type PieceState } from "@/lib/openbuilds/pieceState";

import { AttachedStep } from "./AttachedStep";
import { PieceStateProvider } from "./pieceStateContext";
import type { CardAttachment } from "./postCardModel";

type Step = Extract<CardAttachment, { kind: "step" }>;

const step = (over: Partial<Step["piece"]> = {}): Step => ({
  kind: "step",
  key: "p1:0",
  head: "Step 4 · Prompt",
  text: "Score each CV from 1 to 5.",
  piece: {
    postId: "p1",
    position: 0,
    buildId: "b1",
    nodeId: "n4",
    slug: "cafe-homepage",
    builderId: "ana",
    badge: "4",
    place: "Step 4 · Prompt",
    snapshot: { type: "prompt", title: "Score the CVs", payload: { text: "Score each CV from 1 to 5.", model: "claude-opus-4" } },
    origin: "from Café homepage by @ana",
    buildTitle: "Café homepage",
    suggestion: false,
    ...over,
  },
});

const suggestion = (): Step =>
  step({ suggestion: true, postId: "r1", snapshot: { type: "prompt", title: "Score the CVs", payload: { text: "Score each CV from 1 to 10." }, was: { title: "Score the CVs", payload: { text: "Score each CV from 1 to 5." } } } });

function draw(attachment: Step, state: PieceState = NO_PIECE_STATE) {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <PieceStateProvider value={state}>
          <AttachedStep attachment={attachment} />
        </PieceStateProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  me = "ana";
});

describe("an attached step", () => {
  it("is the build page's tile: its number, kind and title and the key text, with one line that opens the step in its build (CS-13b)", async () => {
    draw(step());
    const tile = screen.getByTestId("attached-step-tile");
    expect(await within(tile).findByText("Score each CV from 1 to 5.")).toBeInTheDocument();
    expect(within(tile).getByTestId("number-badge")).toHaveTextContent("4");
    expect(within(tile).getByText("Score the CVs")).toBeInTheDocument();
    expect(within(tile).getByTestId("piece-view-open")).toHaveTextContent("Open in Café homepage");
    expect(within(tile).getByRole("link", { name: "Open in Café homepage" })).toHaveAttribute("href", expect.stringContaining("/b2/cafe-homepage"));
  });

  it("has the piece menu", async () => {
    draw(step());
    expect(await screen.findByRole("button", { name: /options$/ })).toBeInTheDocument();
  });

  it("says No longer in the build beside the line when the copy is what is drawn (the build has no address, or no longer has the step)", async () => {
    draw(step({ slug: null, buildId: null }));
    expect(await screen.findByTestId("piece-view-gone")).toHaveTextContent("No longer in the build");
    expect(screen.queryByRole("link", { name: /Open in/ })).toBeNull();
  });
});

describe("a reply's suggestion", () => {
  it("is marked against the step as it was, and named Suggestion", () => {
    draw(suggestion());
    const tile = screen.getByTestId("attached-suggestion");
    expect(within(tile).getByTestId("piece-tile-kind")).toHaveTextContent("Prompt · Suggestion");
    expect(tile.querySelectorAll('[data-testid="words-removed"]').length).toBeGreaterThan(0);
    expect(tile.querySelectorAll('[data-testid="words-added"]').length).toBeGreaterThan(0);
  });

  it("gives its builder Use this once the database can keep it", () => {
    draw(suggestion(), { ready: true, answered: new Set(), used: new Map() });
    expect(screen.getByRole("link", { name: "Use this" })).toHaveAttribute("href", "/compose/b1?use=reply%3Ar1%3A0");
  });

  it("offers Use this to nobody else, before the migration, or once it is used", () => {
    me = "kit";
    const { unmount } = draw(suggestion(), { ready: true, answered: new Set(), used: new Map() });
    expect(screen.queryByRole("link", { name: "Use this" })).toBeNull();
    unmount();
    me = "ana";
    const early = draw(suggestion(), NO_PIECE_STATE);
    expect(screen.queryByRole("link", { name: "Use this" })).toBeNull();
    early.unmount();
    draw(suggestion(), { ready: true, answered: new Set(), used: new Map([["r1:0", "2026-12-04T11:00:00Z"]]) });
    expect(screen.queryByRole("link", { name: "Use this" })).toBeNull();
    expect(screen.getByTestId("piece-tile-kind")).toHaveTextContent("Prompt · Used");
  });
});

describe("CM-06 Part 5: a reply's suggested edit", () => {
  it("says Suggested edit to Step 4 of the build above the piece, and Open the original step under it", () => {
    draw(suggestion());
    expect(screen.getByTestId("suggested-edit-label")).toHaveTextContent(/Suggested edit\s*to Step 4 of Café homepage/);
    expect(screen.getByRole("link", { name: "Open the original step" })).toHaveAttribute("href", "/b2/cafe-homepage#node-n4");
    expect(screen.queryByText("Compare with the original")).toBeNull();
    expect(screen.queryByText(/^Used in/)).toBeNull();
  });

  it("offers Compare with the original when the page can open it, and says Used in the build once used", () => {
    const compare = vi.fn();
    draw(suggestion(), { ...NO_PIECE_STATE, ready: true, used: new Map([["r1:0", "2026-12-16"]]), compare });
    screen.getByRole("button", { name: "Compare with the original" }).click();
    expect(compare).toHaveBeenCalledWith("r1", 0);
    expect(screen.getByText("Used in Café homepage")).toBeInTheDocument();
  });

  it("does not say Used in when the reader may not see the build (it has no public address)", () => {
    draw({ ...suggestion(), piece: { ...suggestion().piece, slug: null } }, { ...NO_PIECE_STATE, ready: true, used: new Map([["r1:0", "2026-12-16"]]) });
    expect(screen.queryByText(/Used in/)).toBeNull();
    expect(screen.queryByRole("link", { name: "Open the original step" })).toBeNull();
  });

  it("a plain step carries none of it", () => {
    draw(step());
    expect(screen.queryByTestId("suggested-edit-label")).toBeNull();
    expect(screen.queryByTestId("suggested-edit-links")).toBeNull();
  });
});

describe("RP-05: a draft's piece", () => {
  const copy = { type: "prompt", title: "Score the CVs", number: "4", payload: { text: "Score each CV from 1 to 5." }, source: { buildId: "b1", buildTitle: "Café homepage" } };
  const own = (over: object = {}) => step({ slug: null, raw: copy, work: { key: "p1:0", of: "step", ref: "n4", buildId: "b1", slug: null, title: "Café homepage", copy, day: "24 Dec", ...over } });

  it("is the tile a repost's own work is: the draft and the day over it, and no address", async () => {
    draw(own());
    const tile = await screen.findByTestId("own-work");
    expect(within(tile).getByTestId("own-from")).toHaveTextContent("Café homepage · Draft, 24 Dec");
    expect(await within(tile).findByText("Score each CV from 1 to 5.")).toBeInTheDocument();
    expect(within(tile).queryByRole("link")).toBeNull();
    // Not a step that has gone from its build: it was never in one that can be opened.
    expect(screen.queryByText("No longer in the build")).toBeNull();
  });

  it("stays the copy once the draft is posted: only its title opens the build", async () => {
    draw({ ...own({ slug: "cafe-homepage" }), piece: { ...own({ slug: "cafe-homepage" }).piece, slug: "cafe-homepage" } });
    const tile = await screen.findByTestId("own-work");
    expect(within(tile).getAllByRole("link").map((link) => [link.textContent, link.getAttribute("href")])).toEqual([["Café homepage", "/b2/cafe-homepage"]]);
    expect(tile).not.toHaveTextContent("Draft");
  });

  it("can be added to a draft and reported, and never rebuilt, saved or suggested to", async () => {
    draw(own(), { ...NO_PIECE_STATE, work: { hidden: new Map(), isAuthor: () => false, report: vi.fn() } as never });
    fireEvent.keyDown(await screen.findByRole("button", { name: /options$/ }), { key: "Enter" });
    const items = (await screen.findAllByRole("menuitem")).map((item) => item.textContent);
    expect(items).toEqual(expect.arrayContaining(["Copy", "Add to a draft", "Report this work"]));
    expect(items.join(" ")).not.toMatch(/Rebuild|Save|Suggest|Copy link|Repost/);
  });

  it("is the hidden line where a moderator hid it", () => {
    draw(own(), { ...NO_PIECE_STATE, work: { hidden: new Map([["p1:0", { reason: "Off topic", reviewAsked: false }]]), isAuthor: () => false } as never });
    expect(screen.getByTestId("hidden-work")).toBeInTheDocument();
    expect(screen.queryByTestId("own-work")).toBeNull();
  });
});
