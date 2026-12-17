// CM-05: what the Mark answered window lists and what the note links to.

import { describe, expect, it } from "vitest";

import { answerChoices, helpedLinks, repliesInOrder, replyLine, starterName } from "./answerModel";
import { NOW, attachment, entry } from "./postModel.fixtures";

const post = entry("p1", 120, {
  parentId: null,
  author: { id: "u-p1", handle: "maya", name: "Maya Okafor", avatarUrl: null },
  replies: [entry("kit", 30, { replies: [entry("deep", 10, { parentId: "kit" })] }), entry("ola", 60), entry("gone", 20, { hiddenBy: "sam" })],
});

describe("the replies the window lists", () => {
  it("are every reply at every depth, in time order, without hidden ones", () => {
    expect(repliesInOrder(post).map((reply) => reply.id)).toEqual(["ola", "kit", "deep"]);
  });

  it("say the reply's first line, or what it attaches", () => {
    expect(replyLine({ body: "\n  Cache the rubric.\nThen score.", attachments: [] })).toBe("“Cache the rubric.”");
    expect(replyLine({ body: "", attachments: [attachment("step", { snapshot: { title: "Add the redirect URL", suggestion: true } })] })).toBe("Suggested edit: Add the redirect URL");
    expect(replyLine({ body: "", attachments: [attachment("media", { mediaPath: "u/me/shot.png" })] })).toBe("shot.png");
    expect(replyLine({ body: "", attachments: [attachment("session")] })).toBe("A session");
  });

  it("carry the author and age", () => {
    expect(answerChoices(post, NOW)[0]).toMatchObject({ id: "ola", author: "OLA", line: "“Words of ola”" });
  });
});

describe("the note's links", () => {
  it("keep the starter's order and drop a reply that is no longer there", () => {
    expect(helpedLinks(post, ["kit", "missing", "ola"], NOW).map((link) => link.id)).toEqual(["kit", "ola"]);
    expect(helpedLinks(post, ["gone"], NOW)).toEqual([]);
  });

  it("name the starter by first name", () => expect(starterName(post)).toBe("Maya"));
});
