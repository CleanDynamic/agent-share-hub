/* UI-P67 — the full prompt window: one prompt, whole.

   For the maker (the title is a field) and, from UI-P73, for readers (the
   title is the heading and nothing can be changed). It is a Radix Dialog, so
   focus is trapped, Escape closes and the page behind is inert; opening puts
   focus on the text box, and closing returns it to whatever opened the window.

   PURE. Steps in, intentions out: the page owns which prompt is open
   (`openId`) and what a title write does (`onTitle`, `setStepTitle`). The
   window moves between prompts with ← and → through `onNavigate`, but never
   while a field has focus, so the arrows still move the cursor in the title.

   A title the maker did not type stays the default: an empty field saves as
   "" and the page puts the default back (DATA §1). Nothing here names a
   prompt for the maker.

   THE REFINED LOOK (UI-P94, `refined/{dusk,noon}/prompt-window.html`). Under
   `useLook() === "refined"` the same window, names, keys and handlers are
   drawn by `RefinedBody`: the window recipe 760 wide, radius 12, padding
   `20px 24px`, gap 16, over `--scrim`, no blur. An eyebrow heading and the
   boxed 28 close; the title field in a well 44 high (16/500, a `pencil` glyph
   in `--label`) and its hint 12 `--label`; the model as a `ModelTag` among
   the facts; the text in a well 320 high (padding 16, 14.5/25, its edge
   `--selected-edge` while focused, no fade); the words and Copy prompt
   (secondary 28); Uses as tile chips; a footer under `--hairline-module` with
   ghost ← previous and next →, the hint centred 12 `--label`, and Done
   (primary 30). Only the look branches: `bodyFacts` is shared.

   CA-15b: drawn from `modalRecipes` as the board "Prompt window" draws it, 640 wide: the header (the place, the title field
   and Rename; the grey line; Previous prompt, Next prompt and Close), a "Prompt" block ("48 words", Copy prompt, the text in
   a 5-row area), a "Response" block ("240 of 4,000 characters"), the Optional section (Model settings, Variables) and the
   footer ("Esc Close · ← → Previous or next prompt", Done). */

