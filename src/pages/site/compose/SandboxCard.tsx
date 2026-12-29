/* CA-16 P5, CL-07: the classification window (`design/reference/classification/01-proposed-editor.jpg`).

   WHAT IT IS. Where the builder says what a build is and how it is filed. The internal names stay (`SandboxCard`,
   `data-testid="sandbox-card"`), so a link or a test that finds it still does.

   THE SHELL is the step windows' (WD-01): 440 wide, pinned at the top, the body scrolling once it reaches the screen, a phone's
   sheet under 768. The eyebrow says "Classification · Draft" or "· Build", then the build's title and its builder. The title is
   edited in the composer, never here.

   IT SAVES AS YOU GO. Every answer is written at once and is one step to undo; the footer says so, with Done. A correction of a
   worked-out answer waits for its reason (Decision 10).

   TOP TO BOTTOM. The gap question, one at a time. Card: the two lines cards draw (`cardLines`). About it. Results. Using it. To
   rebuild. Notices. Then the optional sections, hidden while empty (WD-10), by name at the foot.

   WHERE EACH ANSWER IS READ: `answers.ts`. WHAT EACH PRESS CHANGES: `classificationCardModel.ts`. Neither is decided here. */

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { Checkbox } from "@/components/brand/Checkbox";
import { Segmented } from "@/components/brand/Segmented";
import { hiddenFor, keepHidden, type OptionalSectionSpec } from "@/lib/build/optionalSections";
import { SUGGESTIONS_FROM_COPY, type SuggestionsFrom } from "@/lib/build/suggestionsFrom";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { t } from "@/lib/theme/tokens";
import { answerOf, disagreementOf, mustChooseAgain, oldAnswer } from "@/lib/classify/answers";
import { emptyClassification } from "@/lib/classify/facets";
import { cardLines, labelFor, underLine } from "@/lib/classify/lines";
import { PINNED_MAX } from "@/lib/classify/record";
import { mainKindOf, RESULT_MARK_COPY, type ResultRow } from "@/lib/classify/results";
import { suggestFor } from "@/lib/classify/suggest";
import { LIST_LABEL, type List } from "@/lib/classify/taxonomy";
import { isCustomEntry, type Classification, type Entry, type ToolEntry, type ToolRelation } from "@/lib/classify/types";
import { WELL } from "@/lib/theme/refinedControl";

import { AnswerPanel, choosable, Choice, ChoiceField, CostPanel } from "./ClassificationChoices";
import { ClassificationPicker } from "./ClassificationPicker";
import { AnswerRow, CLASSIFICATION_COPY, costDate, costWords, NOTICE_ROWS, REBUILD_ROWS, rowLabel, rowWords, USING_ROWS, WindowSection } from "./ClassificationRows";
import { applyDraft, correct, draftOf, setAnswer, setCost, setState, suggestedSensitiveUse, type ClassificationCardData, type ClassificationDraft } from "./classificationCardModel";
import { DESCRIPTION_MAX, UNTITLED } from "./composeModel";
import { HiddenRow, HideButton, HideScope, HideSection } from "./HideOptional";
import { MadeWithLine } from "./MadeWithLine";
import { ModalShell } from "./ModalFrame";
import { OptionalRow } from "./OptionalRows";
import { BlockHead, ELLIPSIS, FieldArea, FieldInput, HINT, LABEL, MODAL_PAD, MODAL_WIDTH, ModalInset, RecipeButton, Tag, TextLink, WindowFooter, bodyStyle, useModalInset } from "./modalRecipes";
import { PickMenu } from "./PickMenu";
import { text } from "./refinedStyles";
import { type ComposeViewProps } from "./ComposeView";
import { type ComposeDetailKey, type ComposeDetails } from "./MoreDetails";
import { space } from "@/lib/theme/space";
import { r } from "@/lib/theme/radius";
import { DM_MONO, textStep } from "@/lib/theme/type";
import { WrittenByTag } from "./ComposedPanel";

const SUMMARY_ID = "card-summary";

export type CardProps = Pick<
  ComposeViewProps,
  | "title"
  | "onTitle"
  | "titleError"
  | "titleLive"
  | "description"
  | "onDescription"
  | "audience"
  | "onAudience"
  | "audienceOptions"
  | "cover"
  | "adding"
  | "mediaError"
  | "accept"
  | "onFiles"
  | "onRemoveCover"
  | "madeWith"
  | "onToggleMadeWith"
  | "onAddMadeWith"
  | "details"
  | "onDetail"
  | "onTopicSourceSwitch"
  | "onSuggestionsFrom"
> & {
  /** CA-16: the classification, from the page. Absent: the Card shows only the title, the summary and the build details. */
  classification?: ClassificationCardData;
  /** MC-06 follow-up: the summary is as a connected tool wrote it. "Written by <tool>" shows under it until the builder edits it. */
  summaryWrittenBy?: { tool: string | null } | null;
};

