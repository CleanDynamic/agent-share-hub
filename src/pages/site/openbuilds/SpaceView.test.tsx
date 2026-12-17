// UX-05 Part 3, CM-10 Part 2: a space's page, by role. A reader outside a members space is offered Join; a member Start a post; only the
// roles that can change something get the Settings tab (CM-11).

import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { PostCardData } from "@/components/post/postCardModel";

import { fallbackOf, hero } from "@/lib/theme/type";

import { atWidth } from "./OpenBuildsFeedView.test";
import { SpaceView, type SpaceViewProps } from "./SpaceView";

const card = (id: string, extra: Partial<PostCardData> = {}): PostCardData => ({
  id,
  to: `/openbuilds/topics/${id}`,
  author: { id: "u1", name: "Sam Ellis", handle: "sam", avatarUrl: null },
  age: "2h",
  spaces: [],
  heading: `Heading ${id}`,
  text: "",
  attachments: [],
  stillOpen: false,
  tags: [],
    replies: null,
  pinned: false,
  hidden: null,
  engagementBuild: null,
  ...extra,
});

const moderation = () => ({ onPin: vi.fn(), onUnpin: vi.fn(), onHide: vi.fn(), onUnhide: vi.fn() });

const props = (extra: Partial<SpaceViewProps> = {}): SpaceViewProps => ({
  name: "Evals",
  description: "Scoring work, together.",
  meta: "Run by @kit and @maya",
  orderLine: "Newest first, by when posted",
  rules: "Be kind.\nShow the build.",
  role: "none",
  tab: "posts",
  onTab: vi.fn(),
  onJoin: vi.fn(),
  onPost: vi.fn(),
  posts: { status: "ready", onRetry: vi.fn(), items: [{ card: card("p1") }] },
  ...extra,
});

const draw = (extra: Partial<SpaceViewProps> = {}) =>
  render(
    <MemoryRouter initialEntries={["/openbuilds/spaces/evals"]}>
      <SpaceView {...props(extra)} />
    </MemoryRouter>,
  );

afterEach(() => vi.unstubAllGlobals());

