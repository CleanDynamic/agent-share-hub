// RP-01: the action rows with reposts live and not, Rebuild in More, its count on the build line, and the two icons kept apart.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import type { ReactElement } from "react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: null, isLoggedIn: false }) }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: vi.fn(), auth: { getSession: vi.fn(async () => ({ data: { session: null } })) }, storage: { from: () => ({ createSignedUrl: vi.fn() }) } },
}));

import { GLYPHS } from "@/components/brand/glyphs";
import { MOBILE_ICONS } from "@/components/brand/mobileIcons";
import { FeedPost } from "@/components/gallery/FeedPost";
import { buildMoreItems } from "@/components/gallery/buildMoreItems";
import { EngagementRow, TopicEngagementRow } from "@/components/social/EngagementRow";
import { calculator, scottish } from "@/dev/fixtures/reposts";
import { forgetReposts, learnReposts } from "@/lib/reposts/live";
import { RebuildPost } from "@/pages/site/home/RebuildPost";
import { staticDoc, styleOf } from "@/test/tokenStyle";

const BUILD = { id: "b1", slug: "inbox-triage", title: "Inbox triage", rebuild_count: 3 };
const ENGAGEMENT = { counts: { likes: 24, comments: 5 }, liked: false, saved: false };
const repost = (over: { on?: boolean; count?: number; onPress?: () => void } = {}) => ({ on: false, count: 7, onPress: vi.fn(), ...over });

const inApp = (node: ReactElement) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, enabled: false } } })}>
    <MemoryRouter>{node}</MemoryRouter>
  </QueryClientProvider>
);
const namesIn = (row: HTMLElement) => [...row.querySelectorAll("[data-engagement-action]")].map((one) => one.getAttribute("aria-label"));
const rowOf = (node: ReactElement) => {
  render(inApp(node));
  return screen.getByTestId("engagement-row");
};

const topic = { likes: 9, liked: false, onLike: vi.fn(), replies: 5, onReply: vi.fn(), save: { saved: false, onSave: vi.fn() } };
const piece = { copy: vi.fn(), replies: 1, onReply: vi.fn(), save: { saved: true, onSave: vi.fn() } };

afterEach(() => act(() => forgetReposts()));

describe("not live: every row is today's", () => {
  it.each([
    ["a build", <EngagementRow variant="card" withRebuild build={BUILD} {...ENGAGEMENT} repost={repost()} />, ["Comment, 5 comments", "Rebuild, 3 rebuilds", "Like, 24 likes", "Save"]],
    ["a build with no Rebuild", <EngagementRow variant="card" build={BUILD} {...ENGAGEMENT} repost={repost()} />, ["Like, 24 likes", "Comment, 5 comments", "Save"]],
    ["a post", <TopicEngagementRow {...topic} repost={repost()} />, ["Like, 9 likes", "Reply, 5 replies", "Save"]],
  ])("%s", (_name, node, names) => expect(namesIn(rowOf(node))).toEqual(names));

  it("a build's card has no count of rebuilds and no More of its own", () => {
    render(inApp(<FeedPost build={{ ...calculator, media: [], nodes: [] } as never} srcByPath={new Map()} makerHandle="amara" makerName="Amara Bennett" makerAvatar={null} modelsUsed={[]} engagement={ENGAGEMENT} repost={repost()} x="desktop" />));
    expect(screen.queryByTestId("feed-rebuild-count")).toBeNull();
    expect(screen.queryByTestId("feed-more")).toBeNull();
    expect(buildMoreItems({ slug: "x", handle: "amara" }, false).map((item) => item.label)).toEqual(["Open build", "@amara"]);
  });
});

