// UI-P93 — the current view's own suite, run against the refined fork under `?look=refined` (same names, handlers and
// behaviour), then a block for what the refined board draws. Styles are read through SSR markup.

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { sandboxViewProps } from "@/dev/fixtures/sandbox";

import { panelFailedLine } from "./PanelBoundary";
import { SandboxView as SandboxView } from "./SandboxView";
import { addMenuLayout } from "./addMenuGroups";
import { AddMenu, type AddMenuProps, ADD_ITEMS, addEntries, countsLine, listHint, notSavedLine, type SandboxViewProps } from "./SandboxView";

function stubWidth(px: number) {
  vi.stubGlobal("matchMedia", (query: string) => {
    const min = /min-width:\s*(\d+)px/.exec(query);
    const max = /max-width:\s*(\d+)px/.exec(query);
    const matches = min ? px >= Number(min[1]) : max ? px <= Number(max[1]) : false;
    return { matches, media: query, addEventListener: () => undefined, removeEventListener: () => undefined };
  });
}

function view(over: Partial<SandboxViewProps> = {}) {
  const props = { ...sandboxViewProps("bakery"), onPublish: vi.fn(), onLens: vi.fn(), ...over };
  render(
    <MemoryRouter initialEntries={["/dev/kit/pages/sandbox"]}>
      <SandboxView {...props} />
    </MemoryRouter>,
  );
  return props;
}

/** UX-02 P7: the Add step menu of a session, as each session's row draws it (the Build header's Add is gone). */
function addRow(over: Partial<AddMenuProps> = {}, phone = false) {
  render(<AddMenu phone={phone} fixedSession="s1" {...over} />);
}

beforeEach(() => {
  stubWidth(1440);
  Object.defineProperty(window, "innerWidth", { configurable: true, writable: true, value: 1440 });
  Object.defineProperty(window, "innerHeight", { configurable: true, writable: true, value: 900 });
});
afterEach(cleanup);

describe("countsLine", () => {
  it("leaves out any zero, and counts steps (SW-02, superseding F57)", () => {
    expect(countsLine({ sessions: 3, steps: 12, files: 2 })).toBe("3 sessions · 12 steps · 2 files");
    expect(countsLine({ sessions: 1, steps: 1, files: 0 })).toBe("1 session · 1 step");
    expect(countsLine({ sessions: 0, steps: 0, files: 0 })).toBe("");
  });
});

