/* CL-03 Part 4: the searches the register's `bridges.csv` names, and how each resolves. Nothing draws these yet; CL-08 does.

   Each row of the CSV is one bridge, read from `data/register.generated.ts` (`BRIDGE_ROWS`). Its `destination` is words,
   so this file binds each query to register ids: what it finds, sets, offers or asks. Four kinds:
   - exact: the query finds the value it names;
   - related: the query finds the values listed, under a heading "Related", and sets nothing;
   - composite: the query sets two filters at once;
   - disambiguation: the query shows a short choice before filtering, and each choice sets one value.

   `forbids` is the row's `warning` written as values: the bridge never sets any of them, nor offers one as a choice. A
   candidate the warning allows only when the steps show it (RAG for "chat with PDF") may be shown under "Related", where
   it is never set. `bridges.test.ts` checks every row. */

import { BRIDGE_ROWS, type BridgeRow } from "./data/register.generated";

export type BridgeKind = "exact" | "related" | "composite" | "disambiguation";

/** A value in a list: one of today's facets or a list the register adds. */
export interface BridgeValue {
  list: string;
  id: string;
}

export interface BridgeChoice {
  label: string;
  sets: BridgeValue;
}

export interface Bridge extends BridgeRow {
  kind: BridgeKind;
  /** exact and composite: the filters the query sets. */
  sets: readonly BridgeValue[];
  /** Shown under "Related": offered, never set. */
  related: readonly BridgeValue[];
  /** disambiguation: the choice shown before filtering. */
  choices: readonly BridgeChoice[];
  /** The warning, as the values the bridge must never set or offer as a choice. */
  forbids: readonly BridgeValue[];
}

/** The CSV's relationship words, read as one of the four kinds. */
export const KIND_OF_RELATIONSHIP: Readonly<Record<string, BridgeKind>> = {
  "exact terminology": "exact",
  "close mapping": "exact",
  "related entry point": "related",
  "composite query": "composite",
  "entity + role query": "composite",
  disambiguation: "disambiguation",
  "scope disambiguation": "disambiguation",
};

const v = (key: string): BridgeValue => {
  const colon = key.indexOf(":");
  return { list: key.slice(0, colon), id: key.slice(colon + 1) };
};
const vs = (...keys: string[]) => keys.map(v);
const choice = (label: string, key: string): BridgeChoice => ({ label, sets: v(key) });

type Resolution = Pick<Bridge, "sets" | "related" | "choices" | "forbids">;
const resolve = (over: Partial<Resolution>): Resolution => ({ sets: [], related: [], choices: [], forbids: [], ...over });

/** One resolution per query, in the CSV's order. */
const RESOLUTIONS: Readonly<Record<string, Resolution>> = {
  "vibe coding": resolve({ related: vs("method:ai-coding-agent", "method:app-builder"), forbids: vs("code-changes:no-code-changes-needed") }),
  // The role is only ever set with the tool, as a filter: no Supabase build is tagged with it. The subject is offered, never set.
  "Supabase auth": resolve({ sets: vs("stack:data-storage.supabase", "tool-role:authentication"), related: vs("field:security.identity-and-access") }),
  "chat with PDF": resolve({ sets: vs("ai-function:question-answering", "input:document"), related: vs("technique:retrieval-rag"), forbids: vs("technique:retrieval-rag") }),
  "AI wrapper": resolve({ related: vs("ai-when-used:ai-needed-when-used"), forbids: vs("built:ai-feature-in-a-product", "built:web-app", "built:chatbot-or-assistant") }),
  "train my own AI": resolve({
    choices: [choice("Train a model from scratch", "technique:pre-training"), choice("Fine-tune a model", "technique:fine-tuning"), choice("Configure an assistant", "built:configured-assistant")],
  }),
  PEFT: resolve({ sets: vs("technique:parameter-efficient-fine-tuning"), forbids: vs("technique:lora-training", "technique:qlora-training") }),
  SFT: resolve({ sets: vs("technique:supervised-fine-tuning"), forbids: vs("technique:full-parameter-fine-tuning", "technique:lora-training") }),
  DPO: resolve({ sets: vs("technique:direct-preference-optimisation"), forbids: vs("technique:lora-training", "technique:reinforcement-learning", "technique:ppo-training") }),
  QLoRA: resolve({ sets: vs("technique:qlora-training"), forbids: vs("technique:quantised-inference", "technique:lora-application", "built:quantised-model") }),
  LoRA: resolve({ choices: [choice("Training an adapter", "technique:lora-training"), choice("Applying an adapter", "technique:lora-application"), choice("The adapter file", "built:model-adapter")] }),
  "KV cache": resolve({ sets: vs("technique:kv-caching"), forbids: vs("technique:saved-responses-or-computations", "technique:prompt-context-caching") }),
  "local AI": resolve({ related: vs("where-it-ran:on-your-device"), forbids: vs("model-access:weights-downloadable", "ai-when-used:no-ai-needed-when-used") }),
  "open source model": resolve({ choices: [choice("Downloadable weights", "model-access:weights-downloadable"), choice("Licence", "reuse-terms:reuse-terms-stated")] }),
  "agent team": resolve({ choices: [choice("Agents that made it", "technique:multi-agent-orchestration"), choice("A multi-agent system it delivers", "built:multi-agent-system")] }),
  "Chrome automation": resolve({ related: vs("technique:browser-use"), forbids: vs("built:browser-extension") }),
  MCP: resolve({ sets: vs("technique:mcp"), forbids: vs("built:mcp-server", "built:autonomous-agent", "technique:tool-use", "technique:retrieval-rag") }),
  RAG: resolve({ sets: vs("technique:retrieval-rag"), forbids: vs("technique:embeddings", "technique:search-using-vectors") }),
  "fixing a loop": resolve({ choices: [choice("Debugging", "task:find-and-fix-software-faults"), choice("Critique and revision", "technique:review-and-revise")], forbids: vs("technique:agent-loop") }),
  MVP: resolve({ sets: vs("stage:prototype"), forbids: vs("stage:trial-use", "stage:regular-use-reported", "deployment:publicly-accessible") }),
  "paper reproduction": resolve({ related: vs("based-on:a-paper-s-method", "based-on:a-paper-s-experiment"), forbids: vs("built:notebook", "built:dataset", "built:fine-tuned-model") }),
};

export const BRIDGES: readonly Bridge[] = BRIDGE_ROWS.map((row) => {
  const kind = KIND_OF_RELATIONSHIP[row.relationship];
  const resolution = RESOLUTIONS[row.query];
  if (!kind || !resolution) throw new Error(`bridges.csv: no resolution for "${row.query}" (${row.relationship})`);
  return { ...row, kind, ...resolution };
});

const fold = (text: string) => text.trim().toLowerCase().replace(/\s+/g, " ").replace(/-/g, " ");

/** The bridge a whole query names, ignoring case, spaces and hyphens ("open-source model" finds "open source model"), or null. */
export function bridgeFor(query: string): Bridge | null {
  const key = fold(query);
  return key ? (BRIDGES.find((bridge) => fold(bridge.query) === key) ?? null) : null;
}
