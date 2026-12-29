// MC-07: the hub on Drafts. The words (hubModel), the page with the hub on and off, a group's panel, Manage and
// Disconnect, and the four cases Part 4 names: empty, one tool, many groups, a blocked tool.
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { draftsViewProps } from "@/dev/fixtures/drafts";
import { DEFAULT_PERMISSIONS, type HubData, type HubGroup, type HubSource, type HubTool } from "@/lib/build/hub";

import { DraftsView, type DraftsViewProps } from "./DraftsView";
import {
  agoWords,
  askLinks,
  askRequest,
  groupLine,
  groupSubhead,
  groupsHead,
  mayDo,
  missingLines,
  readLines,
  manageReadLines,
  reasonWords,
  sourceWhere,
  spanWords,
  toolChips,
  toolLine,
  toolsHead,
} from "./hubModel";

const NOW = Date.parse("2026-12-18T15:00:00Z");

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("pointer: fine") ? true : query.includes("min-width") ? true : false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
});

const source = (id: string, over: Partial<HubSource> = {}): HubSource => ({
  id,
  clientId: null,
  tool: "Claude Code",
  title: `Source ${id}`,
  sourceKind: "session_log",
  project: "iht-desk",
  knownLosses: [],
  revision: 1,
  createdAt: "2026-12-18T13:00:00Z",
  updatedAt: "2026-12-18T13:00:00Z",
  importId: `imp-${id}`,
  inBuild: false,
  ...over,
});

const SOURCES: HubSource[] = [
  source("s1", { title: "Build the IHT calculator engine", createdAt: "2026-11-26T10:00:00Z", clientId: "cc" }),
  source("s2", { tool: "ChatGPT", title: "Rules research, 2026/27 bands", sourceKind: "export_file", project: "conversations.json", createdAt: "2026-11-27T10:00:00Z" }),
  source("s3", { title: "Fix the residence band taper", createdAt: "2026-12-17T16:00:00Z", clientId: "cc" }),
  source("s4", { tool: "Cursor", title: "Gift timeline chart", sourceKind: null, createdAt: "2026-12-16T11:00:00Z", knownLosses: ["turns_short_of_declared"], clientId: "cursor" }),
  source("s5", { title: "Edge-case tests", createdAt: "2026-12-18T13:00:00Z", clientId: "cc" }),
  source("s6", { tool: "Claude", title: "Invoice fields to extract", sourceKind: null, project: null, createdAt: "2026-12-12T10:00:00Z", clientId: "claude" }),
  source("s7", { tool: "n8n", title: "Invoices to Sheets.json", sourceKind: null, project: null, createdAt: "2026-12-09T14:00:00Z" }),
  source("s8", { tool: "Codex", title: "Add dark mode", project: "portfolio", createdAt: "2026-12-02T18:30:00Z" }),
  source("s9", { title: "Planning sheet columns", inBuild: true, createdAt: "2026-11-26T09:00:00Z", importId: null }),
];

const IHT: HubGroup = {
  id: "g1",
  name: "Inheritance tax calculator",
  origin: "suggested",
  reasons: [{ code: "same_repo", value: "iht-desk", count: 4 }, { code: "shared_files", count: 4 }],
  sourceIds: ["s1", "s2", "s4", "s3", "s5"],
};
const INVOICES: HubGroup = { id: "g2", name: "Invoices to Sheets", origin: "suggested", reasons: [{ code: "shared_files", count: 1 }], sourceIds: ["s7", "s6"] };

const tool = (clientId: string, name: string, over: Partial<HubTool> = {}): HubTool => ({
  clientId,
  name,
  connectedAt: "2026-12-02T08:30:00Z",
  lastSentAt: null,
  permissions: DEFAULT_PERMISSIONS,
  blocked: false,
  ...over,
});

