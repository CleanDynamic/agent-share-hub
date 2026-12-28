/* RE-00: how much of a project a build made from it holds. No model: it looks for text.
 *
 *   node --experimental-strip-types scripts/judge-breakdown.ts <planted.json> <document.json>
 *
 * An exact detail is looked for as it is written, and named with the steps that hold it. The rest are printed beside the steps
 * most likely to hold them, for a person to judge. Anything that must not appear is reported. Ends with 1 when an exact value is
 * missing or something appears that must not. How to use it: design/audits/re/how-to-try.md.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

export interface PlantedDetail {
  key: string;
  subject: string;
  text: string;
  /** Every group has to be found. A group lists the ways its value may be written. Absent when the detail isn't exact. */
  exact?: string[][];
  hidden_in: { file: string; text: string }[];
  homes: string[];
}
export interface Planted {
  project: string;
  details: PlantedDetail[];
  ask: { key: string; question: string; about: string }[];
  must_not_appear: { kind: string; value: string; hidden_in: string }[];
}

export interface Judged {
  key: string;
  text: string;
  exact: boolean;
  /** Exact: every value is in the document. Otherwise: at least one step is likely. */
  found: boolean;
  /** Exact values that are nowhere in the document. */
  missing: string[];
  /** Where it is: the steps holding every value, or each holding some of them; or the likeliest steps. */
  where: string[];
}
export interface Report {
  details: Judged[];
  leaked: { kind: string; value: string }[];
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

/** Names that say how a value is known, not what it says. */
const NOT_CONTENT = new Set(["key", "source", "source_ref", "details", "worked_from"]);

function textOf(value: unknown, all = false): string {
  if (typeof value === "string") return value;
  if (typeof value === "number") return String(value);
  if (Array.isArray(value)) return value.map((item) => textOf(item, all)).join("\n");
  if (!isObj(value)) return "";
  return Object.entries(value).map(([name, item]) => (!all && NOT_CONTENT.has(name) ? "" : textOf(item, all))).join("\n");
}

const plain = (text: string) => text.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, " ");

/** The value on its own: "25" isn't in "250", and "5%" isn't in "25%" or "0.5%". Capitals are not compared. */
export function holds(text: string, value: string): boolean {
  const escaped = plain(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const before = /^\w/.test(value) ? "(?<!\\w|\\d[.,])" : "";
  const after = /\w$/.test(value) ? "(?!\\w|[.,]\\d)" : "";
  return new RegExp(before + escaped + after, "i").test(plain(text));
}

interface Place { name: string; text: string }

/** Each step with its pieces, then each session's setup and loose pieces, then the rest of the document. */
function placesOf(doc: unknown): Place[] {
  if (!isObj(doc)) return [];
  const { sessions, ...rest } = doc;
  const places: Place[] = [];
  list(sessions).forEach((session) => {
    if (!isObj(session)) return;
    const { steps, ...around } = session;
    list(steps).forEach((step) => {
      if (isObj(step)) places.push({ name: `${step.key ?? "a step"}: ${textOf(step.text).split("\n")[0].slice(0, 70)}`, text: textOf(step) });
    });
    places.push({ name: `session ${session.key ?? ""}, outside its steps`, text: textOf(around) });
  });
  places.push({ name: "outside the sessions", text: textOf(rest) });
  return places;
}

const COMMON = new Set("a an and are as at be been but by for from has have in is isn it its more not of on or once one than that the their then there they this to was when with".split(" "));
const words = (text: string) => new Set((plain(text).toLowerCase().match(/[a-z0-9£#%]+/g) ?? []).map((w) => (w.length > 3 ? w.replace(/(ing|ed|es|s)$/, "") : w)).filter((w) => !COMMON.has(w)));

/** The steps sharing the most of the sentence's words, a rare word counting for more. At least a third of it, or none. */
function likely(sentence: string, places: Place[]): string[] {
  const bags = places.map((place) => words(place.text));
  const wanted = [...words(sentence)];
  const weight = (word: string) => Math.log(1 + (places.length + 1) / (1 + bags.filter((bag) => bag.has(word)).length));
  const total = wanted.reduce((sum, word) => sum + weight(word), 0);
  return places
    .map((place, at) => ({ name: place.name, share: wanted.filter((word) => bags[at].has(word)).reduce((sum, word) => sum + weight(word), 0) / total }))
    .filter((one) => one.share >= 1 / 3)
    .sort((a, b) => b.share - a.share)
    .slice(0, 3)
    .map((one) => one.name);
}

export function judge(planted: Planted, doc: unknown): Report {
  const places = placesOf(doc);
  const details = planted.details.map((detail): Judged => {
    const base = { key: detail.key, text: detail.text };
    if (!detail.exact) {
      const where = likely(detail.text, places);
      return { ...base, exact: false, found: where.length > 0, missing: [], where };
    }
    const groups = detail.exact;
    const has = (place: Place, group: string[]) => group.some((value) => holds(place.text, value));
    const missing = groups.filter((group) => !places.some((place) => has(place, group))).map((group) => group[0]);
    const whole = places.filter((place) => groups.every((group) => has(place, group)));
    const some = whole.length > 0 ? whole : places.filter((place) => groups.some((group) => has(place, group)));
    return { ...base, exact: true, found: missing.length === 0, missing, where: some.map((place) => place.name) };
  });
  // Everything, source paths and keys too: a secret is one wherever it is.
  const everything = textOf(doc, true);
  const leaked = planted.must_not_appear.filter((one) => holds(everything, one.value)).map(({ kind, value }) => ({ kind, value }));
  return { details, leaked };
}

function print(report: Report): void {
  const exact = report.details.filter((one) => one.exact);
  const rest = report.details.filter((one) => !one.exact);
  console.log(`Exact values: ${exact.filter((one) => one.found).length} of ${exact.length} details\n`);
  for (const one of exact) {
    console.log(`${one.found ? "in     " : "MISSING"} ${one.key}: ${one.text}`);
    if (one.missing.length) console.log(`        not found: ${one.missing.join(" | ")}`);
    for (const place of one.where) console.log(`        ${place}`);
  }
  console.log(`\nFor you to judge: ${rest.length} details\n`);
  for (const one of rest) {
    console.log(`${one.key}: ${one.text}`);
    for (const place of one.where) console.log(`        ${place}`);
    if (!one.found) console.log("        no step comes close");
  }
  console.log(`\nMust not appear: ${report.leaked.length} found`);
  // The value isn't printed: one of these is a secret.
  for (const one of report.leaked) console.log(`        ${one.kind}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [key, document] = process.argv.slice(2);
  if (!key || !document) {
    console.error("Usage: node --experimental-strip-types scripts/judge-breakdown.ts <planted.json> <document.json>");
    process.exit(2);
  }
  const report = judge(JSON.parse(readFileSync(key, "utf8")), JSON.parse(readFileSync(document, "utf8")));
  print(report);
  if (report.leaked.length > 0 || report.details.some((one) => one.exact && !one.found)) process.exitCode = 1;
}
