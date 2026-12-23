/* CL-09: the six sample classifications the vision board had before the register's words, in the old lists. They stand for the
   builds stored before then: `frozenIds.test.ts` checks that their facet keys never change. TESTS ONLY. */

import { emptyClassification } from "@/lib/classify/facets";
import { valueByLabel, type Facet } from "@/lib/classify/taxonomy";
import type { Classification, Entry } from "@/lib/classify/types";

/** [facet label, values, how: "s" stated, "t" from tiles, "c" corrected, tiles]. */
type Row = readonly [facet: string, values: readonly string[], how: "s" | "t" | "c", tiles?: number];
type Sample = readonly [title: string, maker: string, shape: string, rows: readonly Row[]];

const SAMPLES: readonly Sample[] = [
  ["Call notes that write themselves", "maya", "workflow", [
    ["Field", ["Sales"], "s"], ["Task", ["Summarise calls"], "s"], ["What was built", ["Automation workflow"], "t", 3], ["Techniques", ["Single agent", "Structured output"], "t", 4],
    ["Autonomy", ["AI acts with approval gates"], "t", 2], ["Tools and stack", ["Claude", "Notion", "Zoom"], "t", 6], ["Data handled", ["Personal data"], "s"], ["Cost to run", ["Extra usage under £10 a month"], "c"],
  ]],
  ["Account research brief", "mira", "agent", [
    ["Field", ["Sales"], "s"], ["Task", ["Research accounts"], "s"], ["What was built", ["Multi-agent system"], "t", 4], ["Techniques", ["Multi-agent orchestration", "Browser use", "Tool use"], "t", 7],
    ["Autonomy", ["Fully autonomous"], "t", 3], ["Tools and stack", ["Claude", "GPT-5", "Exa"], "t", 5], ["Data handled", ["Public data only"], "s"], ["Cost to run", ["Extra usage £10 to £50 a month"], "t", 3],
  ]],
  ["Inbox triage in one prompt", "kit", "prompt", [
    ["Field", ["Sales"], "s"], ["Task", ["Sort email"], "s"], ["What was built", ["Configured assistant"], "t", 1], ["Techniques", ["System prompt", "Classification"], "t", 1],
    ["Autonomy", ["AI suggests and you approve"], "t", 1], ["Tools and stack", ["Claude", "Gmail"], "t", 2], ["Data handled", ["Confidential business data"], "s"], ["Cost to run", ["Free plans are enough"], "t", 1],
  ]],
  ["Quote to invoice", "suntzu", "app", [
    ["Field", ["Sales", "Finance"], "s"], ["Task", ["Create invoices"], "s"], ["What was built", ["Web app"], "t", 2], ["Techniques", ["Code execution"], "t", 3],
    ["Autonomy", ["You do each step"], "t", 4], ["Tools and stack", ["Claude Code", "Supabase", "Stripe"], "t", 9], ["Data handled", ["Financial data"], "s"], ["Cost to run", ["Needs a paid plan"], "t", 1],
  ]],
  ["Cold email personaliser", "jay", "agent", [
    ["Field", ["Sales"], "s"], ["Task", ["Write outreach"], "s"], ["What was built", ["Autonomous agent"], "t", 2], ["Techniques", ["Retrieval (RAG)", "Tool use"], "t", 5],
    ["Autonomy", ["Fully autonomous"], "c"], ["Tools and stack", ["Claude", "Linear"], "t", 3], ["Data handled", ["Personal data"], "s"], ["Cost to run", ["Extra usage £10 to £50 a month"], "t", 2],
  ]],
  ["Weekly pipeline digest", "dax", "workflow", [
    ["Field", ["Sales"], "s"], ["Task", ["Report on pipeline"], "s"], ["What was built", ["Automation workflow"], "t", 3], ["Techniques", ["Prompt chain", "Structured output"], "t", 4],
    ["Autonomy", ["Fully autonomous"], "t", 1], ["Tools and stack", ["Claude", "Zapier", "HubSpot"], "t", 5], ["Data handled", ["Confidential business data"], "s"], ["Cost to run", ["Extra usage under £10 a month"], "t", 2],
  ]],
];

const FACET_OF: Record<string, Facet> = {
  Field: "field", Task: "task", "What was built": "built", Techniques: "technique", Autonomy: "autonomy", "Tools and stack": "stack", "Data handled": "data", "Cost to run": "cost",
};

const entry = (facet: Facet, label: string): Entry => {
  const known = valueByLabel(facet, label);
  return known ? { id: known.id } : { custom: label };
};
const idOf = (facet: Facet, label: string): string => valueByLabel(facet, label)?.id ?? `custom:${label}`;

function classificationOf(rows: readonly Row[]): Classification {
  const c = emptyClassification();
  for (const [name, values, how, tiles = 0] of rows) {
    const facet = FACET_OF[name];
    if (how === "s") {
      if (facet === "field" || facet === "task" || facet === "data") c.declared[facet] = values.map((label) => entry(facet, label));
    } else if (how === "c") {
      c.disputes[facet] = { values: values.map((label) => idOf(facet, label)), reason: "Corrected by the maker", at: "2026-10-01T00:00:00Z" };
    } else {
      c.derived[facet] = { values: values.map((label) => idOf(facet, label)), from: Array.from({ length: tiles }, (_, n) => `t${n + 1}`) };
    }
  }
  return c;
}

/** Each with the name of its build in the snapshot. */
export const oldClassifications = (): [string, Classification][] => SAMPLES.map(([, , , rows], index) => [`class-${index + 1}`, classificationOf(rows)]);