const hubOf = (over: Partial<HubData> = {}): HubData => ({
  live: true,
  sources: SOURCES,
  sourceCount: 14,
  groups: [IHT, INVOICES],
  tools: [tool("cc", "Claude Code", { lastSentAt: "2026-12-18T13:00:00Z", permissions: { ...DEFAULT_PERMISSIONS, drafts_write: false, sources_read: true } }), tool("claude", "Claude", { lastSentAt: "2026-12-12T10:00:00Z" })],
  readsLive: true,
  reads: [
    { clientId: "claude", tool: "Claude", sourceIds: ["s1", "s2", "s3"], groupId: "g1", kind: "list_sources", at: "2026-12-18T14:02:00Z" },
    { clientId: "cc", tool: "Claude Code", sourceIds: ["s3"], groupId: null, kind: "get_source", at: "2026-12-18T11:40:00Z" },
    { clientId: "claude", tool: "Claude", sourceIds: ["s6"], groupId: null, kind: "get_source", at: "2026-12-16T09:12:00Z" },
  ],
  permissionsLive: false,
  composed: [{ buildId: "d1", clientId: "claude", composedBy: "Claude", composedAt: "2026-12-18T14:06:00Z" }],
  ...over,
});

function view(props: Partial<DraftsViewProps> = {}) {
  const base = {
    ...draftsViewProps(),
    now: NOW,
    onAddToNew: vi.fn(),
    onAddToDraft: vi.fn(),
    onConnect: vi.fn(),
    onComposeGroup: vi.fn(),
    onSendRawGroup: vi.fn(),
    onDismissGroup: vi.fn(),
    onSwitch: vi.fn(),
    onDisconnect: vi.fn(),
    ...props,
  };
  render(
    <MemoryRouter>
      <DraftsView {...base} />
    </MemoryRouter>,
  );
  return base;
}