export interface SandboxCardProps extends CardProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** A result's picture can be the cover: present only when a result has one. */
  onUseResultPicture?: () => void;
  phone: boolean;
  /** PT-05: closes the sheet and opens the Post tab. The Card no longer carries the cover line, so nothing here uses it. */
  onEditPost?: () => void;
}

export const CLASSIFICATION_CARD = "Classification";
/** SV-05 P7: the footer's status when the classification did not reach the database (CA-28's error form). */
export const NOT_SAVED_LINE = "Classification not saved";

export const WINDOW_WORDS = {
  card: "Card",
  made: "Made from the answers below.",
  empty: "Answer a question to fill the card.",
  suggested: "Suggested from the steps",
  codeHint: `Write code is how it was made, so it sits under ${CLASSIFICATION_COPY.madeWith}.`,
  chooseAgain: "Choose again",
  youSaid: (old: string) => `You said: ${old}`,
  addResult: "Add a result",
  notResults: "Not results",
  noResults: "No step has a result yet.",
  tickResults: "Tick the results that count.",
  changeKind: "Change kind",
  makeMain: "Make main",
  dismiss: "Dismiss",
  saved: "Saved",
  savedNow: "Saved \u00B7 just now",
  saving: "Saving",
  done: "Done",
  onCard: "On the card",
  toolRole: "What it did",
  addTool: "Add a tool, language or framework",
  remove: "Remove",
  addLanguage: "Add a language",
  inputsOutputs: "Inputs and outputs",
  buildDetails: "Build details",
  summary: "Summary",
} as const;

const RELATION_LABEL: Readonly<Record<Exclude<ToolRelation, "made_here">, string>> = { used: "Used", required: "Required", optional: "Optional", mentioned: "Only mentioned" };

/** A field: the recipe's block head (the label, and what sits on its right) over the control, 8 apart. */
function RefinedField({ id, label, right, children }: { id: string; label: string; right?: ReactNode; children: ReactNode }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: space[2], minWidth: 0 }}>
      <BlockHead label={label} htmlFor={id} count={right} />
      {children}
    </div>
  );
}

/** The Card's switch (the app's one switch look): UX-07's Others can start topics from this build. */
function CardSwitch({ on, onChange, phone, label }: { on: boolean; onChange: (on: boolean) => void; phone: boolean; label: string }) {
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      {...handlers}
      style={{ alignSelf: "flex-start", display: "flex", alignItems: "center", gap: space[2], minHeight: phone ? 44 : 32, padding: `0 ${space[1]}px`, margin: "0 -4px", border: 0, borderRadius: r.control, background: "transparent", cursor: "pointer", ...text(textStep.body, 400, t.text), ...ring(state.focusVisible) }}
    >
      <span aria-hidden="true" style={{ position: "relative", width: 36, height: 22, borderRadius: r.window, background: on ? t.evidence : t.line, flexShrink: 0 }}>
        <span style={{ position: "absolute", top: 3, left: 3, width: 16, height: 16, borderRadius: r.card, background: t.field, transform: on ? "translateX(14px)" : "none" }} />
      </span>
      {label}
    </button>
  );
}

function NumberInput({ id, label, value, whole, phone, onChange }: { id: string; label: string; value: string; whole?: boolean; phone: boolean; onChange: (value: string) => void }) {
  return (
    <RefinedField id={id} label={label}>
      <FieldInput id={id} phone={phone} type="number" inputMode={whole ? "numeric" : "decimal"} min={0} step={whole ? 1 : "any"} value={value} onChange={(event) => onChange(event.target.value)} />
    </RefinedField>
  );
}

/** UX-07 P6: the maker's opt-out, a publish-time setting, never a checklist item. */
export const TOPIC_SOURCE_LABEL = "Others can start posts from this build";
export const TOPIC_SOURCE_NOTE = "Off removes the option for everyone else. Existing posts keep their link and credit.";

