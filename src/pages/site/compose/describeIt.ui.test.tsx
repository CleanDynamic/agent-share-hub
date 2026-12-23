// SW-09 Parts 2, 3 and 5: Describe it, the optional first screen of a progression.

import type { ReactElement } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DESCRIBE_SAMPLE, fakeDescribe } from "@/dev/fixtures/describeIt";
import { tileView } from "@/dev/fixtures/detailsKinds";
import { KEY_REMOVED_LINE } from "@/lib/build/decisionImport";
import { DESCRIBE_IT_COPY, preparedDescription, type DescribeCall, type DescribeOutcome } from "@/lib/build/describeIt";
import { scanTreeForSecrets } from "@/lib/build/secretScan";
import type { NodeTree } from "@/lib/build/types";

import { AddAgentDialog } from "./AddAgentDialog";
import { AddCheckDialog } from "./AddCheckDialog";
import { AddManualStepDialog } from "./AddManualStepDialog";
import { AddTeamDialog } from "./AddTeamDialog";
import { AddToolDialog, type AddToolInput } from "./AddToolDialog";
import type { DetailsHandlers, SessionView } from "./DetailsPanel";
import { SessionDialog } from "./SessionDialog";
import { questionTitle } from "./progressionKit";

const call = vi.hoisted(() => ({ next: null as DescribeOutcome | null, sent: [] as { kind: string; text: string }[] }));
vi.mock("@/lib/build/describeCall", () => ({
  describeStepCall: async (kind: string, text: string) => {
    call.sent.push({ kind, text });
    return call.next ?? { ok: false, line: "No answer set." };
  },
}));

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
  call.next = null;
  call.sent = [];
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const on = () => vi.stubEnv("VITE_DESCRIBE_IT", "on");
const box = () => screen.getByRole("textbox", { name: DESCRIBE_IT_COPY.box });
const type = (text: string) => fireEvent.change(box(), { target: { value: text } });
const fill = async () => {
  await act(async () => {
    fireEvent.click(screen.getByTestId("describe-fill"));
  });
};
const noop = () => undefined;
const handlers = new Proxy({}, { get: () => noop }) as unknown as DetailsHandlers;
/** A session being added: it holds nothing yet. */
const newSession = (): SessionView => ({ ...(tileView("session", "full") as SessionView), model: "", extras: undefined, goal: undefined, setup: undefined, editable: { tool: null, date: "2026-10-08" } });

describe("SW-09: the flag", () => {
  it("off, no progression shows Describe it, anywhere", () => {
    vi.stubEnv("VITE_DESCRIBE_IT", "");
    const windows = [
      <AddToolDialog key="tool" open onOpenChange={noop} onAdd={noop} />,
      <AddManualStepDialog key="manual" open onOpenChange={noop} after={null} available onAdd={noop} />,
      <AddCheckDialog key="check" open onOpenChange={noop} onAdd={noop} />,
      <AddAgentDialog key="agent" open onOpenChange={noop} nextNumber={2} onAdd={noop} />,
      <AddTeamDialog key="team" open onOpenChange={noop} nextNumber={2} onAdd={noop} />,
      <SessionDialog key="session" view={newSession()} handlers={handlers} onClose={noop} describeCall={fakeDescribe("found")} />,
    ];
    for (const window of windows) {
      render(window);
      expect(screen.queryByTestId("describe-it")).toBeNull();
      expect(screen.queryByText(DESCRIBE_IT_COPY.title)).toBeNull();
      // AG-02: Add an agent first asks what is being recorded, which is not counted.
      expect(screen.getByTestId("progression-eyebrow").textContent).toMatch(/Question 1 of|^Add an agent$/);
      cleanup();
    }
  });

  it("set to anything but on is off", () => {
    vi.stubEnv("VITE_DESCRIBE_IT", "true");
    render(<AddToolDialog open onOpenChange={noop} onAdd={noop} />);
    expect(screen.queryByTestId("describe-it")).toBeNull();
  });
});

