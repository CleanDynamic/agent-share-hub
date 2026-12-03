// CS-09b Part 4: a reply that carries a rebuild is drawn as the rebuild's card, with the note as its words and the first change under it.

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

const target = vi.hoisted(() => ({ value: null as unknown }));
vi.mock("@/lib/build/rebuildReply", () => ({ readRebuildReplyTarget: async () => target.value }));
vi.mock("@/lib/build", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/build")>()),
  readRebuildStored: async () => new Map([["rb", { first: { kind: "removed", node_id: "n", source_node_id: "s", title: "Old step", field: null, type_label: "Prompt" }, light: false }]]),
}));

import type { BuildComment } from "@/lib/social";
import { RebuildReplyCard } from "./CommentWork";

const comment = { id: "r1", body: "Dropped the old step.", workKind: "rebuild" } as unknown as BuildComment;
const show = (c = comment) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <RebuildReplyCard comment={c} phone={false} />
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe("RebuildReplyCard (CS-09b)", () => {
  it("draws the rebuild's name as a link, the note and the first change", async () => {
    target.value = { rebuildId: "rb", slug: "inbox-2", title: "Inbox triage 2" };
    show();
    expect((await screen.findByTestId("comment-rebuild-link")).getAttribute("href")).toBe("/b2/inbox-2");
    expect(screen.getByTestId("comment-rebuild-note-note").textContent).toBe("Dropped the old step.");
    await waitFor(() => expect(screen.getByTestId("comment-rebuild-note-line").textContent).toBe("Δ Removed the prompt 'Old step'"));
  });

  it("draws the words alone while the rebuild cannot be read, and nothing for another kind of comment", async () => {
    target.value = null;
    const { unmount } = show();
    expect((await screen.findByTestId("comment-rebuild-note-note")).textContent).toBe("Dropped the old step.");
    expect(screen.queryByTestId("comment-rebuild-link")).toBeNull();
    unmount();
    show({ ...comment, workKind: "quote" } as unknown as BuildComment);
    expect(screen.queryByTestId("comment-rebuild")).toBeNull();
  });
});
