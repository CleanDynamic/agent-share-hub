/* MC-06: the right panel for a draft a connected tool composed, where "Select a step to see its details" shows with
   nothing selected (board 05-proposed-composed-draft). Who composed it and when, from how many sources in how many
   tools; how many values came from each source; the gaps; each rebuilt prompt with Keep, marked rebuilt or Remove; and
   the secrets check. Post stays where it is: the panel does not repeat it.

   Everything here comes from `composed_drafts`, which the builder's tool wrote: it is shown as text, never as HTML,
   and nothing in it is followed. A column on the surface like Details, split by spacing and thin lines; every paint is
   a token. */

import { useState, type CSSProperties } from "react";

import { Button } from "@/components/brand/Button";
import { useIsPhone } from "@/components/shell/useMinWidth";
import { VALUE_SOURCES, type ComposedDraft, type ValueSource } from "@/lib/build/composedDraft";
import { t, tokenAlpha, tokenVar, type TokenName } from "@/lib/theme/tokens";
import { textStep } from "@/lib/theme/type";
import { TextButton } from "./composeControls";
import { BUTTON_PAD_SMALL_TEXT } from "./modalRecipes";
import { CHIPS, COLUMN, EMPTY, HEAD_LINE, HEAD_TITLE, PROSE_MUTED, REFS_PANEL, SECTION_BREAK, SECTION_LABEL, VALUE } from "./detailsRecipes";

const plural = (n: number, one: string, many: string = `${one}s`) => `${n.toLocaleString("en-GB")} ${n === 1 ? one : many}`;

export const COMPOSED_COPY = {
  /** The head: "Composed by Claude". */
  heading: (tool: string | null) => (tool ? `Composed by ${tool}` : "Composed by a connected tool"),
  /** "Today 14:06 · from 5 sources in 3 tools". */
  when: (at: string, sources: number, tools: number, now: Date = new Date(), finished = false) => {
    const day = dayOf(at, now);
    const from = sources > 0 ? `from ${plural(sources, "source")}` : finished ? "from the finished project" : "from the conversation";
    return [day, tools > 0 ? `${from} in ${plural(tools, "tool")}` : from].filter(Boolean).join(" · ");
  },
  values: (n: number) => plural(n, "value"),
  source: (source: ValueSource, n: number, tool: string | null): string => {
    const count = n.toLocaleString("en-GB");
    switch (source) {
      case "quoted": return `${count} quoted`;
      case "read_from_file": return `${count} read from ${n === 1 ? "a file" : "files"}`;
      case "from_conversation": return `${count} from the conversation`;
      case "ai_written": return `${count} written by ${tool ?? "the tool"}`;
      case "rebuilt": return `${count} rebuilt`;
      case "written_from_output": return `${count} written from the output`;
    }
  },
  gaps: (n: number) => plural(n, "gap"),
  noGaps: "Nothing the sources left out",
  rebuiltTitle: (name: string | null) => (name ? `${name} prompt was rebuilt` : "A prompt was rebuilt"),
  rebuiltWhy: (tool: string | null) => `Not in any source. ${tool ?? "The tool"} wrote it from memory.`,
  /** TR-08: Checks whose commands the tool linked and the builder has not kept. */
  links: (n: number) => `${plural(n, "Check has", "Checks have")} commands linked by the tool`,
  linksWhy: "Readers see them once you keep them. Open the Check to keep or change them.",
  /** TR-09 Part 3: what the sources record without the step that made it. */
  loose: (n: number) => `${plural(n, "piece")} with no producing step recorded`,
  looseWhy: "Each stands at the end of its session. Move one into its step there, or leave it.",
  /** RE-06: a tool is writing the draft part by part. */
  writing: (tool: string | null) => `${tool ?? "The tool"} is still writing this`,
  writingWhy: "New steps appear here as they are added. You can post it when it is finished, or take it over now.",
  takeOver: "Take over",
  takeOverFailed: "That did not work. Try again.",
  writingBlocker: (tool: string | null) => `${tool ?? "The tool"} is still writing this draft. Take it over to post it now`,
  /** RE-08: the breakdown it was written from, on Drafts. */
  breakdown: "What it was written from",
  breakdownWhy: "Its details, your answers, and what you kept back. Only you can see it.",
  breakdownOpen: "Open the breakdown",
  keep: "Keep, marked rebuilt",
  remove: "Remove",
  kept: "Kept, marked rebuilt",
  removed: "Removed",
  settleFailed: "That did not save. Try again.",
  secrets: (n: number) => (n === 0 ? "0 secrets found" : `${plural(n, "secret")} found and removed`),
  secretsWhen: "Checked when sent and again before posting",
  /** The tag on a step or piece whose text the tool wrote: "Written by Claude". */
  writtenBy: (tool: string | null) => `Written by ${tool ?? "the tool"}`,
  /** RE-09: a prompt written from the finished project. */
  writtenFromOutput: (tool: string | null) => `Written by ${tool ?? "the tool"} from the output`,
  promptsFromOutput: (n: number, tool: string | null) => `${plural(n, "prompt")} written by ${tool ?? "the tool"} from the output`,
  holds: (n: number) => `Holds ${plural(n, "detail")}`,
  lost: "This no longer says",
  putBack: "Put back",
} as const;

