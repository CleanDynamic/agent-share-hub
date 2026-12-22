// CN-08 H16: a harness, a model, a tool, a result kind and a dataset each lead to Builds with that one filter, its count and Clear all.

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { beforeEach, expect, it, vi } from "vitest";

vi.mock("@/lib/errors/report", () => ({ reportError: vi.fn() }));
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: vi.fn(), auth: { getSession: vi.fn(async () => ({ data: { session: null } })) } } }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: null, loading: false }) }));
const gallery = vi.hoisted(() => ({
  listBuildsTable: vi.fn(),
  getGalleryStats: vi.fn(async () => ({ inGallery: 600, reproducedThisWeek: 0, weeklyGoal: null, freshPct: 0 })),
  countGalleryLenses: vi.fn(async () => ({ all: 2, proven: 0, rebuilt: 0, unsolved: 0 })),
  getClassificationFacets: vi.fn(async () => ({ live: true, counts: {} })),
  getGalleryFacets: vi.fn(async () => ({ roles: [], tools: [], patterns: [], patternsLive: false })),
  getCountSpread: vi.fn(async () => null),
  getModelCounts: vi.fn(async () => null),
  countBuildsTable: vi.fn(async () => 2),
  getDatasetTitle: vi.fn(async () => "Ticket labels"),
}));
vi.mock("@/lib/build/gallery", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/lib/build/gallery")>()), ...gallery }));

import { harnessHref, modelHref } from "@/lib/build/buildsLinks";
import { galleryHref } from "@/lib/build/galleryParams";

import BuildsPage from "./BuildsPage";

const build = (n: number) => ({
  id: `b${n}`, slug: `b${n}`, title: `Build ${n}`, shape: "app", madeWith: ["Claude Code"], reproductionCount: n, lastConfirmedAt: null, lastConfirmedModel: null,
  publishedAt: null, rebuildCount: 0, maker: { handle: "kit", name: null }, open: { count: 0, reward: null },
});

const DATASET = "11111111-1111-4111-8111-111111111111";

let address = "";
function Where() {
  const location = useLocation();
  address = `${location.pathname}${location.search}`;
  return null;
}

beforeEach(() => {
  globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;
  window.matchMedia = ((query: string) => ({ matches: query.includes("min-width"), media: query, addEventListener: () => undefined, removeEventListener: () => undefined, addListener: () => undefined, removeListener: () => undefined, onchange: null, dispatchEvent: () => false })) as unknown as typeof window.matchMedia;
  gallery.listBuildsTable.mockReset();
  gallery.listBuildsTable.mockResolvedValue({ builds: [build(1), build(2)], total: 2 });
});

it.each([
  ["a harness", harnessHref("Claude Code"), { tool: "claude-code" }],
  ["a model", modelHref("claude-opus-5-5"), { worksOn: "opus-5-5" }],
  ["a tool", galleryHref({ tool: "vercel" }), { tool: "vercel" }],
  ["a result kind", galleryHref({ facets: ["built:web-app"] }), { facets: ["built:web-app"] }],
  ["a dataset", galleryHref({ dataset: DATASET }), { dataset: DATASET }],
])("%s opens Builds with only its filter, the count and Clear all", async (_name, href, asked) => {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[href as string]}>
        <Where />
        <BuildsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  await waitFor(() => expect(screen.getByTestId("builds-count").textContent).toMatch(/^2 /));
  expect(gallery.listBuildsTable).toHaveBeenCalledWith(expect.objectContaining(asked));
  const options = gallery.listBuildsTable.mock.calls[0][0] as Record<string, unknown>;
  const set = ["tool", "worksOn", "dataset", "role", "shape", "query", "minutes"].filter((key) => options[key] !== undefined);
  expect([...set, ...((options.facets as string[] | undefined) ?? []).map(() => "facets")]).toEqual(Object.keys(asked));
  expect(screen.getAllByRole("button", { name: /^Remove/ })).toHaveLength(1);
  fireEvent.click(screen.getByRole("button", { name: "Clear all" }));
  await waitFor(() => expect(address).toBe("/builds"));
});
