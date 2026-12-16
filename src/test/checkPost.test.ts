// CM-02 Part 1: check-post. A key in the words, in an attached copy, in a file's name, in a file, in a picture's saved details; what
// can't be checked; and that no value ever leaves the function.

import { deflateSync } from "node:zlib";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CHECK_POST_COPY, checkPost, ownsPath, type CheckDeps } from "../../supabase/functions/check-post/core";
import { FILE_MAX_BYTES, TEXT_MAX_BYTES, looksEncrypted } from "../../supabase/functions/check-post/files";
import { RATE_RULES } from "../../supabase/functions/_shared/rateLimit";

/** Every fake secret is built at run time, so no line of this file holds one. */
const anthropicKey = () => ["sk", "ant", "api03", "Zq8w".repeat(10)].join("-");
const githubToken = () => ["ghp", "A1b2".repeat(10)].join("_");

const enc = (text: string) => new TextEncoder().encode(text);
const ME = "user-1";
const PATH = `entries/${ME}/f1.txt`;

function deps(files: Record<string, Uint8Array | null> = {}, over: Partial<CheckDeps> = {}): CheckDeps {
  return { callerId: ME, readFile: async (path) => files[path] ?? null, withinLimit: async () => true, ...over };
}

const post = (extra: Record<string, unknown> = {}) => ({ kind: "post", text: "", attachments: [], names: {}, ...extra });

/** A PNG with the given chunks: signature, then each chunk as length, type, data and a CRC the reader does not check. */
function png(chunks: { type: string; data: Uint8Array }[]): Uint8Array {
  const parts: number[] = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  for (const { type, data } of [...chunks, { type: "IEND", data: new Uint8Array() }]) {
    parts.push((data.length >>> 24) & 255, (data.length >>> 16) & 255, (data.length >>> 8) & 255, data.length & 255);
    parts.push(...[...type].map((c) => c.charCodeAt(0)), ...data, 0, 0, 0, 0);
  }
  return new Uint8Array(parts);
}
const tEXt = (keyword: string, text: string) => ({ type: "tEXt", data: new Uint8Array([...enc(keyword), 0, ...enc(text)]) });

afterEach(() => vi.restoreAllMocks());

describe("the words", () => {
  it("lets a clean post and a clean reply through", async () => {
    expect((await checkPost(post({ text: "My Lovable app signs in locally but not after deployment" }), deps())).body).toEqual({ ok: true });
    expect((await checkPost({ kind: "reply", text: "Add the Vercel address to Redirect URLs." }, deps())).body).toEqual({ ok: true });
  });

  it("blocks a key in a post and names its kind only", async () => {
    const key = anthropicKey();
    const reply = await checkPost(post({ text: `It fails with ANTHROPIC_API_KEY=${key} set` }), deps());
    expect(reply.status).toBe(200);
    expect(reply.body).toMatchObject({ ok: false, found: [{ message: expect.stringMatching(/^An Anthropic API key in your post$|in your post$/) }] });
    expect(JSON.stringify(reply.body)).not.toContain(key);
    expect(JSON.stringify(reply.body)).not.toContain(key.slice(8, 20));
  });

  it("says 'your reply' for a reply", async () => {
    const reply = await checkPost({ kind: "reply", text: `Try ${githubToken()}` }, deps());
    expect(JSON.stringify(reply.body)).toContain("A GitHub token in your reply");
  });

  it("reads a key wrapped over two lines, as the scanner does", async () => {
    const key = anthropicKey();
    const reply = await checkPost(post({ text: `${key.slice(0, 30)}\n${key.slice(30)}"` }), deps());
    expect((reply.body as { ok: boolean }).ok).toBe(false);
  });
});

