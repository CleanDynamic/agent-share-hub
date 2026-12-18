// G10: the durable per-IP limit, as the edge functions call it. The database is faked (the `hit` seam); what is claimed
// is which address is counted, that no raw address is stored, and what a caller over the limit gets.

import { describe, expect, it, vi } from "vitest";

import { bucketFor, clientIp, limitByIp } from "../../../supabase/functions/_shared/rateLimit.ts";

const request = (headers: Record<string, string>) => new Request("https://fn.test/x", { method: "POST", headers: { origin: "https://openbuilds.ai", ...headers } });

describe("clientIp", () => {
  it("prefers Cloudflare's address, then x-real-ip, then the first x-forwarded-for entry", () => {
    expect(clientIp(request({ "cf-connecting-ip": "203.0.113.1", "x-real-ip": "203.0.113.2", "x-forwarded-for": "203.0.113.3" }))).toBe("203.0.113.1");
    expect(clientIp(request({ "x-real-ip": "203.0.113.2", "x-forwarded-for": "203.0.113.3" }))).toBe("203.0.113.2");
    expect(clientIp(request({ "x-forwarded-for": " 203.0.113.3 , 10.0.0.1" }))).toBe("203.0.113.3");
    expect(clientIp(request({}))).toBe("unknown");
  });

  it("caps what it reads, so a long header is not a long key", () => {
    expect(clientIp(request({ "x-forwarded-for": "a".repeat(500) })).length).toBeLessThanOrEqual(64);
  });
});

describe("bucketFor", () => {
  it("names the function and a hash of the address, never the address", async () => {
    const bucket = await bucketFor("import-github-readme", "203.0.113.1");
    expect(bucket).toMatch(/^import-github-readme:[0-9a-f]{64}$/);
    expect(bucket).not.toContain("203.0.113.1");
    expect(await bucketFor("import-github-readme", "203.0.113.1")).toBe(bucket);
    expect(await bucketFor("generate-ai-pdf", "203.0.113.1")).not.toBe(bucket);
  });
});

describe("limitByIp", () => {
  const rule = { limit: 3, windowSeconds: 600 };

  it("lets a caller under the limit through", async () => {
    const hit = vi.fn(async () => true);
    await expect(limitByIp(request({ "cf-connecting-ip": "203.0.113.1" }), "fn", rule, { hit })).resolves.toBeNull();
    expect(hit).toHaveBeenCalledWith(expect.stringMatching(/^fn:[0-9a-f]{64}$/), 3, 600);
  });

  it("answers a caller over the limit 429, in the one error shape, with Retry-After and the site's CORS", async () => {
    const res = await limitByIp(request({ "cf-connecting-ip": "203.0.113.1" }), "fn", rule, { hit: async () => false });
    expect(res!.status).toBe(429);
    expect(await res!.json()).toEqual({ error: "Too many requests. Try again later." });
    expect(res!.headers.get("Retry-After")).toBe("600");
    expect(res!.headers.get("Access-Control-Allow-Origin")).toBe("https://openbuilds.ai");
  });

  it("lets the call through and logs, without the address, when the store cannot answer", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await limitByIp(request({ "cf-connecting-ip": "203.0.113.1" }), "fn", rule, { hit: async () => { throw new Error("db down"); } });
    expect(res).toBeNull();
    expect(error).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(error.mock.calls)).not.toContain("203.0.113.1");
    error.mockRestore();
  });
});

// ── Each function, wired (one block per function, added with its commit) ──

import { readFileSync } from "node:fs";
import { RATE_RULES } from "../../../supabase/functions/_shared/rateLimit.ts";

const source = (fn: string) => readFileSync(`supabase/functions/${fn}/index.ts`, "utf8");

/** For a function whose handler is inline: the limit is checked, and answered, before the body is read. */
function limitedBeforeBody(fn: string) {
  const code = source(fn);
  const call = code.indexOf(`limitByIp(req, "${fn}", RATE_RULES["${fn}"], store)`);
  expect(call, "limitByIp call").toBeGreaterThan(-1);
  expect(code.indexOf("readBody(req")).toBeGreaterThan(call);
  expect(code).toMatch(/if \(limited\) return limited;/);
  expect(code).toMatch(/const store = databaseRateStore\(\);/);
}

describe("G10: import-github-readme is limited per address", () => {
  it("allows 20 an hour", () => {
    expect(RATE_RULES["import-github-readme"]).toEqual({ limit: 20, windowSeconds: 3600 });
  });

  it("checks the limit before it reads the body or asks GitHub anything", () => {
    limitedBeforeBody("import-github-readme");
    expect(source("import-github-readme").indexOf("fetch(")).toBeGreaterThan(source("import-github-readme").indexOf("if (limited) return limited;"));
  });
});

describe("G10: generate-ai-pdf is limited per address", () => {
  it("allows 30 an hour", () => {
    expect(RATE_RULES["generate-ai-pdf"]).toEqual({ limit: 30, windowSeconds: 3600 });
  });

  it("checks the limit before it reads the body, the caller or the database", () => {
    limitedBeforeBody("generate-ai-pdf");
    const code = source("generate-ai-pdf");
    expect(code.indexOf("getCaller(req)")).toBeGreaterThan(code.indexOf("if (limited) return limited;"));
  });
});

describe("MC-02: public-api is limited per address in the database", () => {
  it("allows 60 a minute", () => {
    expect(RATE_RULES["public-api"]).toEqual({ limit: 60, windowSeconds: 60 });
  });

  it("counts in the database store before it reads anything, by the platform's address, and keeps the map only as load shedding", () => {
    const code = source("public-api");
    expect(code).toMatch(/const store = databaseRateStore\(\);/);
    const check = code.indexOf('withinLimitFor("public-api", ip, rule, store)');
    expect(check).toBeGreaterThan(-1);
    expect(code.indexOf("const ip = clientIp(req);")).toBeGreaterThan(-1);
    expect(code).not.toMatch(/req\.headers\.get\("x-forwarded-for"\)/);
    expect(code.indexOf("createClient(")).toBeGreaterThan(check);
    expect(code).toMatch(/"Retry-After": String\(rule\.windowSeconds\)/);
  });
});
