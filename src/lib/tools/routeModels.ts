/* RT-07: the models a step's route offers, one group per link, as the model picker lists them.

   A harness gives "<harness> runs"; a tool that offers models (job 2) or routes to other companies' (job 6) gives "Through
   <tool>". A link that offers none gives no group. In a group the models that still work come first, in the order the registry
   lists them for that tool, then the retired ones. A harness the registry can't check (typed, custom, or the maker's own code)
   leaves every text model on offer, by lab, as before.

   "Built on" asks what a model was made from, not what a step ran on, so it offers every kind of model (`modelsByKind`).

   A model can be in two groups: both links offer it. Pure: no React. */

import { MODEL_VERSIONS, isOfferedText, isSuggestedModel, modelById, type Modality, type ModelVersion } from "@/lib/models/registry";

import { toolFor, type Tool } from "./registry";

/** What the picker needs of a link of the route (`RouteStop` has it all). */
export interface ModelLink {
  role: "harness" | "tool" | "host";
  name: string;
  /** The listed tool's id; null for a custom entry. */
  toolId?: string | null;
}

export interface OfferedModel {
  /** What is saved: the model's name, or a tool's tier. */
  value: string;
  /** Null for a tier. */
  version: ModelVersion | null;
}

export interface OfferedGroup {
  kind: "runs" | "through" | "lab" | "modality";
  /** The harness, the tool, the lab or the kind of model. */
  name: string;
  models: OfferedModel[];
}

export type RouteModels =
  | { state: "pick-tool" }
  | { state: "options"; groups: OfferedGroup[] }
  | { state: "hidden"; note: string }
  | { state: "none" };

const offered = (version: ModelVersion): OfferedModel => ({ value: version.name, version });

/** Working models first, then retired ones, each in the order given. */
const retiredLast = (versions: readonly ModelVersion[]): ModelVersion[] => [...versions.filter(isSuggestedModel), ...versions.filter((version) => !isSuggestedModel(version))];

/** Every text model a maker can have used: the ones on offer, then the retired ones. */
const everyText = (): ModelVersion[] => MODEL_VERSIONS.filter((version) => isOfferedText(version) || (version.modality === "text" && version.status === "retired"));

/** One tool's models; empty when it hides its model or has none. */
function modelsOf(tool: Tool): OfferedModel[] {
  const { models } = tool;
  if (models.mode === "tiers") return models.tiers.map((tier) => ({ value: tier, version: null }));
  if (models.mode !== "fixed" && models.mode !== "any") return [];
  const listed = (models.mode === "fixed" ? models.ids : models.suggested).flatMap((id) => modelById(id) ?? []);
  const rest = models.mode === "any" ? everyText().filter((version) => !listed.includes(version)) : [];
  return retiredLast([...listed, ...rest]).map(offered);
}

/** Every text model by lab, for a step whose harness the registry can't check. */
function byLab(): OfferedGroup[] {
  const groups: OfferedGroup[] = [];
  for (const version of everyText()) {
    const group = groups.find((candidate) => candidate.name === version.lab);
    if (group) group.models.push(offered(version));
    else groups.push({ kind: "lab", name: version.lab, models: [offered(version)] });
  }
  return groups.map((group) => ({ ...group, models: retiredLast(group.models.flatMap((model) => model.version ?? [])).map(offered) }));
}

/** The kinds of model, in the order they are offered. */
const MODALITIES: readonly Modality[] = ["text", "image", "video", "audio", "music", "decision"];

/** The kinds a tool runs: its own models' kinds, most of them first; else the one kind it is for; else none. */
function kindsRun(tool: Tool | null): Modality[] {
  if (!tool) return [];
  if (tool.models.mode === "fixed" && tool.models.ids.length > 0) {
    const kinds = tool.models.ids.flatMap((id) => modelById(id)?.modality ?? []);
    const count = (kind: Modality) => kinds.filter((one) => one === kind).length;
    return MODALITIES.filter((kind) => count(kind) > 0).sort((a, b) => count(b) - count(a));
  }
  const only = tool.mostlyRuns ?? MODALITIES.find((kind) => kind === tool.kind);
  return only ? [only] : [];
}

/** Every model, by kind: the kinds the tool it ran in runs first. */
export function modelsByKind(ranIn: string | null): OfferedGroup[] {
  return [...new Set([...kindsRun(ranIn ? toolFor(ranIn) : null), ...MODALITIES])].map((kind) => ({
    kind: "modality",
    name: kind,
    models: retiredLast(kind === "text" ? everyText() : MODEL_VERSIONS.filter((version) => version.modality === kind)).map(offered),
  }));
}

const toolOf = (link: ModelLink): Tool | null => toolFor(link.toolId ?? link.name);

const routesModels = (tool: Tool): boolean => tool.jobs.some(({ job }) => job === 2 || job === 6);

/** What the picker offers for a route. No links: ask for a tool, or (`anyWithoutTool`) every text model by lab. */
export function modelsOnRoute(links: readonly ModelLink[], anyWithoutTool = false): RouteModels {
  if (links.length === 0 && !anyWithoutTool) return { state: "pick-tool" };
  const groups: OfferedGroup[] = [];
  const add = (group: OfferedGroup) => {
    if (group.models.length > 0 && !groups.some((held) => held.kind === group.kind && held.name === group.name)) groups.push(group);
  };
  for (const link of links) {
    const tool = toolOf(link);
    if (!tool || link.role === "host") continue;
    if (link.role === "harness") add({ kind: "runs", name: tool.name, models: modelsOf(tool) });
    else if (routesModels(tool)) add({ kind: "through", name: tool.name, models: modelsOf(tool) });
  }
  const known = links.flatMap((link) => (link.role === "harness" ? (toolOf(link) ?? []) : []));
  if (known.length === 0) return { state: "options", groups: [...groups, ...byLab()] };
  if (groups.length > 0) return { state: "options", groups };
  for (const { models } of known) if (models.mode === "hidden") return { state: "hidden", note: models.note };
  return { state: "none" };
}

/** A picker's links: the route's, with the harness the window holds now where the route does not name it. */
export function linksFor(tool: string | null, route: readonly ModelLink[] | undefined): ModelLink[] {
  const own: ModelLink[] = tool?.trim() ? [{ role: "harness", name: tool.trim() }] : [];
  if (!route || route.length === 0) return own;
  const harnesses = route.filter((link) => link.role === "harness");
  const same = (link: ModelLink) => own.length > 0 && (toolOf(link)?.id ?? link.name.toLowerCase()) === (toolOf(own[0])?.id ?? own[0].name.toLowerCase());
  return own.length === 0 || harnesses.some(same) ? [...route] : [...own, ...route.filter((link) => link.role !== "harness")];
}
