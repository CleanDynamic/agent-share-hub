// CS-10 Part 1 and 2: an attached step is the composer's tile with its origin line and the piece menu; a reply's suggestion is marked
// against the step as it was, and its builder (and only its builder) sees Use this until it is used.

import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

let me: string | null = "ana";
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: me ? { id: me } : null, isLoggedIn: me !== null, loading: false }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/hooks/useSavedPieces", () => ({ useSavedPieces: () => null }));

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
    suggestion: false,
    ...over,
  },
});

const suggestion = (): Step =>
  step({ suggestion: true, postId: "r1", snapshot: { type: "prompt", title: "Score the CVs", payload: { text: "Score each CV from 1 to 10." }, was: { title: "Score the CVs", payload: { text: "Score each CV from 1 to 5." } } } });

function draw(attachment: Step, state: PieceState = NO_PIECE_STATE) {
  return render(
    <MemoryRouter>
      <PieceStateProvider value={state}>
        <AttachedStep attachment={attachment} />
      </PieceStateProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  me = "ana";
});

describe("an attached step", () => {
  it("is the composer's tile: its number, kind and title, the key text on the notepad layer, and where it came from", () => {
    draw(step());
    const tile = screen.getByTestId("attached-step-tile");
    expect(within(tile).getByText("4")).toBeInTheDocument();
    expect(within(tile).getByTestId("piece-tile-kind")).toHaveTextContent("Prompt");
    expect(within(tile).getByText("Score the CVs")).toBeInTheDocument();
    expect(within(tile).getByTestId("key-text")).toHaveTextContent("Score each CV from 1 to 5.");
    expect(within(tile).getByTestId("piece-origin")).toHaveTextContent("from Café homepage by @ana");
    expect(within(tile).getByRole("link", { name: "from Café homepage by @ana" })).toHaveAttribute("href", expect.stringContaining("/b2/cafe-homepage"));
  });

  it("has the piece menu", () => {
    draw(step());
    expect(screen.getByRole("button", { name: "Step 4 · Prompt options" })).toBeInTheDocument();
  });

  it("keeps the origin as words when the build has no address (a draft's copy)", () => {
    draw(step({ slug: null, buildId: null }));
    expect(screen.getByTestId("piece-origin")).toHaveTextContent("from Café homepage by @ana");
    expect(screen.queryByRole("link", { name: /from Café/ })).toBeNull();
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
