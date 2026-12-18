/* LG-04 — the rows of /dev/logos: the tool list, the model makers and Tools and stack, grouped as the code groups them. */

import { STACK_VALUES } from "@/lib/classify/taxonomy";
import { MODEL_MARKS } from "@/lib/models/marks";
import { LABS } from "@/lib/models/registry";
import { APP_GROUP_LABEL, RUNTIME_GROUPS, TOOL_GROUPS, toolsInGroup, type LogoKey, type ToolGroupKey } from "@/lib/tools/registry";

export interface BoardRow {
  /** Unique within its list. */
  id: string;
  name: string;
  logo: LogoKey | null;
}

export interface BoardGroup {
  label: string | null;
  rows: BoardRow[];
}

export interface BoardList {
  key: "tools" | "makers" | "stack";
  title: string;
  /** "tool" -> "8 tools with no logo". */
  noun: [one: string, many: string];
  groups: BoardGroup[];
}

/** The three lists, grouped as the code groups them. */
export function boardLists(): BoardList[] {
  /* The apps and services (`group: "services"`) have no entry in TOOL_GROUPS; the pickers call them APP_GROUP_LABEL. */
  const groups: readonly { key: ToolGroupKey; label: string }[] = [...TOOL_GROUPS, { key: "services", label: APP_GROUP_LABEL }, ...RUNTIME_GROUPS];
  const tools: BoardGroup[] = groups.map(({ key, label }) => ({
    label,
    rows: toolsInGroup(key).map((tool) => ({ id: tool.id, name: tool.name, logo: tool.logo })),
  }));

  const makers: BoardGroup[] = [{ label: null, rows: LABS.map((lab) => ({ id: lab, name: lab, logo: MODEL_MARKS[lab] })) }];

  const stack: BoardGroup[] = STACK_VALUES.filter((value) => !value.selectable && value.parent === null).map((heading) => ({
    label: heading.label,
    rows: STACK_VALUES.filter((value) => value.selectable && value.parent === heading.id).map((value) => ({
      id: value.id,
      name: value.label,
      logo: value.logo ?? null,
    })),
  }));

  return [
    { key: "tools", title: "Tool list", noun: ["tool", "tools"], groups: tools },
    { key: "makers", title: "Model makers", noun: ["model maker", "model makers"], groups: makers },
    { key: "stack", title: "Tools and stack", noun: ["stack value", "stack values"], groups: stack },
  ];
}

export const missingHeading = (count: number, [one, many]: BoardList["noun"]) =>
  `${count} ${count === 1 ? one : many} with no logo`;
