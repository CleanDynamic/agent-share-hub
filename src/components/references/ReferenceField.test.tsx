import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ReferenceBox } from "@/components/social/commentControls";
import { BAKERY, seedBakery } from "@/dev/fixtures/connectedRecord";

import { ReferenceText } from "./ReferenceText";

const findPeople = vi.fn();
const findBuilds = vi.fn();
vi.mock("@/lib/references/search", () => ({ REFERENCE_ROWS: 5, findPeople: (query: string) => findPeople(query), findBuilds: (phrases: string[]) => findBuilds(phrases) }));

let kept = "";
function Box({ initial = "" }: { initial?: string }) {
  const [value, setValue] = useState(initial);
  kept = value;
  return <ReferenceBox label="Add a comment" value={value} onChange={setValue} buildSlug={BAKERY.slug} />;
}

function draw(initial?: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  seedBakery(client);
  const onEscape = vi.fn();
  document.addEventListener("keydown", onEscape, { capture: true });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <Box initial={initial} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  const box = screen.getByRole("textbox", { name: "Add a comment" }) as HTMLTextAreaElement;
  box.focus();
  return { box, onEscape };
}

const type = (box: HTMLTextAreaElement, value: string) => fireEvent.change(box, { target: { value } });

beforeEach(() => {
  findPeople.mockReset().mockResolvedValue([]);
  findBuilds.mockReset().mockResolvedValue([]);
});

describe("a box that completes references", () => {
  it("offers this build's step by its number and keeps its address, showing only the words", async () => {
    const { box } = draw();
    type(box, "See Step 4");
    const row = await screen.findByRole("option", { name: /Step 4 · Build the homepage/ });
    fireEvent.click(row);
    expect(box.value).toBe("See Step 4 · Build the homepage ");
    expect(kept).toBe("See [Step 4 · Build the homepage](/b2/bakery-homepage#node-b4) ");
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("puts steps before builds when a title is typed, and asks for people by handle", async () => {
    findBuilds.mockResolvedValue([{ id: "x", slug: "build-the-shop", title: "Build the shop" }]);
    findPeople.mockResolvedValue([{ id: "m", username: "maya", display_name: "Maya Kent", avatar_url: null }]);
    const { box } = draw();
    type(box, "Build the");
    await screen.findByRole("option", { name: /Build the shop/ });
    const names = screen.getAllByRole("option").map((option) => option.textContent);
    expect(names[0]).toContain("Step 4 · Build the homepage");
    expect(names[names.length - 1]).toContain("Build the shop");
    type(box, "ask @ma");
    fireEvent.click(await screen.findByRole("option", { name: /Maya Kent/ }));
    expect(kept).toBe("ask [@maya](/profile/maya) ");
  });

  it("works from the keyboard, and leaves Enter alone until a row is chosen", async () => {
    const { box } = draw();
    type(box, "Step 4");
    await screen.findByRole("listbox");
    expect(fireEvent.keyDown(box, { key: "Enter" })).toBe(true);
    expect(kept).toBe("Step 4");
    fireEvent.keyDown(box, { key: "ArrowDown" });
    expect(box.getAttribute("aria-activedescendant")).toBe(screen.getAllByRole("option", { selected: true })[0].id);
    expect(fireEvent.keyDown(box, { key: "Enter" })).toBe(false);
    expect(kept).toContain("(/b2/bakery-homepage#node-b4)");
  });

  it("closes on Escape without the dialog around it hearing, and when the box is left", async () => {
    const { box, onEscape } = draw();
    type(box, "Step 4");
    await screen.findByRole("listbox");
    fireEvent.keyDown(box, { key: "Escape" });
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(onEscape).not.toHaveBeenCalled();
    type(box, "Step 4 ");
    type(box, "Step 4");
    await screen.findByRole("listbox");
    fireEvent.blur(box);
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("asks nothing for ordinary words", async () => {
    const { box } = draw();
    type(box, "this works well");
    await new Promise((done) => setTimeout(done, 300));
    // Several words may start a title, one plain word may not: only the longer runs are asked for.
    for (const [phrases] of findBuilds.mock.calls) expect(phrases).not.toContain("well");
    type(box, "well");
    findBuilds.mockClear();
    await new Promise((done) => setTimeout(done, 300));
    expect(findBuilds).not.toHaveBeenCalled();
  });

  it("opens a comment for editing with words, not addresses", () => {
    const { box } = draw("See [Step 4 · Build the homepage](/b2/bakery-homepage#node-b4).");
    expect(box.value).toBe("See Step 4 · Build the homepage.");
  });
});

describe("the words as they are read", () => {
  it("draws a reference as a link in the text's own style", async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <p>
            <ReferenceText text="See [Step 4 · Build the homepage](/b2/bakery-homepage#node-b4) <b>now</b>" />
          </p>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    const link = screen.getByRole("link", { name: "Step 4 · Build the homepage" });
    expect(link).toHaveAttribute("href", "/b2/bakery-homepage#node-b4");
    expect(link.style.textDecoration).toBe("underline");
    expect(link.style.fontSize).toBe("");
    await waitFor(() => expect(link.closest("p")?.textContent).toBe("See Step 4 · Build the homepage <b>now</b>"));
  });
});
