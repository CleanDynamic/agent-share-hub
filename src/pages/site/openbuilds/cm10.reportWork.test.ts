// CM-10: Report this work names the snapshot it saw, gives five private reasons, and sits on every piece's menu.

import { describe, expect, it } from "vitest";

import { PIECE_MENU_COPY, pieceMenuExtras } from "@/components/build/pieceMenuModel";
import { WORK_REPORT_REASONS, hiddenWorkLine, workReportRow } from "@/lib/openbuilds/spaceRoles";

describe("Report this work", () => {
  it("names the post, the place in it and the snapshot it saw", () => {
    const row = workReportRow({ postId: "p1", position: 2, kind: "step", snapshotKey: "step:b1:n1::|{}" }, "abc123", "me", "key", "  There is a token in line 3  ");
    expect(row).toEqual({ post_id: "p1", position: 2, kind: "step", work_key: "abc123", reporter_id: "me", reason: "key", note: "There is a token in line 3" });
    expect(workReportRow({ postId: "p1", position: 0, kind: "session", snapshotKey: "" }, "k", "me", "abuse", " ").note).toBeNull();
  });

  it("offers the five reasons, in words", () => {
    expect(WORK_REPORT_REASONS.map((reason) => reason.value)).toEqual(["private_data", "key", "ownership", "abuse", "dangerous"]);
    expect(WORK_REPORT_REASONS.map((reason) => reason.label)).toEqual(["Private data", "A key or password", "Not theirs to share", "Abuse", "Dangerous material"]);
  });

  it("is on every piece's menu, and Hide this work only for a moderator", () => {
    for (const size of ["build", "part", "session", "step"] as const) expect(pieceMenuExtras(size, { report: true })).toContain("report");
    expect(pieceMenuExtras("step", { inPost: true, hide: true, report: true })).toEqual(["showReplies", "hide", "report"]);
    expect(pieceMenuExtras("step", { inPost: true })).not.toContain("hide");
    expect(PIECE_MENU_COPY.report).toBe("Report this work");
    expect(PIECE_MENU_COPY.hide).toBe("Hide this work");
  });

  it("says why a hidden piece is hidden", () => {
    expect(hiddenWorkLine("Contains a key")).toBe("Hidden by a moderator. Reason: Contains a key.");
  });
});