/** "Today 14:06", "Yesterday 09:12" or "24 Nov 14:06", in the builder's own time. */
function dayOf(at: string, now: Date): string {
  const when = new Date(at);
  if (Number.isNaN(when.getTime())) return "";
  const time = when.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  if (when.getTime() >= start) return `Today ${time}`;
  if (when.getTime() >= start - 86_400_000) return `Yesterday ${time}`;
  return `${when.toLocaleDateString("en-GB", { day: "numeric", month: "short" })} ${time}`;
}

const CHIP: CSSProperties = { display: "inline-flex", alignItems: "center", minHeight: 30, padding: "0 12px", borderRadius: 8, background: t.cell, color: t.text2, fontSize: textStep.meta, lineHeight: "17px" };
const CHIP_TOKEN: Partial<Record<ValueSource, TokenName>> = { ai_written: "lit", rebuilt: "cat-breakage" };
/** A chip in a token's colour on a faint ground of the same token. */
const tinted = (name: TokenName): CSSProperties => ({ ...CHIP, color: tokenVar(name), background: tokenAlpha(name, 0.12) });

/** The tag where text the tool wrote sits: in Details, above the step or piece. */
export function WrittenByTag({ tool, fromOutput = false }: { tool: string | null; fromOutput?: boolean }) {
  return (
    <span data-testid="written-by" style={{ ...tinted("lit"), alignSelf: "flex-start", minHeight: 26, padding: "0 10px" }}>
      {fromOutput ? COMPOSED_COPY.writtenFromOutput(tool) : COMPOSED_COPY.writtenBy(tool)}
    </span>
  );
}

export interface ComposedPanelProps {
  draft: ComposedDraft;
  /** "Step 9" for a node id, or null when the node is not on screen. */
  stepName?: (nodeId: string) => string | null;
  /** The builder's choice for a rebuilt prompt. */
  onSettle?: (nodeId: string, choice: "kept" | "removed") => Promise<void>;
  /** TR-08: the Checks with links to keep, and how one is opened. */
  links?: readonly { id: string; name: string }[];
  onOpen?: (id: string) => void;
  /** TR-09: the pieces whose producing step was not recorded, and how one is shown in the List. */
  loose?: readonly { id: string; name: string }[];
  onShow?: (id: string) => void;
  /** RE-06: the builder takes over a draft still being written. */
  onTakeOver?: () => Promise<void>;
  /** RE-08: the breakdown it was written from, until the build is posted. */
  breakdownId?: string | null;
  /** RE-09: the prompts still as the tool wrote them from the finished project. */
  fromOutput?: readonly { id: string; name: string }[];
  now?: Date;
}

