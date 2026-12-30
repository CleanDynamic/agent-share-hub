/* RE-13: the Copy text of one they are making: their own copy of each step, from the step they are on. */
import { stepVariables } from "../../../supabase/functions/_shared/making/text.ts";

import { readEveryCopy, readMaking } from "./makings";
import { wholeText, type TextPart } from "./wholeText";

export async function makingText(id: string): Promise<TextPart[]> {
  const state = await readMaking(id);
  const copies = await readEveryCopy(state);
  const setup = state.frame.setup ?? [];
  return wholeText({
    title: state.title,
    outcome: state.frame.outcome ?? null,
    builder: state.builder,
    slug: state.slug,
    size: state.what,
    name: state.what === "build" ? null : state.what_name,
    variables: state.variables,
    asks: [...new Set([...copies.map((copy) => copy.step), ...setup].flatMap(stepVariables))],
    outline: state.steps.flatMap((step) => (step.title ? [{ at: step.at, title: step.title, session: step.session }] : [])),
    sessionName: (key) => state.frame.sessions?.[key]?.title ?? null,
    steps: copies.filter((copy) => copy.at >= state.on_step),
    setup,
    from: state.on_step,
  });
}
