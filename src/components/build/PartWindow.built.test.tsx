// WD-00 follow-up (Miles, 14 December 2026): a built agent opens the agent's reader window, its place line saying where it was
// built; a result opens its own reader window: what it holds, its caption, what made it, and a footer with its comment count and
// Suggest an edit.

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const listComments = vi.fn();
vi.mock("@/lib/social", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/lib/social")>()), listComments: (...args: unknown[]) => listComments(...args) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { GROUPED_NAMES, groupedBuild } from "@/dev/fixtures/grouped";
import { builtBySession } from "@/lib/build/placement";
import { readerResults } from "@/lib/build/readerSteps";
import { refTo } from "@/lib/build/thread";
import type { NodeTree } from "@/lib/build/types";
import type { BuildComment } from "@/lib/social";

import { PartWindow, type PartWindowProps } from "./PartWindow";
import { StepWindowKitProvider, type StepWindowKit } from "./stepWindowKit";

const comment = (id: string, nodeId: string, workKind: BuildComment["workKind"] = null): BuildComment =>
  ({ id, buildId: "b1", nodeId, parentId: null, authorId: "sam", author: { id: "sam", username: "sam", displayName: "Sam", avatarUrl: null }, body: "Nice", isHidden: false, createdAt: "2026-12-01T09:00:00Z", editedAt: null, workKind, sessionKey: null, partKey: null, snapshot: null, mediaPath: null, mediaKind: null, usedAt: null, deletedAt: null }) as unknown as BuildComment;

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: /min-width/.test(query), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
  listComments.mockReset();
  listComments.mockResolvedValue({ comments: [], rows: [comment("c1", "r1"), comment("c2", "r1"), comment("c3", "r1", "suggestion")], nextAfter: null });
});
afterEach(() => cleanup());

/** The SW build, with a second result that holds a link and a caption. */
function build() {
  const base = groupedBuild();
  const linked = { ...base.tree.find((node) => node.id === "r1"), id: "r2", position: 17, payload: { summary: "The live router", url: "https://router.example.com/status", kind: "deployed", caption: "Live since 4 Nov", uses: [{ kind: "output", node_id: "g8" }] } } as NodeTree;
  const tree = [...base.tree, linked];
  return { ...groupedBuild(tree), tree };
}

function open(id: string, { kit = null as StepWindowKit | null, over = {} as Partial<PartWindowProps> } = {}) {
  const { steps, groups, tree } = build();
  const props: PartWindowProps = {
    steps,
    groups,
    names: GROUPED_NAMES,
    open: refTo({ kind: "node", id }),
    onClose: vi.fn(),
    onGo: vi.fn(),
    built: [...builtBySession(tree, steps).values()].flat(),
    results: readerResults(tree),
    ...over,
  };
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <StepWindowKitProvider kit={kit}>
        <PartWindow {...props} />
      </StepWindowKitProvider>
    </QueryClientProvider>,
  );
  return props;
}

const readerKit = (): StepWindowKit => ({ buildId: "b1", builder: false, onComment: vi.fn(), onSuggest: vi.fn() });

describe("a built agent's window", () => {
  it("opens the agent's reader window, saying where it was built and which step made it", () => {
    open("g10");
    const window = screen.getByTestId("part-window");
    expect(within(window).getByRole("heading", { name: "Ticket router" })).toBeTruthy();
    // WD-01: the kind is line 1 and where it was built is line 3.
    expect(screen.getByTestId("part-eyebrow").textContent).toBe("Agent");
    expect(screen.getByTestId("part-place").textContent).toBe("Made in Session 2 setup · Made by Step 2");
    // The agent's own body, as an agent step's window draws it: AG-07 puts its instructions behind their link.
    fireEvent.click(within(window).getByRole("button", { name: "Show the instructions" }));
    expect(window.textContent).toContain("Read each new ticket and send it to billing, delivery or product.");
  });

  it("opens nothing without the built pieces, as before", () => {
    open("g10", { over: { built: undefined } });
    expect(screen.queryByTestId("part-window")).toBeNull();
  });
});

describe("a result's window", () => {
  it("shows its output type, its address, its caption and the step that made it, which opens that step", () => {
    const props = open("r2");
    const window = screen.getByTestId("part-window");
    expect(within(window).getByRole("heading", { name: "The live router" })).toBeTruthy();
    expect(window.textContent).toContain("Result · Deployed");
    expect(within(window).getByTestId("result-link").getAttribute("href")).toBe("https://router.example.com/status");
    expect(within(window).getByTestId("result-caption").textContent).toBe("Live since 4 Nov");
    const made = within(window).getByTestId("result-made-by");
    expect(window.textContent).toContain("Made by Step 2");
    fireEvent.click(within(made).getByRole("button"));
    expect(props.onGo).toHaveBeenCalledWith(refTo({ kind: "node", id: "g8" }));
  });

  it("has the comment count, Comment and Suggest an edit in its footer for a reader", async () => {
    const kit = readerKit();
    open("r1", { kit });
    /* LC-05 (R1): the conversation heading in the body counts them, so the footer does not say it again. */
    await waitFor(() => expect(within(screen.getByTestId("step-conversation")).getByRole("heading").textContent).toBe("2 comments · 1 suggestion"));
    expect(screen.queryByTestId("result-comment-count")).toBeNull();
    fireEvent.click(screen.getByTestId("window-suggest"));
    expect(kit.onSuggest).toHaveBeenCalledWith("r1");
    expect(screen.getByTestId("window-comment").textContent).toBe("Comment on this result");
  });

  it("opens nothing without the results, as before", () => {
    open("r1", { over: { results: undefined } });
    expect(screen.queryByTestId("part-window")).toBeNull();
  });
});
