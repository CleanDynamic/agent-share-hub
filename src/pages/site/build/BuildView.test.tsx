// UI-P90 — the Build page's first screen and The build in the refined look, rendered with the dev fixture: the same
// parts, names and handlers as `BuildView`, on the refined recipes.

import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { buildFixture } from "@/dev/fixtures/build";
import { buildStepsFixture } from "@/dev/fixtures/buildSteps";
import type { NodeTree } from "@/lib/build/types";
import BuildDemo from "@/pages/dev/BuildDemo";
import BuildStepsDemo from "@/pages/dev/BuildStepsDemo";

import type { BuildViewProps } from "./BuildView";
import { stepTabs } from "./buildModel";
import { BuildView, BuildViewSkeleton } from "./BuildView";
import { openSessions } from "@/test/openSessions";

const REFINED = "/dev/kit/pages/build-steps";

function stepsProps(viewport: "desktop" | "mobile" = "desktop", over: Partial<BuildViewProps> = {}): BuildViewProps {
  const { title, outcome, ...steps } = buildStepsFixture("list");
  const base = buildFixture(viewport);
  return { ...base, hero: { ...base.hero, title, outcome }, viewer: { ...base.viewer, tabs: stepTabs(false), tab: "anatomy" }, steps, ...over };
}

function mount(props: BuildViewProps) {
  return render(
    <MemoryRouter initialEntries={[REFINED]}>
      <BuildView {...props} />
    </MemoryRouter>,
  );
}

function phone(on: boolean) {
  window.matchMedia = ((query: string) => ({
    matches: on && query.includes("max-width"),
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  })) as unknown as typeof window.matchMedia;
}

afterEach(() => {
  delete (window as { matchMedia?: unknown }).matchMedia;
  vi.useRealTimers();
});

