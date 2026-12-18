// LG-03: the classification lists and the old picker draw logos. One lookup (`markFor`) by a Tools and stack value's id or
// label, and by a bare name for the old picker; the base list agrees with `logos.csv`; a missing row has no logo; and each
// place draws the logo before the name.

import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";

import { Row } from "@/components/brand/Row";
import { ClassificationSection } from "@/components/build/ClassificationSection";
import { WorksWithPicker } from "@/components/WorksWithPicker";
import { emptyClassification } from "@/lib/classify/facets";
import { markFor } from "@/lib/models/marks";
import { toolFor } from "@/lib/tools/registry";
import { PhoneCheckRow } from "@/pages/site/builds/BuildsPhone";
import { facetOptions } from "@/pages/site/builds/buildsModel";
import { ClassificationPicker } from "@/pages/site/compose/ClassificationPicker";
import { ChosenValue } from "@/pages/site/compose/classificationPieces";

import { STACK_VALUES, valueOf } from "./taxonomy";

afterEach(cleanup);

const CSV = join(resolve(__dirname, "../../.."), "design/reference/logos/logos.csv");

/** RFC 4180 rows: a quoted field may hold commas. */
const parse = (text: string): string[][] =>
  text
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => {
      const cells: string[] = [];
      let field = "";
      let quoted = false;
      for (let i = 0; i < line.length; i += 1) {
        const c = line[i];
        if (quoted) {
          if (c === '"' && line[i + 1] === '"') { field += '"'; i += 1; }
          else if (c === '"') quoted = false;
          else field += c;
        } else if (c === '"') quoted = true;
        else if (c === ",") { cells.push(field); field = ""; }
        else field += c;
      }
      cells.push(field);
      return cells;
    });

const [head, ...body] = parse(readFileSync(CSV, "utf8"));
const ROWS = body.map((cells) => Object.fromEntries(head.map((name, i) => [name, cells[i] ?? ""])) as Record<string, string>);
const BY_NAME = new Map(ROWS.map((row) => [row.name, row]));
const where = (row: Record<string, string>, place: string) => row.where.split(";").some((w) => w.trim().startsWith(place));

describe("LG-03: one lookup for Tools and stack", () => {
  it("finds a value's logo by id and by label", () => {
    expect(markFor({ stack: "languages.python" })).toBe("python");
    expect(markFor({ stack: "Python" })).toBe("python");
    expect(markFor({ stack: "data-storage.postgresql" })).toBe("postgresql");
    expect(markFor({ stack: "Postgres" })).toBe("postgresql");
    expect(markFor({ stack: "frameworks.react-native" })).toBe("react");
    expect(markFor({ stack: "models.qwen" })).toBe("qwen-color");
  });

  it("gives a missing row, and a value with no row, no logo", () => {
    for (const id of ["languages.sql", "data-storage.pgvector", "applications.stata", "applications.raspberry-pi"]) {
      expect(valueOf("stack", id), id).not.toBeNull();
      expect(markFor({ stack: id }), id).toBeNull();
    }
    expect(markFor({ stack: "SQL" })).toBeNull();
    expect(markFor({ stack: "Not a stack value" })).toBeNull();
    expect(markFor({ stack: "" })).toBeNull();
  });

  it("gives every base value its row's key from logos.csv", () => {
    const base = STACK_VALUES.filter((value) => value.selectable && BY_NAME.get(value.label) && where(BY_NAME.get(value.label) as Record<string, string>, "Classification"));
    expect(base.length).toBeGreaterThan(80);
    for (const value of base) expect(value.logo ?? null, value.id).toBe((BY_NAME.get(value.label) as Record<string, string>).logo || null);
  });

  it("gives every value built from the tool list the tool's logo", () => {
    const built = STACK_VALUES.filter((value) => value.selectable && toolFor(value.id.slice(value.id.indexOf(".") + 1))?.name === value.label);
    expect(built.length).toBeGreaterThan(20);
    for (const value of built) expect(value.logo ?? null, value.id).toBe(toolFor(value.label)?.logo ?? null);
    expect(markFor({ stack: "applications.gmail" })).toBe("google-gmail");
    expect(markFor({ stack: "ai-frameworks.typesafe-jev" })).toBe("typesafeai");
  });

  it("keeps markFor's order: a tool, model or lab wins over a stack value", () => {
    expect(markFor({ tool: "Claude Code", stack: "languages.python" })).toBe("claudecode-color");
    expect(markFor({ lab: "Alibaba", stack: "models.qwen" })).toBe("alibaba-color");
  });
});

