// CN-00 Part 5: read points and watches (H15, H14, H29). `shouldNotify` respects each level; `unseenCount` counts after the read point.

import { describe, expect, it } from "vitest";

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { storedAddress } from "@/lib/relations/relations";

import { unseenCount, threadKey } from "./threadReads";
import { classOf, commentWatchAddress, covers, muteWatch, shouldNotify, WATCH_LEVELS, type Watch, type WatchLevel } from "./watches";

const build = "/b2/crumb";
const step = `${build}#node-b4`;
const at = (address: string, level: WatchLevel): Watch => ({ address, level });

/** One event of each class, in Step b4's thread. */
const comment = { address: step, kind: "comment" };
const suggestion = { address: step, kind: "suggestion" };
const mention = { address: step, kind: "post_mention" };

describe("shouldNotify", () => {
  it.each([
    ["everything", [true, true, true]],
    ["suggestions", [false, true, true]],
    ["mentions", [false, false, true]],
    ["muted", [false, false, false]],
  ] as const)("%s on the thread: comment, suggestion, mention", (level, expected) => {
    const watches = [at(step, level)];
    expect([comment, suggestion, mention].map((event) => shouldNotify(event, watches))).toEqual(expected);
  });

  it("covers every level", () => {
    expect(WATCH_LEVELS).toEqual(["everything", "suggestions", "mentions", "muted"]);
  });

  it("a build's level reaches every thread in it", () => {
    expect(shouldNotify(comment, [at(build, "everything")])).toBe(true);
    expect(shouldNotify(comment, [at(build, "suggestions")])).toBe(false);
    expect(shouldNotify(suggestion, [at(build, "suggestions")])).toBe(true);
  });

  it("the thread's own level wins over the build's", () => {
    expect(shouldNotify(comment, [at(build, "mentions"), at(step, "everything")])).toBe(true);
    expect(shouldNotify(comment, [at(build, "everything"), at(step, "mentions")])).toBe(false);
  });

  it("Muted anywhere that covers it says nothing, even when the event is said to the reader", () => {
    expect(shouldNotify({ ...comment, direct: true }, [at(build, "muted"), at(step, "everything")])).toBe(false);
    expect(shouldNotify({ ...mention, direct: true }, [at(step, "muted")])).toBe(false);
  });

  it("the per-build Mute is Muted at the build's address, and keeps working", () => {
    expect(muteWatch("crumb")).toEqual(at(build, "muted"));
    expect(shouldNotify({ address: `${build}#comments`, kind: "comment", direct: true }, [muteWatch("crumb")])).toBe(false);
  });

  it("with no watch, only what is said to the reader", () => {
    expect(shouldNotify({ ...comment, direct: true }, [])).toBe(true);
    expect(shouldNotify(comment, [])).toBe(false);
  });

  it("a watch on another build or another step says nothing about this one", () => {
    expect(covers("/b2/other", step)).toBe(false);
    expect(covers(`${build}#node-b6`, step)).toBe(false);
    expect(shouldNotify({ ...comment, direct: true }, [at("/b2/other", "muted")])).toBe(true);
  });

  it("reads rc_notify's kinds as mentions, suggestions or other", () => {
    expect(["post_mention", "mentioned"].map(classOf)).toEqual(["mention", "mention"]);
    expect(["suggestion", "suggestion_used", "post_suggestion", "piece_used"].map(classOf)).toEqual(["suggestion", "suggestion", "suggestion", "suggestion"]);
    expect(["comment", "reply", "rebuilt", "published"].map(classOf)).toEqual(["other", "other", "other", "other"]);
  });
});

describe("commenting watches the thread, not the build (Decision 4)", () => {
  it("a comment on a step, a session or a part watches that piece; one on the build watches its comments", () => {
    expect(commentWatchAddress("crumb", { nodeId: "b4" })).toBe(step);
    expect(commentWatchAddress("crumb", { sessionKey: "s 1" })).toBe(`${build}#session-s%201`);
    expect(commentWatchAddress("crumb", { partKey: "ws-1" })).toBe(`${build}#part-ws-1`);
    expect(commentWatchAddress("crumb", {})).toBe(`${build}#comments`);
  });

  it("a watch the app writes and one the database writes for the same thread are one row", () => {
    expect(storedAddress(commentWatchAddress("crumb", { sessionKey: "s 1" }) as string)).toBe("/b2/crumb#session-s 1");
    expect(shouldNotify({ address: "/b2/crumb#session-s%201", kind: "comment" }, [at("/b2/crumb#session-s 1", "everything")])).toBe(true);
  });

  it("the migration writes the same addresses, at Everything, never over a level the reader set", () => {
    const sql = readFileSync(resolve(__dirname, "../../../supabase/migrations/20270102120000_cn00_relations_reads_watches.sql"), "utf8");
    const trigger = sql.slice(sql.indexOf("FUNCTION public.cn_watch_on_comment()"), sql.indexOf("trg_cn_watch_on_comment"));
    for (const hash of ["'#node-'", "'#session-'", "'#part-'", "'#comments'"]) expect(trigger).toContain(hash);
    expect(trigger).toContain("'everything'");
    expect(trigger).toContain("ON CONFLICT (user_id, address) DO NOTHING");
  });
});

describe("unseenCount", () => {
  const thread = {
    items: [
      { at: "2026-12-20T09:00:00Z" },
      { at: "2026-12-20T10:00:00Z", mine: true },
      { at: "2026-12-20T11:00:00Z" },
      { at: "2026-12-20T12:00:00Z" },
    ],
  };

  it("counts what others said after the read point", () => {
    expect(unseenCount(thread, "2026-12-20T10:30:00Z")).toBe(2);
    expect(unseenCount(thread, "2026-12-20T12:00:00Z")).toBe(0);
  });

  it("with no read point, everything others said", () => {
    expect(unseenCount(thread, null)).toBe(3);
  });

  it("keys a thread by its address in one spelling, so every page reads the same point", () => {
    expect(threadKey("https://openbuilds.ai/b2/crumb#session-s 1")).toBe(threadKey("/b2/crumb#session-s%201"));
    expect(threadKey("/b2/crumb#session-s%201")).toBe("/b2/crumb#session-s 1");
    expect(threadKey("/b2/crumb#comments")).toBe("/b2/crumb#comments");
  });
});
