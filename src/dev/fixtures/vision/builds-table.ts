/* SV-11: the Builds Table board's sample data, as `BuildsView` takes it.

   Copied from the `<script type="text/x-dc">` block of `design/reference/vision/source/Builds.dc.html`. DEV ONLY (the
   dev page `vision-builds-table` and the views' tests). Every name, number and sentence is sample content. The board's
   letter tiles are the real marks of the tools they stand for. */

import type { BuildsViewProps } from "@/pages/site/builds/BuildsView";
import type { FilterSection } from "@/pages/site/builds/BuildsFiltersView";
import { panelSections } from "@/pages/site/builds/buildsModel";
import { DEFAULT_COLUMNS, type BuildsTableViewProps, type TableRowView } from "@/pages/site/builds/BuildsTableView";

import { visionBuildsCounts } from "./builds-counts";

const noop = () => undefined;

const CHOSEN = ["field:marketing-and-sales", "stack:ai-applications.claude-code", "action:sends-nothing"];

const spread = (values: readonly number[]) => new Map(values.map((builds, value) => [value * 2, builds]));

export const visionBuildsSections: FilterSection[] = panelSections({
  facets: CHOSEN,
  shapes: [],
  open: false,
  counts: visionBuildsCounts,
  patterns: null,
  ranges: { rebuilds: { min: 3 }, likes: { min: 5 }, steps: { min: 5, max: 30 } },
  spread: {
    rebuilds: spread([22, 18, 14, 12, 10, 9, 8, 7, 6, 5, 5, 4, 4, 3, 3, 2, 2, 2, 1, 1]),
    likes: spread([18, 16, 14, 12, 11, 9, 8, 7, 6, 5, 4, 4, 3, 3, 2, 2, 1, 1, 1, 1]),
    steps: spread([3, 6, 9, 12, 14, 13, 12, 10, 9, 8, 7, 6, 5, 4, 3, 3, 2, 2, 1, 1]),
    sessions: spread([4, 30, 26, 22, 14, 10, 7, 4, 2, 1]),
  },
});

const TOOL = { C: "claude-code", G: "gemini", S: "replit", L: "lovable", N: "n8n", Z: "zapier" } as const;
const NAME: Record<string, string> = { "claude-code": "Claude Code", gemini: "Gemini", replit: "Replit", lovable: "Lovable", n8n: "n8n", zapier: "Zapier" };

type Sample = readonly [string, string, string, string, string, number, number, number, boolean, string, readonly number[], number, string, string];

const DATA: readonly Sample[] = [
  ["Inbox triage in one prompt", "kit", "Assistant configuration", "Sales", "CG", 6, 1, 31, true, "2d ago on Opus 5.5", [2, 3, 3, 4, 5, 4, 6, 7, 6, 8, 9, 8], 4, "1 step", "No paid service required"],
  ["Lead scoring from CRM notes", "luke", "Script or tool", "Sales", "CS", 9, 2, 12, true, "1w ago on Opus 5.5", [1, 1, 2, 2, 2, 3, 3, 2, 3, 3, 4, 4], 1, "", "Usage charges apply"],
  ["Proposal writer with pricing", "mira", "Document or report", "Sales", "C", 11, 2, 9, true, "3d ago on GPT-5", [0, 1, 1, 1, 2, 2, 2, 1, 3, 2, 2, 3], 3, "1 session", "Paid subscription required"],
  ["Weekly pipeline digest", "dax", "Automation workflow", "Sales", "CZ", 17, 4, 8, true, "5d ago on Opus 5.5", [1, 0, 1, 2, 1, 2, 2, 2, 1, 2, 3, 2], 0, "", "Usage charges apply"],
  ["Cold email personaliser", "jay", "AI agent", "Sales", "CL", 22, 5, 7, false, "5mo ago on Opus 5.5", [3, 3, 2, 2, 1, 1, 1, 0, 0, 0, 1, 1], 2, "1 step · £40", "Usage charges apply"],
  ["Call notes that write themselves", "maya", "Automation workflow", "Sales", "CN", 14, 3, 6, true, "4d ago on Opus 5.5", [0, 0, 1, 1, 2, 1, 2, 3, 2, 3, 4, 3], 2, "", "Usage charges apply"],
  ["Meeting to Linear tickets", "kit", "MCP server", "Sales", "CL", 8, 2, 6, true, "1d ago on Opus 5.5", [0, 0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 4], 1, "", "No paid service required"],
  ["Objection handling coach", "ava", "Chatbot or assistant", "Sales", "C", 5, 1, 5, true, "2w ago on Opus 5.5", [1, 1, 1, 1, 1, 2, 1, 1, 1, 1, 1, 1], 0, "", "No paid service required"],
  ["Account research brief", "mira", "Document or report", "Sales", "CG", 26, 6, 4, true, "6d ago on GPT-5", [0, 0, 0, 0, 1, 1, 1, 1, 2, 1, 2, 2], 1, "1 part", "Usage charges apply"],
  ["Renewal risk alerts", "noah", "Automation workflow", "Sales", "CS", 12, 3, 4, false, "4mo ago on Opus 5.5", [2, 2, 1, 1, 1, 0, 0, 0, 0, 0, 0, 1], 0, "Model test", "Usage charges apply"],
  ["Quote to invoice", "suntzu", "Web app", "Sales", "CS", 19, 4, 3, true, "3w ago on Opus 5.5", [0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1], 0, "1 session", "Paid subscription required"],
  ["Discovery call scorer", "luke", "Evaluation suite", "Sales", "C", 7, 2, 3, true, "1w ago on Opus 5.5", [0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 2], 0, "", "No paid service required"],
];