import { SaidAboveProvider, repeats, useSaidAbove } from "@/lib/build/saidAbove";
import { saidByStep } from "@/lib/build/saidSources";
import { STEP_KIND_COPY } from "@/lib/build/stepKind";
import * as Dialog from "@radix-ui/react-dialog";
import { Fragment, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";

import { useWindowFocus } from "@/lib/focus/windowFocus";

import { Button } from "@/components/brand/Button";
import { LiveRegion, useAnnouncer } from "@/components/brand/LiveRegion";
import { VISUALLY_HIDDEN } from "@/components/brand/VisuallyHidden";
import { useIsPhone } from "@/components/shell/useMinWidth";
import { useKeyboardInset } from "@/components/phone/useKeyboardInset";
import { ChangedText } from "@/components/build/ChangedText";
import { CodeLines } from "@/components/code/CodeLines";
import { SHAPE_HOW_LABEL, shapeFragment, type OutputShape } from "@/lib/build/answerShape";
import { addRange, bracketed, changesLine, rangeAt, removeRange, type ChangeRange } from "@/lib/build/changes";
import { REPLY_MAX } from "@/lib/build/composePrompts";
import { groupKind, groupOfStep, KIND_NAME, stepLabel, stepTitle, TITLE_MAX, type SessionGroup, type Step } from "@/lib/build/graph";
import { SUBAGENT_FACT_COPY, subagentFactsIn } from "@/lib/build/stepModels";
import { metaLine, sentModelOf, type Attachment } from "@/lib/build/attachments";
import { effectiveSettings } from "@/lib/build/effectiveSettings";
import { routeOf, type RouteBuild } from "@/lib/build/route";
import { REPLY_KINDS, REPLY_KIND_COPY, replyLabelOf, type ReplyKind } from "@/lib/build/replyKind";
import { placeDate } from "@/lib/build/windowPlace";
import { isMessage } from "@/lib/build/copyTogether";
import { AttachedSection } from "./AttachedSection";
import { BuildsLink } from "./BuildsLink";
import { RecordedIn, useDefined } from "./DefinedLinks";
import { GroupCrumb } from "./groupTrail";
import { useStepReachValue } from "./StepReach";
import { STEP_REBUILDS_COPY } from "@/lib/build/stepRebuilds";
import { pieceAddress } from "@/lib/build/addresses";
import { Link } from "react-router-dom";
import { MessageMetaLine, ReaderAttachmentStrip } from "./AttachmentStrip";
import { PromptContextFields } from "./PromptContextFields";
import { SessionSettingsLine } from "./SessionSettingsLine";
import { toolFor } from "@/lib/tools/registry";
import { ExpandButton, PromptReaderSections, boxTitleOf, readerSectionsOf, READER_SECTION_COPY } from "./readerSections";
import { Notepad } from "@/components/brand/Notepad";
import type { CustomEntry } from "@/lib/build/customEntry";
import { EFFORTS, EFFORT_LABEL, SETTINGS_INSTRUCTIONS_MAX, TRIGGER_EVENT_MAX, VARIABLE_DESCRIPTION_MAX, markVariable, variablesFor, type Effort, type PromptSettings } from "@/lib/build/tileExtras";
import { modelLabel } from "@/lib/models/registry";
import { t } from "@/lib/theme/tokens";
import { FIGTREE, textStep } from "@/lib/theme/type";
import { ModelPicker } from "@/pages/site/compose/ModelPicker";
import { PromptModelsField, listsModels } from "@/pages/site/compose/PromptModelsField";
import { RanAsFields } from "@/pages/site/compose/RanAsFields";
import { RouteField } from "@/pages/site/compose/RouteField";
import { ToolsUsedField } from "@/pages/site/compose/ToolsUsedField";
import { DetailRows } from "@/pages/site/compose/OptionalRows";
import { HideButton, HiddenRow, HideScope, HideSection } from "@/pages/site/compose/HideOptional";
import type { OptionalSectionSpec } from "@/lib/build/optionalSections";
import { OptionalField, summaryOf } from "@/pages/site/compose/OptionalSection";
import { EYEBROW } from "@/pages/site/compose/refinedStyles";
import { Block, BlockHead, Count, FactList, FactRow, FieldArea, FieldInput, Hint, IconSquare, Inline, MODAL_PAD, MODAL_WIDTH, ModalInset, useModalInset, RecipeButton, Row, SegmentedField, TextLink, TITLE, WINDOW_COPY, WindowFooter, WindowHeader, areaStyle, bodyStyle, BUTTON_PAD, BUTTON_PAD_SMALL_TEXT, LAYER, scrimAt, stepSheetStyle, windowPlacement } from "@/pages/site/compose/modalRecipes";
import { windowEyebrowOf, windowPlaceLineOf, windowPlaceSaidOf } from "@/lib/build/windowPlace";

import type { PromptView } from "@/pages/site/compose/DetailsPanel";
import { PromptEdits, type PromptEditHandlers } from "@/pages/site/compose/editKit";

import { JOB_COPY } from "@/lib/build/teamFields";
import { JobBody, agentOfPrompt, jobSummary } from "./JobFields";
import { useResolvedTheme } from "@/contexts/ThemeContext";
import { InputsSection, OutputsSection, UsedInChips } from "./EdgeSections";
import { fileInk } from "@/pages/site/compose/canvasRecipes";
import { BackToNote, FromPostNote, PartOfSection } from "./PartWindow";
import { edgeTarget, EDGES_COPY, everyStep, outputNameOf, stepEdgesOf, type EdgeContext } from "@/lib/build/stepEdges";
import { refTo } from "@/lib/build/thread";
import { EditEdges } from "@/pages/site/compose/editEdges";
import { ShareWhatYouGot, useSayCopied } from "./justCopied";
import { CommentsHeaded, CreditLine, EditAction, STEP_WINDOW_COPY, StepConversation, WindowCommentCount, useStepWindowKit } from "./stepWindowKit";
import { space, size } from "@/lib/theme/space";
import { r } from "@/lib/theme/radius";
import { DONE, COPY_TEXT_FAILED } from "@/lib/copy/copy";
import { VALUE_SOURCE_COPY } from "@/lib/build/valueSource";

export type FullPromptMode = "maker" | "reader";

export interface FullPromptWindowProps {
  steps: readonly Step[];
  /** The step that is open; null or an id that is not a prompt keeps the window closed. */
  openId: string | null;
  mode: FullPromptMode;
  /** Maker mode: save a title; "" puts the default back. */
  onTitle?: (id: string, title: string) => void;
  onClose: () => void;
  /** Move to another prompt (← →). Absent, the arrows and the two buttons are left out. */
  onNavigate?: (id: string) => void;
  /** SW-02 P4: a row of "Sent with it" or "Step 2": open that piece's window, as a link's `to`. Absent: the rows do nothing. */
  onGo?: (to: string) => void;
  /** The build's sessions, for the "Session {n} · {tool}" chips. */
  groups?: readonly SessionGroup[];
  /** File and tool names, by node id, for the Inputs rows. */
  names?: Readonly<Record<string, string>>;
  /** WD-04: the files each step made, by step id, as the List draws them under it: the window's Outputs say "Made here" or where they are used. */
  outputs?: EdgeContext["outputs"];
  /** CA-05 P1, maker mode: save the words a reader changes in a prompt; an empty list takes them off. */
  onChanges?: (id: string, ranges: ChangeRange[]) => void;
  /** CA-12 P12, maker mode: save what came back for a prompt; an empty text takes it off. */
  onReply?: (id: string, reply: string) => void;
  /** WD-05, maker mode: say whether the response is the model's words (`verbatim`) or the builder's summary (`summary`). */
  onReplyKind?: (id: string, kind: ReplyKind) => void;
  /** CA-15 P2, maker mode: save a prompt's model settings and variables (`payload.settings`, `payload.variables`); null takes one off. */
  onExtras?: (id: string, patch: Record<string, unknown>) => void;
  /** CA-15 P2, maker mode: replace a prompt's text ("Mark selection as a variable"). */
  onText?: (id: string, text: string) => void;
  /** Reader mode (UI-P74): the "Before you send it" panel for a step, under the text, in place of the plain lines. */
  renderBefore?: (step: Step) => ReactNode;
  /** CA-06 P3: opened from a link in the post; the footer offers Back to the post. */
  fromPost?: boolean;
  onBackToPost?: () => void;
  /** SW-03a P6: a tile's window opened from its address: the footer offers "Back to Step 2". */
  backTo?: { label: string; onBack: () => void } | null;
  /** CA-06 P3: called as the window closes, instead of putting focus back where it was. */
  onCloseAutoFocus?: (event: Event) => void;
  /** CA-18, maker mode: the prompt as Details reads it, and what changes it: Model, How it was run, Uses and Makes. Absent: those are not drawn. */
  details?: (id: string) => PromptView | null;
  handlers?: PromptEditHandlers;
  /** Maker mode: files picked, pasted or dropped onto the window, attached to the prompt in the order given. Absent: no Attached section. */
  onAttach?: (id: string, files: File[]) => void;
  /** Maker mode: the prompt's attachments in a new order (File node ids). */
  onOrderAttachments?: (id: string, order: string[]) => void;
  /** Maker mode: remove an attachment (its File node and its media). */
  onRemoveAttachment?: (id: string, fileId: string) => void;
  /** Maker mode: an attachment's note or captured day. */
  onAttachmentExtras?: (fileId: string, patch: Record<string, unknown>) => void;
  /** RT-06, maker mode: "Add a subagent", which opens its own window. Absent: no row. */
  onAddSubagent?: (id: string) => void;
  /** Maker mode: crop or blur an attached picture. */
  onEditPicture?: (attachment: Attachment) => void;
}

export const FULL_PROMPT_COPY = {
  copied: DONE.copied,
  copy: "Copy",
  copyAria: (place: string) => `Copy the prompt of ${place}`,
  /** F30 (D5), WD-01 (Decision 4): the window writes on every change, so its one button, unfilled, closes it, and "Saved" stands at
      the footer's left after each write. */
  close: "Done",
  /** The footer button's accessible name: the header's square is already "Close". */
  closeWindow: "Done, close the window",
  saved: DONE.saved,
  previous: "Previous step",
  next: "Next step",
  addSubagent: "Add a subagent",
  readerChanges: "A reader changes this",
  keepAsWritten: "Keep as written",
  prompt: "Prompt",
  response: REPLY_KIND_COPY.response,
  titlePlaceholder: "Untitled prompt",
  /** WD-05: the body's Facts section, and the builder's last section named for what it holds. */
  facts: "Facts",
  harness: "Harness",
  date: "Date",
  moreDetails: "More details: settings, event, context, variables",
  fromSession: (n: number) => `from Session ${n}`,
  rename: "Rename prompt",
  modelSettings: "Model settings",
  model: "Model",
  effort: "Reasoning effort",
  instructions: "Custom instructions or project knowledge that applied",
  variables: "Variables",
  variablesLine: "Format: {company name}",
  noVariablesCount: "No variables yet",
  wordCount: (n: number) => `${n.toLocaleString("en-GB")} ${n === 1 ? "word" : "words"}`,
  replyCount: (n: number) => `${n.toLocaleString("en-GB")} / ${REPLY_MAX.toLocaleString("en-GB")}`,
  markVariable: "Mark selection as a variable",
  context: "Web search, memory and project files",
} as const;


const flatten = (steps: readonly Step[]): Step[] => steps.flatMap((step) => [step, ...flatten(step.children)]);

const isInstructions = (step: Pick<Step, "id">): boolean => step.id.endsWith(":instructions");

/** The prompts the window moves between: every step with a text of its own, in order. */
export function windowPrompts(steps: readonly Step[]): Step[] {
  return flatten(steps).filter((step) => step.kind === "prompt");
}

/** The prompts either side of `id`: null at either end. */
export function neighbours(prompts: readonly Step[], id: string): { previous: Step | null; next: Step | null } {
  const at = prompts.findIndex((step) => step.id === id);
  if (at < 0) return { previous: null, next: null };
  return { previous: prompts[at - 1] ?? null, next: prompts[at + 1] ?? null };
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** What both looks say about a step: its neighbours, its facts, what it uses and what it goes into. */
function bodyFacts(props: FullPromptWindowProps, step: Step, prompts: readonly Step[]) {
  const { steps, groups = [], names = {} } = props;
  const { previous, next } = neighbours(prompts, step.id);
  const place = prompts.findIndex((candidate) => candidate.id === step.id) + 1;
  const instructions = isInstructions(step);

  const group = groupOfStep(groups, step);
  // SW-02 (README Decision 10): positions count groups: "2 of 4 in Session 2" counts the session's steps, whatever their kind.
  const sessionPrompts = group ? group.stepNumbers : [];
  const inSession = sessionPrompts.indexOf(step.number) + 1;
  // SW-01 P3: what the step ran with, read the one way (`effectiveSettings`): its own override, else the nearest earlier one in its
  // session, else the session's. A step outside the window's steps (none) reads its own fields as before.
  const settings = effectiveSettings({ steps, groups }, step.id);
  const tool = settings?.tool ?? group?.tool ?? step.tool;
  const model = settings ? settings.model : step.settings?.model || step.model || group?.model || null;
  /** F56: the step's identifier, "Step 11", the window's name for what it holds. WD-01: its header's lines are `windowPlace`'s. */
  const name = stepLabel(step.number);

  const all = flatten(steps);
  // The attachments are the window's Attached section (a reader's strip), so they are not named again as inputs.
  const attached = new Set((step.attachments ?? []).map((attachment) => attachment.id));
  const uses = step.uses.filter((use) => !(use.kind === "file" && attached.has(use.node_id))).flatMap((use) => {
    if (use.kind === "output") {
      const from = all.find((candidate) => candidate.id === use.node_id);
      return from ? [{ key: `${use.kind}:${use.node_id}`, label: stepTitle(from), paste: `${stepLabel(from.number)} · ${stepTitle(from)}` }] : [];
    }
    const name = names[use.node_id];
    return name ? [{ key: `${use.kind}:${use.node_id}`, label: name, paste: use.kind === "file" ? `Attach ${name}` : null }] : [];
  });
  // SW-01 P4: in a chat harness's session, a prompt continues the chat after the prompt before it.
  const chat = settings?.session && toolFor(settings.session.tool)?.kind === "chat";
  const earlierPrompts = group ? group.stepNumbers.slice(0, Math.max(0, group.stepNumbers.indexOf(step.number))).filter((number) => steps.find((candidate) => candidate.number === number)?.kind === "prompt") : [];
  const continuesAfter = chat && earlierPrompts.length > 0 ? stepLabel(earlierPrompts[earlierPrompts.length - 1]) : null;
  return { settings, continuesAfter, previous, next, place, name, instructions, tool, model, uses, group, inSession, sessionTotal: sessionPrompts.length };
}

/* ── the refined look (UI-P94) ── */

const geist = (size: number, weight: 400 | 500, color: string): CSSProperties => ({ fontFamily: FIGTREE, fontSize: size, fontWeight: weight, lineHeight: "normal", color });


/** A reference: the tile's fill and edge, 22 high, radius 4, 11.5. */
/**
 * The global field rule paints every input with `--recess` and a border, marked important; the title's input sits in
 * a well of its own, so it is drawn bare the only way that outranks the rule: an important inline declaration.
 */
function bare(element: HTMLInputElement | null) {
  if (!element) return;
  element.style.setProperty("background", "transparent", "important");
  element.style.setProperty("border-width", "0", "important");
  element.style.setProperty("box-shadow", "none", "important");
}

/** CA-15 P2, CA-15b: the editable title, a field and Rename; only the maker can change it. WD-01: the field holds the title at the
    window title's 20/500; the prompt's number is the eyebrow's. */
function RefinedTitleField({ step, onTitle, phone }: { step: Step; onTitle: (id: string, title: string) => void; phone: boolean }) {
  const [draft, setDraft] = useState(step.title ?? "");
  const field = useRef<HTMLInputElement | null>(null);
  const save = () => {
    if (draft.trim() !== (step.title ?? "")) onTitle(step.id, draft);
  };
  return (
    <Inline>
      <span style={{ flex: "1 1 0", minWidth: 0 }}>
        <FieldInput
          phone={phone}
          ref={field}
          data-testid="prompt-title-field"
          headline
          aria-label="Title"
          value={draft}
          maxLength={TITLE_MAX}
          placeholder={FULL_PROMPT_COPY.titlePlaceholder}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={save}
          onKeyDown={(event) => {
            // Esc closes the window and unmounts the field before it can blur, so it saves here too.
            if (event.key === "Escape") save();
            if (event.key === "Enter") {
              event.preventDefault();
              save();
            }
          }}
        />
      </span>
      <IconSquare glyph="pencil" label={FULL_PROMPT_COPY.rename} phone={phone} onClick={() => field.current?.focus()} />
    </Inline>
  );
}

/** The offset of a point in the box's text, counted the way the text is stored. */
function offsetIn(root: HTMLElement, node: Node, offset: number): number {
  const range = document.createRange();
  range.selectNodeContents(root);
  range.setEnd(node, offset);
  return range.toString().length;
}

/** What is selected in the box, trimmed of the spaces either side, or null when nothing is. */
function selectionIn(root: HTMLElement, text: string): ChangeRange | null {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0 || !selection.anchorNode || !selection.focusNode) return null;
  if (!root.contains(selection.anchorNode) || !root.contains(selection.focusNode)) return null;
  const a = offsetIn(root, selection.anchorNode, selection.anchorOffset);
  const b = offsetIn(root, selection.focusNode, selection.focusOffset);
  let start = Math.min(a, b);
  let end = Math.max(a, b);
  if (start === end) return { start, end };
  while (start < end && /\s/.test(text[start] ?? "")) start += 1;
  while (end > start && /\s/.test(text[end - 1] ?? "")) end -= 1;
  return end > start ? { start, end } : null;
}

/** The text, whole, in a well: scrolls and keeps its line breaks; its edge is `--selected-edge` while it has focus. */
function RefinedTextBox({ text, changes, boxRef, phone, onPick, plain = false }: { /** WD-05: a reader reads the prompt as plain text, never a box. */ plain?: boolean; text: string; changes?: readonly ChangeRange[]; boxRef: React.RefObject<HTMLDivElement | null>; phone: boolean; onPick?: (selection: ChangeRange | null) => void }) {
  const [focused, setFocused] = useState(false);
  const pick = () => {
    if (boxRef.current && onPick) onPick(selectionIn(boxRef.current, text));
  };
  return (
    <div
      ref={boxRef}
      tabIndex={0}
      role="region"
      aria-label="Full prompt text"
      data-testid="full-prompt-text"
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      onMouseUp={pick}
      onKeyUp={pick}
      style={
        plain
          ? { ...geist(textStep.body, 400, t.text), lineHeight: "22px", outline: "none", whiteSpace: "pre-wrap", overflowWrap: "anywhere", minWidth: 0, borderRadius: r.control, ...(focused ? { boxShadow: `0 0 0 2px ${t.focusRing}` } : null) }
          : {
              ...areaStyle(phone, 5),
              ...(focused ? { borderColor: t.focusRing } : null),
              height: "auto",
              overflow: "visible",
              resize: "none",
              outline: "none",
              whiteSpace: "pre-wrap",
              overflowWrap: "anywhere",
            }
      }
    >
      <ChangedText text={text} changes={changes} />
    </div>
  );
}

/** CA-13 P7: how the answer was constrained, where, the schema and the sample; and Copy the setting. */
export function ShapeRead({ shape }: { shape: OutputShape }) {
  const [said, setSaid] = useState("");
  const fragment = shapeFragment(shape);
  return (
    <section data-testid="shape-read" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <h3 style={{ ...EYEBROW, margin: 0 }}>Answer shape</h3>
      <p style={{ ...geist(13, 400, t.text2), margin: 0 }}>{[SHAPE_HOW_LABEL[shape.how], shape.where].filter(Boolean).join(" · ")}</p>
      {shape.schema ? <CodeLines text={shape.schema} testId="shape-schema" label="Schema" /> : null}
      {shape.sample ? <CodeLines text={shape.sample} testId="shape-sample" label="Sample" /> : null}
      {fragment.text ? (
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <Button style={BUTTON_PAD_SMALL_TEXT} variant="secondary" size={32} fontSize={textStep.meta} onClick={() => void navigator.clipboard?.writeText(fragment.text).then(() => setSaid("Copied"), () => setSaid(COPY_TEXT_FAILED))}>
            Copy the setting
          </Button>
          <span aria-live="polite" style={geist(12, 400, t.label)}>{said}</span>
        </div>
      ) : null}
    </section>
  );
}

/**
 * WD-05 (README Decision 11): what a rebuilder needs about the response that wasn't recorded, or none. A prompt saved before
 * WD-05 has no kind and says nothing here, as it never did. A summary is not the model's words, so the full response is the gap;
 * a prompt whose builder named a kind but wrote nothing lacks the response itself.
 */
export function replyGapsOf(step: Pick<Step, "kind" | "reply" | "replyKind">): string[] {
  if (step.kind !== "prompt" || !step.replyKind) return [];
  if (!step.reply) return [REPLY_KIND_COPY.theResponse];
  return step.replyKind === "summary" ? [REPLY_KIND_COPY.fullResponse] : [];
}

/** WD-05: the reader's gaps line, "Not recorded: the full response", at meta size on the well. Nothing when nothing is missing. */
export function GapsLine({ gaps }: { gaps: readonly string[] }) {
  const inset = useModalInset();
  if (gaps.length === 0) return null;
  return (
    <div data-testid="reply-gaps" style={{ margin: `${space[3]}px ${inset}px 0`, padding: `${space[2]}px ${space[3]}px`, background: t.well, borderRadius: r.control, ...geist(textStep.meta, 400, t.text2), lineHeight: "20px" }}>
      {REPLY_KIND_COPY.notRecorded(gaps.join(", "))}
    </div>
  );
}

/**
 * CA-12 P12, CA-15 P2, WD-05: "Response". The builder picks Verbatim or Summary, then writes it (up to 4,000 characters) in the
 * field named for the kind; a reader sees it as text under "Response" or "Response summary", with, for a summary, whose words it is.
 */
function ReplyField({ step, onReply, onReplyKind, phone, hasOutput = false, usedIn }: { step: Step; onReply?: (id: string, reply: string) => void; onReplyKind?: (id: string, kind: ReplyKind) => void; phone: boolean; /** The step makes an output: a summary says where the full words are. */ hasOutput?: boolean; /** LC-03 (Decision 7): the response is the output a later step uses; "Used in" and a chip for each step sits beside its heading, in its colour. */ usedIn?: { names: string[]; ink: string } | null }) {
  const [draft, setDraft] = useState(step.reply ?? "");
  const save = () => {
    if (draft.trim() !== (step.reply ?? "")) onReply?.(step.id, draft);
  };
  const [expanded, setExpanded] = useState(false);
  const expand = useRef<HTMLButtonElement | null>(null);
  const label = replyLabelOf(step.replyKind);
  if (!onReply) {
    if (!step.reply) return null;
    /* CS-04 P1: a titled Response has Expand, which opens the read-only notepad (field name, title, text, count, Copy). */
    const title = boxTitleOf(step, FULL_PROMPT_COPY.response, REPLY_KIND_COPY.summary);
    return (
      <Block testId="reply-read">
        <BlockHead label={label} heading>
          {usedIn ? <span data-testid="reply-used-in"><UsedInChips names={usedIn.names} ink={usedIn.ink} /></span> : null}
          {title ? <ExpandButton phone={phone} buttonRef={expand} onClick={() => setExpanded(true)} /> : null}
        </BlockHead>
        <p style={{ ...geist(textStep.body, 400, t.text), margin: 0, lineHeight: "22px", whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{step.reply}</p>
        {step.replyKind === "summary" ? (
          <p data-testid="reply-summary-note" style={{ ...geist(textStep.meta, 400, t.label), margin: 0, lineHeight: "20px" }}>{hasOutput ? REPLY_KIND_COPY.writtenByBuilder : REPLY_KIND_COPY.writtenByBuilderNoFile}</p>
        ) : null}
        {title ? <Notepad open={expanded} onClose={() => setExpanded(false)} field={label} value={step.reply} title={title} context={["Prompt", stepTitle(step)].join(" · ")} returnFocusTo={expand} /> : null}
      </Block>
    );
  }
  return (
    <Block>
      <BlockHead label={FULL_PROMPT_COPY.response} heading />
      {/* With no kind stored neither button is on: an old prompt reads as "Response" until its builder says which it is. */}
      {onReplyKind ? (
        <SegmentedField<ReplyKind>
          label={REPLY_KIND_COPY.choose}
          phone={phone}
          testId="reply-kind"
          items={REPLY_KINDS.map((kind) => ({ value: kind, label: kind === "summary" ? REPLY_KIND_COPY.summaryChoice : REPLY_KIND_COPY.verbatim }))}
          value={step.replyKind as ReplyKind}
          onChange={(kind) => onReplyKind(step.id, kind)}
        />
      ) : null}
      <BlockHead label={label} htmlFor={`reply-${step.id}`} count={FULL_PROMPT_COPY.replyCount(draft.length)} />
      <FieldArea phone={phone} titled={false} id={`reply-${step.id}`} value={draft} maxLength={REPLY_MAX} rows={5} placeholder="Nothing added yet" onChange={(event) => setDraft(event.target.value)} onBlur={save} />
    </Block>
  );
}

/**
 * CN-03 H26: "<n> rebuilds", the rebuilds that changed this step, one line each: `@<builder> · <its change in a few words>`, opening
 * that rebuild at that step. The Response section cloned: its block, its heading, its words. Nothing where no page gives them.
 */
export function RebuildsRead({ stepId }: { stepId: string }) {
  const rebuilds = useStepReachValue()?.rebuilds?.get(stepId) ?? [];
  if (rebuilds.length === 0) return null;
  return (
    <Block testId="rebuilds-read">
      <BlockHead label={STEP_REBUILDS_COPY.rebuilds(rebuilds.length)} heading />
      <div style={{ display: "flex", flexDirection: "column" }}>
        {rebuilds.map((rebuild) => {
          const to = pieceAddress(rebuild.slug, { kind: "node", id: rebuild.nodeId });
          const words = STEP_REBUILDS_COPY.line(rebuild.handle, rebuild.change);
          return to ? (
            <Link key={rebuild.buildId} to={to} data-testid="rebuild-line" title={rebuild.title} style={{ ...geist(textStep.body, 400, t.text), lineHeight: "22px", overflowWrap: "anywhere", textDecoration: "underline", textUnderlineOffset: 3, textDecorationColor: t.line, alignSelf: "flex-start", borderRadius: 4 }}>
              {words}
            </Link>
          ) : (
            <p key={rebuild.buildId} style={{ ...geist(textStep.body, 400, t.text), margin: 0, lineHeight: "22px" }}>{words}</p>
          );
        })}
      </div>
    </Block>
  );
}

/** WD-05 (README Decision 6): a reader's Facts, as rows of key and value: the model (and whose it is), the harness, the day. The step viewer draws it for a step with subagents (LP-01). */
export function PromptFacts({ step, model, modelFromSession = null, tool = null, date = "" }: { step: Step; model: string | null; modelFromSession?: number | null; tool?: string | null; date?: string }) {
  /* LC-05 (R1): the place line under the title already says the harness and the day, so the rows that say them again go. */
  const said = useSaidAbove();
  /* LP-01 Part 3: a step that started subagents says which model planned, which they ran on and the tokens they recorded. */
  const started = subagentFactsIn(step);
  /* CN-03 H16: the model's and the harness's names open Builds filtered by them; only the underline is added. */
  const rows: { key: string; label: string; value: ReactNode }[] = [
    ...(model
      ? [{ key: "model", label: started ? SUBAGENT_FACT_COPY.planner : READER_SECTION_COPY.model, value: <>{<BuildsLink kind="model" name={model} testId="fact-model-link">{modelLabel(model)}</BuildsLink>}{modelFromSession ? ` · ${FULL_PROMPT_COPY.fromSession(modelFromSession)}` : null}</> }]
      : []),
    ...(started?.models.length ? [{ key: "subagent-model", label: SUBAGENT_FACT_COPY.subagent, value: started.models.map((name, at) => <Fragment key={name}>{at > 0 ? ", " : null}<BuildsLink kind="model" name={name} testId="fact-subagent-model-link">{modelLabel(name)}</BuildsLink></Fragment>) }] : []),
    ...(started?.tokens ? [{ key: "subagent-tokens", label: SUBAGENT_FACT_COPY.tokens, value: started.tokens }] : []),
    ...(tool && !repeats(said, { kind: "sentFrom", harness: tool }) ? [{ key: "harness", label: FULL_PROMPT_COPY.harness, value: <BuildsLink kind="harness" name={tool} testId="fact-harness-link" /> }] : []),
    ...(date && !repeats(said, { kind: "date", date }) ? [{ key: "date", label: FULL_PROMPT_COPY.date, value: date }] : []),
    ...(step.fromOutput ? [{ key: "source", label: VALUE_SOURCE_COPY.source, value: VALUE_SOURCE_COPY.fromOutput }] : []),
  ];
  if (rows.length === 0) return null;
  return (
    <Block testId="prompt-facts">
      <BlockHead label={FULL_PROMPT_COPY.facts} heading />
      <FactList>
        {rows.map((row, index) => (
          <FactRow key={row.key} label={row.label} first={index === 0} testId={`fact-${row.key}`}>
            {row.value}
          </FactRow>
        ))}
      </FactList>
    </Block>
  );
}


/** CA-15 P2: the Optional section of a prompt: Model settings and Variables. A reader sees only the rows that hold something. */
function PromptOptional({ props, step, tool, model, phone, picked, onMarked, modelElsewhere = false, inSession = false }: { props: FullPromptWindowProps; step: Step; tool: string | null; model: string | null; phone: boolean; picked: ChangeRange | null; onMarked: () => void; /** F36: the window draws its Model section above (`PromptEdits`), so Model settings does not draw the model again. */ modelElsewhere?: boolean; /** SW-01 P2: the prompt reads its model and effort from its session (`SessionSettingsLine`): only its custom instructions stay here. */ inSession?: boolean }) {
  const { mode, onExtras, onText } = props;
  const maker = mode === "maker" && Boolean(onExtras);
  const settings: PromptSettings = step.settings ?? { model: "", effort: "default", instructions: "" };
  const [instructions, setInstructions] = useState(settings.instructions);
  const [event, setEvent] = useState(step.trigger ?? "");
  const [described, setDescribed] = useState<Record<string, string>>({});
  const variables = variablesFor(step.text, step.variables ?? []);
  // A reader of a message reads its model and effort in the meta line under the text, so this row does not say them again.
  const metaSays = mode === "reader" && isMessage(step);
  const effortHeld = settings.effort !== "default" && !metaSays;
  const shownModel = model && !modelElsewhere && !metaSays ? modelLabel(model) : null;
  const settingsLine = summaryOf(shownModel, effortHeld ? `${EFFORT_LABEL[settings.effort]} effort` : null, settings.instructions);
  const variablesLine = summaryOf(variables.map((variable) => `{${variable.name}}`));
  // RT-03: a custom model is kept whole in `settings.model`, and stays so when the effort or the instructions change.
  const saveSettings = (patch: Partial<Omit<PromptSettings, "model" | "modelEntry">> & { model?: string | CustomEntry }) => {
    const { modelEntry, ...rest } = settings;
    onExtras?.(step.id, { settings: { ...rest, model: modelEntry ?? rest.model, ...patch } });
  };
  const saveVariables = (next: Record<string, string>) =>
    onExtras?.(step.id, { variables: variables.map((variable) => ({ name: variable.name, description: (next[variable.name] ?? variable.description).trim() })) });
  const canMark = Boolean(onText) && picked !== null && picked.end > picked.start && markVariable(step.text, picked.start, picked.end) !== null;

  // CS-04 P1: a reader reads every filled field as sections of the window (`PromptReaderSections`), never a summary line and a folded Optional.
  if (!maker) return null;

  // SV-28 P3: a prompt inside an agent is a job: what it delivers, where, and whether a person approves it first.
  const agent = agentOfPrompt(props.steps, step.id);
  return (
    <DetailRows heading={FULL_PROMPT_COPY.moreDetails} as={{ id: "details", name: "More details" }}>
      {agent && onExtras ? (
        <OptionalField name={JOB_COPY.deliverable} summary={jobSummary(step, props.names ?? {})} phone={phone}>
          <JobBody step={step} agent={agent} names={props.names ?? {}} phone={phone} onExtras={onExtras} />
        </OptionalField>
      ) : null}
      {inSession ? (
        <OptionalField name={FULL_PROMPT_COPY.instructions} summary={summaryOf(settings.instructions)} phone={phone}>
          <FieldArea
            phone={phone}
            rows={2}
            aria-label={FULL_PROMPT_COPY.instructions}
            placeholder={FULL_PROMPT_COPY.instructions}
            maxLength={SETTINGS_INSTRUCTIONS_MAX}
            value={instructions}
            onChange={(event) => setInstructions(event.target.value)}
            onBlur={() => {
              if (instructions.trim() !== settings.instructions) saveSettings({ instructions: instructions.trim() });
            }}
          />
        </OptionalField>
      ) : (
      <OptionalField name={FULL_PROMPT_COPY.modelSettings} summary={settingsLine} phone={phone}>
        {modelElsewhere ? null : <ModelPicker tool={tool} value={model} onChange={(next) => saveSettings({ model: next ?? "" })} onEntry={(entry) => saveSettings({ model: entry })} phone={phone} field />}
        <SegmentedField<Effort> label={FULL_PROMPT_COPY.effort} phone={phone} scroll items={EFFORTS.map((effort) => ({ value: effort, label: EFFORT_LABEL[effort] }))} value={settings.effort} onChange={(effort) => saveSettings({ effort })} />
        <FieldArea
          phone={phone}
          rows={2}
          aria-label={FULL_PROMPT_COPY.instructions}
          placeholder={FULL_PROMPT_COPY.instructions}
          maxLength={SETTINGS_INSTRUCTIONS_MAX}
          value={instructions}
          onChange={(event) => setInstructions(event.target.value)}
          onBlur={() => {
            if (instructions.trim() !== settings.instructions) saveSettings({ instructions: instructions.trim() });
          }}
        />
      </OptionalField>
      )}
      {/* SW-05a Part 5: an event that started the step makes it a Trigger titled by the event; cleared, it is a Prompt again. */}
      <OptionalField name={STEP_KIND_COPY.startedBy} summary={summaryOf(step.trigger)} phone={phone}>
        <BlockHead label={STEP_KIND_COPY.whatStarted} htmlFor={`trigger-${step.id}`} />
        <FieldInput
          id={`trigger-${step.id}`}
          phone={phone}
          maxLength={TRIGGER_EVENT_MAX}
          value={event}
          onChange={(change) => setEvent(change.target.value)}
          onBlur={() => {
            if (event.trim() !== (step.trigger ?? "")) onExtras?.(step.id, { trigger: event.trim() ? { event: event.trim() } : null });
          }}
        />
      </OptionalField>
      <OptionalField name={FULL_PROMPT_COPY.context} summary={metaLine(null, null, step.context)} phone={phone}>
        {/* SW-01 P2, P4: Sent from and Earlier messages leave the window; a stored value of either is kept and readers still see it. */}
        <PromptContextFields id={step.id} context={step.context} phone={phone} retired onSave={(next) => onExtras?.(step.id, { context: next })} />
      </OptionalField>
      <OptionalField name={FULL_PROMPT_COPY.variables} description={FULL_PROMPT_COPY.variablesLine} summary={variablesLine} phone={phone}>
        {variables.length === 0 ? <Count>{FULL_PROMPT_COPY.noVariablesCount}</Count> : null}
        {/* F33: each variable's label above its field. */}
        {variables.map((variable) => (
          <div key={variable.name} style={{ display: "flex", flexDirection: "column", gap: 8, minWidth: 0 }}>
            <BlockHead label={`{${variable.name}}`} htmlFor={`variable-${step.id}-${variable.name}`} />
            <FieldInput
              phone={phone}
              id={`variable-${step.id}-${variable.name}`}
              maxLength={VARIABLE_DESCRIPTION_MAX}
              value={described[variable.name] ?? variable.description}
              placeholder="e.g. The customer's first name"
              onChange={(event) => setDescribed((now) => ({ ...now, [variable.name]: event.target.value }))}
              onBlur={() => saveVariables(described)}
            />
          </div>
        ))}
        <Inline>
          <RecipeButton
            small
            phone={phone}
            disabled={!canMark}
            // The selection stays while the button is pressed.
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              if (!picked) return;
              const marked = markVariable(step.text, picked.start, picked.end);
              if (marked === null) return;
              onText?.(step.id, marked);
              onMarked();
              window.getSelection()?.removeAllRanges();
            }}
          >
            {FULL_PROMPT_COPY.markVariable}
          </RecipeButton>
        </Inline>
      </OptionalField>
    </DetailRows>
  );
}

/** F30: the same handlers, each also marking the window as saved; the window writes as it goes, and the footer says so. */
function saving<H extends Record<string, unknown>>(handlers: H, mark: () => void): H {
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(handlers)) {
    const fn = handlers[key];
    out[key] = typeof fn === "function" ? (...args: unknown[]) => { const result = (fn as (...a: unknown[]) => unknown)(...args); mark(); return result; } : fn;
  }
  return out as H;
}