describe("LG-03: the old picker's names", () => {
  const picker = ROWS.filter((row) => where(row, "Upload page (old picker)"));
  it("resolves every name logos.csv gives a logo", () => {
    const named = picker.filter((row) => row.status !== "missing");
    expect(named.length).toBeGreaterThan(60);
    for (const row of named) expect(markFor({ name: row.name }), row.name).toBe(row.logo);
  });
  it("leaves every missing name, and the picker's own words, on the name alone", () => {
    for (const row of picker.filter((r) => r.status === "missing")) expect(markFor({ name: row.name }), row.name).toBeNull();
    expect(markFor({ name: "Any Tool" })).toBeNull();
  });
  it("draws the logo before the name in the grid", () => {
    render(<WorksWithPicker value={["Adobe Firefly"]} onChange={() => undefined} />);
    const firefly = screen.getAllByRole("button", { name: /Adobe Firefly/ });
    for (const button of firefly) expect(button.querySelector("[data-mark='adobefirefly-color']")).not.toBeNull();
    const jasper = screen.getByRole("button", { name: "Jasper" });
    expect(jasper.querySelector("[data-mark]")).toBeNull();
  });
});

describe("LG-03: the places", () => {
  it("Builds filters: the Harness checklist carries each value's id, and the phone row draws its logo", () => {
    const options = facetOptions("stack", { "stack:languages.python": 3, "stack:languages.sql": 1 }, [], "az");
    expect(options.find((option) => option.key === "stack:languages.python")?.stack).toBe("languages.python");
    expect(facetOptions("field", {}, [], "az").every((option) => option.stack === undefined)).toBe(true);
    render(<PhoneCheckRow label="Python" stack="languages.python" checked={false} onChange={() => undefined} />);
    expect(document.querySelector("[data-mark='python']")).not.toBeNull();
  });

  it("classification chips: a chosen stack value draws its logo before its name; a missing one draws none", () => {
    const { container } = render(
      <ul>
        <ChosenValue label="Python" stack="languages.python" phone={false} removeLabel="Remove Python" onRemove={() => undefined} />
        <ChosenValue label="SQL" stack="languages.sql" phone={false} removeLabel="Remove SQL" onRemove={() => undefined} />
      </ul>,
    );
    const [python, sql] = [...container.querySelectorAll("li")];
    expect(python.firstElementChild?.getAttribute("data-mark")).toBe("python");
    expect(sql.querySelector("[data-mark]")).toBeNull();
  });

  it("the composer's classification picker: a typed match and a chosen value draw their logos", () => {
    render(<ClassificationPicker id="pick" facet="stack" label="Tools and stack" entries={[{ id: "frameworks.react" }]} onChange={() => undefined} phone={false} />);
    expect(screen.getByRole("list", { name: "Tools and stack, chosen" }).querySelector("[data-mark='react']")).not.toBeNull();
    const box = screen.getByRole("combobox", { name: "Tools and stack" });
    fireEvent.focus(box);
    fireEvent.change(box, { target: { value: "Python" } });
    const option = screen.getAllByRole("option").find((row) => row.textContent?.startsWith("Python"));
    expect(option?.querySelector("[data-mark='python']")).not.toBeNull();
  });

  it("the build's classification block: the stack row draws each value's logo", () => {
    const c = { ...emptyClassification(), derived: { ...emptyClassification().derived, stack: { values: ["languages.python", "languages.sql"], from: [] } } };
    render(
      <MemoryRouter>
        <ClassificationSection classification={c} />
      </MemoryRouter>,
    );
    const section = screen.getByTestId("build-classification");
    expect(section.querySelectorAll("[data-mark]")).toHaveLength(1);
    expect(section.querySelector("[data-mark='python']")).not.toBeNull();
    expect(section.textContent).toContain("SQL");
  });

  it("the classification row wraps: the label keeps its width, the value shrinks, and each logo and name is one unit", () => {
    const { container } = render(<Row label="Tools and stack" value="a long value" />);
    const [label, value] = [...(container.firstElementChild as HTMLElement).children] as HTMLElement[];
    expect(label.style.flexShrink).toBe("0");
    expect(value.style.flexShrink).toBe("1");
    expect(parseFloat(value.style.minWidth)).toBe(0);
    cleanup();
    const c = { ...emptyClassification(), derived: { ...emptyClassification().derived, stack: { values: ["languages.python"], from: [] } } };
    render(<MemoryRouter><ClassificationSection classification={c} /></MemoryRouter>);
    const unit = (screen.getByTestId("build-classification").querySelector("[data-mark='python']") as HTMLElement).parentElement as HTMLElement;
    expect(unit.style.whiteSpace).toBe("nowrap");
    expect(unit.textContent).toBe("Python");
  });
});
