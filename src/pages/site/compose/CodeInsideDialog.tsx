/* WD-13: the window for code inside a step (README Decisions 18 to 23), as `design/reference/code/pictures/code-sent-with.png`,
   `code-made-by.png` and the manual step's code tile draw them.

     sent    "3.1 · Code · Step 3": Where is it from?, What is it and why was it sent?, What are you sharing?, Code,
             Language and Licence as rows, the button, Where it goes
     made    "3.2 · Code · Step 3": Changes (and Resulting code) with Copy resulting code and Copy changes · patch, the
             earlier version as a row that opens it, Changed after the AI wrote it?, Outputs, the button, What it does, Use this code
     manual  "6.1 · Code": the code, Language, the button, What it does, Use this code

   Harness, model and prompt are never asked: the session and the step give them (Decision 21). Changes are worked out from the
   earlier version (`lineDiff`), never stored (Decision 22). Copy resulting code copies the code alone; Copy changes copies the
   patch, so nobody copies patch markers by mistake. NOTHING HERE RUNS CODE. */

import { useId, useState, type CSSProperties, type ReactNode } from "react";

import { CodeEditorField } from "@/components/code/CodeEditorField";
import { CodeLines } from "@/components/code/CodeLines";
import { RowTab } from "@/components/build/EdgeSections";
import { useIsPhone } from "@/components/shell/useMinWidth";
import { useResolvedTheme } from "@/contexts/ThemeContext";
import { CODE_CHANGED_AFTER, type CodeChangedAfter, type CodeFacts } from "@/lib/build/codeFields";
import { CODE_INSIDE_COPY as COPY, changesCounts, patchOfChanges, resultingCodeOf, shownDiffLines, type CodeInside } from "@/lib/build/codeInside";
import { lineDiff } from "@/lib/build/lineDiff";
import { CODE_FILENAME_MAX, CODE_LANGUAGES, CODE_MAX, stepLabel, type CodeLanguage } from "@/lib/build/graph";
import type { OptionalSectionSpec } from "@/lib/build/optionalSections";
import { copyText } from "@/lib/connect/copyText";
import { scanForSecrets } from "@/lib/secrets/scan";
import { r } from "@/lib/theme/radius";
import { space } from "@/lib/theme/space";
import type { PastedPart } from "@/lib/build/completeness";
import type { ValueSourceFacts } from "@/lib/build/valueSource";
import { t, tokenAlpha } from "@/lib/theme/tokens";
import { DM_MONO, textStep } from "@/lib/theme/type";

import { CODE_DIALOG_COPY } from "./AddCodeDialog";
import { fileInk } from "./canvasRecipes";
import { codeLanguageFor, isCodeLanguage, lineCount, readCodeFile } from "./codeModel";
import { HideButton, HiddenRow, HideScope, HideSection } from "./HideOptional";
import { KeepOriginalField, keepsOriginal } from "./KeepOriginalField";
import { MODAL_COPY, ModalForm, ModalShell, type EditMode } from "./ModalFrame";
import { Block, BlockHead, FieldArea, FieldInput, FileButton, Hint, Inline, MODAL_WIDTH, SegmentedField, TextLink } from "./modalRecipes";
import { PastedPartField } from "./PastedPartField";
import { PickMenu } from "./PickMenu";

/** What the window hands back: the lines, the language and every key it owns (a key left empty is taken off). */
export interface CodeInsideInput {
  source: string;
  language: CodeLanguage;
  languageSet: boolean;
  filename: string | null;
  extras: Record<string, unknown>;
  /** TR-09 Part 4: "I pasted only part of it". */
  part?: PastedPart;
  /** TR-09 Part 2: on imported code the builder changed: whether what it said is kept. */
  keepOriginal?: boolean;
}

export interface CodeInsideSeed {
  source: string;
  language: CodeLanguage | null;
  languageSet: boolean;
  filename: string | null;
  facts: CodeFacts;
  /** The build's own code or file it was taken from, and which part of the file it is (WD-13 keys). */
  fromNode: string | null;
  partNote: string | null;
  part: PastedPart;
  from?: ValueSourceFacts | null;
}

