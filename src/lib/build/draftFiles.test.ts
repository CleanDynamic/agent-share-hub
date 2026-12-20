import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("./media", () => ({ uploadMedia: vi.fn(), deleteMedia: vi.fn() }));

import { CHECK_FAILED, DRAFT_FILES_COPY, filesStillPrivate, privateFilesLine, refusePrivateFiles, type DraftFilesClient, type DraftFilesMover } from "./draftFiles";

const B = "b0000000-0000-4000-8000-0000000006bb";
const U = "u0000000-0000-4000-8000-0000000006aa";

interface Row { id: string; name: string; path: string; media_type: string }
const row = (id: string, name: string): Row => ({ id, name, path: `${U}/${B}/${id.padEnd(64, "0")}`, media_type: name.endsWith(".png") ? "image/png" : "text/csv" });

interface Setup {
  files?: { data: unknown; error: unknown };
  /** release_draft_file: missing before MC-14, else the path for a file id (null when not the caller's). */
  release?: "missing" | ((id: string) => { data: unknown; error: unknown });
  download?: (path: string) => { data: unknown; error: unknown };
  pieces?: (name: string) => Array<{ id: string; payload?: Record<string, unknown> }>;
  /** build_nodes update: refused when it returns an error. */
  write?: () => { data: unknown; error: unknown };
}

function fake(setup: Setup = {}) {
  const calls: unknown[][] = [];
  const chain = (table: string) => {
    const filters: Array<[string, unknown]> = [];
    const self: Record<string, unknown> = {};
    let writing = false;
    self.update = (...a: unknown[]) => {
      calls.push(["update", table, ...a]);
      writing = true;
      return self;
    };
    for (const m of ["select", "eq", "order", "limit"]) {
      self[m] = (...a: unknown[]) => {
        calls.push([m, table, ...a]);
        if (m === "eq") filters.push([a[0] as string, a[1]]);
        return self;
      };
    }
    self.then = (resolve: (v: unknown) => unknown) => {
      if (table === "draft_files") return Promise.resolve(setup.files ?? { data: [], error: null }).then(resolve);
      if (writing) return Promise.resolve(setup.write?.() ?? { data: null, error: null }).then(resolve);
      const name = filters.find(([c]) => c === "payload->>title")?.[1] as string;
      return Promise.resolve({ data: setup.pieces?.(name) ?? [], error: null }).then(resolve);
    };
    return self;
  };
  const client = {
    from: (table: string) => chain(table),
    rpc: (fn: string, args: Record<string, unknown>) => {
      calls.push(["rpc", fn, args._file_id]);
      if (setup.release === "missing" || setup.release === undefined) return Promise.resolve({ data: null, error: { code: "PGRST202" } });
      if (args._file_id === "00000000-0000-0000-0000-000000000000") return Promise.resolve({ data: null, error: null });
      return Promise.resolve(setup.release(args._file_id as string));
    },
    storage: {
      from: (bucket: string) => ({
        download: (path: string) => (calls.push(["download", bucket, path]), Promise.resolve(setup.download?.(path) ?? { data: new Blob(["x"]), error: null })),
        remove: (paths: string[]) => (calls.push(["remove", bucket, ...paths]), Promise.resolve({ data: [], error: null })),
      }),
    },
  } as unknown as DraftFilesClient;
  const uploads: Array<{ nodeId: string | null; name: string; type: string }> = [];
  const undone: string[] = [];
  const mover: DraftFilesMover = {
    upload: async ({ nodeId, file }) => {
      if (file.name === "tool.exe") throw new Error("refused");
      uploads.push({ nodeId, name: file.name, type: file.type });
      return { id: `m-${file.name}` };
    },
    undo: async (id) => void undone.push(id),
  };
  return { client, calls, uploads, undone, mover };
}

describe("files still private to a draft", () => {
  it("reads only this build's checked files", async () => {
    const { client, calls } = fake({ files: { data: [row("f1", "chart.png")], error: null } });
    expect(await filesStillPrivate(B, client)).toEqual(["chart.png"]);
    expect(calls).toContainEqual(["select", "draft_files", "id, name, path, media_type"]);
    expect(calls).toContainEqual(["eq", "draft_files", "build_id", B]);
    expect(calls).toContainEqual(["eq", "draft_files", "state", "checked"]);
  });

  it("is empty until MC-06 is applied, and Post goes ahead", async () => {
    const { client } = fake({ files: { data: null, error: { code: "PGRST205" } } });
    expect(await filesStillPrivate(B, client)).toEqual([]);
    await expect(refusePrivateFiles(B, client)).resolves.toBeUndefined();
  });

  it("stops Post on any other error, with no content in the log", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const { client } = fake({ files: { data: null, error: { code: "57014", message: "secret text" } } });
    await expect(refusePrivateFiles(B, client)).rejects.toThrow(CHECK_FAILED);
    expect(JSON.stringify(log.mock.calls)).not.toContain("secret text");
    log.mockRestore();
  });

  it("names three and counts the rest", () => {
    expect(privateFilesLine(["a", "b", "c", "d", "e"])).toBe(
      "These files are still private to the draft and must be moved into the build before you post it: a, b, c and 2 more."
    );
    expect(privateFilesLine(["a"])).toMatch(/^This file is still private/);
  });
});