describe("the Sources rail in Map", () => {
  it("folds Sources to a rail of 40-wide buttons with counts, and Show sources puts the panel back until it is closed", () => {
    view({ lens: "map", sources: <p>the sources panel</p> });
    const rail = screen.getByTestId("sources-rail");
    expect(within(rail).getAllByRole("button").map((button) => button.getAttribute("aria-label"))).toEqual(["Show sources", "Sessions", "Files", "Add a source"]);
    expect(within(rail).getByRole("button", { name: "Sessions" }).textContent).toBe("3");
    expect(within(rail).getByRole("button", { name: "Files" }).textContent).toBe("2");
    expect(screen.queryByText("the sources panel")).toBeNull();

    fireEvent.click(within(rail).getByRole("button", { name: "Show sources" }));
    expect(screen.getByTestId("sources-overlay")).toBeTruthy();
    expect(screen.getByText("the sources panel")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Close sources" }));
    expect(screen.queryByTestId("sources-overlay")).toBeNull();
  });

  it("closes the opened panel on Esc, and is the full panel again in List", () => {
    view({ lens: "map", sources: <p>the sources panel</p> });
    fireEvent.click(screen.getByRole("button", { name: "Show sources" }));
    fireEvent.keyDown(screen.getByText("the sources panel"), { key: "Escape" });
    expect(screen.queryByTestId("sources-overlay")).toBeNull();
    cleanup();
    view({ lens: "list", sources: <p>the sources panel</p> });
    expect(screen.queryByTestId("sources-rail")).toBeNull();
    expect(screen.getByText("the sources panel")).toBeTruthy();
  });
});

describe("SandboxView frame", () => {
  it("draws Sources, Build and Details, and one primary button", () => {
    view();
    for (const name of ["Sources", "Build", "Details"]) expect(screen.getByRole("region", { name })).toBeTruthy();
    expect(screen.getByText("Select a step to see its details")).toBeTruthy();
    expect(document.querySelectorAll('[data-variant="primary"]').length).toBe(1);
    expect(screen.getByTestId("sandbox-counts").textContent).toBe("3 sessions · 12 steps · 2 files");
  });


  it("shows the Map tab only when Map is available, and no line after the tabs (SV-05 P8)", () => {
    view();
    const tabs = screen.getByRole("group", { name: "Build view" });
    expect(within(tabs).getAllByRole("button").map((tab) => tab.textContent)).toEqual(["List", "Map"]);
    expect(screen.queryByText("Map is now available")).toBeNull();
    cleanup();
    view({ mapAvailable: false });
    expect(screen.queryByRole("button", { name: "Map" })).toBeNull();
    expect(screen.queryByText("Map is now available")).toBeNull();
  });

  it("lists the Add items in order, with the pieces that only go inside a step (TR-10), then From Library (SV-18), with no session in them (CA-12 P4, CA-15 P9); the three new tiles are live only once their node type is", () => {
    expect(ADD_ITEMS.map((item) => item.name)).toEqual(["Prompt", "Agent", "Decision", "Retrieval", "System prompt", "File", "Dataset", "Tool", "Repository", "Manual step", "Approval", "Code prompt", "Code", "Check", "Text", "Command", "Workflow", "Result", "From Library"]);
    expect(ADD_ITEMS.filter((item) => item.ready).map((item) => item.key)).toEqual(["prompt", "agent", "decision", "file", "tool", "manual", "approval", "code_prompt", "code", "check", "text", "command", "workflow", "result", "library"]);
    expect(ADD_ITEMS.find((item) => item.key === "code")?.line).toBe("Source code written or used");
    expect(ADD_ITEMS.find((item) => item.key === "check")).toEqual({ key: "check", name: "Check", line: "How you tested part of the build", ready: true });
  });

  it("turns System prompt, Dataset and GitHub repository on when their node type is live and a handler is given (CA-15 P9)", () => {
    const off = addEntries({ onAddSystemPrompt: vi.fn() });
    expect(off.find((item) => item.key === "system_prompt")?.enabled).toBe(false);
    const on = addEntries({ onAddSystemPrompt: vi.fn(), onAddDataset: vi.fn(), onAddRepo: vi.fn(), systemPromptAvailable: true, datasetAvailable: true, repoAvailable: true });
    expect(on.filter((item) => ["system_prompt", "dataset", "repo"].includes(item.key)).map((item) => item.enabled)).toEqual([true, true, true]);
    expect(on.find((item) => item.key === "repo")?.line).toBe("Repository used in this build");
  });

  it("lists Check but disables it until the build has an agent, a team or code (CA-03 P5)", () => {
    const onAddCheck = vi.fn();
    const off = addEntries({ onAddCheck, checkable: false }).find((item) => item.key === "check");
    expect(off).toMatchObject({ name: "Check", line: "Add an agent or code first", enabled: false });
    const on = addEntries({ onAddCheck, checkable: true }).find((item) => item.key === "check");
    expect(on).toMatchObject({ name: "Check", line: "How you tested part of the build", enabled: true });
    on?.onSelect?.();
    expect(onAddCheck).toHaveBeenCalledTimes(1);
    expect(addEntries({ checkable: true }).find((item) => item.key === "check")?.enabled).toBe(false);
  });

  it("opens the Classification from its button; the title is edited in the title row, never in the window (CL-07)", () => {
    view();
    fireEvent.click(screen.getByRole("button", { name: "Classification" }));
    const card = screen.getByTestId("sandbox-card");
    expect(within(card).queryByLabelText("Title")).toBeNull();
    expect(screen.getByTestId("sandbox-title").getAttribute("aria-label")).toBe("Title");
    expect(within(card).getByRole("button", { name: "Bring back Build details" })).toBeTruthy();
    expect(within(card).queryByText("Cover")).toBeNull();
    expect(within(card).queryByLabelText("Who it's for")).toBeNull();
  });
});

describe("SandboxView on a phone", () => {
  /* Prompt 23: one screen, the build list. List, Map and Sources are pills (Sources opens its sheet), Details is the sheet a tile
     opens, and Publish sits in the sticky footer. The page's own lens is never the computer's Map. */
  it("is the build list with List, Map and Sources pills, Details behind a tile, and Post in the footer", () => {
    stubWidth(390);
    view({ lens: "map" });
    const views = screen.getByRole("group", { name: "Build view" });
    expect(within(views).getByRole("button", { name: "List" }).getAttribute("aria-pressed")).toBe("true");
    expect(within(views).getByRole("button", { name: "Map" })).toBeTruthy();
    expect(within(views).getByRole("button", { name: "Sources" })).toBeTruthy();
    expect(screen.getByRole("region", { name: "Build" })).toBeTruthy();
    expect(within(screen.getByRole("group", { name: "Actions" })).getByRole("button", { name: "Post" })).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Details" })).toBeNull();
  });
});

describe("the Add menu (UI-P69)", () => {
  it("opens the Add dialog from Add › Agent", async () => {
    const onAddAgent = vi.fn();
    addRow({ onAddAgent });
    fireEvent.keyDown(screen.getByTestId("add-to-session"), { key: "Enter" });
    fireEvent.click(await screen.findByTestId("add-more-types"));
    const item = await screen.findByRole("menuitem", { name: /^Agent/ });
    expect(item.getAttribute("aria-disabled")).not.toBe("true");
    fireEvent.click(item);
    expect(onAddAgent).toHaveBeenCalled();
  });

  it("leaves Agent disabled when nothing opens the dialog", async () => {
    addRow();
    fireEvent.keyDown(screen.getByTestId("add-to-session"), { key: "Enter" });
    fireEvent.click(await screen.findByTestId("add-more-types"));
    const item = await screen.findByRole("menuitem", { name: /^Agent/ });
    expect(item.getAttribute("aria-disabled")).toBe("true");
  });
});

describe("the Add menu holds exactly 15 items, all enabled (UI-P70, CA-02 P7, CA-03 P5, CA-12 P4, SV-28 P4, SV-29 P2)", () => {
  it("enables every item once each has something to open", async () => {
    addRow({
      onAddCheck: vi.fn(),
      checkable: true,
      onAddFile: vi.fn(),
      onAddTool: vi.fn(),
      onAddResult: vi.fn(),
      onAddPromptFocus: vi.fn(),
      onAddAgent: vi.fn(),
      onAddDecision: vi.fn(),
      onAddManual: vi.fn(),
      onAddCode: vi.fn(),
      onAddSystemPrompt: vi.fn(),
      onAddDataset: vi.fn(),
      onAddRepo: vi.fn(),
      onAddRetrieval: vi.fn(),
      retrievalAvailable: true,
      systemPromptAvailable: true,
      datasetAvailable: true,
      repoAvailable: true,
      onAddFromLibrary: vi.fn(),
    });
    fireEvent.keyDown(screen.getByTestId("add-to-session"), { key: "Enter" });
    // TR-10: the steps on the first screen (no step to be inside here, and Code prompt has no handler), then More types and From Library; opened, every type.
    const first = await screen.findAllByRole("menuitem");
    expect(first.map((item) => item.firstChild?.textContent)).toEqual(["Prompt", "Manual step", "Check", "Approval", "More types", "From Library"]);
    fireEvent.click(screen.getByTestId("add-more-types"));
    const items = (await screen.findAllByRole("menuitem")).filter((item) => item.getAttribute("data-testid") !== "add-more-types");
    expect(items).toHaveLength(15);
    expect(items[0].textContent).toBe("PromptMessage sent to a model");
    expect(items.map((item) => item.getAttribute("aria-disabled"))).toEqual(Array(15).fill(null));
    expect(items.map((item) => item.textContent).join(" ")).not.toMatch(/session/i);
  });

  it("lists Check disabled, saying why, when the build has nothing to check (CA-03 P5)", async () => {
    addRow({ onAddCheck: vi.fn(), checkable: false });
    fireEvent.keyDown(screen.getByTestId("add-to-session"), { key: "Enter" });
    const check = await screen.findByRole("menuitem", { name: /^Check/ });
    expect(check.getAttribute("aria-disabled")).toBe("true");
    expect(check.textContent).toBe("CheckAdd an agent or code first");
  });

  it("opens the code dialog from Add › Code, and leaves it disabled when nothing opens it", async () => {
    const onAddCode = vi.fn();
    addRow({ onAddCode });
    fireEvent.keyDown(screen.getByTestId("add-to-session"), { key: "Enter" });
    fireEvent.click(await screen.findByTestId("add-more-types"));
    fireEvent.click(await screen.findByRole("menuitem", { name: /^Code/ }));
    expect(onAddCode).toHaveBeenCalled();
    cleanup();
    addRow();
    fireEvent.keyDown(screen.getByTestId("add-to-session"), { key: "Enter" });
    fireEvent.click(await screen.findByTestId("add-more-types"));
    expect((await screen.findByRole("menuitem", { name: /^Code/ })).getAttribute("aria-disabled")).toBe("true");
  });

  it("opens the manual step dialog from Add › Manual step", async () => {
    const onAddManual = vi.fn();
    addRow({ onAddManual });
    fireEvent.keyDown(screen.getByTestId("add-to-session"), { key: "Enter" });
    fireEvent.click(await screen.findByTestId("add-more-types"));
    fireEvent.click(await screen.findByRole("menuitem", { name: /Manual step/ }));
    expect(onAddManual).toHaveBeenCalled();
  });

  it("SV-28 P4: Add › Approval opens the same window for a gate, with its line", async () => {
    const onAddManual = vi.fn();
    addRow({ onAddManual });
    fireEvent.keyDown(screen.getByTestId("add-to-session"), { key: "Enter" });
    fireEvent.click(await screen.findByTestId("add-more-types"));
    const item = await screen.findByRole("menuitem", { name: /^Approval/ });
    expect(item.textContent).toBe("ApprovalA person approves before work continues");
    fireEvent.click(item);
    expect(onAddManual).toHaveBeenCalledWith("approval");
  });
});

describe("the refined look (UI-P93)", () => {
  const markup = (over: Partial<SandboxViewProps> = {}) =>
    renderToStaticMarkup(
      <MemoryRouter initialEntries={["/dev/kit/pages/sandbox"]}>
        <SandboxView {...sandboxViewProps("bakery")} {...over} />
      </MemoryRouter>,
    );

  it("draws the title row as a panel over the composer box (Synth 09): the title (serif 20) and its status line at the left, Classification and Preview as secondary and Post as the one primary", () => {
    view();
    const row = screen.getByTestId("sandbox-tabrow");
    expect(row.getAttribute("style") ?? "").toContain("padding: 12px 16px");
    expect(row.getAttribute("style") ?? "").toContain("margin: 0px 4px");
    // F18: it stays under the site header, on the surface's own tone, below dialogs and menus.
    expect(row.getAttribute("style") ?? "").toContain("position: sticky; top: 88px; z-index: 10");
    expect(screen.getByTestId("sandbox-title").getAttribute("style")).toMatch(/font-size:\s*20px/);
    expect(screen.getByTestId("sandbox-title").getAttribute("style")).toContain("Geist Serif");
    const publish = screen.getByRole("button", { name: "Post" });
    expect(publish.getAttribute("data-variant")).toBe("primary");
    expect(publish.getAttribute("style")).toMatch(/height:\s*32px/); // S1
    const card = screen.getByRole("button", { name: "Classification" });
    expect(card.getAttribute("data-variant")).toBe("secondary");
    expect(card.textContent).toBe("Classification");
    expect(screen.getByRole("link", { name: "Preview" }).getAttribute("style")).toMatch(/height:\s*28px/);
    // The three sit 8 apart.
    expect(within(row).getByRole("link", { name: "Preview" }).parentElement?.getAttribute("style")).toContain("gap: 8px");
  });

  it("draws List and Map as pills (Synth 09), the selected one in --text at 500 on Raised", () => {
    view({ lens: "list" });
    const list = screen.getByTestId("sandbox-tab-list");
    const map = screen.getByTestId("sandbox-tab-map");
    expect(list.getAttribute("aria-pressed")).toBe("true");
    expect(list.getAttribute("style")).toContain("font-weight: 500");
    expect(list.getAttribute("style")).toContain("font-size: 15px");
    expect(list.getAttribute("style")).toContain("padding: 0px 14px");
    expect(list.getAttribute("style")).toContain("height: 32px");
    expect(list.getAttribute("style")).toContain("border-radius: var(--r-full)");
    expect(map.getAttribute("style")).toContain("font-weight: 400");
    expect(map.getAttribute("style")).toContain("background: transparent");
    expect(screen.getByTestId("sandbox-tabs").getAttribute("style")).toContain("gap: 4px");
    fireEvent.click(map);
  });

  it("keeps the draft's title and status line in the title row in List and Map, the post heading the List's Build column (CA-18 P4)", () => {
    view({ lens: "list" });
    const head = screen.getByTestId("sandbox-build-head");
    // The title and its status line are in the title row; the post heads the column, 18 above the hairline (CA-18 P4).
    expect(within(head).queryByRole("heading", { level: 1 })).toBeNull();
    expect(within(screen.getByTestId("sandbox-tabrow")).getByTestId("sandbox-status")).toBeTruthy();
    expect(markup()).toContain("padding-bottom:18px;border-bottom:1px solid var(--hairline)");
    expect(within(screen.getByTestId("sandbox-tabrow")).getByRole("heading", { level: 1 })).toBeTruthy();
    cleanup();
    view({ lens: "map" });
    expect(screen.queryByTestId("sandbox-build-head")).toBeNull();
    expect(within(screen.getByTestId("sandbox-tabrow")).getByRole("heading", { level: 1 })).toBeTruthy();
  });

  it("puts Sources in its own panel, 300 wide, with no rule on its right (Synth 09)", () => {
    const html = markup();
    expect(html).toContain("flex:0 0 300px;width:300px");
    expect(html).not.toContain("border-right:1px solid var(--hairline)");
    expect(html).toContain("flex:0 1 760px;width:760px");
  });

  it("CA-18b: stands the three columns where frameOf puts them at 1440, not in a row", () => {
    const html = markup();
    // Synth 09, window 1440: Sources 300 from 12, Build 760 from 320, Details 340 from 1088, 8 apart; the frame's 8 is taken off.
    expect(html).toContain("left:4px;width:300px");
    expect(html).toContain('<div style="margin-left:312px">');
    expect(html).toContain("left:1080px;width:340px");
    expect(html).toContain("position:relative;display:block;padding:8px 0 0");
  });

  // UX-02 P7: one way to add at each level. The Build header's Add is gone, on a computer and on a phone; a step is added
  // from its session's "+ Add step".
  it("has no Add in the Build header, on a computer or a phone", () => {
    view();
    expect(screen.queryByTestId("sandbox-add")).toBeNull();
    cleanup();
    stubWidth(390);
    view();
    expect(screen.queryByTestId("sandbox-add")).toBeNull();
  });
});

describe("the refined Map and Card (UI-P94)", () => {
  const markup = (over: Partial<SandboxViewProps> = {}) =>
    renderToStaticMarkup(
      <MemoryRouter initialEntries={["/dev/kit/pages/sandbox"]}>
        <SandboxView {...sandboxViewProps("bakery")} {...over} />
      </MemoryRouter>,
    );

  it("draws the Sources rail as a module 52 wide, its buttons 40 wide, 36 high or 44 with a count", () => {
    view({ lens: "map", sources: <p>the sources panel</p> });
    const rail = screen.getByTestId("sources-rail");
    expect(rail.style.flex).toBe("0 0 52px");
    expect(rail.style.padding).toBe("8px 0px");
    expect(rail.style.borderRadius).toBe("8px");
    const show = within(rail).getByRole("button", { name: "Show sources" });
    expect([show.style.width, show.style.height]).toEqual(["40px", "36px"]);
    const sessions = within(rail).getByRole("button", { name: "Sessions" });
    expect(sessions.style.height).toBe("44px");
    expect((sessions.lastElementChild as HTMLElement).style.fontSize).toBe("13px");
    expect(markup({ lens: "map" })).toContain("width:28px;height:1px;background:var(--hairline-module)");
  });

  it("draws the map column and its panel beside the rail in Map, with no Build panel and no Details; the List keeps them (CA-17 P4)", () => {
    const map = markup({ lens: "map", map: <p>the map</p>, mapPanel: <aside>the panel</aside> });
    expect(map).toContain('data-testid="map-view"');
    expect(map).toContain("the map");
    expect(map).toContain("the panel");
    expect(map).not.toContain('aria-label="Build"');
    expect(map).not.toContain('aria-label="Details"');
    const list = markup({ lens: "list" });
    expect(list).not.toContain('data-testid="map-view"');
    expect(list).toContain('aria-label="Build"');
    expect(list).toContain('aria-label="Details"');
  });

  it("opens the Card as the modal window", () => {
    view();
    fireEvent.click(screen.getByRole("button", { name: "Classification" }));
    const card = screen.getByTestId("sandbox-card");
    expect(card.style.width).toBe("440px");
  });
});

/* ── PT-05: the post above the build ── */

function viewAt(entry: string, over: Partial<SandboxViewProps> = {}) {
  const props = { ...sandboxViewProps("bakery"), onPublish: vi.fn(), onLens: vi.fn(), post: <p contentEditable suppressContentEditableWarning>the post body</p>, sources: <p>the sources panel</p>, ...over };
  render(
    <MemoryRouter initialEntries={[entry]}>
      <SandboxView {...props} />
    </MemoryRouter>,
  );
  return props;
}

describe("the post above the build", () => {
  it("heads the Build column, above the Build panel, with Sources and Details beside them and no tabs", () => {
    viewAt("/compose/x");
    const post = screen.getByRole("region", { name: "Post" });
    const build = screen.getByRole("region", { name: "Build" });
    expect(within(post).getByText("the post body")).toBeTruthy();
    expect(post.closest('[data-testid="sandbox-columns"]')).toBe(build.closest('[data-testid="sandbox-columns"]'));
    expect(screen.getByTestId("sandbox-tabrow").contains(screen.getByTestId("sandbox-heading"))).toBe(true);
    expect(post.compareDocumentPosition(build) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    for (const name of ["Sources", "Details"]) expect(screen.getByRole("region", { name })).toBeTruthy();
    expect(screen.queryByRole("tablist")).toBeNull();
    expect(screen.queryByRole("group", { name: "Upload steps" })).toBeNull();
    expect(screen.getByRole("group", { name: "Build view" })).toBeTruthy();
  });

  it("sits at the top of the Build head, 18 under it before the hairline", () => {
    const markup = renderToStaticMarkup(
      <MemoryRouter initialEntries={["/compose/x"]}>
        <SandboxView {...sandboxViewProps("bakery")} post={<p>the post body</p>} />
      </MemoryRouter>,
    );
    expect(markup).toMatch(/padding-bottom:18px;border-bottom:1px solid var\(--hairline\)"><section aria-label="Post"/);
    const style = /aria-label="Post"[^>]*style="([^"]*)"/.exec(markup)?.[1] ?? "";
    expect(style).not.toContain("background");
  });

  it("is not drawn without a post, nor in the Map view", () => {
    viewAt("/compose/x", { post: undefined });
    expect(screen.queryByRole("region", { name: "Post" })).toBeNull();
    cleanup();
    viewAt("/compose/x", { lens: "map" });
    expect(screen.queryByRole("region", { name: "Post" })).toBeNull();
  });

  it("puts a thread's waiting sentence in the status line", () => {
    viewAt("/compose/x", { threadNote: "Post 3 is over 1,000 characters", missing: [] });
    expect(screen.getByTestId("sandbox-status").textContent).toBe("Draft · saved · Post 3 is over 1,000 characters");
  });

  it("adds what kind of build it is after the save state (CA-03 P8)", () => {
    viewAt("/compose/x", { summary: "A team of 4 agents · checks its own work", missing: [] });
    expect(screen.getByTestId("sandbox-status").textContent).toBe("Draft · saved · A team of 4 agents · checks its own work");
    cleanup();
    viewAt("/compose/x", { summary: undefined, missing: [] });
    expect(screen.queryByTestId("sandbox-summary")).toBeNull();
  });
});

describe("the Card and the post", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());


  it("carries no cover line and no Edit the post: the cover is edited in the post", () => {
    viewAt("/compose/x");
    fireEvent.click(screen.getByRole("button", { name: "Classification" }));
    const card = screen.getByTestId("sandbox-card");
    expect(within(card).queryByText("The cover is the first picture in your post.")).toBeNull();
    expect(within(card).queryByRole("button", { name: "Edit the post" })).toBeNull();
  });

  it("keeps the Summary and Build details as sections of the window", () => {
    viewAt("/compose/x");
    fireEvent.click(screen.getByRole("button", { name: "Classification" }));
    const card = screen.getByTestId("sandbox-card");
    const showAll = within(card).queryByRole("button", { name: "Show all" });
    if (showAll) fireEvent.click(showAll);
    for (const name of ["Summary", "Build details"]) expect(within(card).getByRole("heading", { name })).toBeTruthy();
  });
});

