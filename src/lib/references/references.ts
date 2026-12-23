/* CN-04: a reference is a link written in words: `[Step 4 · Build the homepage](/b2/bakery#node-a)`. That is how a comment, a post, a
   reply and a rebuild's note keep one, so the address is in the text and CN-00's `piece_relations` reads it as `mentioned_in`.

   A box shows only the words. `editReferences` takes what the box now shows and gives back the text to keep: a reference that was
   edited becomes plain words, every other one moves with the text around it. The caller always holds the kept text, so a draft, a
   failed send and an edit need nothing more.

   A pasted address of a build or a piece is found too (`segmentsOf`), and `unfold` says which become cards. Only addresses on this
   site are links; anything else stays text. Pure: no router, no DOM. */

import { parseAddress } from "@/lib/build/addresses";
import { SITE_URL } from "@/lib/site";

export interface Reference {
  words: string;
  /** `/b2/<slug>`, `/b2/<slug>#node-<id>` (or session, part), or `/profile/<handle>`. */
  to: string;
}

export type Segment = { kind: "text"; text: string } | { kind: "reference"; words: string; to: string } | { kind: "link"; text: string; to: string };

/** At most this many pasted links become cards; the rest stay links. */
export const UNFOLD_MAX = 3;

const PIECE = String.raw`\/b2\/[a-z0-9-]+(?:#(?:node|session|part)-[A-Za-z0-9%._~-]+)?`;
const REFERENCE = new RegExp(String.raw`\[([^\[\]\n]{1,300})\]\((${PIECE}|\/profile\/[A-Za-z0-9_%-]+)\)`, "g");
/** A web address, or a path of a build standing on its own. */
const PASTED = /https?:\/\/[^\s<>()[\]"“”]+|(?<![^\s(])\/b2\/[^\s<>()[\]"“”]+/g;

/** The words a reference can hold: one line, no brackets (they mark where it ends). */
const cleanWords = (words: string): string => words.replace(/\[/g, "(").replace(/\]/g, ")").replace(/\s+/g, " ").trim().slice(0, 300);

/** A reference as it is kept. */
export const writeReference = ({ words, to }: Reference): string => `[${cleanWords(words)}](${to})`;

