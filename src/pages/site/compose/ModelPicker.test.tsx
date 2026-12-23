// RT-07: the model picker follows the route.

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { Step } from "@/lib/build/graph";
import type { ModelLink } from "@/lib/tools/routeModels";

import { MODEL_PICKER_COPY, ModelPicker } from "./ModelPicker";
import { RAN_AS_COPY, RanAsFields } from "./RanAsFields";

afterEach(cleanup);

const ROUTE: ModelLink[] = [{ role: "harness", name: "Claude Code" }, { role: "tool", name: "GitHub" }, { role: "tool", name: "Higgsfield" }];
const openIt = (props: Partial<Parameters<typeof ModelPicker>[0]> = {}) => {
  const onChange = vi.fn();
  render(<ModelPicker tool="Claude Code" route={ROUTE} value="Opus 5.5" onChange={onChange} phone={false} {...props} />);
  fireEvent.click(screen.getByRole("button", { name: /^model/ }));
  return onChange;
};
const option = (name: string) => screen.getAllByRole("option", { name })[0];

describe("ModelPicker on a route", () => {
  it("heads one group per link that offers models", () => {
    openIt();
    expect(screen.getAllByTestId("model-group").map((head) => head.textContent)).toEqual(["Claude Code runs", "Through Higgsfield"]);
    expect(option("Opus 5.5").getAttribute("aria-selected")).toBe("true");
  });

  it("says at the right what each model did on the step", () => {
    openIt({ roles: [{ model: "claude-opus-5-5", role: "main" }, { model: "Haiku 5.5", role: "subagent" }, { model: "Sonnet 5.5", role: "reviews" }] });
    const note = (name: string) => within(option(name)).queryByTestId("model-note")?.textContent ?? null;
    expect([note("Opus 5.5"), note("Haiku 5.5"), note("Sonnet 5.5"), note("Fable 5.1")]).toEqual(["main", "subagents", "reviews", null]);
  });

  it("lists a retired model last, with its date, and still picks it", () => {
    const onChange = openIt({ tool: "Sora", route: undefined, value: null });
    const rows = screen.getAllByRole("option");
    const retired = option("Sora 2");
    expect(retired.dataset.retired).toBe("true");
    expect(retired.textContent).toContain("Retired 24 Sep 2026");
    expect(rows.indexOf(retired)).toBe(rows.length - 2);
    fireEvent.click(retired);
    expect(onChange).toHaveBeenCalledWith("Sora 2");
  });

  it("always ends with Another model, whatever the tool allows and whatever is searched", () => {
    for (const tool of ["ChatGPT", "Claude Code", "v0", "Ollama"]) {
      openIt({ tool, route: undefined });
      expect(screen.getAllByRole("option").at(-1)?.textContent).toBe(MODEL_PICKER_COPY.other);
      cleanup();
    }
    openIt();
    fireEvent.change(screen.getByRole("combobox", { name: "Search models" }), { target: { value: "no such model" } });
    expect(screen.getAllByRole("option").map((row) => row.textContent)).toEqual([MODEL_PICKER_COPY.other]);
  });

  it("finds by name and picks from the keyboard", () => {
    const onChange = openIt();
    const search = screen.getByRole("combobox", { name: "Search models" });
    fireEvent.change(search, { target: { value: "haiku" } });
    fireEvent.keyDown(search, { key: "ArrowDown" });
    fireEvent.keyDown(search, { key: "ArrowUp" });
    fireEvent.keyDown(search, { key: "Enter" });
    expect(onChange).toHaveBeenCalledWith("Haiku 5.5");
  });
});

describe("Ran as and Served by", () => {
  const open = (model: string, step: Partial<Step> = {}) => {
    const onChange = vi.fn();
    render(<RanAsFields step={step as Step} build={{ steps: [], groups: [] }} model={model} tool="Gemini" route={[]} date="2026-12-20" phone={false} onChange={onChange} />);
    return onChange;
  };

  it("fills a redirected model, says it came from the registry, and stays clear once cleared", () => {
    const onChange = open("Gemini 4 Argon");
    expect(screen.getByRole("button", { name: "Ran as Gemini 4 Carbon" })).toBeTruthy();
    expect(screen.getByTestId("ran-as-registry").textContent).toBe("Worked out from the registry: requests for Gemini 4 Argon go to Gemini 4 Carbon.");
    fireEvent.click(screen.getByRole("button", { name: "Clear ran as" }));
    expect(onChange).toHaveBeenCalledWith({ ran_as: "Gemini 4 Argon" });
    expect(screen.queryByTestId("ran-as-row")).toBeNull();
  });

  it("is two links until something is said, then a picker each", () => {
    const onChange = open("Opus 5.5");
    fireEvent.click(screen.getByRole("button", { name: RAN_AS_COPY.addRanAs }));
    fireEvent.click(screen.getByRole("button", { name: "Ran as" }));
    fireEvent.click(option("Gemini 3.8 Flash"));
    expect(onChange).toHaveBeenCalledWith({ ran_as: "Gemini 3.8 Flash" });
    fireEvent.click(screen.getByRole("button", { name: RAN_AS_COPY.addServedBy }));
    expect(screen.getByTestId("served-by-row")).toBeTruthy();
  });

  it("shows what was stored", () => {
    open("Opus 5.5", { ranAs: "Haiku 5.5", servedBy: "openrouter" });
    expect(screen.getByTestId("served-by-row").textContent).toContain("OpenRouter");
    expect(screen.queryByTestId("ran-as-registry")).toBeNull();
  });
});
