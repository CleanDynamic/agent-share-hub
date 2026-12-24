/* LP-02: a piece that holds the design of a loop, a fan-out or a group of sessions says so.

   THE MARK, in its tile's foot: "Defines Reviews repeat", a link to the group. THE WINDOW, straight after the definition itself: the
   variables to replace and what it needs to run, then "Used by", the link as a sentence with where it was read. What was recorded
   follows, as before. A page gives the build's links through `BuildLinksProvider`; with none, nothing here draws.

   LP-05: the same provider works out the groups the links make (`linkGroupsOf`), once, from the whole build, for the List, the windows
   and the step viewer. In the composer it also says how a link is written. */

import { createContext, Fragment, useContext, useMemo, type ReactNode } from "react";

import { buildLinksOf, LINK_COPY, linkName, linkSentence, linkSourceLine, type BuildLink } from "@/lib/build/buildLinks";
import { useIsPhone } from "@/components/shell/useMinWidth";
import { CODE_READER_COPY } from "@/lib/build/codeReader";
import { chainOf } from "@/lib/build/definitionVersions";
import { GROUP_COPY_COPY, groupRecording } from "@/lib/build/groupCopy";
import { copyTo, linkGroupsOf, linkTo, type LinkBuild, type LinkGroups } from "@/lib/build/linkGroups";
import type { LinkAsk } from "@/lib/build/linkMaking";
import type { EdgeContext } from "@/lib/build/stepEdges";
import type { Step } from "@/lib/build/graph";
import { refTo } from "@/lib/build/thread";
import { variablesFor } from "@/lib/build/tileExtras";
import { partNamesOf } from "@/lib/build/workstreams";
import { space } from "@/lib/theme/space";
import { t } from "@/lib/theme/tokens";
import { textStep } from "@/lib/theme/type";
import { TextButton } from "@/pages/site/compose/composeControls";
import { FactRow, TextLink } from "@/pages/site/compose/modalRecipes";
import { text } from "@/pages/site/compose/refinedStyles";

import { READER_SECTION_COPY } from "./readerSections";
import { Goes, QUIET, RULED, WindowSection } from "./windowParts";

const NO_LINKS: readonly BuildLink[] = [];

/** How the composer writes a link: one it changed or added, and one it takes away. Absent where a page only reads. */
export interface LinkEdits {
  save: (link: BuildLink) => void;
  /** `group`: the whole group was taken away from its window, where the sentence alone is one of several. */
  remove: (id: string, what?: "group") => void;
  /** LP-06: opens the questions that make a group by hand, or that one's again. */
  ask?: (asked: LinkAsk) => void;
}

export interface LinksHeld {
  links: readonly BuildLink[];
  /** Null with no links, or where the page gave no build to find their pieces in. */
  groups: LinkGroups | null;
  build: LinkBuild | null;
  edits?: LinkEdits;
}

const BuildLinksContext = createContext<LinksHeld>({ links: NO_LINKS, groups: null, build: null });

/** `build`: the whole build the links are about, never the slice a page draws of it. */
interface LinksGiven {
  making: unknown;
  build?: Omit<LinkBuild, "partOf">;
  edits?: LinkEdits;
}

/** The links and their groups, for a page that reads them itself as well as giving them (`LinksHeldProvider`). */
export function useLinksOf({ making, build: given, edits }: LinksGiven): LinksHeld {
  const links = useMemo(() => buildLinksOf(making), [making]);
  const { steps, outputs, groups, names, built, tree, credit } = given ?? {};
  const [from, by] = [credit?.build, credit?.by];
  return useMemo<LinksHeld>(() => {
    if (!steps) return { links, groups: null, build: null, edits };
    const build: LinkBuild = { steps, outputs, groups, names, built, tree, credit: from && by ? { build: from, by } : null, partOf: partNamesOf(making, groups ?? []) };
    return { links, groups: links.length > 0 ? linkGroupsOf(links, build, { builder: Boolean(edits) }) : null, build, edits };
  }, [links, making, steps, outputs, groups, names, built, tree, from, by, edits]);
}

export const LinksHeldProvider = BuildLinksContext.Provider;

export function BuildLinksProvider({ children, ...given }: LinksGiven & { children: ReactNode }) {
  return <LinksHeldProvider value={useLinksOf(given)}>{children}</LinksHeldProvider>;
}

export const useBuildLinks = (): readonly BuildLink[] => useContext(BuildLinksContext).links;
export const useLinksHeld = (): LinksHeld => useContext(BuildLinksContext);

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

/**
 * In the window of a turn of a loop, or a conversation an agent had. LP-09: which version of the loop's file it used, where that can be
 * told. LP-10: its own Copy copies it alone, so the way to what set it up stands here.
 */
export function RecordedIn({ id, onGo }: { id: string | null | undefined; onGo?: (to: string) => void }): ReactNode {
  const { groups } = useLinksHeld();
  const phone = useIsPhone();
  const said = groups?.usedVersion.get(id ?? "") ?? [];
  const group = onGo ? groupRecording(id, groups) : null;
  return (
    <>
      {said.map((line) => <p key={line} data-testid="used-version" style={QUIET}>{line}</p>)}
      {group ? <span data-testid="copy-instead" style={{ alignSelf: "flex-start", marginLeft: -4 }}><TextLink phone={phone} onClick={() => onGo?.(copyTo(group.id))}>{GROUP_COPY_COPY.instead[group.kind]}</TextLink></span> : null}
    </>
  );
}

/** The mark in a tile's foot; null for a piece that defines nothing. `onGo` takes the group's window, as a link's `to`. */
export function useDefinesMark(step: Pick<Step, "defines"> | null, onGo: ((to: string) => void) | undefined, phone: boolean): ReactNode {
  const marks = definedBy(step, useBuildLinks());
  if (marks.length === 0) return null;
  return marks.map(({ link, name }, at) => {
    const to = linkTo(link.id);
    return (
      <Fragment key={link.id}>
        {at > 0 ? " · " : null}
        {onGo ? (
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
  const fileOf = (piece: Step): string => chainOf(piece)[0];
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
  const { links, groups } = useLinksHeld();
  const phone = useIsPhone();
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
          const source = linkSourceLine(link);
          const copied = groups?.byId.get(link.id);
          return (
            <div key={link.id} style={{ display: "flex", flexDirection: "column", gap: space[1], minWidth: 0 }}>
              <Row testId="defined-group" name={name} onOpen={onGo && (() => onGo(linkTo(link.id)))} />
              <p data-testid="defined-sentence" style={{ ...text(textStep.body, 400, t.text2), margin: 0, lineHeight: "22px", overflowWrap: "anywhere" }}>{linkSentence(link)}</p>
              {source ? <p style={QUIET}>{source}</p> : null}
              {copied && onGo ? <span style={{ marginLeft: -4 }}><TextLink phone={phone} onClick={() => onGo(copyTo(link.id))}>{GROUP_COPY_COPY.button[copied.kind]}</TextLink></span> : null}
            </div>
          );
        })}
      </WindowSection>
    </>
  );
}