describe("the hub's words (MC-07)", () => {
  it("heads every section with a fact", () => {
    expect(groupsHead(3)).toBe("3 builds found in your sources");
    expect(groupsHead(1)).toBe("1 build found in your sources");
    expect(groupsHead(0)).toBe("No builds found in your sources");
    expect(toolsHead(4)).toBe("4 connected tools");
    expect(toolsHead(1)).toBe("1 connected tool");
  });

  it("turns reason codes into words, and says nothing for a code it does not know", () => {
    expect(reasonWords({ code: "same_repo", value: "iht-desk", count: 2 })).toBe("Same repo iht-desk");
    expect(reasonWords({ code: "shared_files", count: 4 })).toBe("4 files in common");
    expect(reasonWords({ code: "shared_files", count: 1 })).toBe("1 file in common");
    expect(reasonWords({ code: "same_folder", value: "dance-studio" })).toBe("Same folder dance-studio");
    expect(reasonWords({ code: "overlapping_times", count: 2 })).toBe("2 worked on at the same time");
    expect(reasonWords({ code: "read_the_text" })).toBeNull();
  });

  it("says when, as the pictures do", () => {
    expect(agoWords("2026-12-18T13:00:00Z", NOW)).toBe("2 h ago");
    expect(agoWords("2026-12-17T10:00:00Z", NOW)).toBe("yesterday");
    expect(agoWords("2026-12-12T10:00:00Z", NOW)).toBe("6 days ago");
    expect(agoWords("2026-12-09T14:00:00Z", NOW)).toBe("9 Dec");
    expect(spanWords(["2026-11-26T10:00:00Z", "2026-12-18T13:00:00Z"], NOW)).toBe("26 Nov to today");
    expect(spanWords(["2026-12-09T10:00:00Z", "2026-12-12T13:00:00Z"], NOW)).toBe("9 to 12 Dec");
    expect(spanWords(["2026-12-14T10:00:00Z", "2026-12-14T16:00:00Z"], NOW)).toBe("14 Dec");
  });

  it("lines a group up: reasons and span, chips by tool, the panel's subhead", () => {
    expect(groupLine(IHT, SOURCES, NOW)).toBe("Same repo iht-desk · 4 files in common · 26 Nov to today");
    expect(toolChips(IHT, SOURCES)).toEqual(["Claude Code · 3", "ChatGPT · 1", "Cursor · 1"]);
    expect(groupSubhead(IHT, SOURCES, NOW)).toBe("5 sources from 3 tools · 26 Nov to today");
  });

  it("lists what is missing from the sources' known losses, by number", () => {
    const members = IHT.sourceIds.map((id) => SOURCES.find((s) => s.id === id)!);
    expect(missingLines(members)).toEqual(["Source 3 has fewer turns than its tool counted"]);
  });

  it("asks for a build by the group's name, never its contents, in a link Claude and ChatGPT take", () => {
    const request = askRequest("Inheritance tax calculator");
    expect(request).toBe(`Compose a build from my "Inheritance tax calculator" sources on OpenBuilds. Quote prompts from the sources, and list what's missing.`);
    const links = askLinks(request);
    expect(links.map((l) => l.label)).toEqual(["Open in Claude", "Open in ChatGPT"]);
    expect(links[0].href).toBe(`https://claude.ai/new?q=${encodeURIComponent(request)}`);
    expect(links[1].href.startsWith("https://chatgpt.com/?prompt=")).toBe(true);
    expect(askRequest('My "quoted" name')).toContain(`my "My 'quoted' name" sources`);
  });

  it("says where a source sits and what a tool may do", () => {
    expect(sourceWhere(SOURCES[0], IHT)).toBe("iht-desk · Inheritance tax calculator");
    expect(sourceWhere(SOURCES[7], undefined)).toBe("portfolio · Not in a build");
    expect(sourceWhere(SOURCES[8], undefined)).toBe("iht-desk · In a draft");
    expect(mayDo(DEFAULT_PERMISSIONS)).toBe("Send · compose");
    expect(mayDo({ sources_write: false, drafts_write: false, sources_read: false, proposals_write: false })).toBe("Nothing turned on");
    expect(toolLine(tool("x", "Codex", { lastSentAt: "2026-12-02T18:30:00Z" }), NOW)).toBe("Sent 2 Dec · Send · compose");
    expect(toolLine(tool("x", "Codex", { blocked: true }), NOW)).toBe("Disconnected");
  });

  it("reads a read as who, how many and about what", () => {
    const hub = hubOf();
    expect(readLines(hub.reads[0], hub.tools, hub.sources, hub.groups)).toEqual({ title: "Claude read 3 sources", line: expect.stringMatching(/^\d{2}:\d{2} · Inheritance tax calculator$/) });
    expect(readLines(hub.reads[1], hub.tools, hub.sources, hub.groups).title).toBe("Claude Code read 1 source");
    expect(readLines(hub.reads[1], hub.tools, hub.sources, hub.groups).line).toMatch(/· Fix the residence band taper$/);
  });

  it("names a read of the notifications as such, not as the group list (MC-14)", () => {
    const hub = hubOf();
    const list = { clientId: "claude", tool: "Claude", sourceIds: [], groupId: null, kind: "list_notifications", at: "2026-12-18T15:00:00Z" };
    const thread = { ...list, kind: "get_notification_context" };
    expect(readLines(list, hub.tools, hub.sources, hub.groups).title).toBe("Claude read your notifications");
    expect(readLines(thread, hub.tools, hub.sources, hub.groups).title).toBe("Claude read a thread from your notifications");
    expect(manageReadLines(list, hub.sources, hub.groups, Date.parse("2026-12-18T16:00:00Z")).title).toBe("Notifications");
    expect(manageReadLines(thread, hub.sources, hub.groups, Date.parse("2026-12-18T16:00:00Z")).title).toBe("A thread from your notifications");
    expect(readLines({ ...list, kind: "draft" }, hub.tools, hub.sources, hub.groups).title).toBe("Claude read one of your drafts");
    expect(readLines({ ...list, kind: "list_my_work" }, hub.tools, hub.sources, hub.groups).title).toBe("Claude read the group list");
  });
});

