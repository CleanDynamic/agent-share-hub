/* CN-10: the Suggestions filter and its feed, and the two lines after the rebuilds. */
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { profileFixture } from "@/dev/fixtures/profile";

import { ProfileFeed } from "./ProfileFeed";
import { ProfileSide } from "./ProfileSide";
import { feedOptions, othersLines, shownFilter } from "./profileFeedModel";

const COUNTS = { builds: 1, topics: 1, replies: 1, notes: 0 };
const NONE = { rebuiltFrom: 0, firstRebuildSlug: null, stepsAdded: 0, topicsStarted: 0 };
const feedOf = (own: boolean) => {
  const { feed } = profileFixture("populated", own, { show: "suggestions" });
  render(<MemoryRouter><ProfileFeed {...feed!} /></MemoryRouter>);
};

describe("the Suggestions filter (H18)", () => {
  it("follows Replies, only above zero", () => {
    expect(feedOptions({ ...COUNTS, suggestions: 2 }).map((one) => one.label)).toEqual(["All", "Builds", "Posts", "Replies", "Suggestions"]);
    for (const counts of [{ ...COUNTS, suggestions: 0 }, COUNTS, null]) expect(feedOptions(counts).map((one) => one.value)).not.toContain("suggestions");
    expect(shownFilter("suggestions", "all", { ...COUNTS, suggestions: 1 })).toBe("suggestions");
    expect(shownFilter("suggestions", "builds", { ...COUNTS, suggestions: 0 })).toBe("all");
  });

  it("lists each step as a link, then its build, builder and date, with no menu on your own", () => {
    feedOf(true);
    const first = screen.getAllByTestId("profile-feed-item")[0];
    expect(within(first).getByRole("link", { name: "Step 4 · Build the homepage" })).toBeTruthy();
    expect(first).toHaveTextContent("Bakery homepage · @maya-r · 12 Oct 2026");
    expect(within(first).queryByRole("button")).toBeNull();
  });
});

describe("where the work went (H31)", () => {
  it("follows the rebuilds, and drops out at zero", () => {
    const lines = othersLines("maya", { ...NONE, rebuiltFrom: 6, reusedStep: { step: "Step 2", builds: 5, to: "/b2/x#node-1" }, suggestionsUsed: 4 });
    expect(lines.map((line) => line.text)).toEqual(["Rebuilt from here 6 times", "Step 2 used in 5 builds", "4 suggestions used"]);
    expect(lines[2].to).toBe("/profile/maya?show=suggestions");
    expect(othersLines("maya", { ...NONE, reusedStep: { step: "Step 2", builds: 1, to: "/x" }, suggestionsUsed: 1 }).map((line) => line.text)).toEqual(["Step 2 used in 1 build", "1 suggestion used"]);
    expect(othersLines("maya", { ...NONE, reusedStep: null, suggestionsUsed: 0 })).toEqual([]);
  });

  it("is links, in the section's own list", () => {
    render(<MemoryRouter><ProfileSide {...profileFixture().side!} /></MemoryRouter>);
    const section = screen.getByTestId("profile-side-others");
    expect(within(section).getAllByRole("link").map((link) => link.textContent)).toEqual(["Rebuilt from here 6 times", "Step 2 used in 5 builds", "4 suggestions used"]);
  });
});
