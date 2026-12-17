// CM-09 Part 3: who hears an event about a post, the table the migration's triggers follow.

import { describe, expect, it } from "vitest";

import { FOLLOW_DEFAULTS, type FollowReason } from "./follows";
import { whoHears, type Follower, type Followers } from "./notifyModel";

const as = (reason: FollowReason, over: Partial<Follower> = {}): Follower => ({ level: FOLLOW_DEFAULTS[reason], suggestions: true, reason, ...over });
const people = (entries: [string, Follower][]): Followers => new Map(entries);

describe("who hears", () => {
  it("a reply tells its parent's author, the starter and All replies, once each, never the actor", () => {
    const followers = people([["sam", as("started")], ["ana", as("replied")], ["fay", as("followed", { level: "all" })], ["dee", as("replied")]]);
    const heard = whoHears({ kind: "reply", actor: "dee", starter: "sam", parentAuthor: "ana" }, followers);
    expect(heard).toEqual([{ who: "ana", why: "replied" }, { who: "sam", why: "started" }, { who: "fay", why: "followed" }]);
  });

  it("a reply to the starter is heard once, as the starter", () => {
    const heard = whoHears({ kind: "reply", actor: "dee", starter: "sam", parentAuthor: "sam" }, people([["sam", as("started")]]));
    expect(heard).toEqual([{ who: "sam", why: "started" }]);
  });

  it("someone on Replies to me and mentions hears nothing said to others", () => {
    const heard = whoHears({ kind: "reply", actor: "dee", starter: "sam", parentAuthor: "sam" }, people([["sam", as("started")], ["ana", as("replied")]]));
    expect(heard.map((h) => h.who)).not.toContain("ana");
  });

  it("muted hears nothing, not even as starter or when mentioned", () => {
    const followers = people([["sam", as("started", { level: "muted" })], ["ana", as("replied", { level: "muted" })]]);
    expect(whoHears({ kind: "reply", actor: "dee", starter: "sam", parentAuthor: "ana" }, followers)).toEqual([]);
    expect(whoHears({ kind: "mention", actor: "dee", starter: "sam", parentAuthor: "sam", mentioned: ["ana"] }, followers)).toEqual([]);
  });

  it("a mention adds only those the reply did not already tell", () => {
    const heard = whoHears({ kind: "mention", actor: "dee", starter: "sam", parentAuthor: "sam", mentioned: ["sam", "kit"] }, people([["sam", as("started")]]));
    expect(heard).toEqual([{ who: "kit", why: "mentioned" }]);
  });

  it("a suggestion tells the builder unless Suggestions for my work is off", () => {
    expect(whoHears({ kind: "suggestion", actor: "dee", builder: "bo" }, people([]))).toEqual([{ who: "bo", why: "built" }]);
    expect(whoHears({ kind: "suggestion", actor: "dee", builder: "bo" }, people([["bo", as("replied", { suggestions: false })]]))).toEqual([]);
  });

  it("a suggestion used tells its author only when they may see where", () => {
    expect(whoHears({ kind: "suggestion_used", actor: "bo", author: "dee", maySee: true }, people([]))).toEqual([{ who: "dee", why: "replied" }]);
    expect(whoHears({ kind: "suggestion_used", actor: "bo", author: "dee", maySee: false }, people([]))).toEqual([]);
  });

  it("answered tells the followers who are not muted; likes, saves and copies tell nobody", () => {
    const followers = people([["sam", as("started")], ["ana", as("replied")], ["mo", as("followed", { level: "muted" })]]);
    expect(whoHears({ kind: "answered", actor: "sam" }, followers).map((h) => h.who)).toEqual(["ana"]);
    for (const kind of ["like", "save", "copy"] as const) expect(whoHears({ kind, actor: "dee" }, followers)).toEqual([]);
  });
});
