// CS-11: why-lines and Mute on a row's menu, and the migration that backs the new kinds.

import { fireEvent, render, screen, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { activityFixture } from "@/dev/fixtures/activity";

import { ActivityView, type ActivityViewProps } from "./ActivityView";
import type { ActivityGroup, ActivityRow } from "./activityModel";

const mount = (over: Partial<ActivityViewProps> = {}, first: Partial<ActivityRow> = {}) => {
  const base = activityFixture();
  const row = (id: string, over: Partial<ActivityRow>): ActivityRow => ({
    id,
    kind: "comment",
    at: new Date().toISOString(),
    actor: { id: "a", name: "Ada" },
    who: "@ada commented on your build",
    actorLabel: "@ada",
    title: "Invoice triage agent",
    detail: null,
    cover: null,
    unread: false,
    href: "/b2/invoice-triage-agent",
    why: "Your build",
    buildId: "build-1",
    muted: false,
    ...over,
  });
  const groups: ActivityGroup[] = [
    { day: "Today", rows: [row("r1", first), row("r2", { kind: "rebuilt", why: "You saved this build", muted: true }), row("r3", { buildId: null, why: null })] },
  ];
  return render(
    <MemoryRouter>
      <ActivityView fit="content" {...base} list={{ ...base.list, status: "ready", groups }} {...over} />
    </MemoryRouter>,
  );
};

describe("Activity rows (CS-11)", () => {
  it("says why a row is there in its menu, not on the row, and that a muted build is muted (CN-09 H14)", () => {
    mount({ onMute: vi.fn() });
    expect(screen.queryByTestId("activity-why")).toBeNull();
    expect(screen.getAllByTestId("activity-muted").map((node) => node.textContent)).toEqual([" · Muted"]);
    fireEvent.keyDown(screen.getAllByTestId("activity-row-menu")[0], { key: "Enter" });
    expect(within(document.body).getByTestId("activity-why").textContent).toBe("Your build");
  });

  it("offers Mute this thread where the row's thread is known, above the build's (CN-09 H14)", () => {
    const onMuteThread = vi.fn();
    const thread = { kind: "post" as const, key: "p1", muted: false };
    mount({ onMute: vi.fn(), onMuteThread }, { thread, buildId: null });
    fireEvent.keyDown(screen.getAllByTestId("activity-row-menu")[0], { key: "Enter" });
    expect(within(document.body).queryByTestId("activity-mute")).toBeNull();
    const item = within(document.body).getByTestId("activity-mute-thread");
    expect(item.textContent).toBe("Mute this thread");
    fireEvent.click(item);
    expect(onMuteThread).toHaveBeenCalledWith(expect.objectContaining({ id: "r1" }), true);
  });

  it("offers Mute on the row's menu beside its link, and not on a row about no build", () => {
    const onMute = vi.fn();
    mount({ onMute });
    const menus = screen.getAllByTestId("activity-row-menu");
    expect(menus).toHaveLength(2);
    // Never inside the row's link.
    for (const menu of menus) expect(menu.closest("a")).toBeNull();
  });

  it("mutes an unmuted build and unmutes a muted one", () => {
    const onMute = vi.fn();
    mount({ onMute });
    const [first, second] = screen.getAllByTestId("activity-row-menu");
    fireEvent.keyDown(first, { key: "Enter" });
    fireEvent.click(within(document.body).getByTestId("activity-mute"));
    expect(onMute).toHaveBeenLastCalledWith(expect.objectContaining({ id: "r1" }), true);
    fireEvent.keyDown(second, { key: "Enter" });
    expect(within(document.body).getByTestId("activity-mute").textContent).toBe("Unmute this build");
    fireEvent.click(within(document.body).getByTestId("activity-mute"));
    expect(onMute).toHaveBeenLastCalledWith(expect.objectContaining({ id: "r2" }), false);
  });

  it("draws no menu when the page gives no way to mute", () => {
    mount({ onMute: undefined });
    expect(screen.queryAllByTestId("activity-row-menu")).toHaveLength(0);
  });
});

describe("the CS-11 migration", () => {
  const sql = readFileSync("supabase/migrations/20261206120000_cs11_notifications.sql", "utf8");

  it("writes the four kinds' triggers, the mute table for its owner only, and does not apply anything", () => {
    expect(sql).toContain("'suggestion', NEW.build_id");
    expect(sql).toContain("'suggestion_used'");
    expect(sql).toContain("'piece_used'");
    expect(sql).toContain("CREATE TABLE IF NOT EXISTS public.build_mutes");
    expect(sql).toContain("user_id = (select auth.uid())");
    expect(sql).not.toMatch(/GRANT[^;]*build_mutes[^;]*\banon\b/);
  });

  it("skips muted builds, never notifies a hidden comment, and forgets an unread one hidden later", () => {
    expect(sql).toMatch(/FROM public\.build_mutes m WHERE m\.user_id = rc_notify\.recipient/);
    expect(sql).toMatch(/IF NEW\.is_hidden THEN\s+RETURN NULL;/);
    expect(sql).toMatch(/AFTER UPDATE OF is_hidden ON public\.build_comments/);
    expect(sql).toMatch(/n\.is_read = false/);
  });

  it("groups repeated events on one build inside a day, a step to its own row", () => {
    expect(sql).toContain("group_count");
    expect(sql).toContain("interval '1 day'");
    expect(sql).toContain("coalesce(rc_notify.meta ->> 'node_id', '')");
  });
});
