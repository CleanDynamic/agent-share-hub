import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { ThemeProvider } from "@/contexts/ThemeContext";
import { BAKERY, connectedRecord, seedBakery } from "@/dev/fixtures/connectedRecord";

import { withLinks } from "./postCardModel";
import { UnfoldedPiece } from "./UnfoldedPiece";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: null, isLoggedIn: false, loading: false }) }));

function draw(to: string, seed: (client: QueryClient) => void = seedBakery) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  seed(client);
  return render(
    <QueryClientProvider client={client}>
      <ThemeProvider>
        <MemoryRouter>
          <UnfoldedPiece to={to} />
        </MemoryRouter>
      </ThemeProvider>
    </QueryClientProvider>,
  );
}

describe("a pasted link as a card", () => {
  it("draws a step with the attached step's own card and its menu", () => {
    draw("/b2/bakery-homepage#node-b4");
    expect(screen.getByTestId("attached-step")).toHaveTextContent("Build the homepage");
    expect(screen.getAllByRole("button", { name: /options|more/i }).length).toBeGreaterThan(0);
    expect(screen.queryByTestId("unfolded-link")).toBeNull();
  });

  it("stays a link when the build no longer has the piece, or is a draft", () => {
    const { unmount } = draw("/b2/bakery-homepage#node-gone");
    expect(screen.getByRole("link")).toHaveAttribute("href", "/b2/bakery-homepage#node-gone");
    unmount();
    draw("/b2/bakery-homepage#node-b4", (client) => {
      const record = connectedRecord();
      client.setQueryData(["build", "getBuildBySlug", BAKERY.slug], { ...record, build: { ...record.build, status: "draft" } });
      client.setQueryData(["build", "getMediaForBuild", BAKERY.id], []);
    });
    expect(screen.queryByTestId("attached-step")).toBeNull();
    expect(screen.getByRole("link")).toBeInTheDocument();
  });

  it("goes after what the post attached", () => {
    const file = { kind: "file" as const, key: "p:0", name: "notes.txt", href: null };
    const { text, attachments } = withLinks("p", "Same here https://openbuilds.ai/b2/bakery-homepage#node-b4", [file]);
    expect(text).toBe("Same here");
    expect(attachments).toEqual([file, { kind: "link", key: "p:/b2/bakery-homepage#node-b4", to: "/b2/bakery-homepage#node-b4" }]);
  });
});
