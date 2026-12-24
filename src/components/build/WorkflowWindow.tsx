/* TR-07 (design/reference/tile-rule/pictures/07-window-workflow.jpg): what the window of a workflow file says: what its step had, its
   nodes (a list first, then its graph, then its description), what a reader does to use it, and its facts. Every string is the file's
   own, shown as text. A credential is a name; its value was never kept. */

import { useRef, useState, type ReactNode } from "react";

import { useIsPhone } from "@/components/shell/useMinWidth";
import { COMMAND_COPY } from "@/lib/build/commandFacts";
import { removedKindLabel } from "@/lib/build/completeness";
import { stepLabel, type Step } from "@/lib/build/graph";
import { WORKFLOW_COPY, removedLines, type WorkflowFacts } from "@/lib/build/workflowFacts";
import { saveText } from "@/lib/saveText";
import { fileSize } from "@/pages/site/compose/detailsModel";
import { FactRow, RecipeButton, SegmentedField } from "@/pages/site/compose/modalRecipes";

import { pieceInputsOf, type TextReaderProps } from "./TextWindow";
import { Goes, InputRows, NUMBER_CHIP, PIECE_GRID, QUIET, RULED, MissingRows, MoreDetails, SourceRow, WORDS, WindowSection, originalRows } from "./windowParts";
import { WorkflowGraph } from "./WorkflowGraph";

type View = keyof typeof WORKFLOW_COPY.views;
const VIEWS = (Object.keys(WORKFLOW_COPY.views) as View[]).map((value) => ({ value, label: WORKFLOW_COPY.views[value] }));

export type WorkflowReaderProps = Omit<TextReaderProps, "facts"> & { facts: WorkflowFacts; /** LP-02: what a workflow that defines a loop or a group says straight after itself. */ defined?: ReactNode };

