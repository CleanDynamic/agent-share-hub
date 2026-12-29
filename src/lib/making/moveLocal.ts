/* RE-13: signing in moves what was made in this browser into builds you're making. One at a time, and one is taken out of the browser
   only once all of it is in the account, so a call that fails loses nothing and is made again the next time a page asks. */
import { localMakings, removeLocal, type LocalMaking } from "./local";
import { listMakings, readMaking, recordStep, setMaking, startMaking } from "./makings";

async function moveOne(local: LocalMaking): Promise<void> {
  const row = await startMaking(local.buildId, local.what, local.key);
  const now = await readMaking(row.id);
  // What the account already says stands: only what it doesn't know is added.
  const variables = Object.fromEntries(Object.entries(local.variables).filter(([name]) => !now.variables[name]));
  if (Object.keys(variables).length > 0) await setMaking(row.id, { variables });
  let on = now.on_step;
  for (const step of now.steps) {
    const said = local.steps[step.step_id];
    if (step.step_id === local.onStep && !row.reused) on = step.at;
    if (!said || step.done || (!said.done && !said.outcome && !said.changes?.length)) continue;
    await recordStep(row.id, step.at, { ...(said.outcome ? { outcome: said.outcome, got: said.got, goOn: said.wentOn } : { done: said.done }), changes: said.changes });
  }
  // Recording a step moves where they are, so that is said last.
  if (local.state === "making") await setMaking(row.id, { onStep: on });
}

let moving: Promise<number> | null = null;

/** How many were moved. None while the account can't keep them yet (its migration isn't applied). */
export function moveLocalMakings(): Promise<number> {
  moving ??= (async () => {
    const all = [...localMakings()];
    if (all.length === 0 || (await listMakings()) === null) return 0;
    let moved = 0;
    // Oldest first, so the last worked on is still the last.
    for (const local of all.reverse()) {
      try {
        await moveOne(local);
        removeLocal(local);
        moved += 1;
      } catch {
        // Kept in this browser. The next page asks again.
      }
    }
    return moved;
  })().finally(() => {
    moving = null;
  });
  return moving;
}