describe("Post moves them into the build (MC-14)", () => {
  it("before MC-14 is applied, moves nothing and stops naming every file, as before", async () => {
    const { client, mover, uploads } = fake({ files: { data: [row("f1", "chart.png"), row("f2", "table.csv")], error: null }, release: "missing" });
    await expect(refusePrivateFiles(B, client, mover)).rejects.toThrow(
      "These files are still private to the draft and must be moved into the build before you post it: chart.png, table.csv."
    );
    expect(uploads).toEqual([]);
  });

  it("copies each into the build's media, on the File piece of that name, releases the row and removes the private copy", async () => {
    const files = [row("f1", "chart.png"), row("f2", "table.csv")];
    const { client, calls, mover, uploads } = fake({
      files: { data: files, error: null },
      release: (id) => ({ data: files.find((f) => f.id === id)!.path, error: null }),
      pieces: (name) => (name === "chart.png" ? [{ id: "n-chart" }] : [{ id: "n1" }, { id: "n2" }]),
    });
    await expect(refusePrivateFiles(B, client, mover)).resolves.toBeUndefined();
    // One piece named chart.png keeps it; two named table.csv: neither is guessed, the file is the build's.
    expect(uploads).toEqual([{ nodeId: "n-chart", name: "chart.png", type: "image/png" }, { nodeId: null, name: "table.csv", type: "text/csv" }]);
    expect(calls).toContainEqual(["rpc", "release_draft_file", "f1"]);
    expect(calls).toContainEqual(["remove", "draft-files", files[0].path]);
    expect(calls).toContainEqual(["remove", "draft-files", files[1].path]);
    expect(calls).toContainEqual(["eq", "build_nodes", "type", "document"]);
  });

  it("stops only for a file the move could not take, and says which; the others are moved", async () => {
    const files = [row("f1", "chart.png"), row("f2", "tool.exe"), row("f3", "lost.csv")];
    const { client, mover, uploads, calls } = fake({
      files: { data: files, error: null },
      release: (id) => ({ data: files.find((f) => f.id === id)!.path, error: null }),
      download: (path) => (path === files[2].path ? { data: null, error: { code: "404" } } : { data: new Blob(["x"]), error: null }),
    });
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(refusePrivateFiles(B, client, mover)).rejects.toThrow(DRAFT_FILES_COPY.notMoved(["tool.exe", "lost.csv"]));
    log.mockRestore();
    expect(uploads.map((u) => u.name)).toEqual(["chart.png"]);
    // A file not taken keeps its private row and object.
    expect(calls).not.toContainEqual(["rpc", "release_draft_file", "f2"]);
    expect(calls).not.toContainEqual(["remove", "draft-files", files[1].path]);
  });

  it("takes the copy back when the private row will not release, so no file is held twice", async () => {
    const { client, mover, undone } = fake({ files: { data: [row("f1", "chart.png")], error: null }, release: () => ({ data: null, error: null }) });
    await expect(refusePrivateFiles(B, client, mover)).rejects.toThrow(DRAFT_FILES_COPY.notMoved(["chart.png"]));
    expect(undone).toEqual(["m-chart.png"]);
  });

  it("points the File piece at the moved copy, keeping the rest of its payload, so the posted build shows it", async () => {
    const files = [row("f1", "chart.png")];
    const { client, calls } = fake({
      files: { data: files, error: null },
      release: (id) => ({ data: files.find((f) => f.id === id)!.path, error: null }),
      pieces: () => [{ id: "n-chart", payload: { title: "chart.png", made_by: "s1" } }],
    });
    await expect(refusePrivateFiles(B, client, fake().mover)).resolves.toBeUndefined();
    expect(calls).toContainEqual(["update", "build_nodes", { payload: { title: "chart.png", made_by: "s1", media_id: "m-chart.png" } }]);
    expect(calls).toContainEqual(["eq", "build_nodes", "id", "n-chart"]);
  });

  it("when the piece will not take the copy, takes the copy back and leaves the file private", async () => {
    const files = [row("f1", "chart.png")];
    const { client, calls, mover, undone } = fake({
      files: { data: files, error: null },
      release: (id) => ({ data: files.find((f) => f.id === id)!.path, error: null }),
      pieces: () => [{ id: "n-chart", payload: { title: "chart.png" } }],
      write: () => ({ data: null, error: { code: "42501" } }),
    });
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(refusePrivateFiles(B, client, mover)).rejects.toThrow(DRAFT_FILES_COPY.notMoved(["chart.png"]));
    log.mockRestore();
    expect(undone).toEqual(["m-chart.png"]);
    expect(calls).not.toContainEqual(["rpc", "release_draft_file", "f1"]);
  });

  it("when the row will not release, puts the piece back as it was", async () => {
    const { client, calls, mover } = fake({
      files: { data: [row("f1", "chart.png")], error: null },
      release: () => ({ data: null, error: null }),
      pieces: () => [{ id: "n-chart", payload: { title: "chart.png", media_id: "old" } }],
    });
    await expect(refusePrivateFiles(B, client, mover)).rejects.toThrow(DRAFT_FILES_COPY.notMoved(["chart.png"]));
    const writes = calls.filter((c) => c[0] === "update");
    expect(writes).toEqual([
      ["update", "build_nodes", { payload: { title: "chart.png", media_id: "m-chart.png" } }],
      ["update", "build_nodes", { payload: { title: "chart.png", media_id: "old" } }],
    ]);
  });

  it("says one file as one", () => {
    expect(DRAFT_FILES_COPY.notMoved(["a.png"])).toBe("This file could not be moved into the build, so nothing was posted: a.png. Try posting again, or remove it from the draft.");
  });
});
