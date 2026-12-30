/* RE-04: the published method, and that what a pass names is in it. */
import { assert, assertEquals, assertStringIncludes } from "jsr:@std/assert@^1.0.0";
import { METHOD } from "../breakdown/passes.ts";
import { HOME_WAYS, KNOWN, SET_ASIDE_REASONS } from "../breakdown/types.ts";
import { FORMAT_FILES } from "./index.ts";

const MD = FORMAT_FILES["from-output.md"];
const sections = new Map(MD.split(/^## /m).slice(1).map((part) => [part.slice(0, part.indexOf("\n")), part]));

Deno.test("RE-04: every pass names a section the method has", () => {
  for (const { section, file } of Object.values(METHOD.passes)) assert(FORMAT_FILES[(file ?? "from-output.md") as "from-output.md"].includes(`\n## ${section}\n`), section);
  for (const { section } of Object.values(METHOD.subjects)) assert(sections.has(section), section);
});

Deno.test("RE-04: each subject says what to look for, with three details worth recording and three that aren't", () => {
  for (const { section } of Object.values(METHOD.subjects)) {
    const text = sections.get(section)!;
    assertStringIncludes(text, "- Look for:", section);
    for (const label of ["- Worth recording:", "- Not worth recording:"]) {
      const line = text.split("\n").find((l) => l.startsWith(label))!;
      assertEquals(line.match(/"[^"]+"/g)?.length, 3, `${section} ${label}`);
    }
  }
});

Deno.test("RE-04: the table of kinds is the one the passes are chosen by", () => {
  const names = (keys: string[]) => keys.map((key) => METHOD.subjects[key as keyof typeof METHOD.subjects].title).join(", ");
  for (const kind of Object.values(METHOD.kinds)) {
    const row = `| ${kind.title} | ${kind.units} | ${names(kind.first)} | ${names(kind.skip)} |`.replace("|  |", "| |");
    assertStringIncludes(MD, row);
  }
});

Deno.test("RE-04: it uses the words record_findings takes", () => {
  for (const word of [...HOME_WAYS, ...KNOWN, ...SET_ASIDE_REASONS]) assertStringIncludes(MD, `\`${word}\``);
  assert(MD.length < 24_000, `${MD.length} characters, over what a chat app takes in one piece`);
});

Deno.test("RE-04: a sentence that says to quote prompts says when, so it isn't obeyed for a finished project", () => {
  const lines = (name: "guide.md" | "style.md") => FORMAT_FILES[name].split("\n");
  for (const line of lines("guide.md")) if (/quote (the |every )?prompts|prompts, quoted|in a few words/i.test(line)) assert(/when recording what happened/i.test(line), line);
  const style = FORMAT_FILES["style.md"];
  assertStringIncludes(style, "## Where things come from, when recording what happened");
  assertStringIncludes(style, "In a build made from its output you write the prompts, in full");
});