/** The build address a pasted link names, or null when it is not one of ours. A comment's address is a link, never a card. */
export function pastedAddress(link: string, origins: readonly string[] = siteOrigins()): { to: string; card: boolean } | null {
  const origin = /^https?:\/\/[^/?#]+/i.exec(link)?.[0];
  if (origin && !origins.includes(origin.toLowerCase())) return null;
  const rest = origin ? link.slice(origin.length) : link;
  const found = /^\/b2\/([a-z0-9-]+)\/?(?:\?[^#]*)?(#.*)?$/.exec(rest);
  if (!found) return null;
  const path = `/b2/${found[1]}`;
  const address = parseAddress(found[2]);
  if (!address) return { to: path, card: true };
  if (address.kind === "comments" || address.kind === "comment") return { to: `${path}${found[2]}`, card: false };
  return { to: `${path}#${address.kind}-${encodeURIComponent(address.id)}`, card: true };
}

function siteOrigins(): string[] {
  const own = new URL(SITE_URL).origin.toLowerCase();
  const www = own.replace("://", "://www.");
  return typeof window === "undefined" ? [own, www] : [own, www, window.location.origin.toLowerCase()];
}

function pushText(out: Segment[], text: string): void {
  let at = 0;
  for (const match of text.matchAll(PASTED)) {
    // The full stop, comma or bracket after a link is the sentence's.
    const link = match[0].replace(/[.,;:!?'’*_~]+$/, "");
    const address = pastedAddress(link);
    if (!address) continue;
    if (match.index > at) out.push({ kind: "text", text: text.slice(at, match.index) });
    out.push({ kind: "link", text: link, to: address.to });
    at = match.index + link.length;
  }
  if (at < text.length) out.push({ kind: "text", text: text.slice(at) });
}

/** A kept text in order: words, references, and pasted links to this site's builds. */
export function segmentsOf(text: string): Segment[] {
  const out: Segment[] = [];
  let at = 0;
  for (const match of text.matchAll(REFERENCE)) {
    if (match.index > at) pushText(out, text.slice(at, match.index));
    out.push({ kind: "reference", words: match[1], to: match[2] });
    at = match.index + match[0].length;
  }
  if (at < text.length) pushText(out, text.slice(at));
  return out;
}

/** A kept text as words only: what a box shows, and what a heading, a search row or a page description says. */
export const plainWords = (text: string): string => text.replace(REFERENCE, "$1");

/** `at`, moved to the end of the reference it falls inside, if it does. */
export function outsideReference(text: string, at: number): number {
  for (const match of text.matchAll(REFERENCE)) if (match.index < at && at < match.index + match[0].length) return match.index + match[0].length;
  return at;
}

interface Placed extends Reference {
  start: number;
  end: number;
}

/** Where each reference stands in the words a box shows. */
export function placedReferences(kept: string): { shown: string; references: Placed[] } {
  const references: Placed[] = [];
  let shown = "";
  let at = 0;
  for (const match of kept.matchAll(REFERENCE)) {
    shown += kept.slice(at, match.index);
    references.push({ words: match[1], to: match[2], start: shown.length, end: shown.length + match[1].length });
    shown += match[1];
    at = match.index + match[0].length;
  }
  return { shown: shown + kept.slice(at), references };
}

function keep(shown: string, references: readonly Placed[]): string {
  let out = "";
  let at = 0;
  for (const one of references) {
    out += `${shown.slice(at, one.start)}[${one.words}](${one.to})`;
    at = one.end;
  }
  return out + shown.slice(at);
}

/**
 * The text to keep after a box's words change to `next`. The change is what lies between the parts that stayed the same at each end; a
 * reference it touches is plain words from then on. `caret` is where the cursor now stands: it settles which of two equal letters was typed.
 */
export function editReferences(kept: string, next: string, caret: number = next.length): string {
  const { shown, references } = placedReferences(kept);
  if (next === shown || references.length === 0) return next === shown ? kept : next;
  // What follows the cursor did not change, so the end is matched first.
  let tail = 0;
  const tailMax = Math.min(shown.length, next.length, Math.max(0, next.length - caret));
  while (tail < tailMax && shown[shown.length - 1 - tail] === next[next.length - 1 - tail]) tail++;
  let head = 0;
  const headMax = Math.min(shown.length, next.length) - tail;
  while (head < headMax && shown[head] === next[head]) head++;
  const oldEnd = shown.length - tail;
  const moved = next.length - shown.length;
  const left = references.flatMap((one) => (one.end <= head ? [one] : one.start >= oldEnd ? [{ ...one, start: one.start + moved, end: one.end + moved }] : []));
  return keep(next, left);
}

/** Put a reference in place of the shown words from `start` to `end`, with a space after it. Gives the text to keep and where the cursor goes. */
export function insertReference(kept: string, start: number, end: number, reference: Reference): { kept: string; caret: number } {
  const { shown, references } = placedReferences(kept);
  const words = cleanWords(reference.words);
  const after = shown.slice(end);
  const space = /^\s/.test(after) ? "" : " ";
  const next = `${shown.slice(0, start)}${words}${space}${after}`;
  const moved = next.length - shown.length;
  const others = references.flatMap((one) => (one.end <= start ? [one] : one.start >= end ? [{ ...one, start: one.start + moved, end: one.end + moved }] : []));
  const all = [...others, { words, to: reference.to, start, end: start + words.length }].sort((a, b) => a.start - b.start);
  return { kept: keep(next, all), caret: start + words.length + 1 };
}

/* ── what opens the list ── */

export type Asked =
  | { kind: "person"; start: number; query: string }
  /** `Step`, `Step 4`: `query` is the number so far, or empty. */
  | { kind: "step"; start: number; query: string }
  /** The last words typed, longest first: each may start a build's or a step's title. */
  | { kind: "title"; phrases: readonly { start: number; text: string }[] };

const TITLE_WORDS = 4;
const TITLE_MIN = 4;

/** What the words before the cursor ask for, or null. Nothing inside or before a reference asks again. */
export function askedAt(kept: string, caret: number): Asked | null {
  const { shown, references } = placedReferences(kept);
  if (references.some((one) => one.start < caret && caret < one.end)) return null;
  const from = Math.max(0, ...references.filter((one) => one.end <= caret).map((one) => one.end));
  const before = shown.slice(from, caret);

  const person = /@([a-zA-Z0-9_]{2,30})$/.exec(before);
  if (person) return { kind: "person", start: from + person.index, query: person[1] };

  const step = /(?<![A-Za-z0-9_])(?:Step(?: ([\d.]*))?|step (\d[\d.]*))$/.exec(before);
  if (step) return { kind: "step", start: from + step.index, query: step[1] ?? step[2] ?? "" };

  const line = before.slice(before.lastIndexOf("\n") + 1);
  if (!/\S$/.test(line)) return null;
  const words = [...line.matchAll(/\S+/g)].slice(-TITLE_WORDS);
  const lineStart = caret - line.length;
  const phrases = words.flatMap((word, index) => {
    const text = line.slice(word.index);
    // One word starts a title only when it is written like a name, so ordinary words do not open the list.
    const named = index < words.length - 1 || /^[A-Z0-9]/.test(text);
    return text.length >= TITLE_MIN && named && !/@|^\/|:\/\//.test(text) ? [{ start: lineStart + word.index, text }] : [];
  });
  return phrases.length > 0 ? { kind: "title", phrases } : null;
}

/** The longest phrase that starts `title`, or null. */
export function phraseFor(phrases: readonly { start: number; text: string }[], title: string): { start: number; text: string } | null {
  const lower = title.trim().toLowerCase();
  return phrases.find((phrase) => lower.startsWith(phrase.text.toLowerCase())) ?? null;
}

/* ── pasted links ── */

/**
 * The cards a text's pasted links become, at most three and each address once, and the text without the ones that end their line. A
 * link in the middle of a sentence stays in it, or the sentence would not read.
 */
export function unfold(text: string): { text: string; cards: string[] } {
  const segments = segmentsOf(text);
  const cards: string[] = [];
  for (const one of segments) {
    if (one.kind !== "link" || cards.includes(one.to) || cards.length >= UNFOLD_MAX) continue;
    if (pastedAddress(one.to)?.card) cards.push(one.to);
  }
  if (cards.length === 0) return { text, cards };
  const out = segments.map((one, index) => {
    if (one.kind === "text") return one.text;
    if (one.kind === "reference") return writeReference(one);
    const next = segments[index + 1];
    const endsLine = !next || (next.kind === "text" && /^[ \t]*(\n|$)/.test(next.text));
    return cards.includes(one.to) && endsLine ? "" : one.text;
  });
  return { text: out.join("").replace(/[ \t]+$/gm, "").replace(/\n{3,}/g, "\n\n").trim(), cards };
}
