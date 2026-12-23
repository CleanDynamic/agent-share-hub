// LG-02: every tool and model maker has its logo. Reads `design/reference/logos/logos.csv` and checks that every "add" row for the
// tool list and the model makers resolves to its key through `markFor`, and that every "missing" row there still has none.

import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { markFor } from "@/lib/models/marks";
import { MODEL_VERSIONS } from "@/lib/models/registry";

import { toolFor } from "./registry";

const CSV = join(resolve(__dirname, "../../.."), "design/reference/logos/logos.csv");

/** RFC 4180 rows: a quoted field may hold commas and doubled quotes. */
const parse = (text: string): string[][] => {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i += 1; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i += 1;
      row.push(field); rows.push(row); row = []; field = "";
    } else field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some(Boolean));
};

const [head, ...body] = parse(readFileSync(CSV, "utf8"));
const ROWS = body.map((cells) => Object.fromEntries(head.map((name, i) => [name, cells[i] ?? ""])) as Record<string, string>);

const inToolList = (row: Record<string, string>) => row.where.split(";").map((w) => w.trim()).includes("Tool list");
const isMaker = (row: Record<string, string>) => row.where.split(";").map((w) => w.trim()).includes("Model maker");

describe("LG-02: logos.csv's tool list and model makers", () => {
  it("reads the rows the reference counts", () => {
    expect(ROWS).toHaveLength(341); // RT-09: 90 more, for the research's products and model makers
    expect(ROWS.filter((row) => row.status === "add" && inToolList(row))).toHaveLength(55);
    expect(ROWS.filter((row) => row.status === "add" && isMaker(row)).map((row) => row.name).sort()).toEqual(["AI21", "Alibaba", "Amazon", "Baidu", "Cohere", "Krea", "Lightricks", "Luma", "Recraft", "Reka", "Runway", "Tencent", "TypeSafe"]);
  });

  it("gives every tool-list row marked add its key", () => {
    for (const row of ROWS.filter((r) => r.status === "add" && inToolList(r))) {
      expect(toolFor(row.name), row.name).not.toBeNull();
      expect(markFor({ tool: row.name }), row.name).toBe(row.logo);
    }
  });

  it("gives every maker row marked add its key, for the lab and for each of its models", () => {
    for (const row of ROWS.filter((r) => r.status === "add" && isMaker(r))) {
      expect(markFor({ lab: row.name }), row.name).toBe(row.logo);
      for (const version of MODEL_VERSIONS.filter((v) => v.lab === row.name)) expect(markFor({ model: version.name }), version.name).toBe(row.logo);
    }
  });

  it("keeps every tool-list and maker row marked missing on its name alone", () => {
    const missing = ROWS.filter((r) => r.status === "missing" && (inToolList(r) || isMaker(r)));
    expect(missing.length).toBeGreaterThan(0);
    for (const row of missing) {
      if (inToolList(row)) expect(toolFor(row.name)?.logo ?? null, row.name).toBeNull();
      if (isMaker(row)) expect(markFor({ lab: row.name }), row.name).toBeNull();
    }
  });

  it("keeps markFor's order: the tool, then the model, then the lab", () => {
    expect(markFor({ tool: "Gmail", model: "Opus 5.5", lab: "Alibaba" })).toBe("google-gmail");
    expect(markFor({ tool: "Base44", model: "Qwen2.5", lab: "TypeSafe" })).toBe("alibaba-color");
    expect(markFor({ tool: "Base44", lab: "TypeSafe" })).toBe("typesafeai");
  });
});
