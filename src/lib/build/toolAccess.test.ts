import { describe, expect, it } from "vitest";

import { cleanExtras } from "./tileExtras";
import { accessOfPermission, accessPatch, actsAsBuilder, toolAccessLine, toolAccessOf } from "./toolAccess";

describe("toolAccess (SW-07 P1): what a tool could do, and whose account", () => {
  it("maps each stored permission, delegated as Read and write with the builder's own account", () => {
    expect(accessOfPermission("read", undefined)).toEqual({ access: "read", account: null });
    expect(accessOfPermission("write", undefined)).toEqual({ access: "write", account: null });
    expect(accessOfPermission("delegated", undefined)).toEqual({ access: "write", account: "own" });
    expect(accessOfPermission(undefined, undefined)).toEqual({ access: null, account: null });
    expect(accessOfPermission("anything", "nobody")).toEqual({ access: null, account: null });
  });

  it("reads a stored account beside the permission; a stored account wins over delegated's", () => {
    expect(toolAccessOf({ permissions: "read", account: "shared" })).toEqual({ access: "read", account: "shared" });
    expect(toolAccessOf({ permissions: "delegated", account: "service" })).toEqual({ access: "write", account: "service" });
    expect(toolAccessOf(null)).toEqual({ access: null, account: null });
  });

  it("says the two answers as one line", () => {
    expect(toolAccessLine(toolAccessOf({ permissions: "delegated" }))).toBe("Read and write · The builder's own account");
    expect(toolAccessLine({ access: null, account: "none" })).toBe("No account");
    expect(toolAccessLine({ access: null, account: null })).toBe("");
  });

  it("acts as the builder only with Read and write on the builder's own account", () => {
    expect(actsAsBuilder(toolAccessOf({ permissions: "delegated" }))).toBe(true);
    expect(actsAsBuilder(toolAccessOf({ permissions: "write", account: "own" }))).toBe(true);
    expect(actsAsBuilder(toolAccessOf({ permissions: "write", account: "service" }))).toBe(false);
    expect(actsAsBuilder(toolAccessOf({ permissions: "read", account: "own" }))).toBe(false);
  });

  it("never rewrites a stored delegated saved unchanged, and writes only what changed", () => {
    expect(accessPatch({ permissions: "delegated" }, { access: "write", account: "own" })).toEqual({});
    expect(accessPatch({ permissions: "delegated" }, { access: "write", account: "shared" })).toEqual({ permissions: "write", account: "shared" });
    expect(accessPatch({ permissions: "delegated" }, { access: "read", account: "own" })).toEqual({ permissions: "read", account: "own" });
    expect(accessPatch({ permissions: "read" }, { access: "read", account: "none" })).toEqual({ account: "none" });
    expect(accessPatch({}, { access: null, account: null })).toEqual({});
  });

  it("is a key the tool's extras writer takes", () => {
    expect(cleanExtras("integration", { account: "service" })).toEqual({ account: "service" });
    expect(cleanExtras("integration", { account: "someone" })).toEqual({ account: null });
  });
});