export function ComposedPanel({ draft, stepName, onSettle, links = [], onOpen, loose = [], onShow, onTakeOver, breakdownId, fromOutput = [], now }: ComposedPanelProps) {
  const total = VALUE_SOURCES.reduce((sum, s) => sum + draft.values[s], 0);
  const secrets = draft.secrets.reduce((sum, s) => sum + s.count, 0);
  const open = draft.rebuilt.filter((r) => r.settled !== "removed");
  return (
    <div data-testid="composed-panel" style={{ ...COLUMN, fontSize: textStep.body }}>
      <header>
        <h3 style={HEAD_TITLE}>{COMPOSED_COPY.heading(draft.composedBy)}</h3>
        <p style={{ ...HEAD_LINE, marginTop: 4 }}>{COMPOSED_COPY.when(draft.composedAt, draft.sources, draft.tools.length, now, draft.values.written_from_output > 0)}</p>
      </header>

      {draft.writing ? <StillWriting tool={draft.composedBy} onTakeOver={onTakeOver} /> : null}

      <section data-testid="composed-values" style={SECTION_BREAK}>
        <h4 style={SECTION_LABEL}>{COMPOSED_COPY.values(total)}</h4>
        <div style={{ ...VALUE, ...CHIPS }}>
          {VALUE_SOURCES.filter((s) => draft.values[s] > 0).map((s) => (
            <span key={s} data-source={s} style={CHIP_TOKEN[s] ? tinted(CHIP_TOKEN[s]!) : CHIP}>
              {COMPOSED_COPY.source(s, draft.values[s], draft.composedBy)}
            </span>
          ))}
        </div>
      </section>

      <section data-testid="composed-gaps" style={SECTION_BREAK}>
        <h4 style={SECTION_LABEL}>{COMPOSED_COPY.gaps(draft.gaps.length)}</h4>
        <div style={{ ...VALUE, display: "flex", flexDirection: "column", gap: 10 }}>
          {draft.gaps.length === 0 ? <p style={EMPTY}>{COMPOSED_COPY.noGaps}</p> : null}
          {draft.gaps.map((gap, at) => (
            <p key={at} style={PROSE_MUTED}>{gap.text}</p>
          ))}
        </div>
        {open.map((r) => (
          <RebuiltCard key={r.nodeId} nodeId={r.nodeId} settled={r.settled} name={stepName?.(r.nodeId) ?? null} tool={draft.composedBy} onSettle={onSettle} />
        ))}
      </section>

      <PromptsFromOutput tool={draft.composedBy} prompts={fromOutput} onShow={onShow} />

      {breakdownId ? (
        <section data-testid="composed-breakdown" style={SECTION_BREAK}>
          <h4 style={SECTION_LABEL}>{COMPOSED_COPY.breakdown}</h4>
          <p style={{ ...PROSE_MUTED, marginTop: 4 }}>{COMPOSED_COPY.breakdownWhy}</p>
          <Button variant="secondary" size={32} fontSize={textStep.meta} style={{ ...BUTTON_PAD_SMALL_TEXT, alignSelf: "flex-start", marginTop: 10 }} href={`/drafts?breakdown=${breakdownId}`}>
            {COMPOSED_COPY.breakdownOpen}
          </Button>
        </section>
      ) : null}

      <PieceButtons testId="composed-links" title={COMPOSED_COPY.links(links.length)} why={COMPOSED_COPY.linksWhy} pieces={links} onPick={onOpen} />
      <PieceButtons testId="composed-loose" title={COMPOSED_COPY.loose(loose.length)} why={COMPOSED_COPY.looseWhy} pieces={loose} onPick={onShow} />

      <section data-testid="composed-secrets" style={SECTION_BREAK}>
        <h4 style={SECTION_LABEL}>{COMPOSED_COPY.secrets(secrets)}</h4>
        <p style={{ ...PROSE_MUTED, marginTop: 4 }}>{COMPOSED_COPY.secretsWhen}</p>
      </section>
    </div>
  );
}

