/* WD-00 — the step window build (`src/dev/fixtures/wd.ts`) on the sandbox dev page, for the WD series to check its windows against.

   /dev/kit/pages/sandbox?build=wd draws the build's List as the composer draws it. `&window=<state>` opens one window on its own,
   as it opens in the build; `WD_WINDOW_STATES` lists them:

   - `<kind>-reader`: the window a reader opens on the build page (`FullPromptWindow` for a prompt, `PartWindow` for every other
     piece and the session), with the build page's step list.
   - `<kind>-builder`: the window the composer opens on the saved piece (`FullPromptWindow` in maker mode for a prompt,
     `TileEditDialog` over `resolveView` for every other piece, as SandboxPage resolves it).
   - `prompt-reader-long`, `prompt-builder-long`: Step 1 holding its 149 words (`WD_PROMPT_LONG`).
   - `dataset-new`: the dataset's adding window, empty.
   - `dataset-old-reader`: tickets.csv as a build saved before WD-06 stored it: description, role, format, count, columns, a sample
     and a licence, none of the newer keys (WD-08 Part 3).

   `file-builder` is not a state, because main has no such window (`design/audits/wd/wd-00-before.md`, Part 0 step 3):
   `TileEditDialog` has no file case; a file is edited in Details. `result-reader` is the result's window, given the build's
   results as the build page gives them (WD-00 follow-up). Nothing is written anywhere. */

