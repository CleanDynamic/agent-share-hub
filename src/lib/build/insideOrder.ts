/* The order of the pieces inside a step, which is the order they are numbered in. PURE, and the one place that says it: `buildSteps`
   (the tiles nested in a step) and `stepGroupsOf` (every piece) both read it, so a piece never gets two numbers.

   What was sent with the step comes first: its nested tiles, then a prompt's attachments. Then what came back. A step's subagents are part
   of what came back: when every one of them and every output says its place (`payload.order`), they stand together in that order. When any
   of them has none, nothing is guessed: the subagents stay after the other tiles, before the attachments, and the outputs come last. */

interface Placed {
  parent_id: string | null;
  position: number | null;
  payload?: unknown;
}

/** A piece's place among what its step came back with, as its source recorded it or its builder set it. */
export function orderOf(node: { payload?: unknown } | undefined): number | null {
  const payload = node?.payload;
  const order = payload && typeof payload === "object" && !Array.isArray(payload) ? (payload as Record<string, unknown>).order : null;
  return typeof order === "number" && Number.isFinite(order) ? order : null;
}

const allSay = (nodes: readonly ({ payload?: unknown } | undefined)[]): boolean => nodes.every((node) => orderOf(node) !== null);

/** TR-02: outputs in the order their source recorded, when all of them say one; else in stored order. */
function inRecordedOrder<T>(list: readonly T[], nodeOf: (one: T) => Placed | undefined): T[] {
  const recorded = allSay(list.map(nodeOf));
  const position = (one: T) => nodeOf(one)?.position ?? Number.MAX_SAFE_INTEGER;
  // A nested piece's position counts inside its step, so without a recorded order it follows the pieces stored beside the steps.
  const nested = (one: T) => Number(Boolean(nodeOf(one)?.parent_id));
  return [...list].sort((a, b) => (recorded ? (orderOf(nodeOf(a)) as number) - (orderOf(nodeOf(b)) as number) : nested(a) - nested(b)) || position(a) - position(b));
}

/** Whether a step's subagents are numbered among its outputs: it has some, and every one of both says its place. */
export const comesBackTogether = (subagents: readonly ({ payload?: unknown } | undefined)[], made: readonly ({ payload?: unknown } | undefined)[]): boolean => subagents.length > 0 && allSay(subagents) && allSay(made);

export interface InsideParts<T> {
  /** The tiles nested in the step, its subagents apart. */
  tiles: readonly T[];
  subagents: readonly T[];
  attached: readonly T[];
  /** What it brought back: files, code, commands and text. */
  made: readonly T[];
}

/** Every piece inside a step, in the order they are numbered. */
export function insideOrder<T>({ tiles, subagents, attached, made }: InsideParts<T>, nodeOf: (one: T) => Placed | undefined): T[] {
  const outputs = inRecordedOrder(made, nodeOf);
  if (!comesBackTogether(subagents.map(nodeOf), made.map(nodeOf))) return [...tiles, ...subagents, ...attached, ...outputs];
  const back = [...subagents, ...outputs].sort((a, b) => (orderOf(nodeOf(a)) as number) - (orderOf(nodeOf(b)) as number));
  return [...tiles, ...attached, ...back];
}
