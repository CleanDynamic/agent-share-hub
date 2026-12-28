import { assertEquals } from "jsr:@std/assert@1";
import { gapsFor, KEPT_BACK_GAP } from "./gaps.ts";
import type { OpenItem } from "./open.ts";
import type { Detail } from "./types.ts";

const DOC = { sessions: [{ key: "s", steps: [{ key: "step-1", pieces: [{ key: "file-1" }] }, { key: "step-2" }] }] };
const detail = (key: string, over: Partial<Detail>): Detail => ({ key, subject: "does", text: "SECRET WORDS", known: "seen", from: ["src/hidden.ts"], ...over });

Deno.test("RE-03: something kept back is one gap for its step, however many and whatever they were", () => {
  const details = [
    detail("a", { home: { how: "kept_back", in: "step-1", why: "SECRET REASON" } }),
    detail("b", { home: { how: "kept_back", in: "file-1" } }),
    detail("c", { home: { how: "said", in: "step-2" } }),
  ];
  assertEquals(gapsFor(details, [], DOC), [{ text: KEPT_BACK_GAP, where: "step-1" }]);
});

Deno.test("RE-03: what was left open is counted in plain words, with no text, key or path of its own", () => {
  const items: OpenItem[] = [
    { kind: "unit_unread", key: "src/hidden.ts" },
    { kind: "detail_no_home", key: "a" },
    { kind: "detail_no_home", key: "b" },
    { kind: "subject_no_detail", key: "looks", area: "hidden area" },
    { kind: "subject_no_detail", key: "looks", area: "another" },
    { kind: "exact_not_in_home", key: "c", missing: [0, 2] },
  ];
  assertEquals(gapsFor([detail("c", { home: { how: "carried", in: "file-1" } })], items, DOC), [
    { text: "One part of the project wasn't read", where: null },
    { text: "2 things true of the project aren't in any step", where: null },
    { text: "Not every part of the project was read for how it looks", where: null },
    { text: "2 exact values belong in this step and aren't there", where: "step-1" },
  ]);
});