import { AddCodeDialog } from "@/pages/site/compose/AddCodeDialog";
import { AddCodeWhereDialog } from "@/pages/site/compose/AddCodeWhereDialog";
import { CODE_PLACES_COPY, codeChoices } from "@/lib/build/codePlaces";
import { useMemo, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";

import { FullPromptWindow } from "@/components/build/FullPromptWindow";
import { PartRegistryProvider, type PartRegistry } from "@/components/build/partNav";
import { PartWindow } from "@/components/build/PartWindow";
import { useIsPhone } from "@/components/shell/useMinWidth";
import { WD_CODE_IDS, WD_IDS, WD_NAMES, wdBuild, wdCodeTree, wdTree } from "@/dev/fixtures/wd";
import { groupKey } from "@/lib/build/graph";
import type { NodeTree } from "@/lib/build/types";
import { readerResults } from "@/lib/build/readerSteps";
import { groupOutputs, stepGroupsOf } from "@/lib/build/stepGroups";
import { refTo } from "@/lib/build/thread";
import { AddDatasetDialog } from "@/pages/site/compose/AddDatasetDialog";
import type { DetailsHandlers } from "@/pages/site/compose/DetailsPanel";
import { resolveView } from "@/pages/site/compose/detailsView";
import { sourceSessions } from "@/pages/site/compose/sourcesModel";
import { TileEditDialog } from "@/pages/site/compose/TileEditDialog";

import { ComposerList } from "./ConnectedGrouped";
import type { DesignPageProps } from "./KitPages";

const none = () => undefined;
const handlers = new Proxy({}, { get: () => none }) as unknown as DetailsHandlers;

/** The pieces that have a window, by the name a state uses, and the node each opens. `session` is the session's key. */
const PIECES = {
  dataset: WD_IDS.dataset,
  dataset2: WD_IDS.dataset2,
  repo: WD_IDS.repo,
  file: WD_IDS.image,
  agent: WD_IDS.agent,
  check: WD_IDS.check,
  manual: WD_IDS.manual,
  code: WD_IDS.code,
  decision: WD_IDS.decision,
  tool: WD_IDS.tool,
  result: WD_IDS.result,
  session: "session",
} as const;

/** The WD-06 keys: a dataset saved before WD-06 has none of them. */
const WD06_KEYS = ["source_kind", "source_step", "file_name", "file_size", "read_from_file", "column_types", "version", "preparation", "access", "access_note", "terms", "gaps", "states", "sample_public"];

/** The tree with the first dataset as it was stored before WD-06: its sample was public, its licence was its terms. */
function beforeWd06(tree: NodeTree[]): NodeTree[] {
  return tree.map((node) => {
    const children = node.children ? beforeWd06(node.children) : node.children;
    if (node.id !== WD_IDS.dataset) return children === node.children ? node : { ...node, children };
    const payload = { ...(node.payload as Record<string, unknown>), licence: "CC BY 4.0" };
    for (const key of WD06_KEYS) delete payload[key];
    return { ...node, payload, children };
  });
}

/** Every window state the page opens, in the order the plan lists them. */
export const WD_WINDOW_STATES = [
  "prompt-reader",
  "prompt-builder",
  "prompt-reader-long",
  "prompt-builder-long",
  // A file has no builder window (`TileEditDialog` has no file case: Details edits it).
  ...Object.keys(PIECES).flatMap((piece) => [`${piece}-reader`, piece === "file" ? null : `${piece}-builder`]).filter((state): state is string => state !== null),
  "dataset-new",
  "dataset-old-reader",
  // WD-12: Add code's two windows.
  "code-where",
  "code-new",
  // WD-13: code inside a step, on the four-places build (`wdCodeTree`): sent with Step 3, made by Step 3, a manual step, and its code.
  "code-sent",
  "code-made",
  "code-manual-step",
  "code-manual",
] as const;

/** WD-13: the node each of the code states opens, on `wdCodeTree`. */
const CODE_STATE_NODE: Record<string, string> = { "code-sent": WD_CODE_IDS.router, "code-made": WD_CODE_IDS.searchV2, "code-manual-step": WD_CODE_IDS.step6, "code-manual": WD_CODE_IDS.deploy };

/** One window of the WD build, by its state; null for a state it does not know. */
export function WdWindow({ state }: { state: string }) {
  const long = state.endsWith("-long");
  const old = state === "dataset-old-reader";
  const codeNode = CODE_STATE_NODE[state];
  const { tree, steps, groups } = useMemo(() => wdBuild(codeNode ? wdCodeTree() : old ? beforeWd06(wdTree()) : wdTree({ long })), [long, old, codeNode]);
  const outputs = useMemo(() => groupOutputs(stepGroupsOf(steps, tree)), [steps, tree]);
  const registry = useMemo<PartRegistry>(() => new Map(), []);
  const session = groupKey(groups[0]);
  const [piece, mode] = (old ? "dataset-reader" : state.replace(/-long$/, "")).split("-") as [string, string];
  let body: ReactNode = null;
  if (codeNode) {
    const view = resolveView({ selectedId: codeNode, steps, groups, tree, sources: sourceSessions(groups, steps), sourceFiles: [], promptsState: () => ({ prompts: [], error: false }), intoResult: new Set(), media: () => undefined });
    body = view ? <TileEditDialog view={view} handlers={handlers} inBuild={[]} onClose={none} steps={steps} groups={groups} names={WD_NAMES} onNavigate={none} /> : null;
  } else if (state === "code-where")
    body = <AddCodeWhereDialog open onOpenChange={none} choices={codeChoices(steps.slice(0, 3), steps[2]?.id ?? null, null, (step) => `${step.number}.2`)} place={CODE_PLACES_COPY.after("Session 1", steps[2]?.number ?? null)} onContinue={none} />;
  else if (state === "code-new") body = <AddCodeDialog open onOpenChange={none} onAdd={none} place={{ role: "prompt", stepId: null, stepNumber: null }} nextNumber="4" />;
  else if (state === "dataset-new") body = <AddDatasetDialog open onOpenChange={none} onAdd={none} />;
  else if (piece === "prompt" && mode === "reader") body = <FullPromptWindow steps={steps} groups={groups} names={WD_NAMES} outputs={outputs} openId={WD_IDS.prompt} mode="reader" onClose={none} onNavigate={none} />;
  else if (piece === "prompt" && mode === "builder")
    body = <FullPromptWindow steps={steps} groups={groups} names={WD_NAMES} outputs={outputs} openId={WD_IDS.prompt} mode="maker" onTitle={none} onReply={none} onReplyKind={none} onExtras={none} onText={none} onClose={none} onNavigate={none} />;
  else if (piece in PIECES && mode === "reader") {
    const open = piece === "session" ? refTo({ kind: "session", id: session }) : refTo({ kind: "node", id: PIECES[piece as keyof typeof PIECES] });
    body = <PartWindow steps={steps} groups={groups} names={WD_NAMES} outputs={outputs} open={open} onClose={none} onGo={none} audience="reader" results={readerResults(tree)} />;
  } else if (piece in PIECES && mode === "builder") {
    const selectedId = piece === "session" ? session : PIECES[piece as keyof typeof PIECES];
    const view = resolveView({ selectedId, steps, groups, tree, sources: sourceSessions(groups, steps), sourceFiles: [], promptsState: () => ({ prompts: [], error: false }), intoResult: new Set(), media: () => undefined });
    body = view ? <TileEditDialog view={view} handlers={handlers} inBuild={[]} onClose={none} steps={steps} groups={groups} names={WD_NAMES} onNavigate={none} /> : null;
  }
  return (
    <div data-testid="wd-window" data-window={state} style={{ minHeight: "100dvh" }}>
      <PartRegistryProvider registry={registry}>{body}</PartRegistryProvider>
    </div>
  );
}

export default function WdDemo(_props: DesignPageProps) {
  const [params] = useSearchParams();
  const phone = useIsPhone();
  const state = params.get("window");
  const { steps, groups, making, tree } = useMemo(() => wdBuild(), []);
  if (state) return <WdWindow state={state} />;
  return (
    <div data-testid="wd-list" style={{ padding: phone ? 16 : 32 }}>
      <ComposerList steps={steps} groups={groups} making={making} phone={phone} selectedId={null} tree={tree} names={WD_NAMES} />
    </div>
  );
}
