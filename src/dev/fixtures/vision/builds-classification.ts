/* SV-13: the Builds Classification board's sample data, as `BuildsClassificationView` takes it.

   CL-09: the six builds and the eight labels of `design/reference/classification/03-proposed-cards.jpg`. DEV ONLY (the dev
   page `vision-builds-classification` and the view's tests). Every name, number and sentence is sample content.

   EACH BUILD IS MADE INTO A REAL `Classification` and drawn by `cardOf`, the live page's own path. A label the lists know
   becomes its id (so it links); one they do not becomes the builder's own words (so it is text, drawn the same). */

import { emptyClassification } from "@/lib/classify/facets";
import type { ActionFact } from "@/lib/classify/actionFacts";
import { valueByLabel, type List } from "@/lib/classify/taxonomy";
import type { Classification, CostEstimate, Entry } from "@/lib/classify/types";
import type { BuildsTableBuild } from "@/lib/build/gallery";
import { visionBuildsTableProps } from "@/dev/fixtures/vision/builds-table";
import type { BuildsClassificationViewProps } from "@/pages/site/builds/BuildsClassificationView";
import { DEFAULT_LABELS, cardOf } from "@/pages/site/builds/classificationModel";

const noop = () => undefined;

/** [label, values, how: "s" the builder said, "m" the builder marked, "t" from steps, "c" corrected, steps]. */
type Row = readonly [label: string, values: readonly string[], how: "s" | "m" | "t" | "c", steps?: number];
type Estimate = CostEstimate["amount"];
type Sample = readonly [title: string, maker: string, shape: string, rows: readonly Row[], acts: readonly ActionFact["group"][], cost?: Estimate];

const SAMPLES: readonly Sample[] = [
  ["Call notes that write themselves", "maya", "workflow", [
    ["Subject", ["Sales"], "s"], ["Task", ["Summarise calls"], "s"], ["Result", ["Automation workflow"], "m", 1], ["Made with", ["Fixed output format"], "t", 4],
    ["Tools", ["Claude", "Notion", "Zoom"], "t", 6], ["Information", ["Personal information"], "s"], ["Paid service", ["Usage charges apply"], "c"], ["Actions", ["Approval before each action"], "t", 2],
  ], [], { min: 2, max: 10 }],
  ["Account research brief", "mira", "agent", [
    ["Subject", ["Sales"], "s"], ["Task", ["Research accounts"], "s"], ["Result", ["Document or report"], "m", 1], ["Made with", ["Coordinating agents", "Browser interaction", "Tool calling"], "t", 7],
    ["Tools", ["Claude", "GPT-5", "Exa"], "t", 5], ["Information", ["No personal information reported"], "s"], ["Paid service", ["Usage charges apply"], "s"], ["Actions", [], "t", 3],
  ], ["reads-the-web"], { min: 10, max: 50 }],
  ["Inbox triage in one prompt", "kit", "prompt", [
    ["Subject", ["Sales"], "s"], ["Task", ["Sort email"], "s"], ["Result", ["Assistant configuration"], "m", 1], ["Made with", ["System instructions"], "t", 1],
    ["Tools", ["Claude", "Gmail"], "t", 2], ["Information", ["Confidential business information"], "s"], ["Paid service", ["No paid service required"], "s"], ["Actions", ["Approval before each action"], "t", 1],
  ], []],
  ["Quote to invoice", "suntzu", "app", [
    ["Subject", ["Sales", "Finance"], "s"], ["Task", ["Create invoices"], "s"], ["Result", ["Web app"], "t", 2], ["Made with", ["Code execution"], "t", 3],
    ["Tools", ["Claude Code", "Supabase", "Stripe"], "t", 9], ["Information", ["Financial information"], "s"], ["Paid service", ["Paid subscription required"], "s"], ["Actions", ["You direct each step"], "t", 4],
  ], []],
  ["Cold email personaliser", "jay", "agent", [
    ["Subject", ["Sales"], "s"], ["Task", ["Write outreach"], "s"], ["Result", ["AI agent"], "m", 1], ["Made with", ["Retrieval (RAG)", "Tool calling"], "t", 5],
    ["Tools", ["Claude", "Linear"], "t", 3], ["Information", ["Personal information"], "s"], ["Actions", [], "t", 2],
  ], ["sends-messages"]],
  ["Weekly pipeline digest", "dax", "workflow", [
    ["Subject", ["Sales"], "s"], ["Task", ["Report on pipeline"], "s"], ["Result", ["Automation workflow"], "t", 3], ["Made with", ["Linked prompts", "Fixed output format"], "t", 4],
    ["Tools", ["Claude", "Zapier", "HubSpot"], "t", 5], ["Information", ["Confidential business information"], "s"], ["Paid service", ["Usage charges apply"], "s"],
  ], []],
];