describe("BuildView on a desktop", () => {
  it("is drawn from the dev page's fixture: one h1, the hero, The build and What you need, and no reproduction column", () => {
    render(
      <MemoryRouter initialEntries={[REFINED]}>
        <BuildStepsDemo viewport="desktop" />
      </MemoryRouter>,
    );
    openSessions();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1, name: "Bakery homepage" })).toBeTruthy();
    expect(screen.getByTestId("build-hero")).toBeTruthy();
    expect(screen.queryByTestId("build-proof")).toBeNull();
    expect(screen.getAllByTestId("step-card")).toHaveLength(5);
    expect(screen.getByTestId("build-need")).toBeTruthy();
  });

  it("draws the title block with the credit and the delta, and no picture light, plaque or shape tag", () => {
    const props = stepsProps();
    mount({ ...props, hero: { ...props.hero, links: [{ key: "rebuilt-from", label: "Rebuilt from Inbox sorter", to: "/b2/inbox-sorter", title: "Rebuilt from Inbox sorter by @kofi" }] } });
    const hero = screen.getByTestId("build-hero");
    expect(within(hero).getByRole("img", { name: "Bakery homepage · Result" })).toBeTruthy();
    expect(hero.querySelector('[data-ui="picture-light"]')).toBeNull();
    expect(hero.querySelector('[data-ui="plaque"]')).toBeNull();
    expect(screen.queryByTestId("build-shape-tag")).toBeNull();
    // CN-02 H2: the credit is the byline's link, said once.
    expect(within(hero).getByTestId("byline-rebuilt-from").textContent).toBe("Rebuilt from Inbox sorter");
    expect(hero.textContent).not.toContain("made by");
    expect(hero.textContent).toContain("Δ swapped model, added retry step");
    // No italics under the refined look.
    expect(hero.querySelector("i")).toBeNull();
  });

  it("the actions are pills with no icon, Rebuild first and the main one, and call each action", async () => {
    const onCopy = vi.fn().mockResolvedValue(true);
    const onDownload = vi.fn();
    const onRebuild = vi.fn();
    const props = stepsProps();
    mount({ ...props, actions: { ...props.actions, onCopy, onDownload, onRebuild } });
    const dock = screen.getByRole("group", { name: "Take this build" });
    expect(dock.querySelector("svg")).toBeNull();
    expect(within(dock).getAllByRole("button").map((button) => button.textContent)).toEqual(["Rebuild", "Copy", "Download"]);
    expect(within(dock).getByRole("button", { name: "Rebuild" }).style.borderRadius).toBe("16px");
    expect(within(dock).getByRole("link", { name: "Lineage" }).getAttribute("href")).toBe(props.actions.lineageTo);
    await act(async () => {
      fireEvent.click(within(dock).getByRole("button", { name: "Copy" }));
    });
    fireEvent.click(within(dock).getByRole("button", { name: "Rebuild" }));
    expect(onCopy).toHaveBeenCalledTimes(1);
    expect(onRebuild).toHaveBeenCalledTimes(1);
    // BP-02: Download is a menu whose first row is the build for an AI.
    fireEvent.keyDown(within(dock).getByRole("button", { name: "Download" }), { key: "Enter" });
    fireEvent.click((await screen.findAllByRole("menuitem"))[0]);
    expect(onDownload).toHaveBeenCalledTimes(1);
  });

  it("has no reproduction column, plaque, run action or run note anywhere on the page", () => {
    mount(stepsProps());
    expect(screen.queryByTestId("build-proof")).toBeNull();
    expect(document.querySelectorAll('[data-ui="plaque"]')).toHaveLength(0);
    expect(screen.queryByRole("button", { name: /I ran this|Re-confirm/ })).toBeNull();
    expect(document.body.textContent).not.toMatch(/Records the date|reproduc|plaque/i);
  });

  it("The build's tabs, then the steps; another tab keeps its own body", () => {
    const onTabChange = vi.fn();
    const props = stepsProps();
    const all = stepTabs(false, { events: true, understand: true, broke: true });
    const { unmount } = mount({ ...props, viewer: { ...props.viewer, tabs: all, onTabChange } });
    const tabs = within(screen.getByRole("tablist", { name: "Sections of this build" })).getAllByRole("tab");
    expect(tabs.map((tab) => tab.textContent)).toEqual(["Steps", "Watch it get built", "Understand it", "Where it broke"]);
    fireEvent.click(tabs[1]);
    expect(onTabChange).toHaveBeenCalledWith("watch");
    unmount();

    mount({ ...props, viewer: { ...props.viewer, tabs: all, tab: "watch", content: <p>the replay</p> } });
    expect(screen.getByText("the replay")).toBeTruthy();
    expect(screen.queryByTestId("build-steps")).toBeNull();
    expect(screen.getByTestId("build-need")).toBeTruthy();
  });

  it("with no steps the lower row is the anatomy, the viewer and the timeline", () => {
    render(
      <MemoryRouter initialEntries={["/dev/kit/pages/build"]}>
        <BuildDemo viewport="desktop" fit="content" />
      </MemoryRouter>,
    );
    expect(screen.getByTestId("build-anatomy")).toBeTruthy();
    expect(screen.getByTestId("build-viewer")).toBeTruthy();
    expect(screen.getByTestId("build-timeline")).toBeTruthy();
  });

  it("draws no serif, no glass blur and no lucide icon in its first screen", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={[REFINED]}>
        <BuildView {...stepsProps()} />
      </MemoryRouter>,
    );
    const first = html.slice(0, html.indexOf('data-testid="build-steps-panel"'));
    expect(first).not.toContain("Sentient");
    expect(first).not.toContain("backdrop-filter");
    expect(first).not.toContain("lucide");
  });
});

