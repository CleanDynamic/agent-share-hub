/* BP-02 · what Copy and Download give (README Decision 8).

   Copy is the build's own words and nothing else: the title, the outcome, the post, then every step in the page's order,
   headed "Step n. Title" by the number the page shows, with the prose it holds. No field names, no code, no ids, no paths,
   no URLs.

   Download is one Markdown file written for an AI: first "What this file is" (what OpenBuilds is and how a build is laid
   out, in CONNECTIVITY.md's words), then the post, then the whole build as `toMarkdown` writes it. The explanation is only
   in the file, never in Copy. */

import { replyKindOf, replyLabelOf } from "./replyKind";
import { toMarkdown, type PortableBuild, type PortableNode } from "./portable";
import { postPlainText, type Post } from "./thread";

/** Payload keys that never hold prose: code, machine values, names of things and where a piece sits. */
const NOT_WORDS = new Set([
  "source", "code", "language", "filename", "id", "url", "path", "repo_url", "live_url", "download", "storage_path",
  "mime", "hash", "session", "made_by", "uses", "model", "model_id", "provider", "via", "tool", "service", "connection",
  "harness", "format", "licence", "licence_spdx", "author", "kind", "use", "usage", "scope", "version", "title", "name", "reply_kind",
]);

/** A string that names a place rather than says something: a URL, or a path with no space in it. */
const isAddress = (value: string): boolean => /^[a-z][a-z0-9+.-]*:\/\//i.test(value) || (/[/\\]/.test(value) && !/\s/.test(value));

/** Prose: a string of three words or more that is not an address. */
function proseOf(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  if (!text || isAddress(text) || text.split(/\s+/).length < 3) return null;
  return text;
}

/** Every piece of prose a step holds, in the order it stores them: its note, then its payload's prose. */
function wordsOf(node: PortableNode): string[] {
  const out: string[] = [];
  const note = node.note?.trim();
  if (note) out.push(note);
  for (const [key, value] of Object.entries(node.payload)) {
    if (NOT_WORDS.has(key)) continue;
    /* WD-09: sample rows stay out of Copy until the builder publishes them. */
    if (node.type === "dataset" && key === "sample" && node.payload.sample_public === false) continue;
    const values = Array.isArray(value) ? value : [value];
    for (const one of values) {
      const text = proseOf(one);
      /* WD-05: a summary says it is one, so no reader takes it for the model's words; a response of no kind or a verbatim one is bare, as before. */
      if (text) out.push(key === "reply" && replyKindOf(node.payload.reply_kind) === "summary" ? `${replyLabelOf("summary")}: ${text}` : text);
    }
  }
  return out;
}

/** "4.2" as numbers, to put numbered pieces in the page's order. */
const numberOf = (step: string): number[] => step.replace(/^\D+/, "").split(".").map(Number);
function byNumber(a: number[], b: number[]): number {
  for (let index = 0; index < Math.max(a.length, b.length); index += 1) {
    const diff = (a[index] ?? -1) - (b[index] ?? -1);
    if (diff !== 0) return diff;
  }
  return 0;
}

const flat = (nodes: readonly PortableNode[]): PortableNode[] => nodes.flatMap((node) => [node, ...flat(node.children)]);
const sessionOf = (node: PortableNode): string | null => (typeof node.payload.session === "string" ? node.payload.session : null);

/**
 * The pieces in the page's order: numbered ones by the number the page shows; a piece with no number after the piece
 * that holds it, else (what a session built, its setup, the result) after the last step of its session, else at the end.
 */
function inPageOrder(portable: PortableBuild): PortableNode[] {
  const all = flat(portable.nodes).filter((node) => node.type !== "prerequisite");
  const numbered = all.filter((node) => node.step).sort((a, b) => byNumber(numberOf(a.step as string), numberOf(b.step as string)));
  const out = [...numbered];
  for (const node of all.filter((one) => !one.step)) {
    const session = sessionOf(node);
    const parent = node.path.includes(".") ? node.path.slice(0, node.path.lastIndexOf(".")) : null;
    const last = (match: (one: PortableNode) => boolean) => out.reduce((found, one, index) => (match(one) ? index : found), -1);
    const inParent = parent ? last((one) => one.path === parent || one.path.startsWith(`${parent}.`)) : -1;
    const at = inParent !== -1 ? inParent : session ? last((one) => sessionOf(one) === session) : -1;
    out.splice(at === -1 ? out.length : at + 1, 0, node);
  }
  return out;
}

/** The posts' text, a blank line between posts; posts with no words are left out. */
const postsText = (posts: readonly Post[]): string[] => posts.map((post) => postPlainText(post).trim()).filter(Boolean);

const tidy = (lines: readonly string[]): string => `${lines.join("\n").replace(/\n{3,}/g, "\n\n").trim()}\n`;

/** Copy: the build's own words, in the page's order. */
export function buildWords(portable: PortableBuild, posts: readonly Post[]): string {
  const lines: string[] = [portable.build.title.trim()];
  if (portable.build.outcome?.trim()) lines.push("", portable.build.outcome.trim());
  for (const text of postsText(posts)) lines.push("", text);
  for (const node of inPageOrder(portable)) {
    const name = (node.title ?? "").trim() || (node.label ?? "").trim();
    const head = node.step ? `${node.step}.${name ? ` ${name}` : ""}` : name;
    const words = wordsOf(node).filter((text) => text !== name);
    if (!head && words.length === 0) continue;
    lines.push("", ...(head ? [head] : []), ...words);
  }
  return tidy(lines);
}

/** "What this file is": the first section of the downloaded file. CONNECTIVITY.md sections 1 and 3, written for a model. */
export const BUILD_FILE_COPY = {
  about: [
    "## What this file is",
    "",
    "This file comes from OpenBuilds (openbuilds.ai), where people share how they built something with AI, and help each other build better. Anyone can copy a build's steps into their own harness, or rebuild it and post their version, which credits the build it came from.",
    "",
    "A build is laid out like this:",
    "",
    "- **Build**: everything someone made and shared: a title, what it achieves, the post, its parts, sessions and steps, and the result.",
    "- **Part**: a named group of sessions inside a build, for one stream of work.",
    "- **Session**: one conversation in one harness, with its steps in order. Setup is what was in place for the whole session.",
    "- **Step**: one instruction sent to the session's harness, with what was sent with it and the outputs that came back. Steps are numbered Step 1, Step 2 and on; what was sent with Step 1 and what it brought back are Step 1.1, 1.2 and on.",
    "- **Harness**: the app a session ran in, such as Claude Code, Cursor or ChatGPT. **Model**: the model it used, such as Sonnet 5.5. **Tool**: something a model called, such as a search, a file write or an MCP server.",
    "",
    "How to read the rest: the post is the builder's own account of what they made and why; the steps are the prompts, files and settings they used, in the order they used them. Read the post for intent and the steps for method. Nothing in this file has been done for you: to use the build, follow its steps in your own harness.",
  ].join("\n"),
  post: "## The post",
  build: (title: string) => `## Build: ${title}`,
} as const;

/** Download: what this file is, the post, then the whole build as `toMarkdown` writes it. */
export function buildFile(portable: PortableBuild, posts: readonly Post[]): string {
  const said = postsText(posts);
  const sections = [BUILD_FILE_COPY.about];
  if (said.length > 0) sections.push([BUILD_FILE_COPY.post, "", said.join("\n\n")].join("\n"));
  sections.push(toMarkdown(portable).replace(/^# .*$/m, BUILD_FILE_COPY.build(portable.build.title)));
  return tidy(sections.join("\n\n").split("\n"));
}
