/* AG-06 Part 2: the harness's own tools a step used, in its edit window, under its route. The ones an import recorded and the ones
   the builder picks from the harness's list, each a tag by its native name. A tool that starts an agent is not in the list: an agent
   is added as a subagent. Nothing is drawn for a harness whose list isn't known, unless the step already names tools. */

import { useState } from "react";

import { routeOf, type RouteBuild } from "@/lib/build/route";
import type { Step } from "@/lib/build/graph";
import { TOOLS_USED_COPY, TOOLS_USED_MAX, type ToolUse } from "@/lib/build/toolsUsed";
import { BUILT_IN_TOOLS } from "@/lib/tools/builtInTools";
import { DM_MONO } from "@/lib/theme/type";

import { Block, BlockHead, Hint, RemovableTag, TagList } from "./modalRecipes";
import { PickMenu } from "./PickMenu";

export function ToolsUsedField({ step, build, phone, onChange }: { step: Step; build: RouteBuild; phone: boolean; onChange: (uses: ToolUse[] | null) => void }) {
  const [uses, setUses] = useState<readonly ToolUse[]>(step.toolsUsed ?? []);
  const harness = routeOf(step, build).filter((stop) => stop.role === "harness").pop()?.toolId;
  const own = (harness && BUILT_IN_TOOLS[harness]) || [];
  if (own.length === 0 && uses.length === 0) return null;
  const write = (next: ToolUse[]) => {
    setUses(next);
    onChange(next.length > 0 ? next : null);
  };
  const left = own.filter((tool) => tool.category !== "Delegate" && !uses.some((use) => use.name === tool.name));
  return (
    <Block label={TOOLS_USED_COPY.label} testId="tools-used-field">
      <BlockHead label={TOOLS_USED_COPY.label} />
      {uses.length > 0 ? (
        <TagList label={TOOLS_USED_COPY.label}>
          {uses.map((use) => (
            <RemovableTag key={use.name} removeLabel={TOOLS_USED_COPY.remove(use.name)} phone={phone} onRemove={() => write(uses.filter((other) => other !== use))}>
              <span style={{ fontFamily: DM_MONO }}>{use.name}</span>
            </RemovableTag>
          ))}
        </TagList>
      ) : null}
      {left.length > 0 && uses.length < TOOLS_USED_MAX ? (
        <>
          <PickMenu<string> label={TOOLS_USED_COPY.add} placeholder={TOOLS_USED_COPY.add} value={null} phone={phone} options={left.map((tool) => ({ value: tool.name, label: `${tool.name} · ${tool.category}` }))} onChange={(name) => write([...uses, { name }])} />
          <Hint>{TOOLS_USED_COPY.agents}</Hint>
        </>
      ) : null}
    </Block>
  );
}

export default ToolsUsedField;