export const visionBuildsRows: TableRowView[] = DATA.map((d, index) => ({
  id: `vb${index + 1}`,
  href: "#",
  title: d[0],
  maker: d[1],
  built: d[2],
  field: d[3],
  tools: d[4].split("").map((letter) => ({ id: TOOL[letter as keyof typeof TOOL], name: NAME[TOOL[letter as keyof typeof TOOL]] })),
  steps: d[5],
  sessions: d[6],
  reproductions: d[7],
  lit: d[8],
  confirmed: d[9],
  runs: d[10],
  rebuilds: d[11],
  open: d[12],
  cost: d[13],
  /* BF-10: values for the four new columns, so the dev page can draw all 28. */
  extra: {
    works: index % 3 === 0 ? "Opus 5.5, GPT-5 + 1" : index % 3 === 1 ? "Opus 5.5" : "",
    likes: String(d[7] * 2),
    patterns: index % 2 === 0 ? "Uses a router" : "",
    published: `${index + 2}w ago`,
  },
  likes: d[7] * 2,
}));

export function visionBuildsTableProps(): BuildsViewProps {
  return {
    figure: "Builds",
    parts: [{ text: "120 builds" }],
    view: "table",
    hrefFor: () => "#",
    filters: {
      activeCount: 6,
      total: 120,
      counts: visionBuildsCounts,
      chosen: CHOSEN,
      savedSets: {
        rows: [
          { id: "s1", name: "Sales on Claude Code", count: 34, href: "#" },
          { id: "s2", name: "Works on Opus 5.5, no code", count: 18, href: "#" },
        ],
        onSaveCurrent: noop,
        canSave: true,
      },
      sections: visionBuildsSections,
      onToggleOption: noop,
      onToggleKeys: noop,
      onToolsAll: noop,
      onRole: noop,
      dirty: true,
      matchCount: 18,
      onApply: noop,
      onCancel: noop,
      onClear: noop,
      onOpen: noop,
      onRange: noop,
      addColumns: true,
      onAddColumns: noop,
    },
    table: {
      lenses: [{ value: "all", label: "All" }, { value: "rebuilt", label: "Rebuilt", count: 34 }, { value: "unsolved", label: "Still open", count: 9 }],
      lens: "all",
      onLens: noop,
      columnsLabel: "8 of 24",
      chips: [["Subject", "Marketing and sales"], ["Tools", "Claude Code"], ["Actions without approval", "Sends nothing"], ["Rebuilds", "3 or more"], ["Likes", "5 or more"], ["Steps", "5 to 30"]].map(([name, value]) => ({ key: name, name, value })),
      onRemoveChip: noop,
      onClearAll: noop,
      columns: DEFAULT_COLUMNS,
      rows: visionBuildsRows,
      sortColumn: { id: "steps", ascending: false },
      sortable: new Set(["steps", "sessions", "rebuilds"]),
      onSortColumn: noop,
      /* BF-11: the drawn columns the sample's chips filter on. */
      filtered: new Set(["field", "steps"]),
      footer: { count: "18 builds", byColumn: { field: "Sales", steps: "Median 11" }, onCalculate: noop },
    },
  };
}

/** BF-06: the Table drawn on its own, with the Filters button the page's view gives it. */
export function visionBuildsTableViewProps(): BuildsTableViewProps {
  const { table, filters } = visionBuildsTableProps();
  return { ...table!, activeCount: filters.activeCount, onOpenFilters: noop };
}
