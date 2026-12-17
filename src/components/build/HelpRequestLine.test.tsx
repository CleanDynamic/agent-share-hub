// CM-04 Part 3: "Help requested for this step · 1 post, answered" under a piece a request attaches; nothing otherwise.

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { helpKey } from "@/lib/openbuilds/connections";

import { HELP_LINE_COPY, HelpRequestLine, HelpRequestsProvider } from "./HelpRequestLine";

afterEach(cleanup);

const requests = new Map([
  [helpKey("step", "n2"), [{ postId: "p1", answered: true, createdAt: "2026-12-15T10:00:00Z" }]],
  [helpKey("session", "s1"), [{ postId: "p1", answered: true, createdAt: "2026-12-15T10:00:00Z" }, { postId: "p2", answered: false, createdAt: "2026-12-16T10:00:00Z" }]],
]);

const draw = (node: React.ReactNode, onShare?: Parameters<typeof HelpRequestsProvider>[0]["onShare"]) =>
  render(
    <MemoryRouter>
      <HelpRequestsProvider requests={requests} onShare={onShare}>{node}</HelpRequestsProvider>
    </MemoryRouter>,
  );

describe("HelpRequestLine", () => {
  it("says help was requested for the step, with the post and its state as a link", () => {
    draw(<HelpRequestLine size="step" id="n2" />);
    expect(screen.getByTestId("help-requested").textContent).toBe("Help requested for this step · 1 post, answered");
    expect(screen.getByRole("link", { name: "1 post, answered" })).toHaveAttribute("href", "/openbuilds/topics/p1");
  });
  it("counts several, answered only when every one is, linked to the one still waiting", () => {
    draw(<HelpRequestLine size="session" id="s1" />);
    expect(screen.getByTestId("help-requested").textContent).toBe("Help requested for this session · 2 posts, not answered");
    expect(screen.getByRole("link")).toHaveAttribute("href", "/openbuilds/topics/p2");
  });
  it("draws nothing for a piece no request attaches, or with no requests read", () => {
    const { container } = draw(<HelpRequestLine size="part" id="a" />);
    expect(container).toBeEmptyDOMElement();
    cleanup();
    const bare = render(<MemoryRouter><HelpRequestLine size="step" id="n2" /></MemoryRouter>);
    expect(bare.container).toBeEmptyDOMElement();
  });
  it("in the composer, offers Share the updated version for the post", () => {
    const share = vi.fn();
    draw(<HelpRequestLine size="step" id="n2" />, share);
    fireEvent.click(screen.getByRole("button", { name: HELP_LINE_COPY.share }));
    expect(share).toHaveBeenCalledWith("step", "n2", "p1");
  });
});
