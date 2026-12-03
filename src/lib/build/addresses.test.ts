import { describe, expect, it } from "vitest";

import { parseAddress, pieceAddress, pieceHash } from "./addresses";

describe("pieceAddress", () => {
  it("writes each kind", () => {
    expect(pieceAddress("bakery", { kind: "node", id: "n1" })).toBe("/b2/bakery#node-n1");
    expect(pieceAddress("bakery", { kind: "session", id: "typed-0b1c" })).toBe("/b2/bakery#session-typed-0b1c");
    expect(pieceAddress("bakery", { kind: "part", id: "ws-1" })).toBe("/b2/bakery#part-ws-1");
    expect(pieceAddress("bakery", { kind: "comment", id: "c9" })).toBe("/b2/bakery#comment-c9");
    expect(pieceAddress("bakery", { kind: "comments" })).toBe("/b2/bakery#comments");
  });

  it("has nothing to write without a slug or an id", () => {
    expect(pieceAddress("", { kind: "node", id: "n1" })).toBeNull();
    expect(pieceAddress(null, { kind: "comments" })).toBeNull();
    expect(pieceAddress("bakery", { kind: "session", id: "" })).toBeNull();
  });

  it("encodes an id so it reads back", () => {
    const hash = pieceHash({ kind: "part", id: "Fast / loose #1" });
    expect(hash).toBe("#part-Fast%20%2F%20loose%20%231");
    expect(parseAddress(hash)).toEqual({ kind: "part", id: "Fast / loose #1" });
  });
});

describe("parseAddress", () => {
  it("reads each kind", () => {
    expect(parseAddress("#node-n1")).toEqual({ kind: "node", id: "n1" });
    expect(parseAddress("#session-typed-0b1c")).toEqual({ kind: "session", id: "typed-0b1c" });
    expect(parseAddress("#part-ws-1")).toEqual({ kind: "part", id: "ws-1" });
    expect(parseAddress("#comment-c9")).toEqual({ kind: "comment", id: "c9" });
    expect(parseAddress("#comments")).toEqual({ kind: "comments" });
  });

  it("reads the older #workstream- as a part", () => {
    expect(parseAddress("#workstream-ws-1")).toEqual({ kind: "part", id: "ws-1" });
  });

  it("keeps #comments and #comment-<id> apart", () => {
    expect(parseAddress("#comments")?.kind).toBe("comments");
    expect(parseAddress("#comment-1")?.kind).toBe("comment");
  });

  it("is null for nothing, an empty id, another hash or a broken escape", () => {
    expect(parseAddress("")).toBeNull();
    expect(parseAddress(null)).toBeNull();
    expect(parseAddress(undefined)).toBeNull();
    expect(parseAddress("#")).toBeNull();
    expect(parseAddress("#node-")).toBeNull();
    expect(parseAddress("#top")).toBeNull();
    expect(parseAddress("#session-%E0%A4%A")).toBeNull();
  });
});
