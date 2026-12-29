/* RE-13: a build being made from the page itself, read from the build the page already holds. Pure.

   Which steps a build, a part, a session or a step is, and each step with its pieces. The database takes the same copy when it is
   kept in an account (start_making in 20270120120000_re12_makings.sql); both are held to supabase/tests/re12-steps.json. */
import { besidePairs } from "@/lib/build/buildLinks";
import { groupKey, makersOf, numberedSteps, sessionKeyOf } from "@/lib/build/graph";
import { sessionsMetaOf, storedWorkstreamsOf } from "@/lib/build/making";
import { flatNodes } from "@/lib/build/staleWrites";
import { variablesOf } from "@/lib/build/tileExtras";
import type { BuildNode, NodeTree } from "@/lib/build/types";
import { workstreamKeyOf } from "@/lib/build/workstreams";
import { CHECK_STEP, type CopiedPiece, type MakingFrame, type MakingWhat, type StepPiece } from "../../../supabase/functions/_shared/making/types.ts";
import { nameLine, stepVariables, typeWords } from "../../../supabase/functions/_shared/making/text.ts";

export { groupKey };

type Payload = Record<string, unknown>;
const isRecord = (value: unknown): value is Payload => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const payloadOf = (node: Pick<BuildNode, "payload">): Payload => (isRecord(node.payload) ? node.payload : {});
const said = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value.trim() : null);

/** One step of what is being made. */
export interface PageStep {
  /** Its place in what is being made, from 1. */
  at: number;
  /** Its number on the page. */
  number: number;
  stepId: string;
  type: string;
  title: string;
  session: string | null;
  step: CopiedPiece & { pieces: StepPiece[] };
}

export interface PageMaking {
  what: MakingWhat;
  key: string | null;
  name: string | null;
  steps: PageStep[];
  frame: MakingFrame;
}

/** A piece as anyone reading the build sees it: a dataset whose rows weren't posted has none here. */
function copyOf(node: BuildNode): CopiedPiece {
  const { sample: _rows, ...kept } = payloadOf(node);
  return {
    id: node.id,
    type: node.type,
    ...(node.title ? { title: node.title } : null),
    ...(node.note ? { note: node.note } : null),
    ...(node.parent_id ? { parent: node.parent_id } : null),
    ...(node.is_gap ? { gap: true as const } : null),
    payload: node.type === "dataset" && payloadOf(node).sample_public === false ? kept : payloadOf(node),
  };
}

const titleOf = (node: BuildNode): string => {
  const p = payloadOf(node);
  return nameLine(said(node.title) ?? said(p.title) ?? said(p.tested) ?? said(p.filename)) || typeWords(node.type);
};

const usesOf = (node: BuildNode): { kind: string | null; id: string }[] => {
  const uses = payloadOf(node).uses;
  return (Array.isArray(uses) ? uses : []).flatMap((one) => (isRecord(one) && typeof one.node_id === "string" ? [{ kind: said(one.kind), id: one.node_id }] : []));
};

/** Each piece to the step it is made with: itself, what it sits inside, or what made it. A piece of no step isn't here. */
export function stepsHolding(tree: readonly NodeTree[]): ReadonlyMap<string, string> {
  const steps = new Set(numberedSteps(tree).map((node) => node.id));
  const byId = new Map(flatNodes(tree).map((node) => [node.id, node]));
  const makers = makersOf(tree);
  const out = new Map<string, string>();
  for (const id of byId.keys()) {
    let at: string | null = id;
    for (let hops = 0; at && hops < 12; hops += 1) {
      if (steps.has(at)) {
        out.set(id, at);
        break;
      }
      at = byId.get(at)?.parent_id ?? makers.get(at) ?? null;
    }
  }
  return out;
}