describe("the post on a phone", () => {
  /* Prompt 23: the phone is the build list first; the post follows the build on the same page, with no tabs. */
  it("follows the build on the same page, with no tabs, and the footer stays", () => {
    stubWidth(390);
    viewAt("/compose/x");
    const post = screen.getByRole("region", { name: "Post" });
    expect(screen.getByRole("region", { name: "Build" }).compareDocumentPosition(post) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByRole("group", { name: "Upload steps" })).toBeNull();
    expect(screen.getByRole("group", { name: "Actions" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Post" })).toBeTruthy();
  });
});

/* ── CA-10: menus fit the screen; every Add item visibly does something ── */

describe("CA-10 · the Add menu fits the screen and keeps the focus a row gives", () => {
  it("draws the menu no taller than Radix's available height, scrolling inside itself", async () => {
    addRow({ onAddFile: vi.fn() });
    fireEvent.keyDown(screen.getByTestId("add-to-session"), { key: "Enter" });
    const menu = await screen.findByRole("menu");
    expect(menu.style.maxHeight).toBe("var(--radix-dropdown-menu-content-available-height)");
    expect(menu.style.overflowY).toBe("auto");
    expect(menu.style.overscrollBehavior).toBe("contain");
  });

  it("Add › Prompt leaves the caret in the field the row focused, not on Add", async () => {
    const field = document.createElement("textarea");
    document.body.appendChild(field);
    const onAddPromptFocus = vi.fn(() => {
      field.focus({ preventScroll: true });
      return true;
    });
    addRow({ onAddPromptFocus });
    fireEvent.keyDown(screen.getByTestId("add-to-session"), { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: /^Prompt/ }));
    expect(onAddPromptFocus).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(field);
    // Radix hands focus back on a timer as the menu closes: it must not.
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(field);
    field.remove();
  });

  it("a row that moves no focus leaves focus with Add as before", async () => {
    const onAddManual = vi.fn();
    addRow({ onAddManual });
    const add = screen.getByTestId("add-to-session");
    add.focus();
    fireEvent.keyDown(add, { key: "Enter" });
    fireEvent.click(await screen.findByTestId("add-more-types"));
    fireEvent.click(await screen.findByRole("menuitem", { name: /Manual step/ }));
    expect(onAddManual).toHaveBeenCalled();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(document.activeElement).toBe(add);
  });
});

describe("CA-10 · on a phone, Add opens as a bottom sheet", () => {
  const all = () => ({
    onAddCheck: vi.fn(),
    checkable: true,
    onAddFile: vi.fn(),
    onAddTool: vi.fn(),
    onAddResult: vi.fn(),
    onAddAgent: vi.fn(),
    onAddManual: vi.fn(),
    onAddCode: vi.fn(),
  });

  it("prompt 24: a full sheet titled Add, every entry in the repo's order as a 52 row, with a grab handle", () => {
    stubWidth(390);
    const props = { ...all(), onAddPromptFocus: vi.fn() };
    addRow(props, true);
    expect(screen.queryByRole("menu")).toBeNull();
    fireEvent.click(screen.getByTestId("add-to-session"));
    const sheet = screen.getByRole("dialog", { name: "Add" });
    expect(sheet.getAttribute("data-height")).toBe("full");
    expect(within(sheet).getByTestId("sheet-grabber")).toBeTruthy();
    expect(within(sheet).queryByTestId("sheet-footer")).toBeNull();
    const rows = within(within(sheet).getByRole("group", { name: "Add" })).getAllByRole("button");
    const entries = addEntries(props);
    const names = rows.map((row) => row.lastElementChild?.firstElementChild?.textContent);
    // TR-10: grouped as on a computer, so the order is the groups'; every entry is there once.
    expect([...names].sort()).toEqual(entries.map((item) => item.name).sort());
    expect(within(sheet).getAllByTestId("add-group-head").map((head) => head.textContent)).toContain("Steps");
    const rowOf = (name: string) => rows[names.indexOf(name)] as HTMLButtonElement;
    for (const row of rows) expect(row.style.minHeight).toBe("52px");
    // An entry not ready is at 40% and does nothing.
    entries.forEach((item) => {
      expect(rowOf(item.name).disabled).toBe(!item.enabled);
      expect(rowOf(item.name).style.opacity).toBe(item.enabled ? "1" : "0.4");
    });
  });

  it("Prompt shuts the sheet and focuses the field in the same tap", async () => {
    stubWidth(390);
    const field = document.createElement("textarea");
    document.body.appendChild(field);
    let sheetOpenAtFocus: boolean | null = null;
    const onAddPromptFocus = vi.fn(() => {
      sheetOpenAtFocus = screen.queryByRole("dialog", { name: "Add" }) !== null;
      field.focus({ preventScroll: true });
      return true;
    });
    addRow({ ...all(), onAddPromptFocus }, true);
    fireEvent.click(screen.getByTestId("add-to-session"));
    fireEvent.click(within(screen.getByRole("dialog", { name: "Add" })).getByRole("button", { name: /^Prompt/ }));
    expect(sheetOpenAtFocus).toBe(false);
    expect(screen.queryByRole("dialog", { name: "Add" })).toBeNull();
    expect(document.activeElement).toBe(field);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(document.activeElement).toBe(field);
    field.remove();
  });

  it("any other row shuts the sheet, runs once, and gives focus back to Add", async () => {
    stubWidth(390);
    const props = all();
    addRow({ ...props, onAddPromptFocus: vi.fn() }, true);
    fireEvent.click(screen.getByTestId("add-to-session"));
    fireEvent.click(within(screen.getByRole("dialog", { name: "Add" })).getByRole("button", { name: /^Tool/ }));
    expect(props.onAddTool).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog", { name: "Add" })).toBeNull();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(document.activeElement).toBe(screen.getByTestId("add-to-session"));
  });

  it("Escape closes it", () => {
    stubWidth(390);
    addRow({ ...all(), onAddPromptFocus: vi.fn() }, true);
    fireEvent.click(screen.getByTestId("add-to-session"));
    fireEvent.keyDown(screen.getByRole("dialog", { name: "Add" }), { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Add" })).toBeNull();
  });
});

describe("CA-10 · words on a phone (CA-09 F12)", () => {
  it("never says click or double-click on a phone", () => {
    expect(listHint(true)).toBe("Tap a step to see its details");
    // UX-02 P5: a computer has no hint line.
    expect(listHint(false)).toBeNull();
    stubWidth(390);
    view({ list: undefined, lens: "list" });
    expect(screen.getByText("Tap a step to see its details")).toBeTruthy();
    expect(screen.queryByText(/click/i)).toBeNull();
  });
});

describe("CA-10 · a save that stopped says what failed", () => {
  it("reads 'not saved · Retry', the reason and code in its tooltip (CA-23)", () => {
    const onRetrySave = vi.fn();
    view({ save: "error", saveProblem: { reason: "a value isn't allowed", code: "23514" }, onRetrySave });
    expect(screen.getByTestId("sandbox-status").textContent).toContain("Draft · not saved");
    expect(within(screen.getByTestId("sandbox-status")).getByRole("button", { name: "Retry" })).toBeTruthy();
    const words = screen.getByTestId("save-problem");
    expect(words.textContent).toBe("not saved");
    expect(words.getAttribute("title")).toBe("Not saved: a value isn't allowed. Code 23514.");
    expect(document.getElementById(words.getAttribute("aria-describedby") as string)?.textContent).toBe("Not saved: a value isn't allowed. Code 23514.");
    fireEvent.click(within(screen.getByTestId("sandbox-status")).getByRole("button", { name: "Retry" }));
    expect(onRetrySave).toHaveBeenCalled();
    expect(notSavedLine({ reason: "no connection" })).toBe("Not saved: no connection.");
  });

  it("G20: a first load that failed is PageState's failed state: the page's title, the line, Try again; no code, logged once", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const props = view({ status: "error", onRetry: vi.fn(), loadError: { code: "57014", message: "canceling statement due to statement timeout" } });
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Build");
    expect(screen.getByRole("alert").textContent).toContain("Couldn't load this build. Try again.");
    expect(screen.queryByText("This build didn't load.")).toBeNull();
    expect(screen.queryByText(/Code /)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(props.onRetry).toHaveBeenCalledTimes(1);
    // eslint-disable-next-line no-console -- the spy on the deliberate log
    expect(console.error).toHaveBeenCalledWith("[Compose] build read failed 57014 canceling statement due to statement timeout");
  });

  it("G20: a build that is not at this address is PageState's not found, with Start a new build", () => {
    view({ status: "notFound" });
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Build");
    expect(screen.getByText("Nothing at this address.")).toBeTruthy();
    expect(screen.getByText("This build may have been deleted, or it may belong to someone else.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Start a new build" }).getAttribute("href")).toBe("/compose/new");
    expect(screen.queryByText("No build at this address")).toBeNull();
  });
});

describe("CA-13 P1 · Add › Decision", () => {
  it("is disabled, with the database line, until the decision type is live", () => {
    const off = addEntries({ onAddDecision: vi.fn(), decisionAvailable: false }).find((item) => item.key === "decision");
    expect(off?.enabled).toBe(false);
    expect(off?.line).toBe("Not available yet");
    const on = addEntries({ onAddDecision: vi.fn(), decisionAvailable: true }).find((item) => item.key === "decision");
    expect(on?.enabled).toBe(true);
    expect(on?.line).toBe("Structured answer from a model");
  });
});

describe("CA-24 P2 · the empty build in the Build column", () => {
  const emptyBuild = {
    phone: false,
    fine: true,
    available: 8,
    addSession: { library: [], adding: false, onAdd: vi.fn(), onStartNew: vi.fn() },
    onDropFiles: vi.fn(),
    onPick: vi.fn(),
  };

  it("stands in place of the list when the page says the build is empty, after the post", () => {
    view({ emptyBuild, post: <p>the post</p>, list: <p>the list</p> });
    const panel = screen.getByTestId("empty-build");
    expect(screen.queryByText("the list")).toBeNull();
    expect(screen.getByText("8 available")).toBeTruthy();
    expect(screen.getByText("the post").compareDocumentPosition(panel) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("is not drawn for a build that has something in it", () => {
    view({ emptyBuild: null, list: <p>the list</p> });
    expect(screen.queryByTestId("empty-build")).toBeNull();
    expect(screen.getByText("the list")).toBeTruthy();
  });
});

describe("CA-24 P3 · one boundary per panel", () => {
  function Bomb(): never {
    throw new Error("a prompt's secret text");
  }
  const SLOTS = {
    Sources: (node: React.ReactNode) => ({ sources: node }),
    Post: (node: React.ReactNode) => ({ post: node }),
    Build: (node: React.ReactNode) => ({ list: node }),
    Details: (node: React.ReactNode) => ({ selection: node }),
    Map: (node: React.ReactNode) => ({ lens: "map" as const, map: node }),
  } as const;

  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });
  afterEach(() => vi.restoreAllMocks());

  const others = { sources: <p>sources work</p>, post: <p>post works</p>, list: <p>build works</p>, selection: <p>details work</p> };

  it.each(Object.keys(SLOTS) as (keyof typeof SLOTS)[])("%s failing alone: the shared failed state and Try again (G20), the others still drawn", (broken) => {
    const lens = broken === "Map" ? ({ lens: "map" } as const) : ({} as const);
    const slots = broken === "Map" ? { ...others, ...lens, map: <Bomb />, mapPanel: <p>map panel works</p> } : { ...others, ...SLOTS[broken](<Bomb />) };
    view(slots as Partial<SandboxViewProps>);
    expect(within(screen.getByTestId("panel-failed")).getByRole("alert").textContent).toContain(panelFailedLine(broken));
    expect(screen.getAllByRole("button", { name: "Try again" })).toHaveLength(1);
    const alive: [string, string][] = [["Sources", "sources work"], ["Post", "post works"], ["Build", "build works"], ["Details", "details work"]];
    for (const [name, words] of alive) {
      if (name === broken) continue;
      // The Map view has no Build, Post or Details columns, and Sources stands as its rail.
      if (broken === "Map") continue;
      expect(screen.getByText(words), `${name} still drawn`).toBeTruthy();
    }
    if (broken === "Map") expect(screen.getByText("map panel works")).toBeTruthy();
  });

  it("a panel's own query failing shows the same fallback; Try again runs that panel's refetch and no other", () => {
    const refetch = { Build: vi.fn(), Details: vi.fn(), Sources: vi.fn() };
    view({
      ...others,
      panels: {
        Build: { failed: true, error: new Error("boom"), onRetry: refetch.Build },
        Details: { onRetry: refetch.Details },
        Sources: { onRetry: refetch.Sources },
      },
    });
    expect(within(screen.getByTestId("panel-failed")).getByRole("alert").textContent).toContain("Couldn't load this build. Try again.");
    expect(screen.queryByText("build works")).toBeNull();
    expect(screen.getByText("details work")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(refetch.Build).toHaveBeenCalledTimes(1);
    expect(refetch.Details).not.toHaveBeenCalled();
    expect(refetch.Sources).not.toHaveBeenCalled();
  });
});