describe("BuildView on a phone", () => {
  it("keeps one column: the title block with its actions, The build, then What you need", () => {
    phone(true);
    mount(stepsProps("mobile"));
    expect(screen.getByTestId("build-view").getAttribute("data-viewport")).toBe("mobile");
    const order = ["build-hero", "build-action-dock", "build-steps", "build-need"].map((id) => screen.getByTestId(id));
    for (let i = 1; i < order.length; i += 1) {
      expect(order[i - 1].compareDocumentPosition(order[i]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
    // Steps is the only tab: no tab bar, and the section's own h2, the fact, instead.
    expect(screen.queryByRole("tablist")).toBeNull();
    expect(screen.getByRole("heading", { level: 2, name: /sessions?|steps?/ })).toBeTruthy();
    // Prompt 22: the Map is offered on a phone too, as List and Map pills under the fact.
    const lens = screen.getByRole("group", { name: "How to look at the build" });
    expect(within(lens).getAllByRole("button").map((pill) => pill.textContent)).toEqual(["List", "Map"]);
  });
});

describe("a check on the build page (CA-03 P5)", () => {
  const check = {
    id: "k1",
    build_id: "b",
    parent_id: null,
    position: 99,
    type: "eval_run",
    title: null,
    note: null,
    payload: { tested: "Places a test order for 2 sourdough loaves", passing: "The total shows £9.00", on_fail: "The total showed £8.99.", passed: 13, total: 14, run_at: "2026-10-12" },
    source_ref: null,
    event_id: null,
    is_gap: false,
    created_at: "2026-10-12T09:00:00.000Z",
    children: [],
  } as unknown as NodeTree;

  const withSteps = (extra: NodeTree[]): BuildViewProps => {
    const { title, outcome, ...steps } = buildStepsFixture("list", extra);
    const base = buildFixture("desktop");
    return { ...base, hero: { ...base.hero, title, outcome }, viewer: { ...base.viewer, tabs: stepTabs(false), tab: "anatomy" }, steps };
  };
  it("draws it as a step: the test description, pass criteria, failure notes and its status", () => {
    mount(withSteps([check]));
    openSessions();
    const card = screen.getAllByTestId("step-card").find((entry) => entry.getAttribute("data-kind") === "check")!;
    // CS-02: the composer's tile: the kind line, then the status. The description, criteria and notes are read in the step's window (CS-04).
    expect(card.getAttribute("aria-label")).toMatch(/^Step \d+:/);
    expect(within(card).getByTestId("check-eyebrow").textContent).toBe("Check");
    expect(within(card).getByTestId("check-status").textContent).toContain("Passed 13 of 14");
    expect(card.textContent).not.toMatch(/verified|reproduc|ran it/i);
    expect(card.querySelector('[data-ui="plaque"]')).toBeNull();
  });
});

describe("the summary line under the title (CA-03 P8)", () => {
  it("says what kind of build it is, on one line, with its full text in the title", () => {
    mount(stepsProps());
    const line = screen.getByTestId("build-summary");
    expect(line.textContent).not.toBe("");
    expect(line.getAttribute("title")).toBe(line.textContent);
    const markup = renderToStaticMarkup(
      <MemoryRouter initialEntries={[REFINED]}>
        <BuildView {...stepsProps()} />
      </MemoryRouter>,
    );
    const tag = /<p data-testid="build-summary"[^>]*>/.exec(markup)?.[0] ?? "";
    expect(tag).toContain("font-size:13px");
    expect(tag).toContain("color:var(--text2)");
    expect(tag).toContain("white-space:nowrap");
    expect(tag).toContain("text-overflow:ellipsis");
  });

  it("draws nothing for a build with nothing but a title", () => {
    const props = stepsProps();
    mount({ ...props, steps: props.steps ? { ...props.steps, steps: [] } : props.steps });
    expect(screen.queryByTestId("build-summary")).toBeNull();
  });
});

describe("Download, once the build has a session setup (CA-04 P4)", () => {
  it("is a menu: the build for an AI, the build file to import, and the setup as a folder", async () => {
    const onDownload = vi.fn();
    const onDownloadSetup = vi.fn();
    const props = stepsProps();
    mount({ ...props, actions: { ...props.actions, onDownload, onDownloadSetup } });
    const dock = screen.getByRole("group", { name: "Take this build" });
    const trigger = within(dock).getByRole("button", { name: "Download" });
    expect(trigger.getAttribute("aria-haspopup")).toBe("menu");
    fireEvent.keyDown(trigger, { key: "Enter" });
    const items = await screen.findAllByRole("menuitem");
    // SV-28 P8: then "Rebuild in", one entry per harness whose documentation was read (Claude Code is the folder itself).
    expect(items.map((item) => item.textContent)).toEqual(["The build, for an AI (.md)", "The build file, to import", "The setup, as a folder", "The setup for OpenClaw", "The setup for Hermes Agent", "The setup for Devin Desktop"]);
    fireEvent.click(items[2]);
    expect(onDownloadSetup).toHaveBeenCalledTimes(1);
    expect(onDownloadSetup).toHaveBeenCalledWith();
    expect(onDownload).not.toHaveBeenCalled();
  });

  it("SV-28 P8: Rebuild in downloads the setup in that harness's layout", async () => {
    const onDownloadSetup = vi.fn();
    const props = stepsProps();
    mount({ ...props, actions: { ...props.actions, onDownload: vi.fn(), onDownloadSetup } });
    fireEvent.keyDown(within(screen.getByRole("group", { name: "Take this build" })).getByRole("button", { name: "Download" }), { key: "Enter" });
    expect(await screen.findByText("Rebuild in")).toBeTruthy();
    fireEvent.click(await screen.findByRole("menuitem", { name: "The setup for Hermes Agent" }));
    expect(onDownloadSetup).toHaveBeenCalledWith("hermes-agent");
  });

  it("BP-02: is the menu of the two files while the build has none", async () => {
    const onDownload = vi.fn();
    const onDownloadImport = vi.fn();
    const props = stepsProps();
    mount({ ...props, actions: { ...props.actions, onDownload, onDownloadImport } });
    const trigger = within(screen.getByRole("group", { name: "Take this build" })).getByRole("button", { name: "Download" });
    expect(trigger.getAttribute("aria-haspopup")).toBe("menu");
    fireEvent.keyDown(trigger, { key: "Enter" });
    const items = await screen.findAllByRole("menuitem");
    expect(items.map((item) => item.textContent)).toEqual(["The build, for an AI (.md)", "The build file, to import"]);
    expect(screen.queryByText("Rebuild in")).toBeNull();
    fireEvent.click(items[1]);
    expect(onDownloadImport).toHaveBeenCalledTimes(1);
    expect(onDownload).not.toHaveBeenCalled();
  });
});

describe("the Classification section (CA-16 P7)", () => {
  it("sits after The build (UX-03 P2), on a desktop and on a phone", () => {
    const section = <section aria-label="Classification" data-testid="build-classification" />;
    const { unmount } = mount(stepsProps("desktop", { classification: section }));
    const hero = screen.getByTestId("build-hero");
    const classification = screen.getByTestId("build-classification");
    const steps = screen.getByTestId("build-steps-panel");
    expect(hero.compareDocumentPosition(steps) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(steps.compareDocumentPosition(classification) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    unmount();
    phone(true);
    mount(stepsProps("mobile", { classification: section }));
    expect(screen.getByTestId("build-classification")).toBeTruthy();
  });

  it("draws nothing extra without it", () => {
    mount(stepsProps("desktop"));
    expect(screen.queryByTestId("build-classification")).toBeNull();
  });
});

describe("UX-01 P10: the loading shape is the steps layout", () => {
  it("draws the tabs, the step rows and What you need, not Anatomy and Watch it get built", () => {
    const { container } = render(<BuildViewSkeleton />);
    expect(container.querySelector('[data-testid="build-steps-loading"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="build-need-loading"]')).not.toBeNull();
    expect(container.textContent).not.toContain("Anatomy");
    expect(container.textContent).not.toContain("Watch it get built");
  });
});