const LIST_OF = { Subject: "field", Task: "task", Result: "built", "Made with": "technique", Actions: "autonomy", Tools: "stack", Information: "information", "Paid service": "payment" } as const;

const entry = (list: List, label: string): Entry => {
  const known = valueByLabel(list, label);
  return known ? { id: known.id } : { custom: label };
};
const idOf = (list: List, label: string): string => valueByLabel(list, label)?.id ?? `custom:${label}`;

function classificationOf([, , , rows, acts, cost]: Sample): Classification {
  const c = emptyClassification();
  for (const [name, values, how, steps = 0] of rows) {
    const list = LIST_OF[name as keyof typeof LIST_OF];
    const from = Array.from({ length: steps }, (_, n) => `t${n + 1}`);
    if (how === "s") {
      if (list === "field" || list === "task" || list === "information" || list === "payment") c.declared[list] = values.map((label) => entry(list, label));
    } else if (how === "c") {
      c.derived[list] = { values: [idOf(list, "No paid service required")], from: [] };
      c.disputes[list] = { values: values.map((label) => idOf(list, label)), reason: "Corrected by the maker", at: "2026-10-01T00:00:00Z" };
    } else {
      c.derived[list] = { values: values.map((label) => idOf(list, label)), from, ...(how === "m" ? { marked: true as const } : null) };
      if (list === "autonomy") Object.assign(c.derived.autonomy!, { actions: acts.map((group) => ({ group, approval: "without" as const, from })), ...(acts.includes("reads-the-web") ? { sends_nothing: true as const } : null) });
    }
  }
  if (cost) c.declared.cost_estimates = [{ stage: "run", amount: cost, currency: "GBP", unit: "per_month", quantity: null, workload: "", required: true, checked: "2026-11-12", source: "builder", excludes: "" }];
  return c;
}

function buildOf(sample: Sample, index: number): { build: BuildsTableBuild } {
  const [title, maker, shape] = sample;
  return {
    build: {
      id: `class-${index + 1}`,
      slug: `class-${index + 1}`,
      title,
      shape,
      madeWith: [],
      publishedAt: "2025-01-01T09:00:00Z",
      rebuildCount: 0,
      maker: { handle: maker, name: null },
      open: { count: 0 },
      classifiedAs: classificationOf(sample),
    },
  };
}

export function visionBuildsClassificationProps(over: Partial<BuildsClassificationViewProps> = {}): BuildsClassificationViewProps {
  return {
    view: "classification",
    hrefFor: () => "#",
    buildsLabel: "18 builds",
    activeCount: 6,
    chips: visionBuildsTableProps().table?.chips ?? [],
    onRemoveChip: noop,
    onClearAll: noop,
    filters: undefined,
    labels: DEFAULT_LABELS,
    onLabels: noop,
    cards: SAMPLES.map(buildOf).map(({ build }) => cardOf(build, DEFAULT_LABELS, () => "#")),
    ...over,
  };
}

export const visionClassificationPanel = () => visionBuildsTableProps().filters;