describe("attached copies", () => {
  it("blocks a key in an attached snapshot and says which piece", async () => {
    const key = anthropicKey();
    const attachments = [{ kind: "step", build_id: "b", node_id: "n", snapshot: { title: "Sign in", payload: { text: `export KEY=${key}` } } }];
    const reply = await checkPost(post({ attachments }), deps());
    expect(JSON.stringify(reply.body)).toMatch(/in the attached step/);
    expect(JSON.stringify(reply.body)).not.toContain(key);
  });

  it("names a session, a part, a build and a suggested edit by what they are", async () => {
    const key = anthropicKey();
    const kinds = ["session", "part", "build"] as const;
    const attachments = [...kinds.map((kind) => ({ kind, snapshot: { text: key } })), { kind: "step", snapshot: { suggestion: true, text: key } }];
    const reply = await checkPost(post({ attachments }), deps());
    const text = JSON.stringify(reply.body);
    for (const where of ["the attached session", "the attached part", "the attached build", "the suggested edit"]) expect(text).toContain(where);
  });

  it("does not read a published piece's reference: nothing is copied, so there is nothing to scan", async () => {
    const reply = await checkPost(post({ attachments: [{ kind: "step", build_id: "b", node_id: "n" }] }), deps());
    expect(reply.body).toEqual({ ok: true });
  });
});

describe("files", () => {
  it("blocks a key in a file's name without repeating the name", async () => {
    const key = anthropicKey();
    const name = `${key}.txt`;
    const reply = await checkPost(post({ attachments: [{ kind: "media", media_path: PATH, media_kind: "file" }], names: { [PATH]: name } }), deps({ [PATH]: enc("hello") }));
    const text = JSON.stringify(reply.body);
    expect(text).toContain("in the name of an attached file");
    expect(text).not.toContain(key);
  });

  it("blocks a key inside a text file and names the file", async () => {
    const key = anthropicKey();
    const reply = await checkPost(post({ attachments: [{ kind: "media", media_path: PATH, media_kind: "file" }], names: { [PATH]: "notes.txt" } }), deps({ [PATH]: enc(`line\nOPENAI_API_KEY=${key}\n`) }));
    const text = JSON.stringify(reply.body);
    expect(text).toMatch(/in the file notes\.txt/);
    expect(text).not.toContain(key);
  });

  it("reads the strings of a JSON workflow export one by one", async () => {
    const key = anthropicKey();
    const workflow = JSON.stringify({ nodes: [{ id: 1, widgets_values: [`Authorization: Bearer ${key}`] }] });
    const reply = await checkPost(post({ attachments: [{ kind: "media", media_path: PATH, media_kind: "file" }], names: { [PATH]: "workflow.json" } }), deps({ [PATH]: enc(workflow) }));
    expect((reply.body as { ok: boolean }).ok).toBe(false);
  });

  it("lets a clean file through", async () => {
    const reply = await checkPost(post({ attachments: [{ kind: "media", media_path: PATH, media_kind: "file" }], names: { [PATH]: "notes.md" } }), deps({ [PATH]: enc("# Notes\nNothing secret.") }));
    expect(reply.body).toEqual({ ok: true });
  });

  it("finds a key in the text a ComfyUI picture carries, in a tEXt and in a compressed zTXt chunk", async () => {
    const key = anthropicKey();
    const workflow = JSON.stringify({ "3": { inputs: { api_key: key, text: `use ${key}` } } });
    const plain = png([tEXt("prompt", workflow)]);
    const zipped = png([{ type: "zTXt", data: new Uint8Array([...enc("workflow"), 0, 0, ...deflateSync(Buffer.from(workflow))]) }]);
    for (const bytes of [plain, zipped]) {
      const path = `entries/${ME}/p.png`;
      const reply = await checkPost(post({ attachments: [{ kind: "media", media_path: path, media_kind: "image" }], names: { [path]: "render.png" } }), deps({ [path]: bytes }));
      const text = JSON.stringify(reply.body);
      expect(text).toContain("the details saved inside the file render.png");
      expect(text).not.toContain(key);
    }
  });

  it("lets a clean picture through", async () => {
    const path = `entries/${ME}/p.png`;
    const reply = await checkPost(post({ attachments: [{ kind: "media", media_path: path, media_kind: "image" }] }), deps({ [path]: png([tEXt("Software", "ComfyUI")]) }));
    expect(reply.body).toEqual({ ok: true });
  });
});

