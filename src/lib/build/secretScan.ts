// CS-12: the keys, tokens and passwords a build holds, found step by step before it is posted.
//
// Pure. The patterns are `src/lib/secrets/scan.ts`'s (one scanner for comments, outputs and posting); this adds where in a build a
// secret is: the step, and the field. A step holds more than its prompt: its title, note, response, settings and every optional
// detail are text too, so every string in a node and its payload is read, at any depth.

import { buildSteps } from "./graph";
import type { NodeTree } from "./types";
import { locateSecrets } from "@/lib/secrets/scan";

export interface StepSecret {
  /** The node the text is in. Link to this one. Null for text kept on the build itself (its title, description, post or sessions). */
  nodeId: string | null;
  /** Where it is, as the sentence names it: "Step 6", "A tile", "The build's title". */
  where: string;
  /** The top-level step it belongs to: "6", or "3.1". Null when the node is in no step (a setup tile). */
  stepNumber: string | null;
  /** The field it is in: "title", "note", or the payload key with a dot for each level in. */
  field: string;
  kind: string;
  /** "nfp_…4f2a", "NETLIFY_AUTH_TOKEN=nfp_…4f2a". Never the whole value. */
  preview: string;
}

const MAX_DEPTH = 12;

/** Every string in a value with the path to it, depth limited so a hand-written payload can't sink the page. */
function stringsOf(value: unknown, path: string, depth = 0): { field: string; text: string }[] {
  if (typeof value === "string") return value ? [{ field: path, text: value }] : [];
  if (depth >= MAX_DEPTH || value === null || typeof value !== "object") return [];
  const entries = Array.isArray(value) ? value.map((item, i) => [String(i), item] as const) : Object.entries(value);
  return entries.flatMap(([key, item]) => stringsOf(item, path ? `${path}.${key}` : key, depth + 1));
}

/** Every secret in the placed tree, in step order, then any outside a step. One entry per secret. */
export function scanTreeForSecrets(tree: readonly NodeTree[]): StepSecret[] {
  const numbers = new Map(buildSteps(tree).map((step) => [step.id, step.number]));
  const found: StepSecret[] = [];
  const visit = (node: NodeTree, inside: string | null) => {
    const number = numbers.get(node.id) ?? inside;
    const texts = [
      ...(node.title ? [{ field: "title", text: node.title }] : []),
      ...(node.note ? [{ field: "note", text: node.note }] : []),
      ...stringsOf(node.payload, ""),
    ];
    for (const { field, text } of texts) {
      for (const hit of locateSecrets(text)) found.push({ nodeId: node.id, where: number ? `Step ${number}` : node.type === "result" ? "The result" : "A tile", stepNumber: number, field, kind: hit.kind, preview: hit.preview });
    }
    for (const child of node.children ?? []) visit(child, number);
  };
  for (const node of tree) visit(node, null);
  const order = (s: StepSecret) => (s.stepNumber === null ? Number.MAX_SAFE_INTEGER : Number.parseFloat(s.stepNumber));
  return found
    .map((s, i) => ({ s, i }))
    .sort((a, b) => order(a.s) - order(b.s) || a.i - b.i)
    .map(({ s }) => s);
}

/** What a build keeps on itself, outside its steps: the columns a reader sees, and the JSON a post and the sessions are drawn from. */
export interface BuildTexts {
  title?: string | null;
  outcome?: string | null;
  rebuild_note?: string | null;
  live_url?: string | null;
  repo_url?: string | null;
  post_doc?: unknown;
  making?: unknown;
}

/** A picture or file of the post: its caption and the words set beside it. */
export interface MediaTexts {
  caption?: string | null;
  post_text?: string | null;
}

const BUILD_PLACES: { key: keyof BuildTexts; where: string }[] = [
  { key: "title", where: "The build's title" },
  { key: "outcome", where: "The build's description" },
  { key: "rebuild_note", where: "The rebuild note" },
  { key: "live_url", where: "The live link" },
  { key: "repo_url", where: "The repository link" },
  { key: "post_doc", where: "The post" },
  { key: "making", where: "A session" },
];

/**
 * Everything the build holds that a reader can see: every step (`scanTreeForSecrets`), then the build's own title, description,
 * links, rebuild note, the post above it (its document and the words set beside its pictures) and its sessions (titles, notes,
 * setup lines). Steps first, in order.
 */
export function scanBuildForSecrets(build: BuildTexts, tree: readonly NodeTree[], media: readonly MediaTexts[] = []): StepSecret[] {
  const found = scanTreeForSecrets(tree);
  const add = (where: string, field: string, text: string) => {
    for (const hit of locateSecrets(text)) found.push({ nodeId: null, where, stepNumber: null, field, kind: hit.kind, preview: hit.preview });
  };
  for (const { key, where } of BUILD_PLACES) for (const { field, text } of stringsOf(build[key], "")) add(where, field, text);
  media.forEach((row, index) => {
    if (row.caption) add("The post", `media.${index}.caption`, row.caption);
    if (row.post_text) add("The post", `media.${index}.post_text`, row.post_text);
  });
  return found;
}

export const POSTING_COPY = {
  /** The line beside a blocked Post: names the step, shows the masked value, says what to do. */
  secretFound: (secret: Pick<StepSecret, "where" | "preview">): string => `${secret.where} contains something that looks like a key: ${secret.preview}. Remove it before posting.`,
  /** The link on that line, for a secret in a step or tile. */
  goToStep: (secret: Pick<StepSecret, "stepNumber">): string => (secret.stepNumber ? `Go to step ${secret.stepNumber}` : "Go to the tile"),
  /** A file with a key in it, refused before it is attached to a post or comment. */
  fileHasSecret: (name: string, preview: string): string => `${name} contains something that looks like a key: ${preview}. Remove it before attaching.`,
  /** CM-02: the same, by kind only. A kind is "an Anthropic or OpenAI key": never a value, and never part of one. */
  fileHasKind: (name: string, kind: string): string => `${name} looks like it has ${kind} in it. It hasn't been attached.`,
  /** The words of a post with a key in them. */
  postHasSecret: (preview: string): string => `Your post contains something that looks like a key: ${preview}. Remove it before posting.`,
  /** Under the button row of the Post step (CONNECTIVITY.md 4). */
  reuse: "Anyone can copy, quote, suggest edits to and rebuild this, with credit.",
} as const;