function BuildDetails({ phone, details, onChange, onTopicSource, onSuggestionsFrom }: { phone: boolean; details: ComposeDetails; onChange: (key: ComposeDetailKey, value: string) => void; onTopicSource?: (on: boolean) => void; onSuggestionsFrom?: (from: SuggestionsFrom) => void }) {
  const money = (value: string) => (value.trim() ? `£${value}` : "");
  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      <OptionalRow phone={phone} filledText name="Known issue" description="What broke and how it was fixed" summary={details.symptom}>
        <RefinedField id="card-problem" label="Problem">
          <FieldArea id="card-problem" phone={phone} rows={2} value={details.symptom} placeholder="e.g. exiftool: command not found" onChange={(event) => onChange("symptom", event.target.value)} />
        </RefinedField>
        <RefinedField id="card-fix" label="Fix">
          <FieldArea id="card-fix" phone={phone} rows={2} value={details.resolution} placeholder="e.g. Install it first with brew install exiftool." onChange={(event) => onChange("resolution", event.target.value)} />
        </RefinedField>
      </OptionalRow>
      <OptionalRow phone={phone} filledText name="Build cost (£)" description="What it cost to make" summary={money(details.costSetup)}>
        <NumberInput id="card-build-cost-input" label="Build cost (£)" value={details.costSetup} phone={phone} onChange={(value) => onChange("costSetup", value)} />
      </OptionalRow>
      <OptionalRow phone={phone} filledText name="Ongoing cost per month (£)" description="What it costs to keep going" summary={money(details.costMonthly)}>
        <NumberInput id="card-running-cost-input" label="Ongoing cost per month (£)" value={details.costMonthly} phone={phone} onChange={(value) => onChange("costMonthly", value)} />
      </OptionalRow>
      <OptionalRow phone={phone} filledText name="Time to first result (minutes)" description="How soon someone sees it work" summary={details.firstResult.trim() ? `${details.firstResult} min` : ""}>
        <NumberInput id="card-first-result-input" label="Time to first result (minutes)" value={details.firstResult} whole phone={phone} onChange={(value) => onChange("firstResult", value)} />
      </OptionalRow>
      {onTopicSource ? (
        <OptionalRow phone={phone} filledText name="Posts" description={TOPIC_SOURCE_LABEL} summary={details.allowAsTopicSource === false ? "Off" : ""}>
          <CardSwitch on={details.allowAsTopicSource !== false} onChange={onTopicSource} phone={phone} label={TOPIC_SOURCE_LABEL} />
          <p data-testid="topic-source-note" style={{ margin: 0, ...text(textStep.meta, 400, t.label) }}>
            {TOPIC_SOURCE_NOTE}
          </p>
        </OptionalRow>
      ) : null}
      {onSuggestionsFrom && details.suggestionsFrom ? (
        <OptionalRow phone={phone} filledText name={SUGGESTIONS_FROM_COPY.name} description={SUGGESTIONS_FROM_COPY.description} summary={details.suggestionsFrom === "anyone" ? "" : SUGGESTIONS_FROM_COPY.choice[details.suggestionsFrom]}>
          <div style={{ display: "flex", maxWidth: "100%", overflowX: "auto" }}>
            <Segmented
              label={SUGGESTIONS_FROM_COPY.description}
              semantics="radio"
              size={phone ? 50 : 32}
              value={details.suggestionsFrom}
              onChange={onSuggestionsFrom}
              items={(["anyone", "following", "paused"] as const).map((value) => ({ value, label: SUGGESTIONS_FROM_COPY.choice[value] }))}
            />
          </div>
          <p style={{ margin: 0, ...text(textStep.meta, 400, t.label) }}>{SUGGESTIONS_FROM_COPY.note}</p>
        </OptionalRow>
      ) : null}
    </div>
  );
}

const DATA_NAME = { fontFamily: DM_MONO, fontSize: textStep.meta, lineHeight: "20px" } as const;

/* ── the card, as cards draw it ── */

function CardWell({ classification, mainKind, phone }: { classification: Classification; mainKind: string | null; phone: boolean }) {
  const lines = cardLines(classification, { mainKind });
  const { line1 } = lines;
  const under = underLine(lines);
  const cut = phone ? ELLIPSIS : { overflowWrap: "anywhere" as const };
  const empty = line1.length === 0 && under === "";
  return (
    <WindowSection title={WINDOW_WORDS.card} testId="card-preview">
      <div style={{ ...WELL, padding: space[3], borderRadius: r.control, display: "flex", flexDirection: "column", gap: space[1], minWidth: 0 }}>
        {empty ? <span style={{ ...HINT, lineHeight: "20px" }}>{WINDOW_WORDS.empty}</span> : null}
        {line1.length > 0 ? (
          <span data-testid="card-line-1" style={{ ...text(textStep.body, 500, t.text), lineHeight: "22px", ...cut }}>
            {line1.join(" \u00B7 ")}
          </span>
        ) : null}
        {under ? (
          <span data-testid="card-line-2" style={{ ...HINT, lineHeight: "20px", ...cut }}>
            {under}
          </span>
        ) : null}
      </div>
      <span style={{ ...HINT, lineHeight: "20px" }}>{WINDOW_WORDS.made}</span>
    </WindowSection>
  );
}

/* ── results ── */

