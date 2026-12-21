import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ThemeProvider } from "@/contexts/ThemeContext";
import { seedBakery } from "@/dev/fixtures/connectedRecord";

import EmbedPiece, { EMBED_COPY } from "./EmbedPiece";

function draw(address: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  seedBakery(client);
  render(
    <QueryClientProvider client={client}>
      <ThemeProvider>
        <MemoryRouter initialEntries={[address]}>
          <Routes>
            <Route path="/embed/b2/:slug" element={<EmbedPiece />} />
          </Routes>
        </MemoryRouter>
      </ThemeProvider>
    </QueryClientProvider>,
  );
}

afterEach(() => vi.restoreAllMocks());

describe("the embed", () => {
  it("draws the piece and where it is from", () => {
    draw("/embed/b2/bakery-homepage#node-b4");
    expect(screen.getByTestId("embed-piece")).toHaveTextContent("Build the homepage");
    expect(screen.getByTestId("embed-source")).toHaveTextContent("Bakery homepage · @maya · OpenBuilds");
    expect(screen.getByTestId("embed-source")).toHaveAttribute("href", "/b2/bakery-homepage#node-b4");
  });

  it("only copies: its menu writes nothing and signs nobody in", async () => {
    draw("/embed/b2/bakery-homepage#node-b4");
    fireEvent.keyDown(screen.getAllByRole("button", { name: /options/i })[0], { key: "Enter" });
    const items = (await screen.findAllByRole("menuitem")).map((item) => item.textContent);
    expect(items).toEqual(["Copy", "Copy link"]);
  });

  it("opens every link in a new tab", () => {
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    draw("/embed/b2/bakery-homepage#node-b4");
    expect(fireEvent.click(screen.getByTestId("embed-source"))).toBe(false);
    expect(open).toHaveBeenCalledWith(expect.stringContaining("/b2/bakery-homepage#node-b4"), "_blank", "noopener");
  });

  it("says so when the piece is gone", () => {
    draw("/embed/b2/bakery-homepage#node-gone");
    expect(screen.getByText(EMBED_COPY.gone)).toBeInTheDocument();
  });

  it("has no sign-in or terms dialog over it", () => {
    const app = readFileSync("src/App.tsx", "utf8");
    for (const host of ["SignInDialogHost", "SessionListener", "AcceptTermsDialog"]) expect(app).toContain(`<NotEmbedded><${host} /></NotEmbedded>`);
  });
});
