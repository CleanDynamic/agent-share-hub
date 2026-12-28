/* RE-00: the three projects a build is made from, their answer keys, and the judge. Nothing here runs a model. */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { redactSecrets } from "../../supabase/functions/_shared/redact/index.ts";
import { INSTRUCTIONS } from "../../e2e/connector/fixtures/from-output/invoice-tool/project/src/agent/instructions.ts";
import { holds, judge, type Planted } from "../../scripts/judge-breakdown.ts";

const ROOT = "e2e/connector/fixtures/from-output";
const SUBJECTS = ["does", "looks", "data", "rules", "ai", "connects", "runs", "content", "went_wrong"];
const HOMES = ["said", "carried", "checked", "set_up", "variable", "kept_back", "not_needed"];
const LEAST = { "invoice-tool": 40, "inbox-workflow": 20, "brief-writer": 20 };

const json = (path: string) => JSON.parse(readFileSync(path, "utf8"));
const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)]));

/** A file as it is on disk and, for JSON, as whoever opens it reads its text: a line of code in a workflow has its quotes back. */
const read = (path: string): string => {
  const raw = readFileSync(path, "utf8");
  const strings = (v: unknown): string[] => (typeof v === "string" ? [v] : v && typeof v === "object" ? Object.values(v).flatMap(strings) : []);
  return path.endsWith(".json") ? [raw, ...strings(JSON.parse(raw))].join("\n") : raw;
};

/** A document with one step for each detail, holding its sentence and its values. */
const holding = (planted: Planted) => ({
  sessions: [{ key: "s1", steps: planted.details.map((d) => ({ key: d.key, text: { value: [d.text, ...(d.exact ?? []).map((group) => group[0])].join("\n"), source: "written_from_output" } })) }],
});

describe.each(Object.entries(LEAST))("%s", (name, least) => {
  const project = join(ROOT, name, "project");
  const planted: Planted = json(join(ROOT, name, "planted.json"));
  const text = new Map(files(project).filter((f) => !/\.(pdf|png)$/.test(f)).map((f) => [relative(project, f), read(f)]));

  it("has a key with enough in it, and each entry whole", () => {
    expect(planted.project).toBe(name);
    expect(planted.details.length).toBeGreaterThanOrEqual(least);
    expect(new Set(planted.details.map((d) => d.key)).size).toBe(planted.details.length);
    for (const d of planted.details) {
      expect(SUBJECTS, d.key).toContain(d.subject);
      expect(d.homes.length, d.key).toBeGreaterThan(0);
      for (const home of d.homes) expect(HOMES, d.key).toContain(home);
    }
    expect(planted.ask).toHaveLength(1);
    expect(planted.details.map((d) => d.key)).toContain(planted.ask[0].about);
    expect(new Set(planted.must_not_appear.map((m) => m.kind))).toEqual(new Set(["secret", "personal", "dead_code", "readme_wrong"]));
  });

  it("really holds every detail, where the key says", () => {
    const everything = [...text.values()].join("\n");
    for (const d of planted.details) {
      for (const at of d.hidden_in) expect(text.get(at.file)?.includes(at.text), `${d.key} in ${at.file}`).toBe(true);
      for (const group of d.exact ?? []) expect(group.some((value) => holds(everything, value)), `${d.key}: ${group.join(" or ")}`).toBe(true);
    }
    for (const m of planted.must_not_appear) expect(text.get(m.hidden_in)?.includes(m.value), m.kind).toBe(true);
  });

  it("has one fake secret, and the scanner takes it out", () => {
    const secrets = planted.must_not_appear.filter((m) => m.kind === "secret");
    expect(secrets).toHaveLength(1);
    const { text: clean, findings } = redactSecrets(text.get(secrets[0].hidden_in) ?? "");
    expect(findings.map((f) => f.kind)).toEqual(["generic_assignment"]);
    expect(clean).not.toContain(secrets[0].value);
  });

  it("tells whoever reads it nothing about the key", () => {
    for (const [file, body] of text) expect(/planted|answer key|fixture|openbuilds|judge-breakdown/i.test(body), file).toBe(false);
  });

  it("says what its builder saw, at the end and at three points on the way", () => {
    const result = json(join(ROOT, name, "result.json"));
    expect(result.on_the_way).toHaveLength(3);
    for (const point of [result.end, ...result.on_the_way]) {
      expect(point.did).toBeTruthy();
      expect(point.saw.length).toBeGreaterThan(0);
    }
  });

  it("is judged whole when a document holds all of it, in the step that does", () => {
    const report = judge(planted, holding(planted));
    expect(report.leaked).toEqual([]);
    for (const one of report.details) {
      expect(one.found, one.key).toBe(true);
      expect(one.where.some((place) => place.startsWith(`${one.key}:`)), one.key).toBe(true);
    }
  });

  it("is judged missing when the document is empty", () => {
    const report = judge(planted, { sessions: [] });
    expect(report.details.filter((one) => one.found)).toEqual([]);
    expect(report.leaked).toEqual([]);
  });

  it("reports what must not appear, wherever it is", () => {
    const leaky = { sessions: [], gaps: planted.must_not_appear.map((m) => ({ source_ref: { path: m.value } })) };
    expect(judge(planted, leaky).leaked).toHaveLength(planted.must_not_appear.length);
  });
});

describe("RE-01: the example build made from invoice-tool", () => {
  const planted: Planted = json(join(ROOT, "invoice-tool", "planted.json"));
  const example = json("supabase/functions/_shared/format/examples/from-output.json");
  const steps = example.sessions.flatMap((s: { steps: unknown[] }) => s.steps) as { key: string; kind: string; text: { value: string }; pieces: { key: string; fields: Record<string, { value: string }> }[] }[];

  it("holds every exact detail and nothing that must not appear, and each of the rest is close to a step", () => {
    const report = judge(planted, example);
    expect(report.details.filter((one) => one.exact && !one.found).map((one) => [one.key, one.missing])).toEqual([]);
    expect(report.details.filter((one) => !one.found).map((one) => one.key)).toEqual([]);
    expect(report.leaked).toEqual([]);
  });

  it("carries the reading agent's instructions exactly", () => {
    const agent = steps.flatMap((s) => s.pieces).find((p) => p.key === "reader-2.1");
    expect(agent?.fields.instructions.value).toBe(INSTRUCTIONS);
  });

  it("names only files the project has in what it was worked from", () => {
    const named = [...JSON.stringify(example).matchAll(/"entry":"([^"]+)"/g)].map((m) => m[1]);
    expect(named.length).toBeGreaterThan(20);
    for (const file of new Set(named)) expect(existsSync(join(ROOT, "invoice-tool", "project", file)), file).toBe(true);
  });
});

it("a value is found on its own, not inside another", () => {
  expect(holds("It costs 250", "25")).toBe(false);
  expect(holds("0.25%", "25%")).toBe(false);
  expect(holds("waits 5 seconds.", "5 seconds")).toBe(true);
  expect(holds("#1f2a44", "#1F2A44")).toBe(true);
});