describe("Drafts with the hub (MC-07)", () => {
  it("shows today's page while the hub is not live", () => {
    view({ hub: { live: false } });
    expect(screen.queryByTestId("hub-groups")).toBeNull();
    expect(screen.getAllByTestId("session-row").length).toBeGreaterThan(0);
  });

  it("draws the hub: the drafts, builds found, every source, connected tools, reads today, kept", () => {
    view({ hub: hubOf() });
    expect(screen.getByRole("heading", { level: 2, name: "2 builds found in your sources" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "14 sources" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "2 connected tools" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "2 reads today" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Kept until you delete" })).toBeInTheDocument();
    // Sources take the place of Sessions.
    expect(screen.queryAllByTestId("session-row")).toHaveLength(0);
    expect(screen.getAllByTestId("hub-source")).toHaveLength(7);
    expect(screen.getByRole("button", { name: "Show 2 more" })).toBeInTheDocument();
    // A source joins a draft through its + menu, as a session did; one with no import has none.
    expect(screen.getAllByRole("button", { name: "Add to a new build" })).toHaveLength(7);
  });

  it("filters the sources to those not in a build", () => {
    view({ hub: hubOf() });
    fireEvent.click(screen.getByRole("button", { name: "Not in a build · 1" }));
    const rows = screen.getAllByTestId("hub-source");
    expect(rows).toHaveLength(1);
    expect(rows[0].textContent).toContain("Add dark mode");
  });

  it("is empty with words, not blanks: no sources, no groups, no tools, no reads", () => {
    view({ hub: hubOf({ sources: [], sourceCount: 0, groups: [], tools: [], reads: [] }) });
    expect(screen.getByRole("heading", { level: 2, name: "No builds found in your sources" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "No sources" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "No connected tools" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "No reads today" })).toBeInTheDocument();
    expect(screen.getByText("Sources that share a repo, a folder or files show up here as one build.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Connect a tool" })).toBeInTheDocument();
  });

  it("leaves the reads out until MC-08's log is there", () => {
    view({ hub: hubOf({ readsLive: false, reads: [] }) });
    expect(screen.queryByRole("heading", { name: /reads? today/ })).toBeNull();
  });

  it("one tool: its line and its Manage", () => {
    view({ hub: hubOf({ tools: [tool("cc", "Claude Code", { lastSentAt: "2026-12-18T13:00:00Z" })] }) });
    expect(screen.getByRole("heading", { level: 2, name: "1 connected tool" })).toBeInTheDocument();
    const row = screen.getByTestId("hub-tool");
    expect(row.textContent).toContain("Sent 2 h ago · Send · compose");
    expect(within(row).getByRole("button", { name: "Manage Claude Code" })).toBeInTheDocument();
  });

  it("many groups: each with its reasons, its chips, Compose here and Ask your AI; Compose here starts the draft", () => {
    const groups = Array.from({ length: 5 }, (_, i) => ({ ...INVOICES, id: `g${i}`, name: `Group ${i}` }));
    const props = view({ hub: hubOf({ groups }) });
    expect(screen.getAllByTestId("hub-group")).toHaveLength(5);
    expect(screen.getAllByRole("button", { name: "Compose here" })).toHaveLength(5);
    fireEvent.click(screen.getAllByRole("button", { name: "Compose here" })[2]);
    expect(props.onComposeGroup).toHaveBeenCalledWith(groups[2]);
  });

  it("a blocked tool says Disconnected and offers no Manage", () => {
    view({ hub: hubOf({ tools: [tool("cursor", "Cursor", { blocked: true })] }) });
    const row = screen.getByTestId("hub-tool");
    expect(row.getAttribute("data-blocked")).toBe("true");
    expect(row.textContent).toContain("Disconnected");
    expect(within(row).queryByRole("button", { name: /Manage/ })).toBeNull();
  });
});

describe("a group's panel (MC-07)", () => {
  it("lists its sources in time order, why, what's missing, the request, and the ways on", () => {
    const props = view({ hub: hubOf() });
    fireEvent.click(screen.getByRole("button", { name: "Ask your AI: Inheritance tax calculator" }));
    const panel = screen.getByTestId("hub-group-panel");
    expect(within(panel).getByText("5 sources from 3 tools · 26 Nov to today")).toBeInTheDocument();
    expect(within(panel).getByText("Same repo iht-desk · 4 files in common")).toBeInTheDocument();
    expect(within(panel).getAllByTestId("hub-group-source").map((li) => li.textContent?.includes("Build the IHT") || li.textContent?.includes("Rules research") || li.textContent?.includes("Gift") || li.textContent?.includes("Fix") || li.textContent?.includes("Edge"))).toEqual([true, true, true, true, true]);
    expect(within(panel).getAllByTestId("hub-group-source")[0].textContent).toContain("Build the IHT calculator engine");
    expect(within(panel).getByText("Source 3 has fewer turns than its tool counted")).toBeInTheDocument();
    expect(within(panel).getByTestId("hub-ask-request").textContent).toBe(askRequest("Inheritance tax calculator"));
    expect(within(panel).getByRole("link", { name: "Open in Claude" }).getAttribute("href")).toContain("https://claude.ai/new?q=");
    expect(within(panel).getByRole("link", { name: "Open in ChatGPT" }).getAttribute("target")).toBe("_blank");
    expect(within(panel).getByRole("button", { name: "Copy" })).toBeInTheDocument();
    expect(within(panel).getByRole("button", { name: "Send raw to a draft" })).toBeInTheDocument();
    fireEvent.click(within(panel).getByRole("button", { name: "Not one build" }));
    expect(props.onDismissGroup).toHaveBeenCalledWith(IHT);
  });

  it("Compose here from the panel starts the draft from the group", () => {
    const props = view({ hub: hubOf() });
    fireEvent.click(screen.getByRole("button", { name: "Ask your AI: Invoices to Sheets" }));
    fireEvent.click(within(screen.getByTestId("hub-group-panel")).getByRole("button", { name: "Compose here" }));
    expect(props.onComposeGroup).toHaveBeenCalledWith(INVOICES);
  });
});

describe("Manage and Disconnect (MC-07)", () => {
  it("shows the four switches, reads this week, what it sent, and Disconnect", () => {
    view({ hub: hubOf() });
    fireEvent.click(screen.getByRole("button", { name: "Manage Claude" }));
    const panel = screen.getByTestId("hub-manage-panel");
    const switches = within(panel).getAllByRole("switch");
    expect(switches.map((s) => s.getAttribute("aria-label"))).toEqual(["Send to your Sources", "Compose drafts", "Read your Sources", "Prepare posts and replies"]);
    expect(switches.map((s) => s.getAttribute("aria-checked"))).toEqual(["true", "true", "false", "false"]);
    // Until MC-09 stores them, the switches show the defaults and cannot be changed.
    expect(switches.every((s) => (s as HTMLButtonElement).disabled)).toBe(true);
    expect(within(panel).getByText("2 reads this week")).toBeInTheDocument();
    expect(within(panel).getByText("2 sent")).toBeInTheDocument();
    expect(within(panel).getAllByTestId("hub-manage-sent")[0].textContent).toMatch(/Composed draft · today \d{2}:\d{2}/);
    expect(within(panel).getAllByTestId("hub-manage-sent")[1].textContent).toContain("Invoice fields to extractRaw · 6 days ago");
  });

  it("turns a switch once MC-09's switches are there", () => {
    const props = view({ hub: hubOf({ permissionsLive: true }) });
    fireEvent.click(screen.getByRole("button", { name: "Manage Claude" }));
    fireEvent.click(within(screen.getByTestId("hub-manage-panel")).getByRole("switch", { name: "Read your Sources" }));
    expect(props.onSwitch).toHaveBeenCalledWith(expect.objectContaining({ clientId: "claude" }), "sources_read", true);
  });

  it("Disconnect asks first, then disconnects that tool and nothing else", () => {
    const props = view({ hub: hubOf() });
    fireEvent.click(screen.getByRole("button", { name: "Manage Claude" }));
    fireEvent.click(within(screen.getByTestId("hub-manage-panel")).getByRole("button", { name: "Disconnect Claude" }));
    expect(props.onDisconnect).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Disconnect" }));
    expect(props.onDisconnect).toHaveBeenCalledTimes(1);
    expect(props.onDisconnect).toHaveBeenCalledWith(expect.objectContaining({ clientId: "claude" }));
  });
});