function StillWriting({ tool, onTakeOver }: { tool: string | null; onTakeOver?: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  const take = () => {
    if (!onTakeOver || busy) return;
    setBusy(true);
    setSaid(null);
    onTakeOver()
      .catch(() => setSaid(COMPOSED_COPY.takeOverFailed))
      .finally(() => setBusy(false));
  };
  return (
    <section data-testid="composed-writing" style={SECTION_BREAK}>
      <h4 role="status" style={SECTION_LABEL}>{COMPOSED_COPY.writing(tool)}</h4>
      <p style={{ ...PROSE_MUTED, marginTop: 4 }}>{COMPOSED_COPY.writingWhy}</p>
      {onTakeOver ? (
        <Button variant="secondary" size={32} fontSize={textStep.meta} style={{ ...BUTTON_PAD_SMALL_TEXT, alignSelf: "flex-start", marginTop: 10 }} disabled={busy} onClick={take}>
          {COMPOSED_COPY.takeOver}
        </Button>
      ) : null}
      {said ? <p role="status" style={{ ...PROSE_MUTED, marginTop: 6 }}>{said}</p> : null}
    </section>
  );
}

/** What waits for the builder, one button each. */
function PieceButtons({ testId, title, why, pieces, onPick }: { testId: string; title: string; why: string; pieces: readonly { id: string; name: string }[]; onPick?: (id: string) => void }) {
  if (pieces.length === 0) return null;
  return (
    <section data-testid={testId} style={SECTION_BREAK}>
      <h4 style={SECTION_LABEL}>{title}</h4>
      <p style={{ ...PROSE_MUTED, marginTop: 4 }}>{why}</p>
      <div style={{ ...VALUE, ...CHIPS }}>
        {pieces.map((piece) => (
          <Button key={piece.id} style={BUTTON_PAD_SMALL_TEXT} variant="secondary" size={32} fontSize={textStep.meta} onClick={() => onPick?.(piece.id)}>
            {piece.name}
          </Button>
        ))}
      </div>
    </section>
  );
}

/** RE-09: "14 prompts written by Claude from the output": one line, which opens a button for each step. */
function PromptsFromOutput({ tool, prompts, onShow }: { tool: string | null; prompts: readonly { id: string; name: string }[]; onShow?: (id: string) => void }) {
  const phone = useIsPhone();
  const [open, setOpen] = useState(false);
  if (prompts.length === 0) return null;
  return (
    <section data-testid="composed-from-output" style={SECTION_BREAK}>
      <TextButton underline target={phone} aria-expanded={open} onClick={() => setOpen((was) => !was)} style={{ textAlign: "left" }}>
        {COMPOSED_COPY.promptsFromOutput(prompts.length, tool)}
      </TextButton>
      {open ? (
        <div style={{ ...VALUE, ...CHIPS }}>
          {prompts.map((prompt) => (
            <Button key={prompt.id} style={BUTTON_PAD_SMALL_TEXT} variant="secondary" size={phone ? 44 : 32} fontSize={textStep.meta} onClick={() => onShow?.(prompt.id)}>
              {prompt.name}
            </Button>
          ))}
        </div>
      ) : null}
    </section>
  );
}

function RebuiltCard({ nodeId, settled, name, tool, onSettle }: { nodeId: string; settled: "kept" | "removed" | null; name: string | null; tool: string | null; onSettle?: ComposedPanelProps["onSettle"] }) {
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  const settle = (choice: "kept" | "removed") => {
    if (!onSettle || busy) return;
    setBusy(true);
    setSaid(null);
    onSettle(nodeId, choice)
      .catch(() => setSaid(COMPOSED_COPY.settleFailed))
      .finally(() => setBusy(false));
  };
  return (
    <div data-testid="composed-rebuilt" data-node={nodeId} style={{ ...REFS_PANEL, marginTop: 18, gap: 4 }}>
      <p style={{ ...SECTION_LABEL }}>{COMPOSED_COPY.rebuiltTitle(name)}</p>
      <p style={PROSE_MUTED}>{COMPOSED_COPY.rebuiltWhy(tool)}</p>
      {settled === "kept" ? (
        <p style={{ ...PROSE_MUTED, marginTop: 8 }}>{COMPOSED_COPY.kept}</p>
      ) : onSettle ? (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 10 }}>
          <Button variant="secondary" size={32} fontSize={textStep.meta} style={BUTTON_PAD_SMALL_TEXT} disabled={busy} onClick={() => settle("kept")}>
            {COMPOSED_COPY.keep}
          </Button>
          <Button variant="secondary" size={32} fontSize={textStep.meta} style={BUTTON_PAD_SMALL_TEXT} disabled={busy} onClick={() => settle("removed")}>
            {COMPOSED_COPY.remove}
          </Button>
        </div>
      ) : null}
      {said ? <p role="status" style={{ ...PROSE_MUTED, marginTop: 6 }}>{said}</p> : null}
    </div>
  );
}

export default ComposedPanel;