export interface EarlierChoice {
  id: string;
  name: string;
  source: string;
}

export interface CodeInsideDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  inside: CodeInside;
  seed: CodeInsideSeed;
  /** Code and files of this build that "From an earlier step" can take. */
  earlierChoices?: readonly EarlierChoice[];
  /** A version row, or an output's step, opens that piece. */
  onOpen?: (id: string) => void;
  edit: EditMode<CodeInsideInput>;
}

type Source = "paste" | "upload" | "step" | "repo";
type View = "changes" | "resulting";

/** A row like an Inputs row: the tab at its larger size, then the place under it, then one action at the right. */
export function CodeRow({ name, order, line, action, onOpen, testId }: { name: string; order: number; line: string; action?: ReactNode; onOpen?: () => void; testId: string }) {
  const theme = useResolvedTheme();
  const body = (
    <span style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 0, flexGrow: 1, alignItems: "flex-start" }}>
      <RowTab name={name} ink={fileInk(order, theme)} />
      <span style={{ fontSize: textStep.meta, lineHeight: "16px", color: t.label }}>{line}</span>
    </span>
  );
  const frame: CSSProperties = { minHeight: 44, padding: `${space[2]}px 0`, display: "flex", alignItems: "center", gap: space[3], borderTop: `1px solid ${t.hairlineModule}` };
  return onOpen ? (
    <div data-testid={testId} style={frame}>
      <button type="button" onClick={onOpen} aria-label={`${name} · ${line}`} style={{ appearance: "none", background: "none", border: 0, padding: 0, textAlign: "left", cursor: "pointer", flexGrow: 1, minWidth: 0, display: "flex", alignItems: "center", gap: space[3], color: "inherit" }}>
        {body}
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" style={{ flexShrink: 0, color: t.label }}>
          <path d="M6 3.5 10.5 8 6 12.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    </div>
  ) : (
    <div data-testid={testId} style={frame}>
      {body}
      {action}
    </div>
  );
}

const DIFF_ROW = (kind: "same" | "add" | "remove"): CSSProperties => ({
  display: "grid",
  gridTemplateColumns: "20px minmax(0, 1fr)",
  fontFamily: DM_MONO,
  fontSize: 13,
  lineHeight: "20px",
  whiteSpace: "pre",
  color: t.text,
  background: kind === "add" ? tokenAlpha("action", 0.18) : kind === "remove" ? tokenAlpha("danger-text", 0.18) : "transparent",
});

/** Changes: the difference as lines, `+` and `−` in a gutter that cannot be selected, so copying the lines copies the code alone. */
export function ChangesWell({ lines }: { lines: readonly { kind: "same" | "add" | "remove"; text: string }[] }) {
  return (
    <div role="textbox" aria-readonly="true" aria-multiline="true" tabIndex={0} aria-label={COPY.changesTab} data-testid="code-changes" style={{ background: t.well, borderRadius: r.control, padding: `${space[2]}px 0`, overflowX: "auto" }}>
      {lines.map((line, at) => (
        <div key={at} data-testid="code-change-line" data-kind={line.kind} style={DIFF_ROW(line.kind)}>
          <span aria-hidden="true" data-marker="" style={{ userSelect: "none", textAlign: "center", color: line.kind === "same" ? "transparent" : t.text2 }}>
            {line.kind === "add" ? "+" : line.kind === "remove" ? "\u2212" : ""}
          </span>
          <span style={{ paddingRight: space[3] }}>{line.text || " "}</span>
        </div>
      ))}
    </div>
  );
}

const sentFilled = (value: string) => value.trim().length > 0;