function ResultLine({ row, data, phone }: { row: ResultRow; data: ClassificationCardData; phone: boolean }) {
  const [kinds, setKinds] = useState(false);
  const notes = [row.kind ? labelFor("built", row.kind) : null, row.main ? RESULT_MARK_COPY.main : row.why].filter(Boolean).join(" \u00B7 ");
  return (
    <li data-testid="result-row" style={{ borderTop: `1px solid ${t.controlBorder}`, padding: `${space[2]}px 0`, display: "flex", flexDirection: "column", gap: space[2], minWidth: 0 }}>
      <label style={{ display: "grid", gridTemplateColumns: "16px minmax(0, 1fr)", columnGap: space[3], alignItems: "start", minHeight: phone ? 44 : undefined, cursor: "pointer" }}>
        <Checkbox checked={row.counts === true} label={row.name} onChange={() => data.onResultCounts?.(row.id, row.counts !== true)} style={{ marginTop: 2 }} />
        <span style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: space[1], minWidth: 0 }}>
          <span data-testid="result-name" style={{ boxSizing: "border-box", maxWidth: "100%", display: "inline-block", padding: `0 ${space[2]}px`, borderRadius: r.chip, border: `1px solid ${t.evidence}`, color: t.evidence, ...DATA_NAME, ...ELLIPSIS }}>
            {row.name}
          </span>
          {notes ? <span style={{ ...HINT, lineHeight: "20px" }}>{notes}</span> : null}
          {row.suggested === true ? <Tag>{CLASSIFICATION_COPY.suggested}</Tag> : null}
        </span>
      </label>
      {row.counts === true ? (
        <div style={{ display: "flex", flexWrap: "wrap", gap: space[4], paddingLeft: 16 + space[3] }}>
          {row.main ? null : (
            <TextLink phone={phone} aria-label={`${WINDOW_WORDS.makeMain}: ${row.name}`} onClick={() => data.onResultMain?.(row.id)}>
              {WINDOW_WORDS.makeMain}
            </TextLink>
          )}
          <TextLink phone={phone} aria-label={`${WINDOW_WORDS.changeKind}: ${row.name}`} onClick={() => setKinds(!kinds)}>
            {WINDOW_WORDS.changeKind}
          </TextLink>
        </div>
      ) : null}
      {kinds && row.counts === true ? (
        <PickMenu
          field
          label={`Kind of ${row.name}`}
          options={choosable("built").map((value) => ({ value: value.id, label: value.label }))}
          value={row.kind}
          phone={phone}
          onChange={(kind) => {
            data.onResultKind?.(row.id, kind);
            setKinds(false);
          }}
        />
      ) : null}
    </li>
  );
}