describe("SpaceView", () => {
  it("heads its one 680 panel with an underlined OpenBuilds link above the h1 at 31/36", () => {
    draw();
    const h1 = screen.getByRole("heading", { level: 1, name: "Evals" });
    // The h1 is the type scale's page title role, 31/36 at 600 (its size is a custom property jsdom does not keep).
    expect(h1.style.fontWeight).toBe("600");
    expect(fallbackOf(hero.fontSize)).toBe("31px");
    expect(fallbackOf(hero.lineHeight)).toBe("36px");
    const parent = screen.getByRole("link", { name: "OpenBuilds" });
    expect(parent).toHaveAttribute("href", "/openbuilds");
    expect(parent.style.textDecoration).toBe("underline");
    expect(parent.style.fontSize).toBe("13px");
    expect(parent.compareDocumentPosition(h1) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByTestId("space-view").style.maxWidth).toBe("680px");
  });

  it("heads the page with the space's name, its description and the made-by line", () => {
    atWidth(1440);
    draw();
    expect(screen.getByRole("heading", { level: 1, name: "Evals" })).toBeInTheDocument();
    expect(screen.getByText("Scoring work, together.").style.fontSize).toBe("15px");
    expect(screen.getByText("Run by @kit and @maya").style.fontSize).toBe("13px");
  });

  it("offers a non-member Join as the one primary, and no Settings", () => {
    atWidth(1440);
    const view = props();
    render(
      <MemoryRouter>
        <SpaceView {...view} />
      </MemoryRouter>,
    );
    const primary = document.querySelectorAll('[data-visual-slot="btn-primary"]');
    expect(primary).toHaveLength(1);
    expect(primary[0]).toHaveTextContent("Join");
    fireEvent.click(primary[0] as HTMLElement);
    expect(view.onJoin).toHaveBeenCalled();
    expect(screen.queryByRole("tab", { name: "Settings" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Moderate this post" })).toBeNull();
  });

  it("offers a member Start a post, and still no Settings or moderation", () => {
    atWidth(1440);
    const view = props({ role: "member" });
    render(
      <MemoryRouter>
        <SpaceView {...view} />
      </MemoryRouter>,
    );
    const primary = document.querySelectorAll('[data-visual-slot="btn-primary"]');
    expect(primary[0]).toHaveTextContent("Start a post");
    fireEvent.click(primary[0] as HTMLElement);
    expect(view.onPost).toHaveBeenCalled();
    expect(screen.queryByRole("tab", { name: "Settings" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Moderate this post" })).toBeNull();
  });

  it("gives a moderator a Settings tab beside About, and a ··· menu with Pin and Hide on each card", () => {
    atWidth(1440);
    const mod = moderation();
    const view = props({ role: "moderator", posts: { status: "ready", onRetry: vi.fn(), items: [{ card: card("p1"), moderation: mod }] } });
    render(
      <MemoryRouter>
        <SpaceView {...view} />
      </MemoryRouter>,
    );
    expect(screen.queryByRole("button", { name: "Settings" })).toBeNull();
    fireEvent.click(screen.getByRole("tab", { name: "Settings" }));
    expect(view.onTab).toHaveBeenCalledWith("settings");
    fireEvent.keyDown(screen.getByRole("button", { name: "Moderate this post" }), { key: "Enter" });
    fireEvent.click(screen.getByRole("menuitem", { name: "Pin" }));
    expect(mod.onPin).toHaveBeenCalled();
  });

  it("asks for a reason in one field before hiding", () => {
    atWidth(1440);
    const mod = moderation();
    const view = props({ role: "moderator", posts: { status: "ready", onRetry: vi.fn(), items: [{ card: card("p1"), moderation: mod }] } });
    render(
      <MemoryRouter>
        <SpaceView {...view} />
      </MemoryRouter>,
    );
    fireEvent.keyDown(screen.getByRole("button", { name: "Moderate this post" }), { key: "Enter" });
    fireEvent.click(screen.getByRole("menuitem", { name: "Hide" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Reason for hiding" }), { target: { value: "Off topic" } });
    fireEvent.click(screen.getByRole("button", { name: "Hide" }));
    expect(mod.onHide).toHaveBeenCalledWith("Off topic");
  });

  it("shows a moderator a hidden post greyed, with who hid it, and Unhide", () => {
    atWidth(1440);
    const mod = moderation();
    const hidden = card("p2", { hidden: { by: "@ola", reason: null } });
    draw({ role: "moderator", posts: { status: "ready", onRetry: vi.fn(), items: [{ card: hidden, moderation: mod }] } });
    expect(screen.getByText("Hidden by @ola · only moderators see this")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Unhide" }));
    expect(mod.onUnhide).toHaveBeenCalled();
  });

  it("says the one order, and marks a pinned post", () => {
    atWidth(1440);
    draw({ posts: { status: "ready", onRetry: vi.fn(), items: [{ card: card("p1", { pinned: true }) }] } });
    expect(screen.getByText("Newest first, by when posted")).toBeInTheDocument();
    expect(screen.getByText("Pinned")).toBeInTheDocument();
  });

  it("shows the rules with their line breaks in About, beside the roles written out", () => {
    atWidth(1440);
    draw({ tab: "about", about: { examples: ["RAG", "MCP"], notFor: "Tool bug reports", created: "Created by @kit on 1 Oct 2026" } });
    const about = screen.getByRole("tabpanel", { name: "About" });
    const rules = within(about).getByTestId("space-rules");
    expect(rules.textContent).toBe("Be kind.\nShow the build.");
    expect(getComputedStyle(rules).whiteSpace).toBe("pre-wrap");
    expect(within(screen.getByRole("tablist")).getAllByRole("tab").map((tab) => tab.textContent)).toEqual(["Posts", "Shared work", "About"]);
    expect(within(about).getByText("RAG, MCP")).toBeInTheDocument();
    expect(within(about).getByText("Tool bug reports")).toBeInTheDocument();
    expect(within(about).getByText("Created by @kit on 1 Oct 2026")).toBeInTheDocument();
    // Decision 9: roles are written out, never badges.
    for (const role of ["Members", "Moderators", "People who run the space", "Site admins"]) expect(within(about).getByText(role)).toBeInTheDocument();
  });

  it("says so when a space has no posts, with the action for the reader's role", () => {
    atWidth(1440);
    const { unmount } = draw({ posts: { status: "ready", onRetry: vi.fn(), items: [] } });
    expect(screen.getByText("No posts here yet.")).toBeInTheDocument();
    unmount();
    const view = props({ role: "member", posts: { status: "ready", onRetry: vi.fn(), items: [] } });
    render(
      <MemoryRouter>
        <SpaceView {...view} />
      </MemoryRouter>,
    );
    fireEvent.click(within(screen.getByText("No posts here yet.").parentElement as HTMLElement).getByRole("button", { name: "Start a post" }));
    expect(view.onPost).toHaveBeenCalled();
  });
  it("CM-10: Space information sits above the posts, with Notifications: off; nothing is drawn without it", () => {
    atWidth(1440);
    const { unmount } = draw({ info: [{ text: "Start here: sign-in that works locally", href: "/openbuilds/topics/p1" }, { text: "Remove keys before posting.", href: null }] });
    const info = screen.getByRole("region", { name: "Space information" });
    expect(within(info).getByRole("link", { name: "Start here: sign-in that works locally" })).toHaveAttribute("href", "/openbuilds/topics/p1");
    expect(within(info).getByText("Remove keys before posting.")).toBeInTheDocument();
    expect(info.compareDocumentPosition(screen.getByText("Newest first, by when posted")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // CM-11: it opens the notification settings, not a hint.
    expect(within(info).getByRole("link", { name: "Notifications: off" })).toHaveAttribute("href", "/settings/notifications");
    unmount();
    draw({ info: null });
    expect(screen.queryByRole("region", { name: "Space information" })).toBeNull();
  });

  it("CM-10: a reader outside a space anyone can post in is offered Start a post, not Join", () => {
    atWidth(1440);
    draw({ whoCanPost: "anyone" });
    const primary = document.querySelectorAll('[data-visual-slot="btn-primary"]');
    expect(primary[0]).toHaveTextContent("Start a post");
  });

  it("CM-10: Settings shows only where the reader can change something", () => {
    atWidth(1440);
    draw({ role: "moderator", canSettings: false });
    expect(screen.queryByRole("tab", { name: "Settings" })).toBeNull();
  });

  it("CM-11: the Settings tab holds the page's settings form; a reader who can't change anything gets Posts in its place", () => {
    atWidth(1440);
    const { unmount } = draw({ role: "moderator", canSettings: true, tab: "settings", settingsPanel: <p>The form</p> });
    expect(within(screen.getByRole("tabpanel", { name: "Settings" })).getByText("The form")).toBeInTheDocument();
    unmount();
    draw({ role: "member", canSettings: false, tab: "settings", settingsPanel: <p>The form</p> });
    expect(screen.queryByText("The form")).toBeNull();
    expect(screen.getByText("Newest first, by when posted")).toBeInTheDocument();
  });

  it("CM-10: a post moved out leaves a redirect", () => {
    atWidth(1440);
    draw({ redirects: [{ postId: "p9", title: "Fitting a QLoRA adapter", to: { slug: "models", name: "Models and machine learning" }, reason: "Belongs there", movedAt: "2026-12-16T00:00:00Z" }] });
    const moved = screen.getByRole("list", { name: "Moved posts" });
    expect(within(moved).getByRole("link", { name: "Fitting a QLoRA adapter" })).toHaveAttribute("href", "/openbuilds/topics/p9");
    expect(moved.textContent).toContain("Moved to Models and machine learning");
  });
});
