/* CN-07 (H10): Post and reply posts the build, then its reply, in one act; Post leaves the topic alone; a reply that didn't send is
   sent again without posting the build again. */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", async () => (await import("@/lib/build/__audit__/fakeSupabase")).clientModule);
const TOPIC = "11111111-1111-4111-8111-111111111111";
const postBuildReply = vi.hoisted(() => vi.fn());
vi.mock("@/lib/openbuilds/buildReply", async (real) => ({ ...(await real<object>()), readReplyTarget: async (id: string) => ({ id, title: "Keeping layouts consistent" }), postBuildReply }));
const publish = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/useComposeBuild", async (real) => {
  const module = await real<{ useComposeBuild: (...args: unknown[]) => object }>();
  return { ...module, useComposeBuild: (...args: unknown[]) => ({ ...module.useComposeBuild(...args), publish }) };
});
const toast = vi.hoisted(() => Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn(), dismiss: vi.fn() }));
vi.mock("sonner", async (real) => ({ ...(await real<object>()), toast }));

import { AuthProvider } from "@/contexts/AuthContext";
import { REPO_SCHEMA, startAuditBackend } from "@/lib/build/__audit__/fakeSupabase";

import { useComposePage } from "./ComposePage";
import * as model from "@/pages/site/compose/composeModel";

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return (
    <MemoryRouter initialEntries={[`/compose/new?reply=${TOPIC}`]}>
      <QueryClientProvider client={client}>
        <AuthProvider>
          <Routes>
            <Route path="/compose/new" element={children} />
          </Routes>
        </AuthProvider>
      </QueryClientProvider>
    </MemoryRouter>
  );
}

beforeEach(() => {
  startAuditBackend({ schema: REPO_SCHEMA });
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  vi.spyOn(model, "missingForPublish").mockReturnValue([]);
  publish.mockReset().mockResolvedValue({ id: "build-1" });
  postBuildReply.mockReset().mockResolvedValue("reply-1");
  toast.error.mockReset();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const open = async () => {
  const { result } = renderHook(() => useComposePage(), { wrapper });
  await waitFor(() => expect(result.current.viewProps.answering).toEqual({ words: "Answering", label: "Keeping layouts consistent", href: `/openbuilds/topics/${TOPIC}` }));
  return result;
};

describe("CN-07: posting a build that answers a topic", () => {
  it("Post and reply posts the build, then the reply carrying it", async () => {
    const page = await open();
    act(() => page.current.viewProps.onPublish({ reply: true }));
    await waitFor(() => expect(postBuildReply).toHaveBeenCalledWith(TOPIC, "build-1"));
    expect(publish).toHaveBeenCalledTimes(1);
    expect(publish.mock.invocationCallOrder[0]).toBeLessThan(postBuildReply.mock.invocationCallOrder[0]);
  });

  it("Post posts the build and no reply", async () => {
    const page = await open();
    act(() => page.current.viewProps.onPublish());
    await waitFor(() => expect(publish).toHaveBeenCalledTimes(1));
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(postBuildReply).not.toHaveBeenCalled();
  });

  it("a reply that didn't send is sent again alone", async () => {
    postBuildReply.mockRejectedValueOnce(new Error("down"));
    const page = await open();
    act(() => page.current.viewProps.onPublish({ reply: true }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(1));
    act(() => toast.error.mock.calls[0][1].action.onClick());
    await waitFor(() => expect(postBuildReply).toHaveBeenCalledTimes(2));
    expect(publish).toHaveBeenCalledTimes(1);
  });
});