function ResultsSection({ data, phone }: { data: ClassificationCardData; phone: boolean }) {
  const rows = data.results ?? [];
  const not = rows.filter((row) => row.counts === false || row.suggested === false);
  const list = rows.filter((row) => !not.includes(row));
  const counted = rows.filter((row) => row.counts === true).length;
  const ul = { listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", minWidth: 0 } as const;
  return (
    <WindowSection title={CLASSIFICATION_COPY.results} fact={counted > 0 ? String(counted) : undefined} action={data.onAddResult ? <TextLink phone={phone} onClick={data.onAddResult}>{WINDOW_WORDS.addResult}</TextLink> : undefined} testId="card-results">
      {rows.length === 0 || counted === 0 ? <span style={{ ...HINT, lineHeight: "20px" }}>{rows.length === 0 ? WINDOW_WORDS.noResults : WINDOW_WORDS.tickResults}</span> : null}
      {list.length > 0 ? (
        <ul aria-label={CLASSIFICATION_COPY.results} style={ul}>
          {list.map((row) => (
            <ResultLine key={row.id} row={row} data={data} phone={phone} />
          ))}
        </ul>
      ) : null}
      {not.length > 0 ? (
        <>
          <span id="card-not-results" style={{ ...LABEL, lineHeight: "20px", marginTop: space[2] }}>
            {WINDOW_WORDS.notResults}
          </span>
          <ul aria-labelledby="card-not-results" style={ul}>
            {not.map((row) => (
              <ResultLine key={row.id} row={row} data={data} phone={phone} />
            ))}
          </ul>
        </>
      ) : null}
    </WindowSection>
  );
}

/* ── made with ── */

const toolId = (tool: ToolEntry): string => (isCustomEntry(tool) ? `custom:${tool.custom}` : tool.id);

function MadeWith({ classification, phone, onStack, suggestions, line }: { classification: Classification; phone: boolean; onStack: (next: ToolEntry[]) => void; suggestions: ReturnType<typeof suggestFor>; line: ReactNode }) {
  const [open, setOpen] = useState<string | null>(null);
  const own = classification.declared.stack;
  const derived = classification.derived.stack;
  const ids = [...new Set([...(derived?.values ?? []), ...own.map(toolId)])];
  const pinned = own.filter((tool) => tool.pinned).length;
  const change = (id: string, patch: Partial<ToolEntry>) => {
    const have = own.find((tool) => toolId(tool) === id) ?? ((id.startsWith("custom:") ? { custom: id.slice(7) } : { id }) as ToolEntry);
    const next = Object.fromEntries(Object.entries({ ...have, ...patch }).filter(([, value]) => value !== undefined)) as unknown as ToolEntry;
    onStack(own.some((tool) => toolId(tool) === id) ? own.map((tool) => (toolId(tool) === id ? next : tool)) : [...own, next]);
  };
  return (
    <>
      <div>
        {ids.map((id) => {
          const mine = own.find((tool) => toolId(tool) === id);
          const inSteps = derived?.values.includes(id) ?? false;
          const relation = mine?.relation ?? derived?.relations?.[id];
          const name = labelFor("stack", id);
          const says = [mine?.role ? labelFor("tool-role", mine.role) : null, relation && relation !== "made_here" ? RELATION_LABEL[relation] : null].filter(Boolean).join(" \u00B7 ");
          return (
            <AnswerRow key={id} headed label={name} words={name} mark={mine?.pinned ? WINDOW_WORDS.onCard : null} lines={says ? [says] : []} phone={phone} open={open === id} onOpen={() => setOpen(open === id ? null : id)}>
              <div role="group" aria-label={`How ${name} was used`} style={{ display: "flex", flexWrap: "wrap", gap: space[1] }}>
                {(inSteps ? (["used", "required", "optional"] as const) : (["used", "required", "optional", "mentioned"] as const)).map((value) => (
                  <Choice key={value} label={RELATION_LABEL[value]} on={relation === value} phone={phone} onPress={() => change(id, { relation: value })} />
                ))}
                <Choice label={WINDOW_WORDS.onCard} on={Boolean(mine?.pinned)} dimmed={!mine?.pinned && pinned >= PINNED_MAX} phone={phone} onPress={() => change(id, { pinned: mine?.pinned ? undefined : true })} />
              </div>
              <RefinedField id={`card-role-${id}`} label={WINDOW_WORDS.toolRole}>
                <PickMenu id={`card-role-${id}`} field label={`${WINDOW_WORDS.toolRole}: ${name}`} options={choosable("tool-role").map((value) => ({ value: value.id, label: value.label }))} value={mine?.role ?? null} phone={phone} onChange={(role) => change(id, { role })} />
              </RefinedField>
              {inSteps ? null : (
                <TextLink phone={phone} aria-label={`${WINDOW_WORDS.remove} ${name}`} onClick={() => onStack(own.filter((tool) => toolId(tool) !== id))}>
                  {WINDOW_WORDS.remove}
                </TextLink>
              )}
            </AnswerRow>
          );
        })}
      </div>
      <ClassificationPicker id="card-stack" facet="stack" label={CLASSIFICATION_COPY.tools} entries={[]} suggestions={suggestions} phone={phone} placeholder={WINDOW_WORDS.addTool} onChange={(next) => next[0] && onStack([...own, next[0] as ToolEntry])} />
      {line}
    </>
  );
}

/* ── language ── */

const LANGUAGES = ["en", "cy", "es", "fr", "de", "pt", "it", "nl", "pl", "tr", "ar", "hi", "ur", "bn", "zh", "ja", "ko"];
const languageName = (tag: string): string => {
  try {
    return new Intl.DisplayNames(["en-GB"], { type: "language" }).of(tag) ?? tag;
  } catch {
    return tag;
  }
};

function LanguageChoices({ chosen, onChange, phone }: { chosen: readonly string[]; onChange: (next: string[]) => void; phone: boolean }) {
  return (
    <div role="group" aria-label={LIST_LABEL_LANGUAGE} style={{ display: "flex", flexWrap: "wrap", gap: space[1] }}>
      {[...new Set([...chosen, ...LANGUAGES])].map((tag) => (
        <Choice key={tag} label={languageName(tag)} on={chosen.includes(tag)} phone={phone} onPress={() => onChange(chosen.includes(tag) ? chosen.filter((one) => one !== tag) : [...chosen, tag])} />
      ))}
    </div>
  );
}
const LIST_LABEL_LANGUAGE = "Language";

/* ── the body ── */

/** The lists the register marks `more` or `specialist`, each an optional section of its own. */
const OPTIONAL_LISTS: readonly { id: string; name: string; lists: readonly List[] }[] = [
  { id: "app-pattern", name: LIST_LABEL["app-pattern"], lists: ["app-pattern"] },
  { id: "stage", name: LIST_LABEL.stage, lists: ["stage"] },
  { id: "deployment", name: LIST_LABEL.deployment, lists: ["deployment"] },
  { id: "reuse-terms", name: LIST_LABEL["reuse-terms"], lists: ["reuse-terms"] },
  { id: "inputs-outputs", name: WINDOW_WORDS.inputsOutputs, lists: ["input", "output"] },
  { id: "technique", name: "Techniques", lists: ["technique"] },
  { id: "method", name: "How it was built", lists: ["method"] },
  { id: "where-it-ran", name: LIST_LABEL["where-it-ran"], lists: ["where-it-ran"] },
];
const NEEDED = ["question", "card", "about", "results", "using", "rebuild", "notices"] as const;

const hiddenKey = (buildId: string | undefined): string => `classification:${buildId ?? "new"}`;
/** The builds whose empty optional sections have been hidden once this visit: Show all is not undone by opening the window again. */
const seeded = new Set<string>();

function CardBody(props: SandboxCardProps) {
  const { phone, classification: data, details } = props;
  const [draft, setDraft] = useState<ClassificationDraft>(() => draftOf(data?.stored ?? emptyClassification()));
  const [saving, setSaving] = useState<"idle" | "saving" | "saved" | "missing">("idle");
  const [openRow, setOpenRow] = useState<string | null>(null);
  /** The summary is no longer as a connected tool wrote it once it is typed in. */
  const [typed, setTyped] = useState(false);
  const pad = useModalInset();

  /* One save at a time, in the order pressed: each is one step to undo, and its "before" is the one just written. */
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const waiting = useRef(0);
  const save = data?.onSave;
  const change = (next: ClassificationDraft) => {
    setDraft(next);
    if (!save) return;
    waiting.current += 1;
    setSaving("saving");
    queue.current = queue.current.then(async () => {
      try {
        const done = await save(next);
        setSaving(done.missing || !done.written ? "missing" : "saved");
      } catch {
        setSaving("missing");
      } finally {
        waiting.current -= 1;
      }
    });
  };
  /* What is stored changed under the window (it was still loading, or Undo put it back): the answers follow it. */
  const storedJson = JSON.stringify(data ? draftOf(data.stored) : null);
  const seen = useRef(storedJson);
  useEffect(() => {
    if (seen.current === storedJson) return;
    seen.current = storedJson;
    if (data && waiting.current === 0) setDraft(draftOf(data.stored));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storedJson]);

  const c = useMemo(() => applyDraft(data?.stored ?? null, data?.derived ?? {}, draft), [data?.stored, data?.derived, draft]);
  const question = data?.questions.find((one) => !draft.dismissed.includes(one.id)) ?? null;
  const suggestions = useMemo(() => {
    const of = (facet: "field" | "task" | "stack") => (data ? suggestFor(facet, { texts: [props.title, props.description], prompts: data.texts, derived: data.derived, chosen: facet === "stack" ? [...draft.declared.stack, ...(data.derived.stack?.values ?? []).map((id) => ({ id }))] : draft.declared[facet] }) : []);
    return { field: of("field"), task: of("task"), stack: of("stack") };
  }, [data, props.title, props.description, draft.declared]);

  const answered = (list: List): boolean => answerOf(c, list).source !== "none" || mustChooseAgain(c, list);
  const summary = props.description;
  const detailsFilled = [details.symptom, details.resolution, details.costSetup, details.costMonthly, details.firstResult].some((value) => value.trim()) || details.allowAsTopicSource === false;
  const sections: OptionalSectionSpec[] = [
    ...NEEDED.map((id) => ({ id, name: id, needed: true })),
    { id: "made-with", name: CLASSIFICATION_COPY.madeWith },
    ...OPTIONAL_LISTS.map(({ id, name }) => ({ id, name })),
    { id: "language", name: LIST_LABEL_LANGUAGE },
    { id: "summary", name: WINDOW_WORDS.summary },
    { id: "details", name: WINDOW_WORDS.buildDetails },
  ];
  const values: Record<string, boolean> = {
    ...Object.fromEntries(OPTIONAL_LISTS.map(({ id, lists }) => [id, lists.some(answered)])),
    "made-with": (c.derived.stack?.values.length ?? 0) + c.declared.stack.length + props.madeWith.length > 0,
    language: c.declared.language.length > 0,
    summary: summary.trim() !== "",
    details: detailsFilled,
  };
  /* The empty optional sections start hidden, once a visit. */
  const key = hiddenKey(data?.buildId);
  useState(() => {
    const hidden = new Set(seeded.has(key) ? hiddenFor(key) : sections.filter((section) => !section.needed && !values[section.id]).map((section) => section.id));
    seeded.add(key);
    keepHidden(key, hidden);
    return null;
  });

  const suggestedUse = suggestedSensitiveUse(c);
  const row = (list: List, extra: { headed?: boolean } = {}) => {
    const label = extra.headed ? LIST_LABEL[list] : rowLabel(list);
    const { words, quiet, answer } = rowWords(c, list);
    const again = mustChooseAgain(c, list);
    const old = oldAnswer(c, list);
    const suggestion = list === "sensitive-use" ? suggestedUse : null;
    const disagrees = disagreementOf(c, list);
    const reason = c.disputes[list]?.reason;
    const lines = [...(list === "sensitive-use" && (answer.ids.length > 0 || suggestion) ? [CLASSIFICATION_COPY.notAssessed] : []), ...(again && old.length > 0 ? [WINDOW_WORDS.youSaid(old.join(", "))] : []), ...(reason ? [reason] : []), ...(disagrees ? [disagrees] : [])];
    const mark = answer.source === "corrected" ? CLASSIFICATION_COPY.corrected : again ? null : suggestion ? CLASSIFICATION_COPY.suggested : answer.source === "derived" && answer.from.length > 0 ? CLASSIFICATION_COPY.from(answer.from.length) : null;
    return (
      <AnswerRow
        key={list}
        label={label}
        headed={extra.headed}
        words={again ? WINDOW_WORDS.chooseAgain : suggestion ? labelFor("sensitive-use", suggestion) : words}
        quiet={quiet && !again && !suggestion}
        mark={mark}
        lines={lines}
        phone={phone}
        open={openRow === list}
        onOpen={() => setOpenRow(openRow === list ? null : list)}
        testId={`row-${list}`}
      >
        <AnswerPanel
          id={`card-${list}`}
          list={list}
          label={label}
          classification={c}
          phone={phone}
          onAnswer={(entries: Entry[]) => change(setAnswer(draft, list, entries))}
          onState={(state) => change(setState(draft, list, state))}
          onCorrect={(ids, why) => {
            change(correct(draft, list, ids, why));
            setOpenRow(null);
          }}
          onSource={
            data?.onSelectSource
              ? (id) => {
                  data.onSelectSource?.(id);
                  props.onOpenChange(false);
                }
              : undefined
          }
        />
      </AnswerRow>
    );
  };

  const cost = c.declared.cost_estimates[0] ?? null;
  const costAgain = mustChooseAgain(c, "cost");
  const costRow = (
    <AnswerRow
      key="cost"
      label={CLASSIFICATION_COPY.cost}
      words={cost ? costWords(cost) : costAgain ? WINDOW_WORDS.chooseAgain : rowWords(emptyClassification(), "payment").words}
      quiet={!cost && !costAgain}
      lines={cost ? [[costDate(cost), cost.workload].filter(Boolean).join(" \u00B7 ")].filter(Boolean) : []}
      phone={phone}
      open={openRow === "cost"}
      onOpen={() => setOpenRow(openRow === "cost" ? null : "cost")}
      testId="row-cost"
    >
      <CostPanel key={cost?.checked ?? "none"} cost={cost} monthly={details.costMonthly || undefined} phone={phone} onChange={(next) => change(setCost(draft, next))} />
    </AnswerRow>
  );

  const about = (list: "field" | "task" | "use-context", chosen: readonly Entry[], offered: readonly string[], hint: string | null) => {
    const old = oldAnswer(c, list);
    const again = mustChooseAgain(c, list);
    return (
      <ChoiceField
        id={`card-${list}`}
        list={list}
        label={rowLabel(list)}
        chosen={chosen}
        offered={offered}
        why={again ? WINDOW_WORDS.chooseAgain : offered.length > 0 && list !== "use-context" ? WINDOW_WORDS.suggested : null}
        hint={again ? WINDOW_WORDS.youSaid(old.join(", ")) : hint}
        phone={phone}
        onChange={(next) => change(setAnswer(draft, list, next))}
      />
    );
  };
  const codeMade = (c.derived.modality?.values ?? []).includes("text-to-code") && !draft.declared.task.some((entry) => !isCustomEntry(entry) && entry.id === "create.code");

  const status = saving === "missing" ? NOT_SAVED_LINE : saving === "saving" ? WINDOW_WORDS.saving : saving === "saved" ? WINDOW_WORDS.savedNow : WINDOW_WORDS.saved;

  return (
    <>
      <div data-testid="card-body" data-first-focus="" tabIndex={-1} style={{ ...bodyStyle(phone), outline: "none", padding: `0 0 ${space[6]}px`, display: "flex", flexDirection: "column" }}>
        <HideScope sections={sections} values={values} scopeKey={key}>
          {data ? (
            <>
              <HideSection id="question">
                {question ? (
                  <div data-testid="card-question" style={{ padding: `${space[6]}px ${pad}px 0` }}>
                    <div style={{ ...WELL, padding: space[4], borderRadius: r.control, display: "flex", flexDirection: "column", gap: space[3] }}>
                      <span style={{ ...text(textStep.body, 400, t.text), lineHeight: "22px" }}>{question.text}</span>
                      <div style={{ display: "flex", alignItems: "center", gap: space[3] }}>
                        <RecipeButton
                          small
                          phone={phone}
                          onClick={() => {
                            data.onAction?.(question.action, question);
                            props.onOpenChange(false);
                          }}
                        >
                          {question.actionLabel}
                        </RecipeButton>
                        <TextLink phone={phone} onClick={() => change({ ...draft, dismissed: [...draft.dismissed, question.id] })}>
                          {WINDOW_WORDS.dismiss}
                        </TextLink>
                      </div>
                    </div>
                  </div>
                ) : null}
              </HideSection>
              <HideSection id="card">
                <CardWell classification={c} mainKind={mainKindOf(data.results ?? [])} phone={phone} />
              </HideSection>
              <HideSection id="about">
                <WindowSection title={CLASSIFICATION_COPY.about} testId="card-about">
                  {about("field", c.declared.field, suggestions.field.map((value) => value.id), null)}
                  {about("task", c.declared.task, suggestions.task.map((value) => value.id), codeMade ? WINDOW_WORDS.codeHint : null)}
                  {about("use-context", c.declared.use_context, choosable("use-context").map((value) => value.id), null)}
                </WindowSection>
              </HideSection>
              <HideSection id="results">
                <ResultsSection data={data} phone={phone} />
              </HideSection>
              <HideSection id="using">
                <WindowSection title={CLASSIFICATION_COPY.using}>
                  <div>{USING_ROWS.map((list) => row(list))}</div>
                </WindowSection>
              </HideSection>
              <HideSection id="rebuild">
                <WindowSection title={CLASSIFICATION_COPY.rebuild}>
                  <div>{REBUILD_ROWS.map((list) => (list === "cost" ? costRow : row(list)))}</div>
                </WindowSection>
              </HideSection>
              <HideSection id="notices">
                <WindowSection title={CLASSIFICATION_COPY.notices}>
                  <div>{NOTICE_ROWS.map((list) => row(list))}</div>
                </WindowSection>
              </HideSection>
              <HideSection id="made-with" headTop={space[8]}>
                <WindowSection title={CLASSIFICATION_COPY.madeWith} testId="card-made-with">
                  <MadeWith
                    classification={c}
                    phone={phone}
                    suggestions={suggestions.stack}
                    onStack={(next) => change({ ...draft, declared: { ...draft.declared, stack: next } })}
                    line={<MadeWithLine phone={phone} chips={props.madeWith} hasSessions={props.madeWith.some((chip) => chip.kind !== "entry")} onToggle={props.onToggleMadeWith} onAdd={props.onAddMadeWith} />}
                  />
                </WindowSection>
              </HideSection>
              {OPTIONAL_LISTS.map(({ id, name, lists }) => (
                <HideSection key={id} id={id} headTop={space[8]}>
                  <WindowSection title={name}>
                    <div>{lists.map((list) => row(list, { headed: lists.length === 1 }))}</div>
                  </WindowSection>
                </HideSection>
              ))}
              <HideSection id="language" headTop={space[8]}>
                <WindowSection title={LIST_LABEL_LANGUAGE}>
                  <LanguageChoices chosen={c.declared.language} phone={phone} onChange={(language) => change({ ...draft, declared: { ...draft.declared, language } })} />
                </WindowSection>
              </HideSection>
            </>
          ) : null}
          <HideSection id="summary" headTop={space[8]}>
            <WindowSection title={WINDOW_WORDS.summary}>
              <FieldArea id={SUMMARY_ID} aria-label={WINDOW_WORDS.summary} titled={false} phone={phone} rows={2} value={summary} maxLength={DESCRIPTION_MAX} placeholder="e.g. Answers customer questions from the help centre using keyword and vector search together" onChange={(event) => {
                  setTyped(true);
                  props.onDescription(event.target.value);
                }} />
              <span style={{ ...HINT, lineHeight: "20px" }}>{`${summary.length} / ${DESCRIPTION_MAX}`}</span>
              {props.summaryWrittenBy && !typed && summary.trim() ? (
                <div style={{ display: "flex" }}>
                  <WrittenByTag tool={props.summaryWrittenBy.tool} />
                </div>
              ) : null}
            </WindowSection>
          </HideSection>
          <HideSection id="details" headTop={space[8]}>
            <WindowSection title={WINDOW_WORDS.buildDetails}>
              <BuildDetails phone={phone} details={details} onChange={props.onDetail} onTopicSource={props.onTopicSourceSwitch} onSuggestionsFrom={props.onSuggestionsFrom} />
            </WindowSection>
          </HideSection>
          <HideButton />
          <HiddenRow />
        </HideScope>
      </div>
      <WindowFooter status={data ? status : WINDOW_WORDS.saved} statusTestId="card-status" phone={phone}>
        <RecipeButton phone={phone} onClick={() => props.onOpenChange(false)}>
          {WINDOW_WORDS.done}
        </RecipeButton>
      </WindowFooter>
    </>
  );
}

export function SandboxCard(props: SandboxCardProps) {
  const handle = props.classification?.maker?.handle;
  return (
    <ModalShell open={props.open} onOpenChange={props.onOpenChange} eyebrow={CLASSIFICATION_COPY.eyebrow(Boolean(props.titleLive))} title={props.title.trim() || UNTITLED} place={handle ? `@${handle}` : undefined} width={MODAL_WIDTH.standard} testId="sandbox-card">
      <ModalInset.Provider value={props.phone ? 0 : MODAL_PAD}>
        <CardBody {...props} />
      </ModalInset.Provider>
    </ModalShell>
  );
}

export default SandboxCard;
