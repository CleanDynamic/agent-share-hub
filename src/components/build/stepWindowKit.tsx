/* CS-04 P2: what a step's or session's window on the build page adds to what the composer's window shows.

   The page provides one `StepWindowKit` (`StepWindowKitProvider`); `FullPromptWindow` and `PartWindow` read it. Without one (the
   composer) they draw as they did: no credit, no conversation, no Comment, Suggest an edit or Edit.

   Detail lives in the window (README, house rules): the tile carries counts; here are the credit under the place line, the step's
   conversation (its counts, its comments in time order, "Comment on Step 4"), and the footer's Suggest an edit (a builder sees Edit,
   which opens the composer at the step). */

import { createContext, useContext, useMemo, type CSSProperties, type ReactNode } from "react";

import { useCommentPages } from "@/hooks/useBuildComments";
import { creditDay, creditLine, type StepCredit } from "@/lib/build/credit";
import { WORK_COPY, commentTime, countsLine, type BuildComment } from "@/lib/social";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";
import { space } from "@/lib/theme/space";
import { repeats, SaidAboveProvider, useSaidAbove } from "@/lib/build/saidAbove";
import { saidComments } from "@/lib/build/saidSources";
import { Block, BlockHead, RecipeButton, SUBTITLE } from "@/pages/site/compose/modalRecipes";

/** What a window's Comment, Suggest an edit, Edit and Rebuild act on. */
export type WindowTarget = { kind: "step"; id: string } | { kind: "session"; key: string; firstStep: string | null };

export interface StepWindowKit {
  buildId: string;
  /** The viewer built this: Edit takes the place of Suggest an edit. */
  builder: boolean;
  /** Opens the build's comment box set to this piece. */
  onComment: (target: WindowTarget) => void;
  /** CS-07 makes it open the piece to edit in the box; until then it opens the comment box set to the step. */
  onSuggest: (id: string) => void;
  /** CN-12: a comment on the step with an output attached ("Share what you got", after Copy). Absent: not offered. */
  onShareOutput?: (id: string) => void;
  /** Opens the composer at this step. Absent: no Edit. */
  onEdit?: (id: string) => void;
  /** Rebuild from this session. Absent: not drawn. */
  onRebuild?: (key: string) => void;
}

export const STEP_WINDOW_COPY = {
  commentOn: (place: string) => `Comment on ${place}`,
  /** LC-01: inside Step n's own window the step is already said, so the button says only what it does. */
  comment: "Comment",
  commentStep: "Comment on this step",
  commentSession: "Comment on this session",
  suggest: "Suggest an edit",
  edit: "Edit",
  rebuild: "Rebuild from here",
  none: "No comments",
  was: "Was",
  used: "Used",
  comments: (n: number) => `${n} ${n === 1 ? "comment" : "comments"}`,
  suggestions: (n: number) => `${n} ${n === 1 ? "suggestion" : "suggestions"}`,
  loading: "Loading the comments",
  failed: "The comments did not load.",
} as const;

const Context = createContext<StepWindowKit | null>(null);

export function StepWindowKitProvider({ kit, children }: { kit: StepWindowKit | null; children: ReactNode }) {
  return <Context.Provider value={kit}>{children}</Context.Provider>;
}

/** The page's kit, or null where there is none (the composer). */
export function useStepWindowKit(): StepWindowKit | null {
  return useContext(Context);
}

/** "3 comments · 1 suggestion": each part only when it is more than none; a used suggestion says "· Used" after it. `suggestionRows` is how many suggestions the comments hold (CS-07); left out, a used suggestion stands for the one. */
export function conversationHead(comments: number, credit: StepCredit | null | undefined, suggestionRows?: number): string {
  const used = credit?.kind === "suggested";
  const suggestions = Math.max(suggestionRows ?? 0, used ? 1 : 0);
  const parts = [comments > 0 ? STEP_WINDOW_COPY.comments(comments) : null, suggestions > 0 ? STEP_WINDOW_COPY.suggestions(suggestions) : null].filter((part): part is string => Boolean(part));
  if (parts.length === 0) return STEP_WINDOW_COPY.none;
  return used ? `${parts.join(" · ")} · ${STEP_WINDOW_COPY.used}` : parts.join(" · ");
}

const quiet: CSSProperties = { fontFamily: FIGTREE, fontSize: 13, lineHeight: "20px", color: t.text2, margin: 0, overflowWrap: "anywhere" };

/** The credit, under a window's place line. */
export function CreditLine({ credit }: { credit: StepCredit | null | undefined }) {
  const line = creditLine(credit);
  if (!line) return null;
  return (
    <p data-testid="window-credit" style={{ ...SUBTITLE, overflowWrap: "anywhere" }}>
      {line}
    </p>
  );
}

/** The comments about these steps, oldest first. Reads the cache the Comments section fills; asks for the pages only while `enabled`. */
export function useWindowComments(buildId: string, nodeIds: readonly string[], enabled: boolean, sessionKey?: string): { rows: BuildComment[]; pending: boolean; failed: boolean } {
  const pages = useCommentPages(buildId, enabled);
  const key = nodeIds.join("|");
  const rows = useMemo(() => {
    const wanted = new Set(key ? key.split("|") : []);
    /* CS-07: a comment about the session itself (its `sessionKey`) counts with its steps'. A comment deleted but kept says nothing of its own. */
    return (pages.data?.pages.flatMap((page) => page.rows) ?? [])
      .filter((row) => !row.deletedAt && !row.isHidden && ((row.nodeId !== null && wanted.has(row.nodeId)) || (sessionKey !== undefined && row.sessionKey === sessionKey)))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }, [pages.data, key, sessionKey]);
  return { rows, pending: pages.isPending, failed: pages.isError };
}

