// PV-00 Part 3: `?viewer=phone|desktop&at=<index>` opens the viewer on that item as the build page's post loads.
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { ihtBuild } from "@/dev/fixtures/iht";
import { splitThread } from "@/lib/build/thread";

import type { BuildThreadView } from "./buildModel";
import { PostGroup } from "./PostGroup";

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
    render(<PostGroup thread={thread} phone />);
    const viewer = await screen.findByTestId("media-viewer");
    expect(viewer.getAttribute("data-viewer-layout")).toBe("phone");
    expect(viewer.querySelector("[data-viewer-count]")?.textContent).toBe("3 / 4");
  });

  it("opens nothing without it", () => {
    render(<PostGroup thread={thread} phone={false} />);
    expect(screen.queryByTestId("media-viewer")).toBeNull();
  });
});