/** Prompt 24: the step sheet's words on a phone. */
export const STEP_SHEET_COPY = { back: "Back", next: "Next" } as const;
/** Prompt 24: one segment per step in the session, 4 tall, 6 apart. */
export const STEP_SEGMENT = { height: 4, gap: 6 } as const;

/** The step sheet's progress on a phone: the segments (done and current in Mint, the rest Raised). WD-01: the place line above says
    "Step 1 of 4", so the segments say nothing more. */
function StepProgress({ at, total }: { at: number; total: number }) {
  return (
    <div data-testid="step-progress" style={{ display: "flex", flexDirection: "column", gap: 8, padding: `${space[2]}px 0 0` }}>
      <div aria-hidden="true" style={{ display: "flex", gap: STEP_SEGMENT.gap }}>
        {Array.from({ length: total }, (_, index) => (
          <span key={index} data-done={index < at ? "" : undefined} style={{ flex: "1 1 0", height: STEP_SEGMENT.height, borderRadius: STEP_SEGMENT.height / 2, background: index < at ? t.brandAccent : t.control }} />
        ))}
      </div>
    </div>
  );
}

/** A section of the window's scope when the window draws it as one; its content as it is otherwise. */
function Sec({ scoped, id, children }: { scoped: boolean; id: string; children: ReactNode }) {
  return scoped ? <HideSection id={id}>{children}</HideSection> : <>{children}</>;
}

