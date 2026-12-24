/* LP-12: a step with more than ten tasks in a group names them once, "Show the 120 tasks", where the step viewer would draw a chip for each one. */

import { useMemo } from "react";

import { manyTasks, taskCount, type TasksGroup } from "@/lib/build/groupTasks";
import { LINK_GROUP_COPY, tasksTo } from "@/lib/build/linkGroups";
import { TextLink } from "@/pages/site/compose/modalRecipes";

import { useLinksHeld } from "./DefinedLinks";

const NONE: { groups: readonly TasksGroup[]; ids: ReadonlySet<string> } = { groups: [], ids: new Set() };

/** The groups inside a step with more than ten tasks, and the pieces they hold. */
export function useManyTasks(stepId: string): typeof NONE {
  const { groups } = useLinksHeld();
  return useMemo(() => {
    const held = groups?.inStep.get(stepId)?.filter(manyTasks) ?? [];
    return held.length === 0 ? NONE : { groups: held, ids: new Set(held.flatMap((group) => (group.kind === "started" ? group.conversations : group.tasks).map((step) => step.id))) };
  }, [groups, stepId]);
}

export function ShowMany({ group, phone, onOpen }: { group: TasksGroup; phone: boolean; onOpen: (to: string) => void }) {
  return <span data-testid="show-many" style={{ alignSelf: "flex-start", marginLeft: -4 }}><TextLink phone={phone} onClick={() => onOpen(tasksTo(group.id))}>{LINK_GROUP_COPY.showTasks(taskCount(group))}</TextLink></span>;
}
