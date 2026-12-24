/* LP-02: a piece that holds the design of a loop, a fan-out or a group of sessions says so.

   THE MARK, in its tile's foot: "Defines Reviews repeat", a link to the group. THE WINDOW, straight after the definition itself: the
   variables to replace and what it needs to run, then "Used by", the link as a sentence with where it was read. What was recorded
   follows, as before. A page gives the build's links through `BuildLinksProvider`; with none, nothing here draws. */

import { createContext, Fragment, useContext, useMemo, type ReactNode } from "react";

import { buildLinksOf, LINK_COPY, linkName, linkPlace, linkSentence, linkSourceLine, type BuildLink } from "@/lib/build/buildLinks";
import { CODE_READER_COPY } from "@/lib/build/codeReader";
import type { EdgeContext } from "@/lib/build/stepEdges";
import type { Step } from "@/lib/build/graph";
import { refTo } from "@/lib/build/thread";
import { variablesFor } from "@/lib/build/tileExtras";
import { space } from "@/lib/theme/space";
import { t } from "@/lib/theme/tokens";
import { textStep } from "@/lib/theme/type";
import { TextButton } from "@/pages/site/compose/composeControls";
import { FactRow } from "@/pages/site/compose/modalRecipes";
import { text } from "@/pages/site/compose/refinedStyles";

import { READER_SECTION_COPY } from "./readerSections";
import { Goes, QUIET, RULED, WindowSection } from "./windowParts";

const NO_LINKS: readonly BuildLink[] = [];
const BuildLinksContext = createContext<readonly BuildLink[]>(NO_LINKS);

export function BuildLinksProvider({ making, children }: { making: unknown; children: ReactNode }) {
  const links = useMemo(() => buildLinksOf(making), [making]);
  return <BuildLinksContext.Provider value={links}>{children}</BuildLinksContext.Provider>;
}

export const useBuildLinks = (): readonly BuildLink[] => useContext(BuildLinksContext);

interface Defined {
  link: BuildLink;
  name: string;
}

/** The links a piece defines that the build holds and a reader can be told about. */
function definedBy(step: Pick<Step, "defines"> | null | undefined, links: readonly BuildLink[]): Defined[] {
  return (step?.defines ?? []).flatMap((id) => {
    const link = links.find((one) => one.id === id);
    const name = link ? linkName(link) : null;
    return link && name ? [{ link, name }] : [];
  });
}

const refOf = (link: BuildLink): string | null => {
  const place = linkPlace(link);
  return place ? refTo(place.kind === "node" ? { kind: "node", id: place.id } : { kind: "session", id: place.id }) : null;
};

/** The mark in a tile's foot; null for a piece that defines nothing. `onGo` takes the group's place, as a link's `to`. */
export function useDefinesMark(step: Pick<Step, "defines"> | null, onGo: ((to: string) => void) | undefined, phone: boolean): ReactNode {
  const marks = definedBy(step, useBuildLinks());
  if (marks.length === 0) return null;
  return marks.map(({ link, name }, at) => {
    const to = refOf(link);
    return (
      <Fragment key={link.id}>
        {at > 0 ? " · " : null}
        {to && onGo ? (
          <TextButton target={phone} underline style={{ ...(phone ? null : { minHeight: 0, display: "inline" }), ...text(textStep.meta, 500, t.text2) }} onClick={(event) => (event.stopPropagation(), onGo(to))}>
            {LINK_COPY.defines(name)}
          </TextButton>
        ) : (
          <span>{LINK_COPY.defines(name)}</span>
        )}
      </Fragment>
    );
  });
}

/** Every piece of a build, at any depth, made ones among them. */
function piecesOf(steps: readonly Step[], outputs: EdgeContext["outputs"]): Step[] {
  const walk = (list: readonly Step[]): Step[] => list.flatMap((step) => [step, ...walk(step.children), ...walk(step.sentWith ?? [])]);
  const made = Object.values(outputs ?? {}).flat().flatMap((output) => (output.step ? [output.step] : []));
  return [...walk(steps), ...made].filter((step, at, all) => all.findIndex((other) => other.id === step.id) === at);
}

