// CS-12: secrets are found in every text a step holds, masked, with the step they are in.

import { describe, expect, it } from "vitest";

import { locateSecrets } from "@/lib/secrets/scan";
import type { NodeTree } from "./types";
import { POSTING_COPY, scanBuildForSecrets, scanTreeForSecrets } from "./secretScan";

const node = (id: string, position: number, over: Record<string, unknown> = {}): NodeTree =>
  ({ id, build_id: "b1", parent_id: null, position, type: "prompt", title: null, note: null, payload: { text: `Prompt ${id}` }, source_ref: null, event_id: null, is_gap: false, created_at: "2026-12-01T09:00:00.000Z", children: [], ...over }) as unknown as NodeTree;

// FX-03: built from pieces, so no file holds a string the scanner flags.
const NFP = "nfp_" + "1234567890abcdefghij" + "AB4f2a";
const PEM = ["-----BEGIN ", "PRIVATE KEY-----\nMIIEvQIBADANBg\n-----END ", "PRIVATE KEY-----"].join("");

describe("locateSecrets", () => {
  it("masks a Netlify token and keeps the line's name", () => {
    expect(locateSecrets(`NETLIFY_AUTH_TOKEN=${NFP}`).map((s) => s.preview)).toEqual(["NETLIFY_AUTH_TOKEN=nfp_…4f2a"]);
    expect(locateSecrets(`use ${NFP} now`).map((s) => s.preview)).toEqual(["nfp_…4f2a"]);
  });
  it("finds the provider prefixes, a JWT, a short password line and a PEM block", () => {
    const text = [
      "sk-" + "abcdefghijklmnopqrstuvwxyz",
      "ghp_" + "abcdefghijklmnopqrstuvwxyz0123456789",
      "xoxb-" + "1234567890-abcdefghij-klmnop",
      "AKIA" + "ABCDEFGHIJKLMNOP",
      ["eyJhbGciOiJIUzI1", "eyJzdWIiOiIxMjM0", "abcdefghijkl"].join("."),
      "PASSWORD=" + "hunter2hunter2",
      PEM,
    ].join("\n");
    expect(locateSecrets(text)).toHaveLength(7);
  });
  it("never shows a private key's body", () => {
    const [hit] = locateSecrets(PEM);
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

/* The fields a build holds that a reader can see: one test each, so a field added later that nobody scans is a failing test, not a leak. */
describe("scanBuildForSecrets reads", () => {
  const key = `NETLIFY_AUTH_TOKEN=${NFP}`;
  const hits = (build: Parameters<typeof scanBuildForSecrets>[0], tree: NodeTree[] = [], media: Parameters<typeof scanBuildForSecrets>[2] = []) => scanBuildForSecrets(build, tree, media);

  it("the prompt's own words", () => {
    expect(hits({}, [node("a", 1, { payload: { text: key } })]).map((s) => [s.where, s.field])).toEqual([["Step 1", "text"]]);
  });
  it("a code tile's body", () => {
    expect(hits({}, [node("a", 1, { type: "code", payload: { code: `export ${key}\nnpm run deploy`, language: "bash" } })]).map((s) => [s.where, s.field])).toEqual([["Step 1", "code"]]);
  });
  it("the text of a file sent with a step", () => {
    const file = node("f", 1, { type: "file", parent_id: "a", payload: { file_name: ".env", lines: ["A=1", key], preview: key } });
    const found = hits({}, [node("a", 1, { children: [file] })]);
    expect(found.map((s) => [s.nodeId, s.where])).toEqual([["f", "Step 1"], ["f", "Step 1"]]);
    expect(found.map((s) => s.field).sort()).toEqual(["lines.1", "preview"]);
  });
  it("a session's notes", () => {
    const making = { sessions_meta: { "typed-1": { tool: "claude-code", date: "", title: "Deploy", startedWith: key, ownCopy: "branch deploy" } } };
    expect(hits({ making }).map((s) => [s.where, s.field])).toEqual([["A session", "sessions_meta.typed-1.startedWith"]]);
  });
  it("the setup text", () => {
    const setup = node("s", 1, { type: "setup", payload: { setup: true, text: `Set up\n${key}`, variables: [{ name: "X", value: key }] } });
    expect(hits({}, [setup]).map((s) => s.field).sort()).toEqual(["text", "variables.0.value"]);
  });
  it("the build's title and description", () => {
    expect(hits({ title: `Deploy ${key}` }).map((s) => [s.where, s.field])).toEqual([["The build's title", ""]]);
    expect(hits({ outcome: `Ships with ${key}` }).map((s) => s.where)).toEqual(["The build's description"]);
  });
  it("the post group above the build: its document, and the words beside its pictures", () => {
    const post_doc = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: `Use ${key}` }] }] };
    expect(hits({ post_doc }).map((s) => [s.where, s.field])).toEqual([["The post", "content.0.content.0.text"]]);
    expect(hits({}, [], [{ caption: "a screenshot", post_text: key }, { caption: key }]).map((s) => [s.where, s.field])).toEqual([["The post", "media.0.post_text"], ["The post", "media.1.caption"]]);
  });
  it("the result", () => {
    expect(hits({}, [node("a", 1), node("r", 2, { type: "result", payload: { summary: `Deployed with ${key}` } })]).map((s) => [s.where, s.field])).toEqual([["The result", "summary"]]);
  });
  it("and says nothing for a clean build", () => {
    expect(hits({ title: "Inbox triage agent", outcome: "Sorts a full inbox.", making: { sessions: [{ client: "claude-code", model: "x", prompts: 3, turns: 9 }] } }, [node("a", 1)])).toEqual([]);
  });
  it("names the place in the sentence, with no link for the build's own text", () => {
    const [hit] = hits({ title: key });
    expect(hit.nodeId).toBeNull();
    expect(POSTING_COPY.secretFound(hit)).toBe("The build's title contains something that looks like a key: NETLIFY_AUTH_TOKEN=nfp_…4f2a. Remove it before posting.");
  });
});
