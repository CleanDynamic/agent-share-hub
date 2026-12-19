// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { SaidAboveProvider, mergeSaid, repeats, saidCheckOn, saidProps, useSaidAbove, type SaidAbove } from "./saidAbove";
import { saidBySession, saidByStep } from "./saidSources";
import { footerFactsOf } from "./tileLines";
import { codeLineOf } from "./codeReader";
import { codeFactsOf } from "./codeFields";
import type { Step } from "./graph";

const Show = () => <span data-testid="said">{JSON.stringify(useSaidAbove())}</span>;
const read = () => JSON.parse(screen.getByTestId("said").textContent ?? "{}") as SaidAbove;

describe("the said-above context", () => {
  it("says nothing outside a container", () => {
    render(<Show />);
    expect(read()).toEqual({});
  });

  it("merges from parent to child: the child's facts win, what it does not draw stays", () => {
    render(
      <SaidAboveProvider said={{ harness: "Claude Code", model: "Opus", date: "6 Oct" }}>
        <SaidAboveProvider said={{ stepNumber: "4", model: "Sonnet" }}>
          <Show />
        </SaidAboveProvider>
      </SaidAboveProvider>,
    );
    expect(read()).toEqual({ harness: "Claude Code", model: "Sonnet", date: "6 Oct", stepNumber: "4" });
  });

  it("mergeSaid ignores a fact the child leaves undefined", () => {
    expect(mergeSaid({ harness: "Cursor" }, { harness: undefined, date: "1 Dec" })).toEqual({ harness: "Cursor", date: "1 Dec" });
  });

  it("a folded session that draws no harness provides none (R2)", () => {
    expect(saidBySession({ tool: "", detail: "Opus · 6 Oct", date: "6 Oct" }).harness).toBeUndefined();
    expect(saidBySession({ tool: "claude-code", detail: "Opus · 6 Oct", date: "6 Oct", title: "Router" })).toMatchObject({ harness: "Claude Code", model: "Opus", date: "6 Oct", sessionTitle: "Router" });
  });

  it("saidByStep gives the number, and the title only when it is drawn", () => {
    expect(saidByStep({ number: "4", title: "Build" })).toEqual({ stepNumber: "4", stepTitle: "Build" });
    expect(saidByStep({ number: "4", title: "Build" }, { titleShown: false })).toEqual({ stepNumber: "4" });
  });
});

describe("repeats: each rule of R1, and R2 where nothing says it", () => {
  const said: SaidAbove = { harness: "Claude Code", stepNumber: "1", sessionTitle: "Router", sessionSteps: 1, codeShownInFull: true, responseShown: true, sinceShown: true, commentCountShown: 3 };
  it("leaves out exactly the lines the inventory lists", () => {
    expect(repeats(said, { kind: "generatedWith", harness: "Claude Code" })).toBe(true);
    expect(repeats(said, { kind: "sentFrom", harness: "claude code" })).toBe(true);
    expect(repeats(said, { kind: "partOf", stepNumber: "1.2" })).toBe(true);
    expect(repeats(said, { kind: "lastUsed" })).toBe(true);
    expect(repeats(said, { kind: "codeLines" })).toBe(true);
    expect(repeats(said, { kind: "whatItBuilt" })).toBe(true);
    expect(repeats(said, { kind: "stepTitle", title: "router" })).toBe(true);
    expect(repeats(said, { kind: "commentCount", n: 3 })).toBe(true);
  });
  it("keeps every line where the screen does not say it", () => {
    const none: SaidAbove = {};
    expect(repeats(none, { kind: "generatedWith", harness: "Claude Code" })).toBe(false);
    expect(repeats({ harness: "Cursor" }, { kind: "generatedWith", harness: "Claude Code" })).toBe(false);
    expect(repeats({ stepNumber: "2" }, { kind: "partOf", stepNumber: "1.2" })).toBe(false);
    expect(repeats(none, { kind: "lastUsed" })).toBe(false);
    expect(repeats(none, { kind: "codeLines" })).toBe(false);
    expect(repeats(none, { kind: "whatItBuilt" })).toBe(false);
    expect(repeats(none, { kind: "stepTitle", title: "Router" })).toBe(false);
    expect(repeats({ commentCountShown: 2 }, { kind: "commentCount", n: 3 })).toBe(false);
  });
});

describe("the dev check", () => {
  it("is on only for ?said=1", () => {
    expect(saidCheckOn("?said=1")).toBe(true);
    expect(saidCheckOn("?theme=dusk&said=1")).toBe(true);
    expect(saidCheckOn("?said=0")).toBe(false);
    expect(saidCheckOn("")).toBe(false);
  });
  it("LC-08: is on in the dev build only; a build that ships reads ?said=1 as off", () => {
    expect(saidCheckOn("?said=1", true)).toBe(true);
    expect(saidCheckOn("?said=1", false)).toBe(false);
    expect(saidCheckOn("?theme=dusk&said=1", false)).toBe(false);
  });
  it("marks a repeat only when on, and never a line the screen does not repeat", () => {
    expect(saidProps({ harness: "Claude Code" }, { kind: "generatedWith", harness: "Claude Code" }, true)).toEqual({ "data-said": "generatedWith" });
    expect(saidProps({ harness: "Claude Code" }, { kind: "generatedWith", harness: "Claude Code" }, false)).toEqual({});
    expect(saidProps({}, { kind: "generatedWith", harness: "Claude Code" }, true)).toEqual({});
  });
});

describe("pure functions take `said` and leave out exactly the inventory's lines", () => {
  const check = { kind: "check", check: { cases: 3, runAt: "2026-11-02" }, children: [] } as unknown as Step;
  it("a check's foot: Last used goes under a since line, stays otherwise", () => {
    expect(footerFactsOf(check)).toContain("Last used 2 Nov 2026");
    expect(footerFactsOf(check, undefined, { said: {} })).toContain("Last used 2 Nov 2026");
    expect(footerFactsOf(check, undefined, { said: { sinceShown: true } })).toEqual(["3 test cases"]);
  });
  it("a code line: the count goes with the code in full, stays on the map", () => {
    const input = { facts: codeFactsOf({}), filename: null, language: "css", lines: 8, earlier: null };
    expect(codeLineOf(input)).toContain("8 lines");
    expect(codeLineOf({ ...input, said: {} })).toContain("8 lines");
    expect(codeLineOf({ ...input, said: { codeShownInFull: true } })).not.toContain("lines");
  });
});