/** WD-10: the maker's prompt window, its sections in the order the body draws them. The prompt itself can't be saved without; the
    rest can. "More details" rows join this list (`DetailRows`), so the window has one button and one Hidden row. */
export const PROMPT_SECTIONS: readonly OptionalSectionSpec[] = [
  { id: "inputs", name: "Inputs" },
  { id: "prompt", name: "Prompt", needed: true },
  { id: "attached", name: "Files and pictures", needed: true },
  { id: "partof", name: "Part of", needed: true },
  { id: "response", name: "Response" },
  { id: "outputs", name: "Outputs" },
  { id: "facts", name: "Facts" },
  { id: "extras", name: "Output shape", needed: true },
];

function RefinedBody({ props: given, step, prompts, phone, leaving }: { props: FullPromptWindowProps; step: Step; prompts: readonly Step[]; phone: boolean; leaving: React.RefObject<boolean> }) {
  /* F30: every write (the title, the text, the reply, a change, the extras, the edits) marks the window saved. */
  const [saved, setSaved] = useState(false);
  const mark = () => setSaved(true);
  const props: FullPromptWindowProps = {
    ...given,
    ...saving({ onTitle: given.onTitle, onChanges: given.onChanges, onReply: given.onReply, onReplyKind: given.onReplyKind, onExtras: given.onExtras, onText: given.onText }, mark),
    ...(given.handlers ? { handlers: saving(given.handlers, mark) } : null),
  };
  const { mode, onTitle, onClose, onNavigate, onChanges, onReply, onReplyKind, onText } = props;
  const [said, say] = useAnnouncer();
  /** CS-04 P2: the build page's kit (credit, conversation, Suggest an edit or Edit); the composer has none. */
  const kit = useStepWindowKit();
  const sayCopied = useSayCopied();
  const readerKit = mode === "reader" ? kit : null;
  /** CS-04 P2: an action that opens the page's comment box or the composer closes this window and leaves focus to that. */
  const leave = () => {
    leaving.current = true;
    onClose();
  };
  /** CA-05 P1: what is selected in the text (or the caret), while the maker can mark words. */
  const [picked, setPicked] = useState<ChangeRange | null>(null);
  const existing = rangeAt(step.changes ?? [], picked ?? { start: -1, end: -1 });
  const markable = mode === "maker" && onChanges && !isInstructions(step) && picked !== null && (existing !== null || picked.end > picked.start);
  const textRef = useRef<HTMLDivElement>(null);
  const { settings, continuesAfter, previous, next, place, name, instructions, tool, model, uses, group, inSession, sessionTotal } = bodyFacts(props, step, prompts);

  /** RT-07: the step's route, for the models its pickers offer. */
  const routeBuild: RouteBuild = { steps: props.steps, groups: props.groups ?? [], names: props.names };
  const route = mode === "maker" ? routeOf(step, routeBuild) : [];

  // Opening puts focus on the text box.
  useEffect(() => {
    textRef.current?.focus();
  }, []);

  const copy = async () => {
    const done = await copyText(bracketed(step.text, step.changes));
    say(done ? FULL_PROMPT_COPY.copied : COPY_TEXT_FAILED);
    if (done && readerKit) sayCopied(step.id);
  };

  const quiet = geist(11.5, 400, t.label);
  /** The maker attaches to a prompt (never an agent's instructions): picked, pasted or dropped, in the order given. */
  const attachable = mode === "maker" && step.kind === "prompt" && !isInstructions(step) && Boolean(props.onAttach);
  const filesOf = (list: DataTransfer | null): File[] => Array.from(list?.files ?? []);
  const maker = mode === "maker" && Boolean(onTitle) && !instructions;
  /** SW-01 P2: a prompt in a session reads its model and effort from it: one line, with Change, in place of Model settings. */
  const sessionLine = maker && step.kind === "prompt" && Boolean(settings?.session) && Boolean(props.onExtras);
  /** CS-04 P1: a reader reads each filled optional field as a section; then the summary line under the prompt is not drawn. */
  const readerSections = mode === "reader" && !isInstructions(step) && step.kind === "prompt" && readerSectionsOf(step, tool, model, settings?.effort).length > 0;
  /* LP-02: a prompt that defines a loop or a group: its variables and what uses it come straight after its words. The composer edits them in their own sections. */
  const definedHere = useDefined(step, { steps: props.steps, outputs: props.outputs, onGo: props.onGo });
  const defined = mode === "reader" ? definedHere : null;
  /** SW-10: Sent with it and Part of. A builder reads them under the words; a reader where CS-04 put them, under the response. */
  const sentWithBlock =
    step.inside && step.number.includes(".") ? (
      <Block>
        <PartOfSection step={step} steps={props.steps} onGo={props.onGo} />
      </Block>
    ) : null;
  /* WD-04: Inputs and Outputs are the tile's tabs, read by `stepEdgesOf`. A tile sent with the prompt is an input row, so "Sent with
     it" is not a section of its own; "Step n" stays, because Inputs does not say which step a nested tile belongs to. */
  const edges = instructions ? null : stepEdgesOf(step, { steps: props.steps, names: props.names ?? {}, outputs: props.outputs, groups: props.groups }, props.outputs?.[step.id] ?? []);
  const openPiece = props.onGo ? (id: string) => props.onGo?.(refTo(edgeTarget(id, props.groups))) : undefined;
  const editsDetails = maker && step.kind === "prompt" && props.details && props.handlers;
  const editView = editsDetails ? props.details?.(step.id) : null;
  const inputsBlock = edges ? (
    editsDetails && editView ? (
      <PromptEdits key={`inputs-${step.id}`} part="inputs" view={editView} handlers={props.handlers as PromptEditHandlers} phone={phone} />
    ) : edges.inputs.length > 0 ? (
      <Block noRule>
        <InputsSection stepId={step.id} rows={edges.inputs} phone={phone} onOpen={mode === "reader" ? openPiece : undefined} label={mode === "reader" ? EDGES_COPY.pasteBefore : undefined} chips={mode === "reader"} />
        {mode === "reader" && props.renderBefore ? props.renderBefore(step) : null}
      </Block>
    ) : null
  ) : null;
  /* LC-05 (Decision 7): in a reader's window the response is the output, and its heading says "Used in ..." in the output's colour,
     so the Outputs section does not name the step's own output a second time. Files the step made stay. */
  const responseSaysUse = mode === "reader" && step.kind === "prompt" && Boolean(step.reply);
  const outputRows = edges ? (responseSaysUse ? edges.outputs.filter((row) => !(row.id === step.id && row.usedIn.length > 0)) : edges.outputs) : [];
  const outputsBlock = edges ? (
    editsDetails && editView ? (
      <PromptEdits key={`outputs-${step.id}`} part="outputs" view={editView} handlers={props.handlers as PromptEditHandlers} phone={phone} />
    ) : outputRows.length > 0 ? (
      <Block>
        <OutputsSection stepId={step.id} rows={outputRows} phone={phone} onOpen={openPiece} />
      </Block>
    ) : null
  ) : null;
  const theme = useResolvedTheme();
  const ownRow = edges?.outputs.find((row) => row.id === step.id && row.usedIn.length > 0);
  const everyone = everyStep(props.steps);
  const ownUse = ownRow ? { names: ownRow.usedInIds.flatMap((id) => { const later = everyone.find((candidate) => candidate.id === id); return later ? [outputNameOf(later)] : []; }), ink: fileInk(ownRow.order, theme) } : null;
  const extras = (step.kind === "prompt" && !isInstructions(step) && step.outputShape) || step.changes?.length;
  /* WD-10: what each section holds now. A value read from the session (the model line) counts as filled; so does what the tile's tabs carry. */
  const hideOn = maker && step.kind === "prompt" && !isInstructions(step);
  const inputsHeld = Boolean(edges && edges.inputs.length > 0);
  const outputsHeld = Boolean(edges && edges.outputs.length > 0);
  const responseHeld = Boolean(step.reply && step.reply.trim());
  const factsHeld = sessionLine || Boolean(step.settings?.model);
  const held = useMemo(() => ({ inputs: inputsHeld, response: responseHeld, outputs: outputsHeld, facts: factsHeld }), [inputsHeld, responseHeld, outputsHeld, factsHeld]);
  /* Only what the window draws is a section: one that draws nothing here (no Response box without a handler, no Facts without a
     session or details) is neither counted by "Hide n optional" nor listed as hidden. */
  const drawn: Record<string, boolean> = {
    inputs: Boolean(inputsBlock),
    prompt: true,
    attached: attachable,
    partof: Boolean(sentWithBlock) && mode !== "reader",
    response: Boolean(onReply) && step.kind === "prompt" && !isInstructions(step),
    outputs: Boolean(outputsBlock),
    facts: Boolean(sessionLine && settings) || Boolean(editsDetails && editView),
    extras: Boolean(extras),
  };
  const drawnKey = PROMPT_SECTIONS.filter((section) => drawn[section.id]).map((section) => section.id).join("|");
  const sectionsDrawn = useMemo(() => PROMPT_SECTIONS.filter((section) => drawnKey.split("|").includes(section.id)), [drawnKey]);

  return (
    /* LC-05 (R1): the window's header says the harness and the day; lines inside read them from here (`windowPlaceSaidOf`). */
    <SaidAboveProvider said={windowPlaceSaidOf(step, props.groups ?? [], tool)}>
    {/* The global field rule makes a field inherit its size on a computer, so the window sets the fields' 13 here. */}
    <div
      onPaste={attachable ? (event) => {
        const files = filesOf(event.clipboardData);
        if (files.length === 0) return;
        event.preventDefault();
        props.onAttach?.(step.id, files);
      } : undefined}
      onDragOver={attachable ? (event) => {
        if (!Array.from(event.dataTransfer?.types ?? []).includes("Files")) return;
        event.preventDefault();
      } : undefined}
      onDrop={attachable ? (event) => {
        const files = filesOf(event.dataTransfer);
        if (files.length === 0) return;
        event.preventDefault();
        props.onAttach?.(step.id, files);
      } : undefined}
      style={{ display: "flex", flexDirection: "column", minHeight: 0, flex: "1 1 auto", fontSize: phone ? 16 : 13, ...(phone ? { minHeight: "100%" } : null) }}
    >
      <LiveRegion message={said} />
      {/* WD-01: the one header. "1 · Prompt" with previous, next and close; the title at 20/500 (the maker's as a field); the place
          line "Session 1 · Claude Code · 2 Nov 2026 · Step 1 of 9". On a phone Back and Next are in the footer, and the segments
          under the place line show where the step is. */}
      <WindowHeader
        phone={phone}
        crumb={<GroupCrumb id={step.id} title={stepTitle(step)} onGo={props.onGo} />}
        eyebrow={windowEyebrowOf(step)}
        eyebrowTestId="full-prompt-eyebrow"
        title={
          maker && onTitle ? (
            <>
              <Dialog.Title style={VISUALLY_HIDDEN}>{stepTitle(step)}</Dialog.Title>
              <RefinedTitleField key={step.id} step={step} onTitle={onTitle} phone={phone} />
            </>
          ) : (
            <Dialog.Title style={TITLE} data-default-title={step.title ? undefined : "true"}>
              {stepTitle(step)}
            </Dialog.Title>
          )
        }
        place={windowPlaceLineOf(step, props.groups ?? [], tool)}
        placeTestId="full-prompt-line"
        nav={
          onNavigate && !phone
            ? {
                previous: previous ? { label: `${previous.number} · ${stepTitle(previous)}`, go: () => onNavigate(previous.id) } : null,
                next: next ? { label: `${next.number} · ${stepTitle(next)}`, go: () => onNavigate(next.id) } : null,
              }
            : null
        }
        close={
          <Dialog.Close asChild>
            <IconSquare glyph="x" label="Close" phone={phone} />
          </Dialog.Close>
        }
      >
        {readerKit ? <CreditLine credit={step.credit} /> : null}
        <RecordedIn id={step.id} onGo={props.onGo} />
        {phone && sessionTotal > 0 && inSession > 0 ? <StepProgress at={inSession} total={sessionTotal} /> : null}
      </WindowHeader>
      <EditEdges.Provider value={{ steps: props.steps, names: props.names, outputs: props.outputs, groups: props.groups }}>
      <ModalInset.Provider value={phone ? 0 : MODAL_PAD}>
        <HideScope sections={sectionsDrawn} values={held} scopeKey={step.id} enabled={hideOn}>
        <div data-testid="modal-body" style={bodyStyle(phone)}>
          {mode === "reader" && step.kind === "prompt" && !isInstructions(step) ? <GapsLine gaps={replyGapsOf(step)} /> : null}
          {inputsBlock ? <HideSection id="inputs">{inputsBlock}</HideSection> : null}
          {mode === "reader" && step.attachments?.length && step.attachmentsAt !== "after" ? (
            <Block noRule>
              <ReaderAttachmentStrip attachments={step.attachments} phone={phone} />
            </Block>
          ) : null}
          <HideSection id="prompt">
          <Block noRule>
            <BlockHead label={FULL_PROMPT_COPY.prompt} heading id={`prompt-label-${step.id}`} count={FULL_PROMPT_COPY.wordCount(step.words)}>
              {markable ? (
                <RecipeButton
                  small
                  phone={phone}
                  // The selection stays while the button is pressed.
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => {
                    if (!picked) return;
                    const kept = existing ? removeRange(step.changes ?? [], picked) : addRange(step.changes ?? [], picked, step.text.length);
                    onChanges?.(step.id, kept);
                    setPicked(null);
                    window.getSelection()?.removeAllRanges();
                  }}
                >
                  {existing ? FULL_PROMPT_COPY.keepAsWritten : FULL_PROMPT_COPY.readerChanges}
                </RecipeButton>
              ) : null}
              {readerKit ? <ShareWhatYouGot id={step.id} onOpen={leave} /> : null}
              <RecipeButton small phone={phone} aria-label={FULL_PROMPT_COPY.copyAria(name)} onClick={() => void copy()}>
                {FULL_PROMPT_COPY.copy}
              </RecipeButton>
            </BlockHead>
            <RefinedTextBox key={step.id} plain={mode === "reader"} text={step.text} changes={step.changes} boxRef={textRef} phone={phone} onPick={mode === "maker" && (onChanges || onText) ? setPicked : undefined} />
            {mode === "reader" && step.attachments?.length && step.attachmentsAt === "after" ? <ReaderAttachmentStrip attachments={step.attachments} phone={phone} /> : null}
            {mode === "reader" && isMessage(step) && !readerSections ? <MessageMetaLine line={metaLine(sentModelOf(step), step.settings, step.context)} /> : null}
          </Block>
          </HideSection>
          {defined}
          {attachable ? (
            <HideSection id="attached">
            <AttachedSection
              attachments={step.attachments ?? []}
              at={step.attachmentsAt ?? "before"}
              phone={phone}
              onAttach={(files) => props.onAttach?.(step.id, files)}
              onOrder={(order) => props.onOrderAttachments?.(step.id, order)}
              onRemove={(fileId) => props.onRemoveAttachment?.(step.id, fileId)}
              onExtras={(fileId, patch) => props.onAttachmentExtras?.(fileId, patch)}
              onAt={(at) => props.onExtras?.(step.id, { attachments_at: at === "after" ? "after" : null })}
              onEditPicture={props.onEditPicture}
            />
            </HideSection>
          ) : null}
          {maker && props.onAddSubagent && step.kind === "prompt" && !isInstructions(step) ? (
            <Block>
              <TextLink phone={phone} onClick={() => props.onAddSubagent?.(step.id)}>
                {FULL_PROMPT_COPY.addSubagent}
              </TextLink>
            </Block>
          ) : null}
          {mode === "reader" ? null : sentWithBlock ? <HideSection id="partof">{sentWithBlock}</HideSection> : null}
          {!isInstructions(step) && step.kind === "prompt" ? (
            <Sec scoped={drawn.response} id="response">
              <ReplyField key={`reply-${step.id}`} step={step} onReply={mode === "maker" ? onReply : undefined} onReplyKind={mode === "maker" ? onReplyKind : undefined} phone={phone} hasOutput={Boolean(edges && edges.outputs.length > 0)} usedIn={ownUse} />
            </Sec>
          ) : null}
          {/* CN-03 H26: the rebuilds that changed this step, a section cloned from Response, after it. */}
          {mode === "reader" && !isInstructions(step) && step.kind === "prompt" ? <RebuildsRead stepId={step.id} /> : null}
          {mode === "reader" ? sentWithBlock : null}
          {outputsBlock ? <HideSection id="outputs">{outputsBlock}</HideSection> : null}
          <Sec scoped={drawn.facts} id="facts">
          {sessionLine && settings ? (
            <SessionSettingsLine
              key={`session-line-${step.id}`}
              settings={settings}
              stored={step.settings ?? null}
              storedModel={step.model}
              continuesAfter={continuesAfter}
              route={route}
              roles={step.models}
              phone={phone}
              facts={FULL_PROMPT_COPY.facts}
              onSettings={(next) => props.onExtras?.(step.id, { settings: next })}
              onModel={props.handlers ? (next) => props.handlers?.onModel(step.id, next) : undefined}
            />
          ) : null}
          {mode === "reader" && step.kind === "prompt" && !isInstructions(step) ? <PromptFacts step={step} model={model} modelFromSession={settings?.modelFrom === "session" && settings.session ? settings.session.number : null} tool={tool} date={group && groupKind(group) !== "legacy" ? placeDate(group.startedAt) : ""} /> : null}
          {readerSections ? <PromptReaderSections key={`sections-${step.id}`} step={step} tool={tool} model={step.kind === "prompt" ? null : model} effort={settings?.effort} phone={phone} context={["Prompt", stepTitle(step)].join(" · ")} variablesSaid={Boolean(defined)} /> : null}
          {maker && !isInstructions(step) && step.kind === "prompt" && props.details && props.handlers ? (
            (() => {
              const view = props.details?.(step.id);
              // F37: the session the prompt sits in, so Model can read the session's model; a legacy group of typed prompts is no session.
              const session = group && groupKind(group) !== "legacy" ? { tool: group.tool ?? null, model: group.model ?? null } : null;
              return view ? <PromptEdits key={`edits-${step.id}`} view={view} part="settings" handlers={props.handlers as PromptEditHandlers} phone={phone} session={session} hideModel={sessionLine || Boolean(props.onExtras && listsModels(step))} route={route} roles={step.models} /> : null;
            })()
          ) : null}
          {/* RT-06: the prompt's other models, under its own. */}
          {hideOn && drawn.facts && props.onExtras && step.kind === "prompt" ? (
            <PromptModelsField
              key={`models-${step.id}`}
              step={step}
              tool={tool}
              phone={phone}
              main={sessionLine ? undefined : { model, onChange: (next) => props.handlers?.onModel(step.id, next) }}
              route={route}
              onChange={(models) => props.onExtras?.(step.id, { models })}
            />
          ) : null}
          {/* RT-07: the model that answered and who served it, beside the model. */}
          {hideOn && drawn.facts && props.onExtras ? <RanAsFields key={`ran-as-${step.id}`} step={step} build={routeBuild} model={model} tool={tool} route={route} date={group?.startedAt ?? null} phone={phone} onChange={(patch) => props.onExtras?.(step.id, patch)} /> : null}
          {/* RT-05: the route, under the model. */}
          {hideOn && drawn.facts && props.onExtras ? <RouteField key={`route-${step.id}`} step={step} build={routeBuild} phone={phone} onChange={(route) => props.onExtras?.(step.id, { route })} /> : null}
          {/* AG-06: the harness's own tools it used. */}
          {hideOn && drawn.facts && props.onExtras ? <ToolsUsedField key={`tools-${step.id}`} step={step} build={routeBuild} phone={phone} onChange={(uses) => props.onExtras?.(step.id, { tools_used: uses })} /> : null}
          </Sec>
          {extras ? (
            <HideSection id="extras">
            <Block>
              {!isInstructions(step) && step.kind === "prompt" && step.outputShape ? <ShapeRead shape={step.outputShape} /> : null}
              {step.changes?.length ? (
                <p data-testid="changes-line" style={{ ...quiet, margin: 0 }}>
                  {changesLine(step.changes.length)}
                </p>
              ) : null}
            </Block>
            </HideSection>
          ) : null}
          {readerKit && !isInstructions(step) && step.kind === "prompt" ? (
            <StepConversation kit={readerKit} nodeIds={[step.id]} place={name} credit={step.credit} phone={phone} button={{ label: STEP_WINDOW_COPY.comment, aria: STEP_WINDOW_COPY.commentOn(name), onClick: () => { leave(); readerKit.onComment({ kind: "step", id: step.id }); } }} />
          ) : null}
          {!isInstructions(step) && step.kind === "prompt" ? <PromptOptional key={`optional-${step.id}`} props={props} step={step} tool={tool} model={model} phone={phone} picked={picked} onMarked={() => setPicked(null)} modelElsewhere={Boolean(maker && props.details && props.handlers)} inSession={sessionLine} /> : null}
          <HideButton />
          <HiddenRow />
        </div>
        </HideScope>
      </ModalInset.Provider>
      </EditEdges.Provider>
      {/* WD-01 (Decision 4): left, "Saved" for the builder or the comment count for a reader; right, one unfilled action: Done for
          the builder, Suggest an edit (Edit for the build's builder) for a reader. On a phone Back and Next stay. */}
      <WindowFooter
        phone={phone}
        statusTestId="prompt-saved"
        status={
          <>
            {props.backTo ? <BackToNote label={props.backTo.label} onBack={props.backTo.onBack} phone={phone} /> : props.fromPost && props.onBackToPost ? <FromPostNote onBack={props.onBackToPost} phone={phone} /> : null}
            {readerKit && !isInstructions(step) ? (
              /* LC-05 (R1): a prompt's conversation heading in the body counts its comments, so the footer does not. */
              <CommentsHeaded kit={readerKit} ids={[step.id]} on={step.kind === "prompt"}>
                <WindowCommentCount kit={readerKit} ids={[step.id]} />
              </CommentsHeaded>
            ) : saved ? FULL_PROMPT_COPY.saved : null}
          </>
        }
      >
        {/* Prompt 24: on a phone Back and Next move between the steps without closing; the last step's main button is Done. */}
        {phone && onNavigate ? (
          <RecipeButton variant="ghost" phone data-testid="prompt-back" aria-label={previous ? `${FULL_PROMPT_COPY.previous}: ${stepTitle(previous)}` : WINDOW_COPY.noEarlier} disabled={!previous} onClick={() => previous && onNavigate(previous.id)}>
            {STEP_SHEET_COPY.back}
          </RecipeButton>
        ) : null}
        {readerKit && !isInstructions(step) ? <EditAction kit={readerKit} id={step.id} phone={phone} onLeave={leave} /> : null}
        {phone && onNavigate && next ? (
          <RecipeButton phone data-testid="prompt-next" aria-label={`${FULL_PROMPT_COPY.next}: ${stepTitle(next)}`} onClick={() => onNavigate(next.id)}>
            {STEP_SHEET_COPY.next}
          </RecipeButton>
        ) : readerKit && !isInstructions(step) ? null : (
          <RecipeButton phone={phone} data-testid="prompt-close" aria-label={FULL_PROMPT_COPY.closeWindow} onClick={onClose}>
            {FULL_PROMPT_COPY.close}
          </RecipeButton>
        )}
      </WindowFooter>
      <span hidden data-testid="full-prompt-place">{place}</span>
    </div>
    </SaidAboveProvider>
  );
}

