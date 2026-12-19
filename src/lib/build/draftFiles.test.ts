import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { CHECK_FAILED, filesStillPrivate, privateFilesLine, refusePrivateFiles, type DraftFilesClient } from "./draftFiles";

const B = "b0000000-0000-4000-8000-0000000006bb";

function fake(answer: { data: unknown; error: unknown }) {
  const calls: unknown[][] = [];
  const client = {
    from: (table: string) => ({
      select: (columns: string) => {
        calls.push(["select", table, columns]);
        const chain = {
          eq: (c: string, v: string) => (calls.push(["eq", c, v]), chain),
          order: (c: string, o: unknown) => (calls.push(["order", c, o]), Promise.resolve(answer)),
        };
        return chain;
      },
    }),
  } as unknown as DraftFilesClient;
  return { client, calls };
}

describe("files still private to a draft (MC-06 follow-up)", () => {
  it("reads only this build's checked files", async () => {
    const { client, calls } = fake({ data: [{ name: "chart.png" }], error: null });
    expect(await filesStillPrivate(B, client)).toEqual(["chart.png"]);
    expect(calls).toContainEqual(["select", "draft_files", "name"]);
    expect(calls).toContainEqual(["eq", "build_id", B]);
    expect(calls).toContainEqual(["eq", "state", "checked"]);
  });

  it("is empty until the migration is applied", async () => {
    const { client } = fake({ data: null, error: { code: "PGRST205" } });
    expect(await filesStillPrivate(B, client)).toEqual([]);
    await expect(refusePrivateFiles(B, client)).resolves.toBeUndefined();
  });

  it("stops Post on any other error, with no content in the log", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const { client } = fake({ data: null, error: { code: "57014", message: "secret text" } });
    await expect(refusePrivateFiles(B, client)).rejects.toThrow(CHECK_FAILED);
    expect(JSON.stringify(log.mock.calls)).not.toContain("secret text");
    log.mockRestore();
  });

  it("stops Post with one line naming the files", async () => {
    const { client } = fake({ data: [{ name: "chart.png" }, { name: "table.csv" }], error: null });
    await expect(refusePrivateFiles(B, client)).rejects.toThrow(
      "These files are still private to the draft and must be moved into the build before you post it: chart.png, table.csv."
    );
  });

  it("names three and counts the rest", () => {
    expect(privateFilesLine(["a", "b", "c", "d", "e"])).toBe(
      "These files are still private to the draft and must be moved into the build before you post it: a, b, c and 2 more."
    );
    expect(privateFilesLine(["a"])).toMatch(/^This file is still private/);
  });
});
