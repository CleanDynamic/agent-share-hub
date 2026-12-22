/* SW-04a — an import's groups on the connected dev page, over the ticket router build (`?shot=imports&build=grouped`).

   - `&import=before`: the build as it is, before the export lands: the composer's List and the build page's List.
   - `&import=after` (the default): the export landed as Session 4. Its Step 2 sends menu.md again ("From Step n", counted once),
     and notes.txt, which the reader could not place, waits at the end of the session under "Not sent with a step". Send with
     Step n, Leave as its own step and Undo work, over a tree kept in memory.
   - `&import=review`: the export on /compose/start's review: its prompts as groups, and notes.txt under "Not sent with a step".

   Works at 1440 and 390 wide. Nothing is asked of a server. DEV ONLY: reached through ConnectedDemo. */

import { useCallback, useMemo, useState, type ReactNode } from "react";

import { IntakeProposal } from "@/components/compose/IntakeProposal";
import { PartRegistryProvider, type PartRegistry } from "@/components/build/partNav";
import { GROUPED_NAMES, groupedMaking, groupedTree } from "@/dev/fixtures/grouped";
import { groupedImportMaking, groupedImportProposal, groupedImportTree } from "@/dev/fixtures/groupedImport";
import { buildSteps, madeFileNamesOf, nestRefusal, sessionGroups } from "@/lib/build/graph";
import { keepEverything } from "@/lib/build/intake";
import { sessionOrderOf, sessionsMetaOf, storedWorkstreamsOf, type Making } from "@/lib/build/making";
import { applyWrite } from "@/lib/build/moveMemory";
import type { LooseChoice, LooseChoices } from "@/lib/build/proposalGroups";
import { groupOutputs, stepGroupsOf } from "@/lib/build/stepGroups";
import type { NodeTree } from "@/lib/build/types";
import { t } from "@/lib/theme/tokens";
import { StepsList } from "@/pages/site/build/BuildSteps";
import { BuildList, type BuildListProps } from "@/pages/site/compose/BuildList";
import { dividers } from "@/pages/site/compose/buildListModel";
import { GroupLabelsProvider } from "@/pages/site/compose/groupLabels";
import { listPartsOf } from "@/pages/site/compose/partsModel";
import { ReferenceNotice } from "@/pages/site/compose/referencePieces";

import { stepsViewOf } from "./ConnectedGrouped";

const none = () => undefined;
const no = async () => false;

function Place({ name, children }: { name: string; children: ReactNode }) {
  return (
    <section data-testid="imports-place" data-place={name} style={{ display: "flex", flexDirection: "column", gap: 8, minWidth: 0 }}>
      <h2 style={{ margin: 0, fontSize: 13, fontWeight: 500, color: t.text2 }}>{name}</h2>
      {children}
    </section>
  );
}

const readOf = (tree: NodeTree[], making: Making) => {
  const steps = buildSteps(tree);
  const groups = sessionGroups(steps, making.sessions, making.session_tools ?? {}, sessionsMetaOf(making), sessionOrderOf(making), storedWorkstreamsOf(making));
  return { steps, groups };
};