describe("SW-09: the Describe it screen", () => {
  it("opens first on every progression when a step is added", () => {
    on();
    const windows: [ReactElement, string][] = [
      [<AddToolDialog key="tool" open onOpenChange={noop} onAdd={noop} />, "Add a tool · Describe it"],
      [<AddManualStepDialog key="manual" open onOpenChange={noop} after={null} available onAdd={noop} />, "· Describe it"],
      [<AddCheckDialog key="check" open onOpenChange={noop} onAdd={noop} />, "· Describe it"],
      [<AddAgentDialog key="agent" open onOpenChange={noop} nextNumber={2} onAdd={noop} />, "· Describe it"],
      [<AddTeamDialog key="team" open onOpenChange={noop} nextNumber={2} onAdd={noop} />, "· Describe it"],
      [<SessionDialog key="session" view={newSession()} handlers={handlers} onClose={noop} />, "Session 2 · Describe it"],
    ];
    for (const [window, eyebrow] of windows) {
      render(window);
      expect(screen.getByTestId("progression-eyebrow").textContent).toContain(eyebrow);
      expect(questionTitle()).toBe(DESCRIBE_IT_COPY.title);
      expect(screen.getByTestId("describe-privacy").textContent).toBe(DESCRIBE_IT_COPY.privacy);
      expect(screen.getByTestId("describe-instead").textContent).toBe(DESCRIBE_IT_COPY.instead);
      expect(screen.getByTestId("describe-fill").textContent).toBe(DESCRIBE_IT_COPY.fill);
      cleanup();
    }
  });

  it("an edit never shows it: the window opens on its review", () => {
    on();
    render(<AddToolDialog open onOpenChange={noop} seed={{ service: "GitHub", connection: "mcp" }} edit={{ title: "Tool 3", onSave: noop }} />);
    expect(screen.queryByTestId("describe-it")).toBeNull();
    expect(screen.getByTestId("progression-review")).toBeTruthy();
    cleanup();
    // A session that holds answers is the same.
    render(<SessionDialog view={tileView("session", "full") as SessionView} handlers={handlers} onClose={noop} describeCall={fakeDescribe("found")} />);
    expect(screen.queryByTestId("describe-it")).toBeNull();
  });

  it("Answer the questions instead goes to question 1, and Back from it comes back", () => {
    on();
    render(<AddToolDialog open onOpenChange={noop} onAdd={noop} />);
    fireEvent.click(screen.getByTestId("describe-instead"));
    expect(questionTitle()).toBe("Which tool?");
    expect(screen.getByTestId("progression-back").textContent).toBe("Back");
    fireEvent.click(screen.getByTestId("progression-back"));
    expect(questionTitle()).toBe(DESCRIBE_IT_COPY.title);
  });

  it("Fill in from this waits for words, and is busy while the call is out", async () => {
    on();
    let answer: (outcome: DescribeOutcome) => void = noop;
    const slow: DescribeCall = () => new Promise((done) => (answer = done));
    render(<SessionDialog view={newSession()} handlers={handlers} onClose={noop} describeCall={slow} />);
    const button = screen.getByTestId("describe-fill") as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    type("Claude Code");
    expect(button.disabled).toBe(false);
    fireEvent.click(button);
    expect(button.disabled).toBe(true);
    expect(button.getAttribute("aria-busy")).toBe("true");
    await act(async () => answer({ ok: false, line: DESCRIBE_IT_COPY.failed }));
    expect(button.disabled).toBe(false);
  });

  it("an error is one line under the text box, and the questions stay open", async () => {
    on();
    render(<SessionDialog view={newSession()} handlers={handlers} onClose={noop} describeCall={fakeDescribe("fail")} />);
    type("Claude Code");
    vi.useFakeTimers();
    fireEvent.click(screen.getByTestId("describe-fill"));
    await act(async () => {
      await vi.runAllTimersAsync();
    });
    vi.useRealTimers();
    expect(within(screen.getByTestId("describe-it")).getByRole("alert").textContent).toBe(DESCRIBE_IT_COPY.notSetUp);
    fireEvent.click(screen.getByTestId("describe-instead"));
    expect(questionTitle()).toBe("Which harness?");
  });

  it("takes keys out before sending, and out of the box that is saved as the note, and says so", async () => {
    on();
    call.next = { ok: true, found: { service: "GitHub" } };
    render(<AddToolDialog open onOpenChange={noop} onAdd={noop} />);
    const key = ["sk", "proj", "Zq8w".repeat(6)].join("-");
    type(`GitHub, api_key=${key}`);
    await fill();
    expect(call.sent[0].text).not.toContain(key);
    fireEvent.click(screen.getByTestId("progression-back"));
    expect(screen.getByText(KEY_REMOVED_LINE)).toBeTruthy();
    expect((screen.getByTestId("describe-text") as HTMLTextAreaElement).value).not.toContain(key);
  });
});

