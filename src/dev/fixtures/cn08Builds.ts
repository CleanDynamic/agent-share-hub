/* CN-08: the sample data of the Builds dev page's three states: arriving from a harness, a topic's page, and a search. DEV ONLY. */

import type { StepHit } from "@/lib/build/stepSearch";
import type { FoundGroup } from "@/lib/search/headerResults";
import type { BuildsViewProps } from "@/pages/site/builds/BuildsView";

import { visionBuildsTableProps } from "./vision/builds-table";

export const CN08_QUERY = "routing-plan.md";

const step = (n: number, title: string, build: string): StepHit => ({ id: `s${n}-${build}`, title, line: `Step ${n} · ${build}`, href: "#" });

export const CN08_STEPS: StepHit[] = [
  step(1, "Plan the ticket router", "Ticket router"),
  step(2, "Label 240 past tickets", "Ticket router"),
  step(3, "Write the router", "Ticket router"),
  step(4, "Check it against the labels", "Ticket router"),
  step(5, "Write the team guide", "Ticket router"),
  step(1, "Draft the menu page", "Crumb Bakery"),
  step(2, "Add the order form", "Crumb Bakery"),
];

export const CN08_FOUND: FoundGroup[] = [
  { heading: "Steps", rows: [CN08_STEPS[0], CN08_STEPS[4]].map((row) => ({ label: row.title, line: row.line, href: `#${row.id}` })) },
  { heading: "Posts", rows: [{ label: "Where should routing-plan.md live?", line: "@kit", href: "#post" }] },
];

export const cn08TopicTabs = [{ value: "all", label: "All" }, { value: "steps", label: "Steps", count: 31 }, { value: "posts", label: "Posts", count: 4 }];

/** Builds with one filter, a harness, as its link opens it. */
export function cn08ArriveProps({ chips = [{ key: "tool", name: "Harness", value: "Claude Code" }] }: { chips?: NonNullable<BuildsViewProps["table"]>["chips"] } = {}): BuildsViewProps {
  const base = visionBuildsTableProps();
  return {
    ...base,
    parts: [{ text: "214 of 600 builds" }],
    filters: { ...base.filters, activeCount: chips.length },
    table: { ...base.table!, chips, filtered: new Set(), footer: { ...base.table!.footer!, count: "214 builds" } },
  };
}