/** The other files the same links are defined in: a hook and the agent it starts are one design. One row a file: the version the link names, else the newest. */
function alsoDefinedIn(step: Step, defined: readonly Defined[], pieces: readonly Step[]): Step[] {
  // Every version of a file starts its chain at the same id.
  const fileOf = (piece: Step): string => piece.codeView?.chain[0] ?? piece.id;
  const others = pieces.filter((piece) => fileOf(piece) !== fileOf(step) && piece.defines?.some((id) => defined.some(({ link }) => link.id === id)));
  const byFile = new Map<string, Step>();
  for (const piece of others) {
    const file = fileOf(piece);
    if (!byFile.has(file) || !defined.some(({ link }) => link.definition?.node === byFile.get(file)?.id)) byFile.set(file, piece);
  }
  return [...byFile.values()];
}

/** A name that goes to its piece or group; plain words where the window has nowhere to go. */
const Row = ({ name, onOpen, testId }: { name: string; onOpen?: () => void; testId: string }) =>
  onOpen ? <Goes testId={testId} label={name} onOpen={onOpen}>{name}</Goes> : <span data-testid={testId} style={text(textStep.body, 400, t.text)}>{name}</span>;

const nameOf = (step: Step): string => step.filename ?? step.title ?? step.defaultTitle;

/**
 * What stands straight after a definition in its window: its variables to replace, what it needs, then Used by. Null for a piece that
 * defines nothing, so its window is as it was. `variables`: false where the window lists them itself (a workflow's "To use").
 */
export function useDefined(step: Step, { steps, outputs, onGo, variables = true }: { steps: readonly Step[]; outputs?: EdgeContext["outputs"]; onGo?: (to: string) => void; variables?: boolean }): ReactNode {
  const links = useBuildLinks();
  const defined = definedBy(step, links);
  if (defined.length === 0) return null;
  const replace = variables ? variablesFor(step.text, step.variables ?? []) : [];
  const needs = step.codeView?.rows.find((row) => row.key === "needs")?.value;
  const files = alsoDefinedIn(step, defined, piecesOf(steps, outputs));
  return (
    <>
      {replace.length > 0 ? (
        <WindowSection testId="defined-variables" title={READER_SECTION_COPY.variables} count={String(replace.length)}>
          <dl style={RULED}>
            {replace.map((variable, at) => (
              <FactRow key={variable.name} first={at === 0} label={`{${variable.name}}`} testId="defined-variable">{variable.description || READER_SECTION_COPY.noDescription}</FactRow>
            ))}
          </dl>
        </WindowSection>
      ) : null}
      {needs || files.length > 0 ? (
        <WindowSection testId="defined-needs" title={CODE_READER_COPY.rows.needs}>
          {needs ? <p style={{ ...text(textStep.body, 400, t.text), margin: 0, overflowWrap: "anywhere" }}>{needs}</p> : null}
          {files.map((file) => (
            <Row key={file.id} testId="defined-file" name={nameOf(file)} onOpen={onGo && (() => onGo(refTo({ kind: "node", id: file.id })))} />
          ))}
        </WindowSection>
      ) : null}
      <WindowSection testId="defined-used-by" title={LINK_COPY.usedBy}>
        {defined.map(({ link, name }) => {
          const to = refOf(link);
          const source = linkSourceLine(link);
          return (
            <div key={link.id} style={{ display: "flex", flexDirection: "column", gap: space[1], minWidth: 0 }}>
              <Row testId="defined-group" name={name} onOpen={to && onGo ? () => onGo(to) : undefined} />
              <p data-testid="defined-sentence" style={{ ...text(textStep.body, 400, t.text2), margin: 0, lineHeight: "22px", overflowWrap: "anywhere" }}>{linkSentence(link)}</p>
              {source ? <p style={QUIET}>{source}</p> : null}
            </div>
          );
        })}
      </WindowSection>
    </>
  );
}