describe("live", () => {
  beforeEach(() => learnReposts(true));

  it.each([
    ["a build or a rebuild", <EngagementRow variant="card" withRebuild build={BUILD} {...ENGAGEMENT} repost={repost()} />, ["Comment, 5 comments", "Repost, 7 reposts", "Like, 24 likes", "Save"]],
    ["a post", <TopicEngagementRow {...topic} repost={repost({ count: 1 })} />, ["Reply, 5 replies", "Repost, 1 repost", "Like, 9 likes", "Save"]],
    ["a step or a session", <TopicEngagementRow {...piece} repost={repost({ count: 0 })} />, ["Comment, 1 comment", "Repost", "Copy", "Unsave"]],
    ["a build whose page passes no repost", <EngagementRow variant="card" withRebuild build={BUILD} {...ENGAGEMENT} />, ["Comment, 5 comments", "Rebuild, 3 rebuilds", "Like, 24 likes", "Save"]],
  ])("%s", (_name, node, names) => expect(namesIn(rowOf(node))).toEqual(names));

  it("stands where Rebuild stood", () => {
    const place = (node: ReactElement, action: string) => /left:[^;]+/.exec(styleOf(staticDoc(inApp(node)).querySelector(`[data-engagement-action="${action}"]`)))?.[0];
    const before = place(<EngagementRow variant="card" x="desktop" withRebuild build={BUILD} {...ENGAGEMENT} />, "rebuild");
    expect(before).toMatch(/22\.5%/);
    expect(place(<EngagementRow variant="card" x="desktop" withRebuild build={BUILD} {...ENGAGEMENT} repost={repost()} />, "repost")).toBe(before);
    expect(place(<TopicEngagementRow {...topic} x="desktop" repost={repost()} />, "repost")).toBe(before);
  });

  it("says Undo repost once it is on, in a saved item's colour, and never fills the arrows", () => {
    for (const x of ["desktop", "phone"] as const) {
      const doc = staticDoc(inApp(<EngagementRow variant="card" x={x} withRebuild build={BUILD} counts={ENGAGEMENT.counts} liked={false} saved repost={repost({ on: true })} />));
      const [on, saved] = ["repost", "unsave"].map((name) => doc.querySelector(`[data-engagement-action="${name}"]`)!);
      expect([on.getAttribute("aria-label"), on.getAttribute("aria-pressed")]).toEqual(["Undo repost, 7 reposts", "true"]);
      const colour = (row: Element) => styleOf(row.querySelector("[data-engagement-icon]"));
      expect(colour(on)).toBe(colour(saved));
      expect(on.querySelector("svg")?.getAttribute("fill")).toBe("none");
      expect(on.innerHTML).not.toContain('fill="currentColor"');
    }
  });

  it("does what it is given when pressed", () => {
    const onPress = vi.fn();
    fireEvent.click(within(rowOf(<TopicEngagementRow {...topic} repost={repost({ onPress })} />)).getByRole("button", { name: "Repost, 7 reposts" }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  const post = (count: number) => <FeedPost build={{ ...calculator, rebuild_count: count, media: [], nodes: [] } as never} srcByPath={new Map()} makerHandle="amara" makerName="Amara Bennett" makerAvatar={null} modelsUsed={[]} engagement={ENGAGEMENT} repost={repost()} x="desktop" />;
  it.each([[0, null], [1, "1 rebuild"], [3, "3 rebuilds"]])("a build line at %i", (count, words) => {
    render(inApp(post(count)));
    const line = screen.queryByTestId("feed-rebuild-count");
    expect(line?.textContent ?? null).toBe(words);
    if (line) expect(line).toHaveAttribute("href", `/b2/${calculator.slug}/lineage`);
  });

  it("puts Rebuild first in More, on a build and on a rebuild", async () => {
    render(inApp(post(3)));
    fireEvent.keyDown(screen.getByRole("button", { name: "More" }), { key: "Enter" });
    const items = within(await screen.findByRole("menu")).getAllByRole("menuitem");
    expect(items.map((item) => item.textContent)).toEqual(["Rebuild", "Open build", "@amara", "Copy link"]);
    expect(items[0]).toHaveAttribute("href", `/rebuild/${calculator.slug}`);
    expect(buildMoreItems({ slug: "x", rebuild: true }, true).map((item) => item.label)).toEqual(["Rebuild", "Open rebuild"]);
  });

  it("does the same on a rebuild's card", () => {
    const build = { ...scottish, rebuild_count: 2, media: [], nodes: [] } as never;
    render(inApp(<RebuildPost size="desktop" now={0} srcByPath={new Map()} item={{ kind: "rebuild", key: "r", at: String(scottish.published_at), maker: { id: "p", handle: "priya", name: "Priya Shah" }, note: "Note", source: { title: "Source", handle: "amara" }, build, plaque: build, engagement: ENGAGEMENT, repost: repost() }} />));
    expect(screen.getByTestId("feed-rebuild-count")).toHaveTextContent("2 rebuilds");
    expect(screen.getByRole("button", { name: "More" })).toBeInTheDocument();
    expect(namesIn(screen.getByTestId("engagement-row"))[1]).toBe("Repost, 7 reposts");
  });
});

describe("the two icons", () => {
  it("are different drawings in both sets", () => {
    expect(GLYPHS.repost).not.toBe(GLYPHS.rebuild);
    expect(MOBILE_ICONS.repost).not.toBe(MOBILE_ICONS.rebuild);
  });

  /* A label and the icon beside it, in one object or one element, on one line or a few. The scan reads the source, so an icon given the
     other's word fails wherever it is drawn. */
  const files = (dir: string): string[] => readdirSync(dir).flatMap((name) => (statSync(join(dir, name)).isDirectory() ? files(join(dir, name)) : /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [join(dir, name)] : []));
  const mixed = (source: string): string[] => {
    const plain = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "");
    const found: string[] = [];
    for (const [icon, other] of [["rebuild", "repost"], ["repost", "rebuild"]]) {
      const said = new RegExp(`\\b${other}\\b`, "i");
      // `{ label: "…", icon: "rebuild" }`: the object the icon is in.
      for (const hit of plain.matchAll(new RegExp(`(?:icon|glyph):\\s*"${icon}"`, "g"))) {
        if (said.test(plain.slice(plain.lastIndexOf("{", hit.index), plain.indexOf("}", hit.index)))) found.push(hit[0]);
      }
      // `<Glyph name="rebuild" />`: the element, and the one around it with its words.
      for (const hit of plain.matchAll(new RegExp(`<(?:Glyph|MobileIcon)\\b[^>]*name=\\{?"${icon}"[^>]*>`, "g"))) {
        const before = plain.lastIndexOf("<", hit.index - 1);
        if (said.test(plain.slice(before, plain.indexOf("</", hit.index)))) found.push(hit[0]);
      }
    }
    return found;
  };

  it("never stand beside the other's word", () => {
    const wrong = files(join(process.cwd(), "src")).flatMap((file) => mixed(readFileSync(file, "utf8")).map((hit) => `${file}: ${hit}`));
    expect(wrong).toEqual([]);
  });

  it("would be caught if they did", () => {
    expect(mixed(`const a = { id: "x", label: "Repost", glyph: "rebuild" };`)).toHaveLength(1);
    expect(mixed(`const a = {\n  icon: "repost",\n  label: VIEWER_COPY.rebuild,\n};`)).toHaveLength(1);
    expect(mixed(`<button aria-label="Repost">\n  <Glyph name="rebuild" size={16} /></button>`)).toHaveLength(1);
    expect(mixed(`const a = { label: "Rebuild", glyph: "rebuild" };`)).toHaveLength(0);
  });
});
