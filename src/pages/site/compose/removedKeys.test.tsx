// CS-12: "1 key removed on import" on the Sessions row of a draft that took in an import the connector removed keys from.

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const readRemovedKeys = vi.fn();
vi.mock("@/lib/build/imports", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/lib/build/imports")>()), readRemovedKeys: (id: string) => readRemovedKeys(id) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { keysRemovedLine } from "@/lib/build/imports";
import { RemovedKeysProvider, useRemovedKeysLine } from "./removedKeys";

function Row({ sessionKey }: { sessionKey: string }) {
  return <span data-testid={`row-${sessionKey}`}>{useRemovedKeysLine(sessionKey) ?? "nothing"}</span>;
}

function show() {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RemovedKeysProvider buildId="b1">
        <Row sessionKey="imp-1" />
        <Row sessionKey="imp-2" />
        <Row sessionKey="typed-9" />
      </RemovedKeysProvider>
    </QueryClientProvider>,
  );
}

describe("keys removed on import", () => {
  it("says it in the singular and the plural", () => {
    expect(keysRemovedLine(1)).toBe("1 key removed on import");
    expect(keysRemovedLine(3)).toBe("3 keys removed on import");
  });

  it("names each kind once by its shared label, and an unknown kind by its id (FX-03)", () => {
    expect(keysRemovedLine(3, ["openai_key", "github_token", "openai_key"])).toBe("3 keys removed on import: an OpenAI key, a GitHub token");
    expect(keysRemovedLine(1, ["private_key_block"])).toBe("1 key removed on import: a private key");
    expect(keysRemovedLine(2, ["netlify_token", "retired_kind"])).toBe("2 keys removed on import: a Netlify token, retired_kind");
  });

  it("is drawn on the session the import became, and on no other", async () => {
    readRemovedKeys.mockResolvedValue({ "imp-1": 1, "imp-2": 3 });
    show();
    expect(await screen.findByText("1 key removed on import")).toBeTruthy();
    expect(screen.getByTestId("row-imp-2").textContent).toBe("3 keys removed on import");
    expect(screen.getByTestId("row-typed-9").textContent).toBe("nothing");
  });

  it("says nothing when none was removed", async () => {
    readRemovedKeys.mockResolvedValue({});
    show();
    await vi.waitFor(() => expect(readRemovedKeys).toHaveBeenCalledWith("b1"));
    expect(screen.getByTestId("row-imp-1").textContent).toBe("nothing");
  });
});