function Form({ inside, seed, earlierChoices = [], onOpen, edit, phone }: Pick<CodeInsideDialogProps, "inside" | "seed" | "earlierChoices" | "onOpen" | "edit"> & { phone: boolean }) {
  const uid = useId();
  const role = inside.role;
  const sent = role === "sent";
  const made = role === "made";
  const facts = seed.facts;

  const [source, setSource] = useState(seed.source);
  const [filename, setFilename] = useState(seed.filename ?? "");
  const [chosen, setChosen] = useState<CodeLanguage | null>(seed.languageSet ? seed.language : null);
  const [repo, setRepo] = useState({ repo: facts.repoRef?.repo ?? "", path: facts.repoRef?.path ?? "", commit: facts.repoRef?.commit ?? "" });
  const [fromNode, setFromNode] = useState(seed.fromNode ?? "");
  const [kind, setKind] = useState<Source>(facts.repoRef ? "repo" : seed.fromNode ? "step" : "paste");
  const [purpose, setPurpose] = useState(facts.purpose ?? "");
  const [shared, setShared] = useState<"whole" | "part" | "none">(facts.shared === "none" ? "none" : facts.scope === "part" ? "part" : "whole");
  const [partNote, setPartNote] = useState(seed.partNote ?? "");
  const [licence, setLicence] = useState(facts.licence ?? "");
  const [credit, setCredit] = useState(facts.credit ?? "");
  const [changedAfter, setChangedAfter] = useState<CodeChangedAfter | null>(facts.changedAfter);
  const [changedNote, setChangedNote] = useState(facts.changedNote ?? "");
  const [needs, setNeeds] = useState(facts.needs ?? "");
  const [happened, setHappened] = useState(facts.whatHappened ?? "");
  const [part, setPart] = useState<PastedPart>(seed.part);
  const [keep, setKeep] = useState(keepsOriginal(seed.from));
  const [view, setView] = useState<View>("changes");
  const [wide, setWide] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const language = chosen ?? codeLanguageFor(source, filename) ?? seed.language ?? "other";
  const typed = source.trim().length > 0;
  const tooLong = source.length > CODE_MAX;
  const readOnly = sent && (kind === "repo" || kind === "step");
  const found = scanForSecrets(source).map((hit) => hit.kind);
  const earlier = inside.earlier;
  const diff = earlier ? lineDiff(earlier.source, source) : null;

  const notShared = shared === "none";
  const needed = notShared ? purpose.trim().length > 0 : typed && (!sent || purpose.trim().length > 0);
  const missing = notShared ? (purpose.trim() ? null : COPY.whySent) : !typed ? "Code" : sent && !purpose.trim() ? COPY.whySent : null;

  const copy = async (what: string, text: string) => {
    if (await copyText(text)) setCopied(what);
  };

  const submit = () => {
    if (!needed || tooLong) return;
    const extras: Record<string, unknown> = {
      purpose: purpose.trim() || null,
      licence: licence.trim() || null,
      credit: credit.trim() || null,
      needs: needs.trim() || null,
      what_happened: happened.trim() || null,
      language_set: chosen ? true : null,
    };
    if (sent) {
      Object.assign(extras, {
        scope: shared === "none" ? null : shared,
        shared: notShared ? "none" : null,
        part_note: partNote.trim() || null,
        repo_ref: kind === "repo" && repo.repo.trim() && repo.path.trim() ? { repo: repo.repo.trim(), path: repo.path.trim(), commit: repo.commit.trim() } : null,
        from_node: kind === "step" && fromNode ? fromNode : null,
      });
    }
    if (made) Object.assign(extras, { changed_after: changedAfter, changed_note: changedAfter && changedAfter !== "none" ? changedNote.trim() || null : null });
    edit.onSave({ source: notShared ? "" : source, language, languageSet: Boolean(chosen), filename: filename.trim() || null, extras, part: notShared ? seed.part : part, ...(seed.from ? { keepOriginal: keep } : null) });
  };

  const take = async (list: FileList | null) => {
    const file = list?.[0];
    if (!file) return;
    const read = await readCodeFile(file);
    if ("reason" in read) {
      setRefused(`${read.filename}: ${read.reason}`);
      return;
    }
    setRefused(null);
    setSource(read.source);
    setFilename(read.filename ?? "");
    setKind("paste");
  };

  /* WD-10: the sections a builder can hide, listed once, `needed` on the ones the window can't save without. */
  const sections: OptionalSectionSpec[] = sent
    ? [
        { id: "from", name: COPY.whereFrom, needed: true },
        { id: "why", name: COPY.whySent, needed: true },
        { id: "sharing", name: COPY.sharing, needed: true },
        { id: "code", name: CODE_DIALOG_COPY.code, needed: true },
        { id: "facts", name: `${COPY.language} and ${COPY.licence}`, needed: true },
        { id: "goes", name: COPY.whereItGoes },
        { id: "permissions", name: COPY.permissions },
      ]
    : made
      ? [
          { id: "code", name: diff ? COPY.changesTo(inside.name) : CODE_DIALOG_COPY.code, needed: true },
          ...(earlier ? [{ id: "version", name: COPY.versionOf(inside.version, inside.name), needed: true }] : []),
          { id: "changed", name: COPY.changedAfter },
          { id: "outputs", name: "Outputs", needed: true },
          { id: "facts", name: COPY.language, needed: true },
          { id: "does", name: COPY.whatItDoes },
          { id: "use", name: COPY.useThisCode },
          { id: "permissions", name: COPY.permissions },
        ]
      : [
          { id: "code", name: CODE_DIALOG_COPY.code, needed: true },
          { id: "facts", name: COPY.language, needed: true },
          { id: "does", name: COPY.whatItDoes },
          { id: "use", name: COPY.useThisCode },
        ];
  const held: Record<string, boolean> = {
    goes: sentFilled(partNote),
    permissions: sentFilled(licence) || sentFilled(credit),
    changed: changedAfter !== null,
    does: sentFilled(purpose),
    use: sentFilled(needs) || sentFilled(happened),
  };

  const heading = (id: string, label: string, count?: ReactNode, extra?: ReactNode) => (
    <BlockHead label={label} id={`${uid}-${id}`} heading count={count}>
      {extra}
    </BlockHead>
  );

  const scan = (
    <>
      <Hint testId="code-scan">{found.length > 0 ? CODE_DIALOG_COPY.scanFound(found) : CODE_DIALOG_COPY.scanClear}</Hint>
      {typed && !readOnly ? <PastedPartField value={part} onChange={setPart} phone={phone} /> : null}
      <KeepOriginalField source={seed.from} changed={source !== seed.source} value={keep} onChange={setKeep} phone={phone} />
    </>
  );

  /* ── the code, as each place draws it ── */
  const codeBlock = (
    <HideSection key="code" id="code">
      <div data-main-input="" style={{ display: "contents" }}>
      <Block noRule>
        {diff && made ? (
          <>
            {heading("code", COPY.changesTo(inside.name), changesCounts(diff))}
            <SegmentedField<View> label={COPY.changesTo(inside.name)} items={[{ value: "changes", label: COPY.changesTab }, { value: "resulting", label: COPY.resultingTab }]} value={view} onChange={setView} phone={phone} testId="code-view" />
            {view === "changes" ? <ChangesWell lines={shownDiffLines(diff, wide ? null : 1)} /> : <CodeEditorField id={`${uid}-code`} testId="edit-code" value={source} onChange={setSource} ariaLabel={COPY.resultingTab} />}
            <Inline gap={16}>
              {view === "changes" ? <TextLink phone={phone} onClick={() => setWide((was) => !was)}>{wide ? COPY.showLess : COPY.showMore}</TextLink> : null}
              <TextLink phone={phone} onClick={() => void copy("resulting", resultingCodeOf(source))}>{COPY.copyResulting}</TextLink>
              <TextLink phone={phone} onClick={() => void copy("changes", patchOfChanges(diff))}>{COPY.copyChanges}</TextLink>
            </Inline>
            {scan}
          </>
        ) : (
          <>
            {heading("code", CODE_DIALOG_COPY.code, typed ? COPY.lines(lineCount(source)) : null, <>{sent && kind === "paste" ? <FileButton phone={phone} accept="text/*,.ts,.tsx,.js,.jsx,.mjs,.py,.sql,.json,.yml,.yaml,.sh,.html,.css,.md,.toml" onFiles={(list) => void take(list)} testId="code-files" inputLabel={COPY.sources.upload}>{COPY.sources.upload}</FileButton> : null}{typed ? <TextLink phone={phone} onClick={() => void copy("resulting", resultingCodeOf(source))}>Copy</TextLink> : null}</>)}
            {readOnly ? <CodeLines text={source} testId="code-read" label={CODE_DIALOG_COPY.code} /> : <CodeEditorField id={`${uid}-code`} testId="edit-code" value={source} onChange={setSource} />}
            {readOnly && kind === "repo" ? <Hint testId="code-read-from">{COPY.fromRepo(repo.commit.trim())}</Hint> : null}
            {scan}
            {made && !earlier && facts.basedOn && inside.changesOnly ? <Hint>{COPY.changesOnly}</Hint> : null}
          </>
        )}
        {refused ? <Hint>{refused}</Hint> : null}
        {copied ? <Hint testId="code-copied">{`${COPY.copied} · ${copied === "changes" ? COPY.copyChanges : COPY.copyResulting}`}</Hint> : null}
      </Block>
      </div>
    </HideSection>
  );

  /* ── Language and Licence, as rows ── */
  const languageRow = (
    <Block key="language">
      <BlockHead label={COPY.language} htmlFor={`${uid}-language`} />
      <PickMenu
        id={`${uid}-language`}
        label={COPY.language}
        options={CODE_LANGUAGES.map((value) => ({ value, label: CODE_DIALOG_COPY.languages[value] }))}
        value={language}
        onChange={(next) => {
          if (isCodeLanguage(next)) setChosen(next);
        }}
        phone={phone}
        field
      />
      <Hint testId="language-origin">{chosen ? "" : typed ? (codeLanguageFor(source, null) === language ? CODE_DIALOG_COPY.fromCode : CODE_DIALOG_COPY.fromName) : ""}</Hint>
    </Block>
  );

  const sourcePick = (
    <HideSection key="from" id="from">
      <Block noRule>
        {heading("from", COPY.whereFrom)}
        <SegmentedField<Source> label={COPY.whereFrom} items={(["paste", "upload", "step", "repo"] as const).map((value) => ({ value, label: COPY.sources[value] }))} value={kind} onChange={setKind} phone={phone} testId="code-source" />
        {kind === "repo" ? (
          <>
            <FieldInput phone={phone} mono aria-label="Repository" value={repo.repo} maxLength={300} placeholder="owner/shop" autoComplete="off" onChange={(event) => setRepo((was) => ({ ...was, repo: event.target.value }))} />
            <FieldInput phone={phone} mono aria-label="Path" value={repo.path} maxLength={300} placeholder="src/router.ts" autoComplete="off" onChange={(event) => setRepo((was) => ({ ...was, path: event.target.value }))} />
            <FieldInput phone={phone} mono aria-label="Commit" value={repo.commit} maxLength={300} placeholder="4f2a91c" autoComplete="off" onChange={(event) => setRepo((was) => ({ ...was, commit: event.target.value }))} />
            {repo.repo.trim() && repo.path.trim() ? (
              <CodeRow testId="code-source-row" name={filename.trim() || repo.path.split("/").pop() || repo.path} order={3} line={`${COPY.repoLine(repo.repo.trim(), repo.path.trim(), repo.commit.trim())} · Repository file`} action={<TextLink phone={phone} onClick={() => setRepo({ repo: "", path: "", commit: "" })}>{COPY.remove}</TextLink>} />
            ) : null}
          </>
        ) : null}
        {kind === "step" ? (
          earlierChoices.length === 0 ? (
            <Hint>No code or file from an earlier step yet.</Hint>
          ) : (
            <PickMenu<string>
              label={COPY.sources.step}
              options={earlierChoices.map((choice) => ({ value: choice.id, label: choice.name }))}
              value={fromNode || null}
              placeholder={COPY.sources.step}
              onChange={(next) => {
                const choice = earlierChoices.find((entry) => entry.id === next);
                setFromNode(next);
                if (choice) setSource(choice.source);
              }}
              phone={phone}
              field
            />
          )
        ) : null}
      </Block>
    </HideSection>
  );

  const doesText = (id: string, label: string, placeholder: string) => (
    <HideSection key={id} id={id}>
      <Block>
        {heading(id, label)}
        <FieldInput phone={phone} aria-label={label} value={purpose} maxLength={300} placeholder={placeholder} autoComplete="off" onChange={(event) => setPurpose(event.target.value)} />
      </Block>
    </HideSection>
  );

  const permissions = (
    <HideSection key="permissions" id="permissions">
      <Block>
        {heading("permissions", COPY.permissions)}
        <FieldInput phone={phone} aria-label={COPY.licence} value={licence} maxLength={200} placeholder={COPY.licence} autoComplete="off" onChange={(event) => setLicence(event.target.value)} />
        <FieldInput phone={phone} aria-label={CODE_DIALOG_COPY.credit} value={credit} maxLength={200} placeholder={CODE_DIALOG_COPY.credit} autoComplete="off" onChange={(event) => setCredit(event.target.value)} />
      </Block>
    </HideSection>
  );

  const useThis = (
    <HideSection key="use" id="use">
      <Block>
        {heading("use", COPY.useThisCode)}
        <FieldInput phone={phone} aria-label="What else does it need?" value={needs} maxLength={200} placeholder="What else does it need?" autoComplete="off" onChange={(event) => setNeeds(event.target.value)} />
        <FieldInput phone={phone} aria-label="What happened when you used it?" value={happened} maxLength={200} placeholder="What happened when you used it?" autoComplete="off" onChange={(event) => setHappened(event.target.value)} />
      </Block>
    </HideSection>
  );

  const used = inside.usedIn;
  const outputs = (
    <HideSection key="outputs" id="outputs">
      <Block>
        {heading("outputs", "Outputs", String(1))}
        <CodeRow
          testId="code-output-row"
          name={inside.name}
          order={made ? 1 : 0}
          line={used.length > 0 ? `Used in ${used.map((step) => `Step ${step.number}`).join(", ")} · Code` : `${inside.number} · Code · Made here`}
          onOpen={used.length > 0 && onOpen ? () => onOpen(used[0].id) : undefined}
        />
      </Block>
    </HideSection>
  );

  const versionRow =
    earlier && made ? (
      <HideSection key="version" id="version">
        <Block>
          {heading("version", COPY.versionOf(inside.version, inside.name))}
          <CodeRow testId="code-version-row" name={earlier.name} order={2} line={`${COPY.versionMadeBy(earlier.version, earlier.stepNumber)} · ${COPY.earlierVersion}`} onOpen={onOpen ? () => onOpen(earlier.id) : undefined} />
        </Block>
      </HideSection>
    ) : null;

  const changed = (
    <HideSection key="changed" id="changed">
      <Block>
        {heading("changed", COPY.changedAfter)}
        <SegmentedField<CodeChangedAfter> label={COPY.changedAfter} items={CODE_CHANGED_AFTER.map((value) => ({ value, label: COPY.changedAfterChoices[value] }))} value={changedAfter} onChange={setChangedAfter} phone={phone} testId="changed-after" />
        {changedAfter && changedAfter !== "none" ? (
          <>
            <BlockHead label={COPY.changedNote} htmlFor={`${uid}-note`} />
            <FieldInput phone={phone} id={`${uid}-note`} aria-label={COPY.changedNote} value={changedNote} maxLength={200} autoComplete="off" onChange={(event) => setChangedNote(event.target.value)} />
          </>
        ) : null}
      </Block>
    </HideSection>
  );

  return (
    <ModalForm phone={phone} missing={missing} blocked={tooLong || filename.length > CODE_FILENAME_MAX} onSubmit={submit} addLabel={MODAL_COPY.done}>
      {edit.before ? edit.before({ source, language, languageSet: Boolean(chosen), filename: filename.trim() || null, extras: {} }) : null}
      <HideScope sections={sections} values={held} scopeKey={edit.id}>
        {sent ? (
          <>
            {sourcePick}
            <HideSection key="why" id="why">
              <Block>
                {heading("why", COPY.whySent)}
                <FieldArea phone={phone} rows={2} titled={false} aria-label={COPY.whySent} value={purpose} maxLength={300} onChange={(event) => setPurpose(event.target.value)} />
              </Block>
            </HideSection>
            <HideSection key="sharing" id="sharing">
              <Block>
                {heading("sharing", COPY.sharing)}
                <SegmentedField<"whole" | "part" | "none"> label={COPY.sharing} items={[{ value: "whole", label: COPY.sharings.whole }, { value: "part", label: COPY.sharings.part }, { value: "none", label: COPY.sharings.notShared }]} value={shared} onChange={setShared} phone={phone} testId="code-sharing" />
              </Block>
            </HideSection>
          </>
        ) : null}
        {codeBlock}
        {versionRow}
        {made ? changed : null}
        {made ? outputs : null}
        <HideSection key="facts" id="facts">
          {languageRow}
          {sent ? (
            <Block>
              <BlockHead label={COPY.licence} htmlFor={`${uid}-licence`} />
              <FieldInput phone={phone} id={`${uid}-licence`} aria-label={COPY.licence} value={licence} maxLength={200} placeholder={COPY.licence} autoComplete="off" onChange={(event) => setLicence(event.target.value)} />
            </Block>
          ) : null}
        </HideSection>
        <HideButton />
        {sent ? (
          <HideSection key="goes" id="goes">
            <Block>
              {heading("goes", COPY.whereItGoes)}
              <FieldInput phone={phone} aria-label="Part of the file" value={partNote} maxLength={200} placeholder="Part of the file" autoComplete="off" onChange={(event) => setPartNote(event.target.value)} />
            </Block>
          </HideSection>
        ) : null}
        {!sent ? doesText("does", COPY.whatItDoes, inside.ownerNumber ? COPY.whatItDoesHint(inside.ownerNumber) : COPY.whatItDoes) : null}
        {!sent ? useThis : null}
        {sent || made ? permissions : null}
        <HiddenRow />
      </HideScope>
      {edit.after ? edit.after({ source, language, languageSet: Boolean(chosen), filename: filename.trim() || null, extras: {} }) : null}
    </ModalForm>
  );
}

export function CodeInsideDialog({ open, onOpenChange, inside, seed, earlierChoices, onOpen, edit }: CodeInsideDialogProps) {
  const phone = useIsPhone();
  const eyebrow = edit.eyebrow ?? [inside.number ? (inside.placeWords ? inside.number : stepLabel(inside.number)) : null, COPY.kind, inside.role === "sent" || inside.role === "made" ? inside.placeWords : null].filter(Boolean).join(" · ");
  return (
    <ModalShell open={open} onOpenChange={onOpenChange} title={edit.title} eyebrow={eyebrow} place={edit.place} nav={edit.nav} width={MODAL_WIDTH.standard} testId="edit-code-inside-dialog">
      <Form inside={inside} seed={seed} earlierChoices={earlierChoices} onOpen={onOpen} edit={{ ...edit, onSave: (input) => { edit.onSave(input); onOpenChange(false); } }} phone={phone} />
    </ModalShell>
  );
}

export default CodeInsideDialog;