/** What is made of it, or null when there is nothing there to make. */
export function pageMaking(tree: readonly NodeTree[], making: unknown, what: MakingWhat = "build", key: string | null = null): PageMaking | null {
  const all = numberedSteps(tree);
  const nodes = flatNodes(tree);
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const makers = makersOf(tree);
  const meta = sessionsMetaOf(making);
  const parts = storedWorkstreamsOf(making);
  const rawMeta = isRecord(making) && isRecord(making.sessions_meta) ? making.sessions_meta : {};
  const sessionTitle = (session: string): string | null => (isRecord(rawMeta[session]) ? said((rawMeta[session] as Payload).title) : null);

  let chosen = all;
  let name: string | null = null;
  let own = key;
  if (what === "step") {
    own = key ? (stepsHolding(tree).get(key) ?? null) : null;
    chosen = all.filter((node) => node.id === own);
    name = chosen[0] ? titleOf(chosen[0] as unknown as BuildNode) : null;
  } else if (what === "session") {
    chosen = all.filter((node) => sessionKeyOf(node) === key);
    name = key ? sessionTitle(key) : null;
  } else if (what === "part") {
    name = parts.find((part) => part.key === key)?.name ?? null;
    chosen = parts.some((part) => part.key === key) ? all.filter((node) => {
      const session = sessionKeyOf(node);
      return session !== null && workstreamKeyOf(meta[session], parts) === key;
    }) : [];
  }
  if (chosen.length === 0) return null;

  const numberOf = new Map(all.map((node, index) => [node.id, index + 1]));
  const making_ = new Set(chosen.map((node) => node.id));
  const order = new Map(nodes.map((node, index) => [node.id, index]));
  const childrenOf = new Map<string, string[]>();
  const madeBy = new Map<string, string[]>();
  for (const node of nodes) {
    if (node.parent_id) childrenOf.set(node.parent_id, [...(childrenOf.get(node.parent_id) ?? []), node.id]);
    const maker = makers.get(node.id);
    if (maker) madeBy.set(maker, [...(madeBy.get(maker) ?? []), node.id]);
  }
  const results = nodes.filter((node) => node.type === "result");
  const inside = (id: string): string[] => (childrenOf.get(id) ?? []).flatMap((child) => [child, ...inside(child)]);

  const steps = chosen.map((top, index): PageStep => {
    const node = byId.get(top.id) as BuildNode;
    const within = inside(node.id);
    const made = (madeBy.get(node.id) ?? []).filter((id) => !within.includes(id));
    const mine = new Set([node.id, ...within, ...made]);
    const used = [...new Set([node, ...within.map((id) => byId.get(id) as BuildNode)].flatMap(usesOf).map((use) => use.id))].filter((id) => byId.has(id) && !mine.has(id));
    const came = results.filter((one) => !within.includes(one.id) && usesOf(one).some((use) => use.kind === "output" && (use.id === node.id || makers.get(use.id) === node.id))).map((one) => one.id);
    const inOrder = (ids: string[]) => ids.sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0));
    const piece = (id: string, is: StepPiece["is"]): StepPiece => {
      const found = byId.get(id) as BuildNode;
      const holder = numberOf.has(id) ? id : makers.get(id);
      const from = is === "used" && holder ? numberOf.get(holder) : undefined;
      if (from && holder && making_.has(holder)) return { id, type: found.type, title: titleOf(found), is, from };
      return { ...copyOf(found), is, ...(from ? { from } : null) };
    };
    return {
      at: index + 1,
      number: numberOf.get(node.id) as number,
      stepId: node.id,
      type: node.type,
      title: titleOf(node),
      session: sessionKeyOf(node),
      step: { ...copyOf(node), pieces: [...inOrder(within).map((id) => piece(id, "inside")), ...inOrder(used).map((id) => piece(id, "used")), ...inOrder(made).map((id) => piece(id, "made")), ...inOrder(came).map((id) => piece(id, "result"))] },
    };
  });

  const inThese = new Set(steps.map((step) => step.session));
  const setup = nodes.filter((node) => !node.parent_id && isRecord(payloadOf(node).setup) && (what === "build" || inThese.has(said((payloadOf(node).setup as Payload).session)))).map(copyOf);
  return {
    what,
    key: what === "build" ? null : own,
    name,
    steps,
    frame: {
      sessions: Object.fromEntries(Object.keys(rawMeta).filter((session) => isRecord(rawMeta[session])).map((session) => [session, {
        ...(sessionTitle(session) ? { title: sessionTitle(session) as string } : null),
        ...(meta[session]?.tool ? { tool: meta[session].tool as string } : null),
        ...(meta[session]?.model ? { model: meta[session].model } : null),
      }])),
      beside: Object.fromEntries([...besidePairs(making)].map(([session, others]) => [session, [...others]])),
      setup,
    },
  };
}

export interface Asked {
  name: string;
  /** What the builder says goes there. */
  description: string;
  /** How many steps use it. */
  steps: number;
}

/** Every variable the steps ask for, once each, in order. */
export function asksOf(steps: readonly { step: CopiedPiece & { pieces?: StepPiece[] } }[]): Asked[] {
  const out = new Map<string, Asked>();
  for (const { step } of steps) {
    const described = new Map([step, ...(step.pieces ?? [])].flatMap((piece) => variablesOf(piece.payload?.variables).map((one) => [one.name, one.description ?? ""] as const)));
    for (const name of stepVariables(step)) {
      const known = out.get(name);
      out.set(name, { name, description: known?.description || described.get(name) || "", steps: (known?.steps ?? 0) + 1 });
    }
  }
  return [...out.values()];
}

/** "the band rules table, from step 2": what a piece leans on from a step that isn't made with it. Null when it stands alone. */
export function leansOn(page: PageMaking, say: (name: string, step: number) => string): string | null {
  const names = new Map<string, string>();
  for (const { step } of page.steps) for (const piece of step.pieces) if (piece.is === "used" && piece.from && piece.payload) names.set(piece.id, say(nameLine(piece.title) || nameLine(said(piece.payload.title) ?? said(piece.payload.filename)) || typeWords(piece.type), piece.from));
  return names.size > 0 ? [...names.values()].join("; ") : null;
}

export const isCheck = (step: { type: string }): boolean => step.type === CHECK_STEP;

/** The first step not done after this one, else the first not done at all, else none: the database's own rule (making_next). */
export function nextUndone(steps: readonly { at: number; done: boolean }[], after: number): number | null {
  return (steps.find((step) => step.at > after && !step.done) ?? steps.find((step) => !step.done))?.at ?? null;
}
