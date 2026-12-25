// VW-01 Part 1: the comment box is as tall as its words up to its limit, then scrolls inside; Post is lit once there is something to
// post; after posting it is one line again. jsdom lays nothing out, so a line here is 22 px of `scrollHeight` for each line typed.
import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { COMMENT_BOX } from "@/components/post/media/viewerRecipe";
import { t } from "@/lib/theme/tokens";

import { GrowingCommentBox } from "./GrowingCommentBox";

// jsdom drops a style written with var(), so the two fills Post takes are colours here.
vi.mock("@/lib/theme/tokens", async (original) => {
  const real = await original<typeof import("@/lib/theme/tokens")>();
  return { ...real, t: { ...real.t, control: "rgb(1, 1, 1)", brandAccent: "rgb(2, 2, 2)" } };
});

const LINE = COMMENT_BOX.textLine;
const PAD = COMMENT_BOX.post.height - LINE;
const lines = (n: number) => Array.from({ length: n }, (_, at) => `Line ${at + 1}`).join("\n");
const tall = (n: number) => `${n * LINE + PAD}px`;

const own = Object.getOwnPropertyDescriptor(Element.prototype, "scrollHeight");
beforeEach(() => {
  Object.defineProperty(Element.prototype, "scrollHeight", {
    configurable: true,
    get(this: Element) {
      return this instanceof HTMLTextAreaElement ? this.value.split("\n").length * LINE + PAD : 0;
    },
  });
});
afterEach(() => {
  if (own) Object.defineProperty(Element.prototype, "scrollHeight", own);
  vi.restoreAllMocks();
});

function Box({ foot = false, onGrown }: { foot?: boolean; onGrown?: (grown: boolean) => void }) {
  const [text, setText] = useState("");
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        setText("");
      }}
    >
      <GrowingCommentBox label="Add a comment" value={text} onChange={setText} buildSlug={null} ready={Boolean(text.trim())} sending={false} foot={foot} onGrown={onGrown} />
    </form>
  );
}

const draw = (box = <Box />) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>{box}</MemoryRouter>
    </QueryClientProvider>,
  );
const words = () => screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Add a comment" });
const post = () => screen.getByRole("button", { name: "Post" });
const type = (text: string) => fireEvent.change(words(), { target: { value: text } });

describe("GrowingCommentBox", () => {
  it("is one line at rest, with Post inside it", () => {
    draw();
    expect(words().style.height).toBe(tall(1));
    expect(words().closest("[data-comment-box]")).toBe(post().closest("[data-comment-box]"));
    expect(words().closest<HTMLElement>("[data-comment-box]")!.style.borderRadius).toBe(`${COMMENT_BOX.radius}px`);
  });

  it("is as tall as what is typed, line by line, and shorter again when lines go", () => {
    draw();
    for (const n of [2, 3, 7, 2]) {
      type(lines(n));
      expect(words().style.height).toBe(tall(n));
      expect(words().style.overflowY).toBe("hidden");
    }
  });

  it("stops at the window less 24 at each end, and then scrolls inside", () => {
    draw();
    type(lines(200));
    expect(words().style.height).toBe(`${window.innerHeight - 2 * COMMENT_BOX.windowEnd - 2 * COMMENT_BOX.paddingY}px`);
    expect(words().style.overflowY).toBe("auto");
  });

  it("stops under Close at the phone's foot, and says when it is more than a line", () => {
    const onGrown = vi.fn();
    draw(<Box foot onGrown={onGrown} />);
    expect(onGrown).toHaveBeenLastCalledWith(false);
    type(lines(200));
    expect(words().style.height).toBe(`${window.innerHeight - COMMENT_BOX.phoneTop - COMMENT_BOX.foot.below - 2 * COMMENT_BOX.paddingY}px`);
    expect(onGrown).toHaveBeenLastCalledWith(true);
    // A finger in it scrolls it, and does not move the viewer.
    expect(words().closest("[data-viewer-scroll]")).not.toBeNull();
  });

  it("lights Post once something is typed", () => {
    draw();
    expect(post().style.backgroundColor).toBe(t.control);
    expect(post()).toBeDisabled();
    type("One line.");
    expect(post().style.backgroundColor).toBe(t.brandAccent);
    expect(post()).toBeEnabled();
    type("   ");
    expect(post().style.backgroundColor).toBe(t.control);
  });

  it("is one line again after posting", () => {
    draw();
    type(lines(5));
    expect(words().style.height).toBe(tall(5));
    fireEvent.click(post());
    expect(words().value).toBe("");
    expect(words().style.height).toBe(tall(1));
    expect(post().style.backgroundColor).toBe(t.control);
  });
});
