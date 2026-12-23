/* CN-08 H27: a topic is a fact Builds already filters by (a harness, a model, a tool, a result kind, any classification value), or a pair
   of them: "Claude Code", "Claude Code with Vercel". Its page is /topics/<slug>. Pure.

   Nothing is stored: a slug is made from the registries' names, so a topic is there the day its fact is. A pair has one order, the
   order below, so `vercel-with-claude-code` is the page `claude-code-with-vercel` and one follow. */

import { cleanFacetKeys, type GalleryParams } from "@/lib/build/galleryParams";
import { FACETS, slugOf, stackFor, TAXONOMY, valueOf } from "@/lib/classify/taxonomy";
import { modelById, MODEL_VERSIONS, normaliseModel } from "@/lib/models/registry";
import { toolFor, TOOLS } from "@/lib/tools/registry";

/** A topic page needs this many posted builds (README Decision 7). */
export const TOPIC_MIN_BUILDS = 5;

export const TOPICS_PATH = "/topics";
export const topicPath = (slug: string): string => `${TOPICS_PATH}/${slug}`;

/** `stack:<id>`, `tool:<id>` (a tool the stack list does not hold), `model:<id>` or `<facet>:<id>`: what the list is asked for (`factClause`). */
export type FactKey = string;

export interface TopicFact {
  key: FactKey;
  slug: string;
  name: string;
}

export interface Topic {
  slug: string;
  name: string;
  facts: readonly TopicFact[];
}

const WITH = "-with-";

/** The registry's key for a tool: its stack value when the list has one, which `made_with` is read beside. */
function toolKey(tool: { id: string; name: string }): FactKey {
  const value = stackFor(tool.name);
  return value && toolFor(value.label)?.id === tool.id ? `stack:${value.id}` : `tool:${tool.id}`;
}

let facts: ReadonlyMap<string, TopicFact & { at: number }> | null = null;

/** Every fact by its slug: tools, models, then each classification list. Two facts of one name: the later is named after its list. */
function factsBySlug(): ReadonlyMap<string, TopicFact & { at: number }> {
  if (facts) return facts;
  const out = new Map<string, TopicFact & { at: number }>();
  const keys = new Set<FactKey>();
  const add = (key: FactKey, name: string, list: string) => {
    if (keys.has(key)) return;
    const plain = slugOf(name);
    const slug = out.has(plain) ? `${list}-${plain}` : plain;
    if (!slug || out.has(slug)) return;
    keys.add(key);
    out.set(slug, { key, slug, name, at: out.size });
  };
  for (const tool of TOOLS) add(toolKey(tool), tool.name, "tool");
  for (const model of MODEL_VERSIONS) add(`model:${model.id}`, model.name, "model");
  for (const facet of ["stack", "built", ...FACETS.filter((entry) => entry !== "stack" && entry !== "built")] as typeof FACETS) {
    // A heading of the stack list ("Model families") is a shelf, not a tool.
    for (const value of TAXONOMY[facet]) if (!value.legacy && !(facet === "stack" && value.depth === 0)) add(`${facet}:${value.id}`, value.label, facet);
  }
  return (facts = out);
}

const topicFrom = (list: readonly (TopicFact & { at: number })[]): Topic => {
  const ordered = [...list].sort((a, b) => a.at - b.at).map(({ key, slug, name }) => ({ key, slug, name }));
  return { slug: ordered.map((fact) => fact.slug).join(WITH), name: ordered.map((fact) => fact.name).join(" with "), facts: ordered };
};

/** The topic at an address, or null. `slug` on the answer is the one address it has. */
export function topicOf(slug: string): Topic | null {
  const all = factsBySlug();
  const one = all.get(slug);
  if (one) return topicFrom([one]);
  for (let at = slug.indexOf(WITH); at > 0; at = slug.indexOf(WITH, at + 1)) {
    const first = all.get(slug.slice(0, at));
    const second = all.get(slug.slice(at + WITH.length));
    if (first && second && first.key !== second.key) return topicFrom([first, second]);
  }
  return null;
}

/** Builds with the topic's facts as filters: where a topic with too few builds leads. */
export function topicFilters(topic: Topic): Partial<GalleryParams> {
  const params: Partial<GalleryParams> & { facets: string[] } = { facets: [] };
  for (const { key } of topic.facts) {
    const id = key.slice(key.indexOf(":") + 1);
    if (key.startsWith("model:") && !params.model) params.model = id;
    else if (key.startsWith("tool:") && !params.tool) params.tool = id;
    else params.facets.push(key);
  }
  /* Two values of one list are ORed as filters. A pair of tools is one as Harness and one as a value, so both hold. */
  const stack = params.facets.filter((key) => key.startsWith("stack:"));
  const harness = stack.length > 1 && !params.tool ? toolFor(valueOf("stack", stack[0].slice("stack:".length))?.label) : null;
  if (harness) return { ...params, tool: harness.id, facets: cleanFacetKeys(params.facets.filter((key) => key !== stack[0])) };
  return { ...params, facets: cleanFacetKeys(params.facets) };
}

/** What a build carries that a topic is told by. */
export interface TopicEvidence {
  made_with?: readonly string[] | null;
  models_used?: readonly string[] | null;
  facets?: readonly string[] | null;
}

/** Whether a build is in a topic, by the rule the list applies (`factClause`): each of its facts. */
export function inTopic(build: TopicEvidence, topic: Topic): boolean {
  return topic.facts.every(({ key }) => {
    const id = key.slice(key.indexOf(":") + 1);
    if (key.startsWith("model:")) return (build.models_used ?? []).some((used) => normaliseModel(used)?.id === modelById(id)?.id);
    const tool = key.startsWith("tool:") ? id : key.startsWith("stack:") ? toolFor(valueOf("stack", id)?.label)?.id : undefined;
    return (build.facets ?? []).includes(key) || (tool !== undefined && (build.made_with ?? []).some((name) => toolFor(name)?.id === tool));
  });
}