/** The composer's List over a tree kept in memory: sending an unplaced file, leaving it, and Undo work. */
function LiveList({ initial, making, phone }: { initial: NodeTree[]; making: Making; phone: boolean }) {
  const [tree, setTree] = useState(initial);
  const [notice, setNotice] = useState<{ sentence: string; n: number; undo: () => void } | null>(null);
  const { steps, groups } = useMemo(() => readOf(tree, making), [tree, making]);
  const registry = useMemo<PartRegistry>(() => new Map(), []);
  const parts = useMemo(() => listPartsOf(making, groups, "noon"), [making, groups]);
  const change = useCallback(
    (sentence: string, next: (before: NodeTree[]) => NodeTree[]) => {
      const before = tree;
      setTree(next(before));
      setNotice((last) => ({ sentence, n: (last?.n ?? 0) + 1, undo: () => setTree(before) }));
    },
    [tree],
  );
  const settle = (from: NodeTree[], id: string) =>
    from.map((node) => {
      if (node.id !== id) return node;
      const payload = { ...(node.payload as Record<string, unknown>) };
      delete payload.unplaced;
      return { ...node, payload } as NodeTree;
    });
  const nameOf = (id: string) => String((tree.find((node) => node.id === id)?.payload as { title?: string } | undefined)?.title ?? "the file");
  const props = {
    phone,
    steps,
    groups,
    dividers: dividers(steps, groups, {}, {}),
    names: { ...GROUPED_NAMES, ...Object.fromEntries(madeFileNamesOf(tree)) },
    suggestions: [],
    intoResult: new Set<string>(),
    results: [],
    selectedId: null,
    outputs: groupOutputs(stepGroupsOf(steps, tree)),
    parts: parts ? { parts: parts.list, withAbove: parts.withAbove } : undefined,
    canNest: (id: string, parent: string) => nestRefusal(tree, id, parent) === null,
    onNest: no,
    onSendUnplaced: (fileId: string, stepId: string, number: string) =>
      change(`Sent ${nameOf(fileId)} with Step ${number}`, (before) => settle(applyWrite({ tree: before, making }, { kind: "nested", id: fileId, parent: stepId, index: Number.MAX_SAFE_INTEGER } as never).tree, fileId)),
    onLeaveUnplaced: (fileId: string) => change(`Left ${nameOf(fileId)} as its own step`, (before) => settle(before, fileId)),
    sessionOps: { onTitle: none, onMove: none, onRemove: none },
    onSelect: none,
    onRename: none,
    onMove: none,
    onRemove: none,
    onAccept: none,
    onDismiss: none,
    onAddPrompt: no,
    onAddAgentPrompt: no,
    onAddAgentTo: none,
  } as unknown as BuildListProps;
  return (
    <>
      <PartRegistryProvider registry={registry}>
        <GroupLabelsProvider making={making}>
          <BuildList {...props} />
        </GroupLabelsProvider>
      </PartRegistryProvider>
      <ReferenceNotice
        notice={notice}
        onUndo={() => {
          notice?.undo();
          setNotice(null);
        }}
        onDone={(n) => setNotice((last) => (last?.n === n ? null : last))}
        phone={phone}
      />
    </>
  );
}

function Review({ phone }: { phone: boolean }) {
  const [choices, setChoices] = useState<LooseChoices>(() => new Map());
  void phone;
  return (
    <IntakeProposal
      proposal={groupedImportProposal}
      selection={keepEverything(groupedImportProposal)}
      onChange={none}
      onConfirm={none}
      onSkip={none}
      isWriting={false}
      error={null}
      sourceLine="From Claude, 3 prompts"
      looseChoices={choices}
      onLooseChoice={(key: string, choice: LooseChoice) => setChoices((before) => new Map(before).set(key, choice))}
    />
  );
}

export function ImportsShot({ phone, state }: { phone: boolean; state: string | null }) {
  const after = state !== "before";
  const tree = useMemo(() => (after ? groupedImportTree(new URLSearchParams(window.location.search).has("reads")) : groupedTree), [after]);
  const making = after ? groupedImportMaking : groupedMaking;
  const view = useMemo(() => stepsViewOf(tree, making), [tree, making]);
  if (state === "review") {
    return (
      <div data-testid="imports-shot" data-state="review">
        <Review phone={phone} />
      </div>
    );
  }
  return (
    <div data-testid="imports-shot" data-state={after ? "after" : "before"} style={{ display: "flex", flexDirection: "column", gap: 32 }}>
      <Place name="Composer, List">
        <LiveList key={after ? "after" : "before"} initial={tree} making={making} phone={phone} />
      </Place>
      <Place name="Build page, List">
        <StepsList view={view} phone={phone} announce={none} />
      </Place>
    </div>
  );
}
