/* LC-03 Part 2: a later prompt's or response's words, with every whole file name of an output drawn as a chip in that output's
   colour (R4). The chip is `EdgeTabs`' tag at its own size (R5). Whole names, longest first, never inside code; a step with no
   file is not matched in prose. The runs come from `proseRuns`, which is pure. */

import { Fragment } from "react";

import { useResolvedTheme } from "@/contexts/ThemeContext";
import { proseRuns } from "@/lib/build/stepEdges";
import { OutputChip } from "@/pages/site/build/EdgeTabs";
import { fileInk } from "@/pages/site/compose/canvasRecipes";

export interface MentionableOutput {
  id: string;
  name: string;
  order: number;
}

export function OutputProse({ text, outputs }: { text: string; outputs: readonly MentionableOutput[] }) {
  const theme = useResolvedTheme();
  const runs = proseRuns(text, outputs);
  return (
    <>
      {runs.map((run, i) =>
        run.output ? <OutputChip key={i} id={run.output.id} name={run.text} ink={fileInk(run.output.order, theme)} /> : <Fragment key={i}>{run.text}</Fragment>,
      )}
    </>
  );
}
