// PV-00 Part 3: `?viewer=phone|desktop&at=<index>` opens the viewer on that item as the build page's post loads.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ihtBuild } from "@/dev/fixtures/iht";
import { splitThread } from "@/lib/build/thread";

import type { BuildThreadView } from "./buildModel";
import { PostGroup } from "./PostGroup";

// PV-02: the phone layout posts and acts, so it reads the signed-in reader, the router and the query client.
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ isLoggedIn: false, user: null }) }));

const thread: BuildThreadView = {
  posts: splitThread(ihtBuild.read.post),
  mediaById: ihtBuild.media,
  srcByPath: new Map(),
  published: null,
  build: { ...ihtBuild.ref, rebuild_count: 0 },
  engagement: { counts: { likes: 0, comments: 0 }, liked: false, saved: false },
};

const at = (search: string) => window.history.replaceState(null, "", `/b2/${ihtBuild.ref.slug}${search}`);

afterEach(() => {
  cleanup();
  at("");
});

describe("the viewer's development link", () => {
  it("opens on the item asked for, in the layout asked for", async () => {
    at("?viewer=phone&at=2");
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <PostGroup thread={thread} phone />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    const viewer = await screen.findByTestId("media-viewer");
    expect(viewer.getAttribute("data-viewer-layout")).toBe("phone");
    // The phone layout has no counter: the track says which item it is on.
    expect(viewer.querySelector("[data-viewer-current]")?.getAttribute("data-viewer-current")).toBe("2");
  });

  it("opens nothing without it", () => {
    render(<PostGroup thread={thread} phone={false} />);
    expect(screen.queryByTestId("media-viewer")).toBeNull();
  });
});