export function WorkflowReader(props: WorkflowReaderProps) {
  const { step, facts, groups, maker = false, onOpen, defined } = props;
  const inputs = <InputRows testId="workflow-input" inputs={pieceInputsOf(step, props)} onOpen={onOpen} />;
  const phone = useIsPhone();
  const [view, setView] = useState<View>("list");
  const list = useRef<HTMLOListElement>(null);
  const holder = step.madeIn ?? null;
  const credentials = facts.nodes.some((node) => node.credential);
  const removed = removedLines(facts, removedKindLabel);
  const mixed = facts.toUse.some((row) => row.by === "builder");
  /** A row's node, in the list: the list is shown, then the node has the focus. */
  const showNode = (at: number) => {
    setView("list");
    window.requestAnimationFrame(() => {
      const row = list.current?.children[at - 1] as HTMLElement | undefined;
      row?.focus();
      row?.scrollIntoView?.({ block: "nearest" });
    });
  };
  return (
    <>
      {/* LP-02: a definition comes before what it was given. */}
      {defined ? null : inputs}
      <WindowSection testId="workflow-section" title={WORKFLOW_COPY.workflow} count={facts.nodes.length > 0 ? WORKFLOW_COPY.nodes(facts.nodes.length) : null}>
        <SegmentedField<View> label={WORKFLOW_COPY.workflow} items={VIEWS} value={view} onChange={setView} phone={phone} testId="workflow-view" />
        {view === "list" ? (
          facts.nodes.length > 0 ? (
            <ol ref={list} data-testid="workflow-nodes" style={{ listStyle: "none", margin: 0, padding: 0 }}>
              {facts.nodes.map((node) => (
                <li key={node.key} tabIndex={-1} style={PIECE_GRID}>
                  <span style={{ ...NUMBER_CHIP, minWidth: 40, boxSizing: "border-box" }}>{node.at}</span>
                  <span style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
                    <span style={{ ...WORDS, lineHeight: "20px" }}>{node.name}</span>
                    <span style={QUIET}>{[node.type, node.credential ? WORKFLOW_COPY.uses(node.credential) : null, ...node.goes].filter(Boolean).join(" · ")}</span>
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <p style={QUIET}>{WORKFLOW_COPY.noNodes}</p>
          )
        ) : view === "graph" ? (
          <WorkflowGraph facts={facts} />
        ) : (
          <p data-testid="workflow-description" style={step.text.trim() ? WORDS : QUIET}>{step.text.trim() || WORKFLOW_COPY.noDescription}</p>
        )}
        {/* TR-09: a file with only its secrets taken out says so in Credentials, with the node each came from. */}
        {facts.missing.cut || facts.missing.unknown ? <MissingRows testId="workflow-missing" missing={facts.missing} folded={0} kept={null} /> : null}
      </WindowSection>
      {facts.toUse.length > 0 ? (
        <WindowSection testId="workflow-to-use" title={WORKFLOW_COPY.toUse} count={String(facts.toUse.length)}>
          <dl style={RULED}>
            {facts.toUse.map((row, i) => {
              // A credential's node is named in the node list; an id's is said here.
              const lines = [row.note, row.node !== null && row.action !== "connect" ? WORKFLOW_COPY.inNode(row.node) : null, row.by === "builder" ? WORKFLOW_COPY.said(maker) : mixed ? WORKFLOW_COPY.fromFile : null].filter(Boolean);
              const words = (
                <>
                  {row.what}
                  {lines.map((line) => <span key={line} style={{ ...QUIET, display: "block" }}>{line}</span>)}
                </>
              );
              return (
                <FactRow key={i} first={i === 0} label={WORKFLOW_COPY.actions[row.action]} testId="to-use-row">
                  {row.node !== null ? <Goes testId="to-use-open" label={[row.what, ...lines, WORKFLOW_COPY.openNode(row.node)].join(". ")} onOpen={() => showNode(row.node as number)}>{words}</Goes> : words}
                </FactRow>
              );
            })}
          </dl>
          {mixed ? null : <p style={QUIET}>{WORKFLOW_COPY.allFromFile}</p>}
        </WindowSection>
      ) : null}
      {defined}
      {defined ? inputs : null}
      <WindowSection testId="workflow-facts" title={WORKFLOW_COPY.facts}>
        <dl style={RULED}>
          <FactRow first label={WORKFLOW_COPY.format} testId="workflow-format">{/\.json$/i.test(facts.filename) ? WORKFLOW_COPY.formatOf(facts.platformName) : WORKFLOW_COPY.formatFile(facts.platformName)}</FactRow>
          {holder ? (
            <FactRow label={WORKFLOW_COPY.cameBackFrom} testId="workflow-came-from">
              <Goes testId="workflow-came-open" label={COMMAND_COPY.opens(stepLabel(holder.number))} onOpen={() => onOpen(holder.id)}>{stepLabel(holder.number)}</Goes>
            </FactRow>
          ) : null}
          {credentials || removed.length > 0 ? (
            <FactRow label={WORKFLOW_COPY.credentials} testId="workflow-credentials">
              {removed.length > 0 ? WORKFLOW_COPY.namesKept : WORKFLOW_COPY.namesOnly}
              {removed.map((line) => <span key={line} style={{ ...QUIET, display: "block" }}>{line}</span>)}
            </FactRow>
          ) : null}
          {step.source ? <SourceRow step={step} groups={groups} testId="workflow-source" /> : <FactRow label={WORKFLOW_COPY.source} testId="workflow-source">{WORKFLOW_COPY.uploaded}</FactRow>}
        </dl>
        <MoreDetails testId="workflow-details" rows={originalRows(step)} />
      </WindowSection>
    </>
  );
}

/** "send-the-issue.json · 14 KB", at the left of the footer. */
export const workflowFileLine = (facts: WorkflowFacts): string => [facts.filename, fileSize(facts.size)].filter(Boolean).join(" · ");

/** The window's one download: the file without its secrets. Nothing when the build does not hold it. */
export function WorkflowActions({ facts, onDownload }: { facts: WorkflowFacts; onDownload?: () => void }) {
  const phone = useIsPhone();
  const { text, filename } = facts;
  const save = text ? () => saveText(text, filename, "application/json") : facts.mediaId ? onDownload : undefined;
  if (!save) return null;
  return (
    <RecipeButton variant="primary" phone={phone} data-testid="workflow-download" onClick={save}>
      {/\.json$/i.test(filename) ? WORKFLOW_COPY.download : WORKFLOW_COPY.downloadFile}
    </RecipeButton>
  );
}
