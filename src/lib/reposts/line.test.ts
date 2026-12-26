// RP-03: what the line over a passed-on card says, for one, two, three and seven people.
import { describe, expect, it } from "vitest";

import { repostLine, withoutMine, type Reposter } from "./line";

const NAMES = ["Tom Okafor", "Ana Reyes", "Priya Shah", "Lee Park", "Maya Chen", "Kit Ward", "Amara Bennett"];
const people = (n: number): Reposter[] => NAMES.slice(0, n).map((name, i) => ({ id: `p${i}`, handle: name.split(" ")[0].toLowerCase(), name, avatarUrl: null, at: `2026-12-24T1${4 - i > 0 ? 4 - i : 0}:00:00Z` }));
/** As the feed sends it: three at most, and the count. */
const sent = (n: number) => ({ people: people(Math.min(n, 3)), count: n });

describe("the line over a reposted card", () => {
  it("names one person, with when", () => {
    expect(repostLine(sent(1), {})).toEqual({ text: "Tom Okafor reposted", at: "2026-12-24T14:00:00Z", people: [], more: 0 });
  });
  it("names two", () => {
    const line = repostLine(sent(2), {})!;
    expect(line.text).toBe("Tom Okafor and Ana Reyes reposted");
    expect(line.at).toBeNull();
    expect(line.people.map((one) => one.name)).toEqual(["Tom Okafor", "Ana Reyes"]);
  });
  it("names the newest of three, and of seven, and counts the rest", () => {
    expect(repostLine(sent(3), {})).toMatchObject({ text: "Tom Okafor and 2 others reposted", more: 0 });
    const seven = repostLine(sent(7), {})!;
    expect(seven).toMatchObject({ text: "Tom Okafor and 6 others reposted", more: 4 });
    expect(seven.people).toHaveLength(3);
  });
  it("says You for the reader's own, alone and with others", () => {
    expect(repostLine(sent(1), { me: "p0" })?.text).toBe("You reposted");
    expect(repostLine(sent(2), { me: "p0" })?.text).toBe("You and Ana Reyes reposted");
    expect(repostLine(sent(2), { me: "p1" })?.text).toBe("Tom Okafor and you reposted");
    expect(repostLine(sent(7), { me: "p0" })?.text).toBe("You and 6 others reposted");
  });
  it("says the builder reposted their own work", () => {
    expect(repostLine(sent(1), { builderId: "p0" })?.text).toBe("Reposted by the builder");
    // Your own words for yourself come first.
    expect(repostLine(sent(1), { builderId: "p0", me: "p0" })?.text).toBe("You reposted");
    expect(repostLine(sent(2), { builderId: "p0" })?.text).toBe("Tom Okafor and Ana Reyes reposted");
  });
  it("uses a handle where there is no name, and says someone where there is neither", () => {
    const [tom] = people(1);
    expect(repostLine({ people: [{ ...tom, name: " " }], count: 1 }, {})?.text).toBe("@tom reposted");
    expect(repostLine({ people: [{ ...tom, name: null, handle: null }], count: 1 }, {})?.text).toBe("Someone reposted");
  });
  it("loses the reader's name the moment they take theirs back, and nobody else's", () => {
    expect(repostLine(withoutMine(sent(1), "p0", true), { me: "p0" })).toBeNull();
    expect(repostLine(withoutMine(sent(3), "p0", true), { me: "p0" })?.text).toBe("Ana Reyes and Priya Shah reposted");
    expect(withoutMine(sent(3), "p0", false)).toEqual(sent(3));
    expect(withoutMine(sent(3), "someone-else", true)).toEqual(sent(3));
  });
});
