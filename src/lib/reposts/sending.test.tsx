// RP-04 Part 1: the reader's own card from the moment it is sent, on Home: Checking, then theirs, then the feed's.
import { QueryClient, QueryClientProvider, useIsFetching } from "@tanstack/react-query";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { dropSending, feedItemOf, finishSending, isChecking, removeFromFeeds, startSending, useSendingReposts } from "./sending";
import type { RepostCard } from "./types";

const under: RepostCard = { earlier: [], original: null };
const kit = { id: "kit", handle: "kit", name: "Kit Ward", avatarUrl: null };
const one = { clientId: "c1", words: "Worth copying.", author: kit, under };

function List() {
  const rows = useSendingReposts();
  return <output data-testid="rows" data-fetching={useIsFetching()}>{rows.map((row) => `${row.id} ${isChecking(row) ? "checking" : "posted"}`).join(", ")}</output>;
}
const mount = () => {
  const queryClient = new QueryClient();
  render(<QueryClientProvider client={queryClient}><List /></QueryClientProvider>);
  return queryClient;
};
const rows = () => screen.getByTestId("rows").textContent;
afterEach(cleanup);

describe("a repost being sent", () => {
  it("is checking, then has the post's own id, then goes when it is undone", async () => {
    const queryClient = mount();
    await waitFor(() => expect(rows()).toBe(""));
    act(() => startSending(queryClient, one));
    await waitFor(() => expect(rows()).toBe("pending-c1 checking"));
    act(() => finishSending(queryClient, "c1", "post-1"));
    await waitFor(() => expect(rows()).toBe("post-1 posted"));
    act(() => dropSending(queryClient, "c1"));
    await waitFor(() => expect(rows()).toBe(""));
    expect(screen.getByTestId("rows").getAttribute("data-fetching")).toBe("0");
  });

  it("is one card however often it is tried, the newest first", async () => {
    const queryClient = mount();
    act(() => startSending(queryClient, one));
    act(() => startSending(queryClient, { ...one, clientId: "c2" }));
    act(() => startSending(queryClient, one));
    await waitFor(() => expect(rows()).toBe("pending-c1 checking, pending-c2 checking"));
  });

  it("goes with everything else of the reader's when they sign out", () => {
    const queryClient = mount();
    act(() => startSending(queryClient, one));
    act(() => queryClient.clear());
    expect(queryClient.getQueryData(["reposts", "sending"])).toBeUndefined();
  });

  it("is taken out of every feed on the page once it is deleted", () => {
    const queryClient = new QueryClient();
    const item = feedItemOf({ ...one, id: "post-1", at: "2026-12-24T14:30:00Z" });
    const other = { ...item, key: "post:other", postId: "other" };
    queryClient.setQueryData(["feed", "getBuildFeed", "following"], { pages: [{ items: [], postItems: [item, other] }], pageParams: [null] });
    removeFromFeeds(queryClient, "post-1");
    expect((queryClient.getQueryData(["feed", "getBuildFeed", "following"]) as { pages: { postItems: unknown[] }[] }).pages[0].postItems).toEqual([other]);
  });
});
