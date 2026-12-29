// Synth 10 Part E: the Connect page lays the three steps out together, with the tool switch as pills.

import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { CONNECTOR_URL } from "@/lib/connect/connector";

import { ConnectView } from "./ConnectView";

const draw = (over: Partial<Parameters<typeof ConnectView>[0]> = {}) => {
  const props = { tool: "Claude" as const, onTool: vi.fn(), onDone: vi.fn(), ...over };
  render(
    <MemoryRouter>
      <ConnectView {...props} />
    </MemoryRouter>,
  );
  return props;
};

describe("ConnectView", () => {
  it("heads the page 'Connect a tool' and lists the three steps as headings", () => {
    draw();
    expect(screen.getByRole("heading", { level: 1, name: "Connect a tool" })).toBeInTheDocument();
    for (const step of ["Add the connector", "Ask your AI", "Coding tools: add the plugin"]) {
      expect(screen.getByRole("heading", { level: 2, name: step })).toBeInTheDocument();
    }
  });

  it("words the Claude step without arrow characters, and shows the address in a Card with its copy button", () => {
    draw();
    expect(screen.getByText("In Claude, open Customize, Connectors, choose +, then Add custom connector.")).toBeInTheDocument();
    expect(screen.getByTestId("connector-address").textContent).toBe(CONNECTOR_URL);
    expect(screen.getByRole("button", { name: "Copy the connector address" })).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/[→↗—]/);
  });

  it("switches tool from the pills, which are text only", () => {
    const { onTool } = draw();
    const group = screen.getByRole("group", { name: "AI tool" });
    expect(within(group).getAllByRole("button").map((b) => b.textContent)).toEqual(["Claude", "Claude Code", "ChatGPT", "Cursor"]);
    fireEvent.click(within(group).getByRole("button", { name: "Cursor" }));
    expect(onTool).toHaveBeenCalledWith("Cursor");
  });

  it("MC-09: shows the four switches under Add the connector, as information, then the never line, before the address", () => {
    draw({ signedIn: true });
    expect(screen.getByText("Paste this address and choose Add. Then choose what it may do.")).toBeInTheDocument();
    const list = screen.getByRole("list", { name: "What it may do" });
    const rows = within(list).getAllByRole("listitem");
    expect(rows.map((li) => li.textContent)).toEqual([
      "Send to your SourcesRaw sessions and files you chooseOn",
      "Compose draftsBuilds your AI writes, waiting for you to post, and where you are in a build you're makingOn",
      "Read your SourcesLets it read what other tools sent, your collections, and what's new from people you follow. Every read is loggedOff",
      "Prepare posts and repliesWith suggested edits. Saved privately until you send themOff",
    ]);
    expect(within(list).queryByRole("switch")).toBeNull();
    expect(screen.getByText("It can never post, publish or read anyone else's drafts.")).toBeInTheDocument();
    expect(screen.queryByText(/Sign in to choose these/)).toBeNull();
    const switches = screen.getByTestId("connect-switches");
    expect(switches.compareDocumentPosition(screen.getByTestId("connector-address")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("MC-09: signed out, the switches say they are set after sign-in, on Manage", () => {
    draw({ signedIn: false });
    expect(screen.getByText("Sign in to choose these for each tool you connect. You can change them later on Drafts, under Manage.")).toBeInTheDocument();
  });

  it("MC-09: Ask your AI has three phrases to copy and one line on where each lands", () => {
    draw();
    const phrases = within(screen.getByTestId("connect-phrases")).getAllByRole("listitem").map((li) => li.querySelector("span")!.textContent);
    expect(phrases).toEqual(["“Put this on OpenBuilds.ai so someone else can make it”", "“Send this session to OpenBuilds.ai raw”", "“Find builds in my work”"]);
    expect(screen.getByRole("button", { name: "Copy “Find builds in my work”" })).toBeInTheDocument();
    expect(screen.getByText("Raw goes to Sources. Composed goes to Drafts, linked to its sources. Keys and passwords are removed before anything is kept.")).toBeInTheDocument();
  });

  it("MC-09: Coding tools: add the plugin, with its install command, and Go to Drafts leaves for Drafts", () => {
    const { onDone } = draw();
    const [claude, codex] = screen.getAllByTestId("plugin-command").map((code) => code.textContent);
    expect(claude).toBe("claude plugin marketplace add CleanDynamic/agent-share-hub --sparse .claude-plugin integrations/openbuilds-plugin\nclaude plugin install openbuilds@openbuilds");
    expect(codex).toBe("codex plugin marketplace add CleanDynamic/agent-share-hub --sparse .agents/plugins --sparse integrations/openbuilds-plugin\ncodex plugin add openbuilds@openbuilds");
    expect(screen.getByRole("button", { name: "Copy both lines for Claude Code" })).toBeInTheDocument();
    expect(screen.getByText("/openbuilds make")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Go to Drafts" }));
    expect(onDone).toHaveBeenCalled();
  });
});
