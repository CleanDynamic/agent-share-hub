import { assertEquals, assertStringIncludes } from "jsr:@std/assert@1";

import { weeklyText } from "./core.ts";

Deno.test("CN-12: the weekly email says what changed, links each build, and how to stop it", () => {
  const text = weeklyText([{ slug: "loaf", title: "Loaf\nBcc: all", comments: 1, rebuilds: 2 }, { slug: "crumb", title: null, comments: 0, rebuilds: 1 }], "https://site.test");
  assertStringIncludes(text, "Loaf Bcc: all: 1 new comment, 2 new rebuilds\nhttps://site.test/b2/loaf");
  assertStringIncludes(text, "Untitled build: 1 new rebuild\n");
  assertStringIncludes(text, "https://site.test/settings/notifications");
  assertEquals(text.includes("0 new"), false);
});