const handleOf = (comment: BuildComment): string => comment.author?.username || comment.author?.displayName || "someone";

/** WD-01 (Decision 4): a reader window's footer, at its left: "3 comments", "1 comment · 1 suggestion"; nothing when there are none.
    LC-05 (R1): nothing either when the body's conversation heading already counts the same comments (`CommentsHeaded`). */
export function WindowCommentCount({ kit, ids, sessionKey, testId = "window-comment-count" }: { kit: StepWindowKit; ids: readonly string[]; sessionKey?: string; testId?: string }) {
  const { rows } = useWindowComments(kit.buildId, ids, true, sessionKey);
  const said = useSaidAbove();
  if (rows.length > 0 && repeats(said, { kind: "commentCount", n: rows.length })) return null;
  const suggestions = rows.filter((row) => row.workKind === "suggestion").length;
  const line = countsLine({ comments: rows.length - suggestions, suggestions });
  return line ? <span data-testid={testId}>{line}</span> : null;
}

/**
 * LC-05: a window whose body draws the step's conversation says so to what it holds: its heading counts these comments, so the
 * footer's count would say it twice. `on` false (no conversation in the body, a session's window): nothing is said and the footer
 * keeps its count (R2). Reads the same cache as the conversation, so both count the same rows. Wrap only the footer's count in it.
 */
export function CommentsHeaded({ kit, ids, on, children }: { kit: StepWindowKit | null; ids: readonly string[]; on: boolean; children: ReactNode }) {
  return kit && on ? <Counted kit={kit} ids={ids}>{children}</Counted> : <>{children}</>;
}

function Counted({ kit, ids, children }: { kit: StepWindowKit; ids: readonly string[]; children: ReactNode }) {
  const { rows } = useWindowComments(kit.buildId, ids, true);
  return <SaidAboveProvider said={saidComments(rows.length)}>{children}</SaidAboveProvider>;
}

/** The step's conversation: its counts, "Comment on Step 4", the used suggestion, then each comment in time order. */
export function StepConversation({ kit, nodeIds, place, button, credit, phone }: { kit: StepWindowKit; nodeIds: readonly string[]; place: string; button: { label: string; /** The accessible name when the shown word is shorter than what it does. */ aria?: string; onClick: () => void }; credit?: StepCredit | null; phone: boolean }) {
  const { rows, pending, failed } = useWindowComments(kit.buildId, nodeIds, true);
  const used = credit?.kind === "suggested" ? credit : null;
  const suggested = rows.filter((row) => row.workKind === "suggestion").length;
  return (
    <Block testId="step-conversation">
      <BlockHead label={pending ? "Comments" : conversationHead(rows.length - suggested, credit, suggested)} heading>
        <RecipeButton small phone={phone} data-testid="window-comment" aria-label={button.aria} onClick={button.onClick}>
          {button.label}
        </RecipeButton>
      </BlockHead>
      {pending ? (
        <p role="status" style={quiet}>
          {STEP_WINDOW_COPY.loading}
        </p>
      ) : failed ? (
        <p role="status" style={quiet}>
          {STEP_WINDOW_COPY.failed}
        </p>
      ) : null}
      {used ? (
        <div data-testid="used-suggestion" style={{ display: "flex", flexDirection: "column", gap: space[2] }}>
          <p style={{ ...quiet, color: t.text }}>
            <strong style={{ fontWeight: 500 }}>@{used.by}</strong> {used.reason ?? ""}
            {creditDay(used.at) ? <span style={{ color: t.text2 }}>{` · ${creditDay(used.at)}`}</span> : null}
          </p>
          {used.was ? (
            <p style={quiet}>
              {STEP_WINDOW_COPY.was} <span style={{ color: t.text2 }}>{used.was}</span>
            </p>
          ) : null}
        </div>
      ) : null}
      {rows.length > 0 ? (
        <ul data-testid="step-comments" style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: space[3] }}>
          {rows.map((row) => (
            <li key={row.id} data-testid="step-comment" style={{ ...quiet, color: t.text }}>
              <strong style={{ fontWeight: 500 }}>@{handleOf(row)}</strong> {row.workKind === "suggestion" ? <span style={{ color: t.text2 }}>{`${WORK_COPY.suggestion} · `}</span> : null}
              {row.body}
              <span style={{ color: t.label }}>{` · ${commentTime(row.createdAt)}`}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </Block>
  );
}

/** The footer's Suggest an edit (a builder sees Edit) beside Close or Done. */
export function EditAction({ kit, id, phone, onLeave }: { kit: StepWindowKit; id: string; phone: boolean; onLeave: () => void }) {
  if (kit.builder) {
    if (!kit.onEdit) return null;
    const edit = kit.onEdit;
    return (
      <RecipeButton phone={phone} data-testid="window-edit" onClick={() => { onLeave(); edit(id); }}>
        {STEP_WINDOW_COPY.edit}
      </RecipeButton>
    );
  }
  return (
    <RecipeButton phone={phone} data-testid="window-suggest" onClick={() => { onLeave(); kit.onSuggest(id); }}>
      {STEP_WINDOW_COPY.suggest}
    </RecipeButton>
  );
}