describe("what can't be checked", () => {
  const media = (name: string) => post({ attachments: [{ kind: "media", media_path: PATH, media_kind: "file" }], names: { [PATH]: name } });
  const refused = { ok: false, found: [], unchecked: [{ message: "We couldn't finish checking this file. It hasn't been shared." }] };

  it("says the exact words for an encrypted file", async () => {
    expect((await checkPost(media("secrets.txt.gpg"), deps({ [PATH]: enc("anything") }))).body).toEqual(refused);
    expect((await checkPost(media("backup.bin"), deps({ [PATH]: enc("Salted__abcdefgh") }))).body).toEqual(refused);
    const zip = new Uint8Array([0x50, 0x4b, 3, 4, 20, 0, 1, 0, 0, 0]);
    expect((await checkPost(media("export.dat"), deps({ [PATH]: zip }))).body).toEqual(refused);
  });

  it("refuses an archive it cannot open, a file over the limit and a file it cannot read", async () => {
    expect((await checkPost(media("project.zip"), deps({ [PATH]: enc("PK") }))).body).toEqual(refused);
    expect((await checkPost(media("big.log"), deps({ [PATH]: new Uint8Array(TEXT_MAX_BYTES + 1).fill(97) }))).body).toEqual(refused);
    expect((await checkPost(media("huge.mp4"), deps({ [PATH]: new Uint8Array(FILE_MAX_BYTES + 1) }))).body).toEqual(refused);
    expect((await checkPost(media("gone.txt"), deps({}))).body).toEqual(refused);
  });

  it("refuses a file under another person's folder, without reading it", async () => {
    const other = "entries/someone-else/f.txt";
    const readFile = vi.fn(async () => enc("hello"));
    const reply = await checkPost(post({ attachments: [{ kind: "media", media_path: other, media_kind: "file" }], names: { [other]: "a.txt" } }), deps({}, { readFile }));
    expect(reply.body).toEqual(refused);
    expect(readFile).not.toHaveBeenCalled();
    expect(ownsPath(ME, `entries/${ME}/../x/y.txt`)).toBe(false);
  });

  it("a PNG chunk that will not inflate can't be checked", async () => {
    const path = `entries/${ME}/p.png`;
    const bad = png([{ type: "zTXt", data: new Uint8Array([...enc("workflow"), 0, 0, 1, 2, 3, 4]) }]);
    const reply = await checkPost(post({ attachments: [{ kind: "media", media_path: path, media_kind: "image" }] }), deps({ [path]: bad }));
    expect(reply.body).toMatchObject({ ok: false, unchecked: [{ message: CHECK_POST_COPY.unchecked }] });
  });

  it("looksEncrypted reads a PDF's /Encrypt entry", () => {
    expect(looksEncrypted("a.pdf", enc("%PDF-1.7\n1 0 obj << /Encrypt 5 0 R >>"))).toBe(true);
    expect(looksEncrypted("a.pdf", enc("%PDF-1.7\n1 0 obj << /Type /Catalog >>"))).toBe(false);
  });
});

describe("the call", () => {
  it("refuses a body it cannot read, and a call over the hourly limit", async () => {
    expect((await checkPost("nope", deps())).status).toBe(400);
    expect((await checkPost({ kind: "other", text: "" }, deps())).status).toBe(400);
    expect((await checkPost(post({ text: "hi" }), deps({}, { withinLimit: async () => false }))).status).toBe(429);
    expect(RATE_RULES["check-post"]).toEqual({ limit: 120, windowSeconds: 3600 });
  });

  it("calls no provider and logs nothing that was found", async () => {
    const key = anthropicKey();
    const token = githubToken();
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const logs = (["log", "info", "warn", "error", "debug"] as const).map((method) => vi.spyOn(console, method).mockImplementation(() => undefined));
    const attachments = [
      { kind: "step", snapshot: { text: token } },
      { kind: "media", media_path: PATH, media_kind: "file" },
    ];
    await checkPost(post({ text: key, attachments, names: { [PATH]: "x.txt" } }), deps({ [PATH]: enc(`TOKEN=${key}`) }));
    expect(fetchSpy).not.toHaveBeenCalled();
    for (const spy of logs) {
      for (const call of spy.mock.calls) expect(JSON.stringify(call)).not.toMatch(new RegExp(`${key.slice(0, 12)}|${token.slice(0, 8)}`));
    }
  });
});