describe("SW-09: what was found", () => {
  it("lists each answer found with From your description, then the required questions still to answer, then goes through those only", async () => {
    on();
    call.next = { ok: true, found: { who: "builder", outcome: "as_planned" } };
    const onAdd = vi.fn();
    render(<AddManualStepDialog open onOpenChange={noop} after={null} available onAdd={onAdd} />);
    type("I did it myself and it went as planned");
    await fill();
    expect(questionTitle()).toBe(DESCRIBE_IT_COPY.foundTitle);
    const rows = screen.getAllByTestId("found-row");
    expect(rows.map((row) => row.textContent)).toEqual([expect.stringContaining("The builder · From your description"), expect.stringContaining("As planned · From your description")]);
    const still = screen.getAllByTestId("still-row").map((row) => row.textContent);
    expect(still).toEqual(["Where?", "What was done?"]);
    // Next goes through the questions still to answer, then the review.
    fireEvent.click(screen.getByTestId("progression-next"));
    expect(questionTitle()).toBe("Where?");
    fireEvent.click(screen.getByRole("button", { name: "Terminal" }));
    fireEvent.click(screen.getByTestId("progression-next"));
    expect(questionTitle()).toBe("What was done?");
    // Back goes to the question before it in what is still to answer, then to what was found.
    fireEvent.click(screen.getByTestId("progression-back"));
    expect(questionTitle()).toBe("Where?");
    fireEvent.click(screen.getByTestId("progression-next"));
    fireEvent.change(screen.getByRole("textbox", { name: "Line 1" }), { target: { value: "Signed the form" } });
    fireEvent.click(screen.getByTestId("progression-next"));
    expect(screen.getByTestId("progression-review")).toBeTruthy();
    const review = screen.getAllByTestId("review-row").map((row) => row.textContent ?? "");
    expect(review.find((row) => row.includes("The builder"))).toContain("From your description");
    expect(review.find((row) => row.includes("Signed the form"))).not.toContain("From your description");
  });

  it("a found answer outside the option keys is never shown", async () => {
    on();
    // Even if a value got past both checks, the window takes only its own options.
    call.next = { ok: true, found: { service: "GitHub", connection: "telepathy", account: "everyone" } };
    render(<AddToolDialog open onOpenChange={noop} onAdd={noop} />);
    type("GitHub by telepathy");
    await fill();
    expect(screen.getAllByTestId("found-row")).toHaveLength(1);
    expect(screen.queryByText(/telepathy/)).toBeNull();
    expect(screen.queryByText(/everyone/)).toBeNull();
  });

  it("nothing found is a line under the text box, not an empty screen", async () => {
    on();
    call.next = { ok: true, found: {} };
    render(<AddToolDialog open onOpenChange={noop} onAdd={noop} />);
    type("Something");
    await fill();
    expect(questionTitle()).toBe(DESCRIBE_IT_COPY.title);
    expect(screen.getByRole("alert").textContent).toBe(DESCRIBE_IT_COPY.nothingFound);
  });

  it("a found answer the builder changes is theirs: the marker goes", async () => {
    on();
    call.next = { ok: true, found: { service: "GitHub", plan: "Free" } };
    render(<AddToolDialog open onOpenChange={noop} onAdd={noop} />);
    type("GitHub on the free plan");
    await fill();
    fireEvent.click(screen.getByTestId("progression-next"));
    const needs = () => screen.getAllByTestId("review-row").find((row) => row.textContent?.includes("What does it need?")) as HTMLElement;
    expect(needs().textContent).toContain("Free · From your description");
    fireEvent.click(screen.getByRole("button", { name: "Edit: What does it need?" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Required plan" }), { target: { value: "Team" } });
    fireEvent.click(screen.getByTestId("progression-next"));
    expect(needs().textContent).toContain("Team");
    expect(needs().textContent).not.toContain("From your description");
  });

  it("the description is saved as the step's note; the marker is not stored", async () => {
    on();
    call.next = { ok: true, found: { service: "GitHub", connection: "mcp", runs_at: "local", account: "own" } };
    const onAdd = vi.fn();
    render(<AddToolDialog open onOpenChange={noop} onAdd={onAdd} />);
    type("GitHub over a local MCP server, with my own account");
    await fill();
    fireEvent.click(screen.getByTestId("progression-next"));
    fireEvent.click(screen.getByTestId("progression-save"));
    const input = onAdd.mock.calls[0][0] as AddToolInput;
    expect(input).toMatchObject({ service: "GitHub", connection: "mcp", runsAt: "local", account: "own", note: "GitHub over a local MCP server, with my own account" });
    expect(JSON.stringify(input)).not.toContain("From your description");
  });

  it("the Session progression on the dev page's fake: harness, model, where, approvals and goal found", async () => {
    on();
    render(<SessionDialog view={newSession()} handlers={handlers} onClose={noop} describeCall={fakeDescribe("found")} />);
    type(DESCRIBE_SAMPLE);
    fireEvent.click(screen.getByTestId("describe-fill"));
    await waitFor(() => expect(questionTitle()).toBe(DESCRIBE_IT_COPY.foundTitle), { timeout: 2000 });
    const titles = screen.getAllByTestId("found-row").map((row) => row.querySelector("label, [id]")?.textContent ?? row.textContent);
    expect(titles.join(" ")).toMatch(/Which harness\?.*Which model\?.*Where did it work\?.*What could it do without asking\?.*What was it for\?/);
    expect(screen.queryByTestId("describe-still")).toBeNull();
    expect(screen.getByTestId("progression-next").textContent).toBe("Review");
  });
});

describe("SW-09: the note and the scan before Post", () => {
  const nodeWith = (note: string): NodeTree => ({ id: "n1", build_id: "b1", parent_id: null, position: 1, type: "integration", title: null, note, payload: { service: "GitHub" }, source_ref: null, event_id: null, is_gap: false, created_at: "", updated_at: "", contributor_id: null, children: [] }) as unknown as NodeTree;

  it("a key typed into a saved description blocks Post", () => {
    // `removeKeys` takes out what it knows; a GitHub token is the scan's to find.
    const token = ["ghp", "Zq8w".repeat(9)].join("_");
    const saved = preparedDescription(`GitHub with ${token}`).text;
    expect(saved).toContain(token);
    const found = scanTreeForSecrets([nodeWith(saved)]);
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ nodeId: "n1", field: "note", kind: "a GitHub token" });
  });

  it("a key removeKeys knows is never saved", () => {
    const key = ["sk", "proj", "Zq8w".repeat(6)].join("-");
    const { text, removed } = preparedDescription(`OpenAI with ${key}`);
    expect(removed).toBe(true);
    expect(text).not.toContain(key);
  });
});

describe("SW-09 Part 3: readers", () => {
  it("nothing on the build page reaches Describe it: no reader file imports it or says its words", async () => {
    const { readdirSync, readFileSync, statSync } = await import("node:fs");
    const { join } = await import("node:path");
    const walk = (dir: string): string[] => readdirSync(dir).flatMap((name) => (statSync(join(dir, name)).isDirectory() ? walk(join(dir, name)) : [join(dir, name)]));
    const readers = ["src/pages/site/build", "src/components/build"].flatMap(walk).filter((file) => /\.tsx?$/.test(file) && !/\.test\./.test(file));
    expect(readers.length).toBeGreaterThan(10);
    const words = [DESCRIBE_IT_COPY.title, DESCRIBE_IT_COPY.privacy, DESCRIBE_IT_COPY.fill, "From your description"];
    const offenders = readers.filter((file) => {
      const text = readFileSync(file, "utf8");
      return /describeIt|describeCall|ProgressionWindow/.test(text) || words.some((word) => text.includes(word));
    });
    expect(offenders).toEqual([]);
  });
});