function FullPromptWindowBody(props: FullPromptWindowProps) {
  const phone = useIsPhone();
  /* Prompt 24: the step sheet ends at the keyboard's top. */
  const keyboard = useKeyboardInset();
  const prompts = windowPrompts(props.steps);
  const step = props.openId ? prompts.find((candidate) => candidate.id === props.openId) : undefined;
  const { onNavigate } = props;

  /** ← and → move between prompts, but not while a field has focus: there they move the cursor. */
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!step || !onNavigate || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
    if ((event.target as HTMLElement).matches("input, textarea, select, [contenteditable]")) return;
    const { previous, next } = neighbours(prompts, step.id);
    const to = event.key === "ArrowLeft" ? previous : next;
    if (!to) return;
    event.preventDefault();
    onNavigate(to.id);
  };

  /* G19: closed by Escape or Close, focus goes back to what opened the window (the tile, or its menu's button when the window
     came from Edit…), as the editor's other windows do; a window opened from a link in the post keeps its own way back
     (props.onCloseAutoFocus runs first and keeps the event). */
  const leaving = useRef(false);
  const windowFocus = useWindowFocus(Boolean(step), (event) => {
    /* CS-04 P2: Comment, Suggest an edit and Edit send the reader elsewhere: focus is left to where they went. */
    if (leaving.current) {
      leaving.current = false;
      event.preventDefault();
      return;
    }
    props.onCloseAutoFocus?.(event);
  });

  return (
    <Dialog.Root open={Boolean(step)} onOpenChange={(open) => !open && props.onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay data-motion="scrim" style={scrimAt(LAYER.promptWindow)} />
        <Dialog.Content
          data-testid="full-prompt-window"
          aria-describedby={undefined}
          // Focus goes to the text box (Body does it), not the first control.
          onOpenAutoFocus={(event) => event.preventDefault()}
          onCloseAutoFocus={windowFocus.onCloseAutoFocus}
          onKeyDown={onKeyDown}
          data-look={"refined"}
          data-motion={phone ? "sheet" : undefined}
          style={{
            ...(phone
              ? /* Prompt 24: the step sheet, a full sheet (59 below the top) on Card, radius 16 at the top, sliding up. */
                stepSheetStyle(keyboard, LAYER.promptWindow)
              : /* F38, Synth 09: the shared window placement, its top pinned at 48 (F25), so a section that opens moves nothing above it. */
                windowPlacement(MODAL_WIDTH.wide, LAYER.promptWindow)),
          }}
        >
          {step ? (
            <RefinedBody key={step.id} props={props} step={step} prompts={prompts} phone={phone} leaving={leaving} />
          ) : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export default FullPromptWindow;

/** LC-00: the window says its step's number and title in its header; what a line inside repeats of them is left out. */
export function FullPromptWindow(props: FullPromptWindowProps) {
  const step = props.openId ? windowPrompts(props.steps).find((candidate) => candidate.id === props.openId) : undefined;
  return (
    <SaidAboveProvider said={step ? saidByStep(step) : {}}>
      <FullPromptWindowBody {...props} />
    </SaidAboveProvider>
  );
}
