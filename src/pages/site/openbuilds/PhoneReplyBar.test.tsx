// Prompt 21: the phone's reply bar: Attach work, the field at 16px, Reply disabled until there is something to send.

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { dockAwayFor } from "@/components/shell/phoneTopBar";

import { PhoneReplyBar, attachmentLabel, type PhoneReplyBarProps } from "./PhoneReplyBar";

vi.mock("@/lib/openbuilds", async (original) => ({ ...(await original<typeof import("@/lib/openbuilds")>()), listAttachableWork: vi.fn(async () => []) }));

const props = (over: Partial<PhoneReplyBarProps> = {}): PhoneReplyBarProps => ({
  id: "reply-box",
  fieldId: "f",
  placeholder: "Explain your idea, ask a question or share work that may help.",
  field: { value: "", onChange: vi.fn(), onKeyDown: vi.fn(), onBlur: vi.fn(), "aria-autocomplete": "list", "aria-haspopup": "listbox" },
  list: null,
  area: { current: null },
  viewerId: "u1",
  signInTo: "/login",
  hasContent: false,
  uploading: false,
  onSend: vi.fn(),
  menu: { userId: "u1", chosen: new Set(), onToggle: vi.fn(), onAdd: vi.fn() },
  onFile: vi.fn(),
  onTile: vi.fn(),
  tileOpen: false,
  about: null,
  onRemoveAbout: vi.fn(),
  attachments: [],
  tile: null,
  notice: null,
  ...over,
});

const mount = (over: Partial<PhoneReplyBarProps> = {}) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <PhoneReplyBar {...props(over)} />
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe("PhoneReplyBar", () => {
  it("has a 44 round Attach work button and a 16px field, and Reply waits for something to send", () => {
    mount();
    const plus = screen.getByRole("button", { name: "Attach work" });
    expect([plus.style.width, plus.style.height]).toEqual(["44px", "44px"]);
    expect(screen.getByPlaceholderText("Explain your idea, ask a question or share work that may help.").style.fontSize).toBe("16px");
    expect((screen.getByRole("button", { name: "Reply" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("RP-04: its field is named for the request a reply goes to, and is Reply otherwise", () => {
    mount({ label: "Reply to Maya's question" });
    expect(screen.getByRole("textbox", { name: "Reply to Maya's question" })).toBeInTheDocument();
    cleanup();
    mount();
    expect(screen.getByRole("textbox", { name: "Reply" })).toBeInTheDocument();
  });

  it("sends once there is text or an attachment", () => {
    const onSend = vi.fn();
    mount({ hasContent: true, onSend });
    fireEvent.click(screen.getByRole("button", { name: "Reply" }));
    expect(onSend).toHaveBeenCalled();
  });

  it("RP-05: draws the reader's own work as its tiles, in a part of the bar that scrolls", () => {
    mount({ hasContent: true, work: <p>Session 2</p> });
    const work = screen.getByTestId("reply-work");
    expect(work).toHaveTextContent("Session 2");
    expect([work.style.maxHeight, work.style.overflowY]).toEqual(["40dvh", "auto"]);
  });

  it("shows each file as a card with a 44 remove button", () => {
    const onRemove = vi.fn();
    mount({ hasContent: true, attachments: [{ key: "a", label: "Call notes", onRemove }, { key: "b", label: "Rota.pdf", onRemove: vi.fn() }] });
    expect(screen.getAllByTestId("reply-attachment")).toHaveLength(2);
    const remove = screen.getByRole("button", { name: "Remove Call notes" });
    expect(remove.style.height).toBe("44px");
    fireEvent.click(remove);
    expect(onRemove).toHaveBeenCalled();
  });

  it("CM-06: opens the Attach work sheet with the box's actions and the same menu as the wide box", async () => {
    mount({ buildReplyTo: "/compose/new?reply=p1" });
    fireEvent.click(screen.getByRole("button", { name: "Attach work" }));
    const sheet = await screen.findByTestId("attach-sheet");
    expect(sheet.textContent).toContain("Add a file");
    expect(sheet.textContent).toContain("Add a step");
    expect(screen.getByRole("link", { name: /Build a reply/ })).toHaveAttribute("href", "/compose/new?reply=p1");
    expect(await screen.findByTestId("attach-work-menu")).toBeTruthy();
    expect(sheet.textContent).toContain("Your posted work");
    expect(sheet.textContent).toContain("Paste a work link");
  });

  it("signed out, Reply is the sign-in link", () => {
    mount({ viewerId: null });
    expect(screen.getByRole("link", { name: "Reply" }).getAttribute("href")).toBe("/login");
    expect(screen.queryByRole("button", { name: "Attach work" })).toBeNull();
  });
});

describe("attachmentLabel and the dock", () => {
  it("names an attachment in one line", () => {
    expect(attachmentLabel({ kind: "file", key: "k", name: "notes.txt", href: null })).toBe("notes.txt");
  });
  it("slides the dock away on a topic only", () => {
    expect(dockAwayFor("/openbuilds/topics/abc")).toBe(true);
    expect(dockAwayFor("/openbuilds/topics/abc/")).toBe(true);
    expect(dockAwayFor("/openbuilds")).toBe(false);
    expect(dockAwayFor("/openbuilds/spaces/x")).toBe(false);
  });
});
