// CS-12: secrets are found in every text a step holds, masked, with the step they are in.

import { describe, expect, it } from "vitest";

import { locateSecrets } from "@/lib/secrets/scan";
import type { NodeTree } from "./types";
import { POSTING_COPY, scanTreeForSecrets } from "./secretScan";

const node = (id: string, position: number, over: Record<string, unknown> = {}): NodeTree =>
  ({ id, build_id: "b1", parent_id: null, position, type: "prompt", title: null, note: null, payload: { text: `Prompt ${id}` }, source_ref: null, event_id: null, is_gap: false, created_at: "2026-12-01T09:00:00.000Z", children: [], ...over }) as unknown as NodeTree;

const NFP = "nfp_1234567890abcdefghijAB4f2a";

describe("locateSecrets", () => {
  it("masks a Netlify token and keeps the line's name", () => {
    expect(locateSecrets(`NETLIFY_AUTH_TOKEN=${NFP}`).map((s) => s.preview)).toEqual(["NETLIFY_AUTH_TOKEN=nfp_…4f2a"]);
    expect(locateSecrets(`use ${NFP} now`).map((s) => s.preview)).toEqual(["nfp_…4f2a"]);
  });
  it("finds the provider prefixes, a JWT, a short password line and a PEM block", () => {
    const text = [
      "sk-abcdefghijklmnopqrstuvwxyz",
      "ghp_abcdefghijklmnopqrstuvwxyz0123456789",
      "xoxb-1234567890-abcdefghij-klmnop",
      "AKIAABCDEFGHIJKLMNOP",
      "eyJhbGciOiJIUzI1.eyJzdWIiOiIxMjM0.abcdefghijkl",
      "PASSWORD=hunter2hunter2",
      "-----BEGIN PRIVATE KEY-----\nMIIEvQIBADANBg\n-----END PRIVATE KEY-----",
    ].join("\n");
    expect(locateSecrets(text)).toHaveLength(7);
  });
  it("never shows a private key's body", () => {
    const [hit] = locateSecrets("-----BEGIN PRIVATE KEY-----\nMIIEvQIBADANBg\n-----END PRIVATE KEY-----");
    expect(hit.preview).not.toContain("MIIE");
  });
  it("reports a token on a NAME_TOKEN line once", () => {
    expect(locateSecrets(`GITHUB_TOKEN=ghp_${"a".repeat(36)}`)).toHaveLength(1);
  });
  it("lets variable names, placeholders and prose through", () => {
    for (const ok of ["export NETLIFY_AUTH_TOKEN=$NETLIFY_AUTH_TOKEN", "PASSWORD=<your password>", "Set GITHUB_TOKEN in your settings", "the task-force skipped nfp", "sk-short", "npm run build"]) {
      expect(locateSecrets(ok)).toEqual([]);
    }
  });
});

describe("scanTreeForSecrets", () => {
  it("reads the note and every optional detail, not only the prompt", () => {
    const tree = [
      node("a", 1),
      node("b", 2),
      node("c", 3, { note: `remember ${NFP}`, payload: { text: "ok", settings: { env: [`NETLIFY_AUTH_TOKEN=${NFP}`] } } }),
    ];
    const found = scanTreeForSecrets(tree);
    expect(found.map((s) => [s.stepNumber, s.field])).toEqual([["3", "note"], ["3", "settings.env.0"]]);
    expect(POSTING_COPY.secretFound(found[1])).toBe("Step 3 contains something that looks like a key: NETLIFY_AUTH_TOKEN=nfp_…4f2a. Remove it before posting.");
  });
  it("finds nothing in a clean build, and a secret in a child belongs to its step", () => {
    expect(scanTreeForSecrets([node("a", 1), node("b", 2)])).toEqual([]);
    const child = node("k", 1, { parent_id: "a", payload: { text: NFP } });
    expect(scanTreeForSecrets([node("a", 1, { children: [child] })]).map((s) => [s.nodeId, s.stepNumber])).toEqual([["k", "1"]]);
  });
});
