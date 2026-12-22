// CM-09: the Notifications control on a post, and Your threads in the right column.

import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { PostNotifications, POST_NOTIFICATIONS_COPY } from "./PostNotifications";
import { YourThreads } from "./YourThreads";
import { THREADS_COPY } from "./yourThreads";

describe("Notifications on a post", () => {
  it("shows the reader's level and Suggestions for my work, and says what changed", () => {
    const onLevel = vi.fn();
    const onSuggestions = vi.fn();
    render(<PostNotifications level="direct" suggestions onLevel={onLevel} onSuggestions={onSuggestions} />);
    expect(screen.getByRole("radio", { name: "Replies to me and mentions" })).toBeChecked();
    fireEvent.click(screen.getByRole("radio", { name: "All replies" }));
    expect(onLevel).toHaveBeenCalledWith("all");
    fireEvent.click(screen.getByRole("checkbox", { name: POST_NOTIFICATIONS_COPY.suggestions }));
    expect(onSuggestions).toHaveBeenCalledWith(false);
  });
});

describe("Your threads", () => {
  it("lists threads with what is new, and the requests waiting", () => {
    render(
      <MemoryRouter>
        <YourThreads
          threads={[{ id: "a", title: "Hero copy", line: "You replied · 2h", at: "2026-12-17T10:00:00Z", unseen: 2, reason: "started", space: null, to: "/openbuilds/a" }]}
          waiting={[{ id: "w", title: "Help with auth", line: "Ask for help · Apps · 8h", to: "/openbuilds/w" }]}
          notificationsTo="/notifications"
        />
      </MemoryRouter>,
    );
    expect(screen.getByText(THREADS_COPY.heading)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Hero copy/ })).toHaveAttribute("href", "/openbuilds/a");
    expect(screen.getByText(THREADS_COPY.fresh(2), { exact: false })).toBeInTheDocument();
    expect(screen.getByText(THREADS_COPY.waiting)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Help with auth/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: THREADS_COPY.notifications })).toHaveAttribute("href", "/notifications");
  });

  it("with none yet, says where they come from", () => {
    render(
      <MemoryRouter>
        <YourThreads threads={[]} waiting={[]} notificationsTo="/notifications" />
      </MemoryRouter>,
    );
    expect(screen.getByText(THREADS_COPY.none)).toBeInTheDocument();
  });
});
