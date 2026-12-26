/* CM-06 Part 2: Attach work, in the reply box. A menu in the window fill (radius 12, padding 8, the window shadow), four rows:

     Your posted work   Builds, sessions and steps you've posted
     Your drafts           each draft opens into its sessions and steps as checkbox rows ("<draft> · choose what to share")
     Saved work            From your Library (another maker's is named, not attached: a reply attaches only your own work)
     Paste a work link     A build, session or step address

   Rows are padding 10 12, radius 6, the label 15/22 with a 13 line under it; the open row is in `--control-on`. A choice goes into
   the box as a well (`ReplyPieceWell`). On a phone the same menu is a sheet. It reads `listAttachableWork` (labelled by
   `labelAttachable`), `listSavedItems` and `resolveWorkLink`; nothing is read until its row is opened. */

import { cloneElement, useState, type ButtonHTMLAttributes, type CSSProperties, type ReactElement, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";

import { Button } from "@/components/brand/Button";
import { PhoneBottomSheet } from "@/components/phone/BottomSheet";
import { useIsPhone } from "@/components/shell/useMinWidth";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { PostControl } from "@/components/post/postControls";
import { labelAttachable, listAttachableWork, type LabelledWork, type WorkSize } from "@/lib/openbuilds";
import { stepsThenTiles } from "@/lib/openbuilds/attachLabels";
import { resolveWorkLink, WORK_LINK_COPY } from "@/lib/openbuilds/workLink";
import { listSavedItems, type LibrarySavedItem } from "@/lib/library/savedItems";
import { reportError } from "@/lib/errors/report";
import { REPOST_COPY } from "@/lib/reposts/copy";
import { PageState } from "@/components/pagestate/PageState";
import { useBackCloses } from "@/lib/routing/backLayers";
import { ring, fieldStyle } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { useOverLayer } from "@/lib/theme/overLayer";
import { hoverFill } from "@/lib/theme/refinedControl";
import { r } from "@/lib/theme/radius";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";

import { inputOf } from "./sendPost";
import { pieceKey, type ReplyPiece } from "./sendReply";

export const ATTACH_MENU_COPY = {
  title: REPOST_COPY.attach,
  done: REPOST_COPY.attachDone,
  published: { label: "Your posted work", line: "Builds, sessions and steps you've posted" },
  drafts: { label: "Your drafts", empty: "Steps and sessions from your drafts" },
  saved: { label: "Saved work", line: "From your Library" },
  link: { label: "Paste a work link", line: "A build, session or step address", field: "Work address", add: "Add" },
  choose: (draft: string) => `${draft} · choose what to share`,
  nothing: "Nothing here yet.",
  loading: "Loading",
  notYours: "Not yours: name it in your words",
} as const;

/** "16 Dec": the day a draft's piece is copied. */
export const snapshotDay = (now: Date = new Date()): string => now.toLocaleDateString("en-GB", { day: "numeric", month: "short" });

/** Where a piece is from, over it in the box. */
export const PIECE_SOURCE_COPY = {
  draft: REPOST_COPY.own.fromDraft,
  published: REPOST_COPY.own.fromBuild,
  saved: (title: string) => `Saved from ${title}`,
} as const;

const SIZE_WORD: Record<WorkSize, string> = { build: "Build", part: "Part", session: "Session", step: "Step" };

/** A row of the reader's own work as a piece in the box. */
export function pieceOf(work: LabelledWork, now: Date = new Date()): ReplyPiece {
  const draft = work.origin === "draft";
  const title = work.buildTitle?.trim() || "Untitled build";
  return {
    input: inputOf(work),
    tag: work.size === "build" ? work.label : `${SIZE_WORD[work.size]} ${work.number ? `${work.number} · ` : "· "}${work.title || work.label}`.replace("· · ", "· "),
    source: draft ? PIECE_SOURCE_COPY.draft(title, snapshotDay(now)) : PIECE_SOURCE_COPY.published(title),
    fromDraft: draft,
  };
}

/** A saved item the reader made, as a piece; null for another maker's, which a reply cannot carry. */
export function savedPieceOf(item: LibrarySavedItem, viewerId: string): ReplyPiece | null {
  const source = (item.snapshot as { source?: { makerId?: unknown; buildTitle?: unknown } }).source;
  if (!item.buildId || !item.ref || source?.makerId !== viewerId) return null;
  const input = item.kind === "step" ? { kind: "step" as const, buildId: item.buildId, nodeId: item.ref } : item.kind === "session" ? { kind: "session" as const, buildId: item.buildId, sessionKey: item.ref } : item.kind === "part" ? { kind: "part" as const, buildId: item.buildId, partKey: item.ref } : null;
  if (!input) return null;
  const from = typeof source?.buildTitle === "string" && source.buildTitle.trim() ? source.buildTitle.trim() : "your build";
  return { input, tag: savedName(item), source: PIECE_SOURCE_COPY.saved(from) };
}

const savedName = (item: LibrarySavedItem): string => {
  const snap = item.snapshot as { title?: unknown; payload?: { text?: unknown } };
  const title = typeof snap.title === "string" ? snap.title.trim() : "";
  const text = typeof snap.payload?.text === "string" ? snap.payload.text.trim().split(/\s+/).slice(0, 6).join(" ") : "";
  return `${item.kind === "step" ? "Step" : item.kind === "session" ? "Session" : "Part"} · ${title || text || "Saved"}`;
};

const SAVED_KINDS = new Set(["step", "session", "part"]);

/* ── reads ── */

async function readOwn(userId: string, sizes: readonly WorkSize[]): Promise<LabelledWork[]> {
  const lists = await Promise.all(sizes.map((size) => listAttachableWork({ userId, size, forReply: true })));
  return labelAttachable(lists.flat());
}

/** The reader's drafts, each with its sessions and steps, in the order the drafts were read (newest first). */
export function draftsOf(rows: readonly LabelledWork[]): { buildId: string; title: string; pieces: LabelledWork[] }[] {
  const out = new Map<string, { buildId: string; title: string; pieces: LabelledWork[] }>();
  for (const row of rows) {
    if (row.origin !== "draft" || (row.size !== "session" && row.size !== "step")) continue;
    const held = out.get(row.buildId) ?? { buildId: row.buildId, title: row.buildTitle?.trim() || "Untitled build", pieces: [] };
    held.pieces.push(row);
    out.set(row.buildId, held);
  }
  return [...out.values()].map((draft) => ({ ...draft, pieces: [...draft.pieces.filter((row) => row.size === "session"), ...stepsThenTiles(draft.pieces.filter((row) => row.size === "step"))] }));
}

/* ── the rows ── */

const quiet = (size: 13 | 15): CSSProperties => ({ margin: 0, fontFamily: FIGTREE, fontSize: size, lineHeight: size === 15 ? "22px" : "20px", color: size === 15 ? t.text : t.label });

function MenuRow({ label, line, open, onClick, chevron = true }: { label: string; line?: string; open?: boolean; onClick: () => void; chevron?: boolean }) {
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  return (
    <button
      type="button"
      aria-expanded={chevron ? Boolean(open) : undefined}
      onClick={onClick}
      {...handlers}
      style={{ boxSizing: "border-box", display: "flex", alignItems: "center", gap: 12, width: "100%", padding: "10px 12px", border: 0, borderRadius: 6, textAlign: "left", cursor: "pointer", background: open ? t.controlOn : state.hovered ? hoverFill() : "none", ...ring(state.focusVisible) }}
    >
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ ...quiet(15), display: "block", fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{label}</span>
        {line ? <span style={{ ...quiet(13), display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{line}</span> : null}
      </span>
      {chevron ? (
        <span aria-hidden="true" style={{ ...quiet(15), color: t.label, transform: open ? "rotate(90deg)" : undefined }}>
          ›
        </span>
      ) : null}
    </button>
  );
}

function PickRow({ label, line, onPick, disabled = false }: { label: string; line?: string; onPick?: () => void; disabled?: boolean }) {
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  return (
    <button
      type="button"
      data-testid="attach-row"
      disabled={disabled}
      aria-disabled={disabled || undefined}
      onClick={onPick}
      {...handlers}
      style={{ boxSizing: "border-box", display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12, width: "100%", padding: "6px 12px", border: 0, borderRadius: 6, textAlign: "left", cursor: disabled ? "default" : "pointer", background: !disabled && state.hovered ? hoverFill() : "none", ...ring(state.focusVisible) }}
    >
      <span style={{ ...quiet(15), color: disabled ? t.textDisabled : t.text, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{label}</span>
      {line ? <span style={{ ...quiet(13), flexShrink: 0, maxWidth: "45%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{line}</span> : null}
    </button>
  );
}

function CheckRow({ label, checked, onChange }: { label: string; checked: boolean; onChange: () => void }) {
  return (
    <label data-testid="attach-check" style={{ display: "flex", alignItems: "center", gap: 10, padding: "6px 12px", borderRadius: 6, cursor: "pointer" }}>
      <input type="checkbox" checked={checked} onChange={onChange} style={{ width: 16, height: 16, flex: "none", margin: 0, accentColor: t.text }} />
      <span style={{ ...quiet(15), color: t.text2, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{label}</span>
    </label>
  );
}

const Note = ({ children }: { children: ReactNode }) => <p style={{ ...quiet(13), padding: "6px 12px" }}>{children}</p>;
const Nested = ({ children }: { children: ReactNode }) => <div style={{ margin: "4px 0 4px 20px", paddingLeft: 4, borderLeft: `1px solid ${t.line}` }}>{children}</div>;

/* ── the menu ── */

type Open = "published" | "drafts" | "saved" | "link" | null;

export interface AttachWorkMenuProps {
  userId: string;
  /** The pieces already in the box, by `pieceKey`. */
  chosen: ReadonlySet<string>;
  /** Put a piece in the box, or take it out when it is already there (a draft's checkbox). */
  onToggle: (piece: ReplyPiece) => void;
  /** Put a piece in the box (published, saved, a link); the menu closes. */
  onAdd: (piece: ReplyPiece) => void;
  /** Off where the sheet it is in says Attach work already. */
  heading?: boolean;
}

export function AttachWorkContent({ userId, chosen, onToggle, onAdd, heading = true }: AttachWorkMenuProps) {
  const [open, setOpen] = useState<Open>(null);
  const [draftOpen, setDraftOpen] = useState<string | null>(null);
  const [link, setLink] = useState("");
  const [linkNote, setLinkNote] = useState<string | null>(null);
  const field = useInteractive<HTMLInputElement>();
  const toggle = (next: Open) => setOpen((current) => (current === next ? null : next));

  const published = useQuery({ queryKey: ["openbuilds", "replyWork", "published", userId], queryFn: () => readOwn(userId, ["build", "session", "step"]), enabled: open === "published" });
  // The drafts' names are the row's own line, so they are read with the menu.
  const drafts = useQuery({ queryKey: ["openbuilds", "replyWork", "drafts", userId], queryFn: () => readOwn(userId, ["session", "step"]) });
  const saved = useQuery({ queryKey: ["openbuilds", "replyWork", "saved", userId], queryFn: () => listSavedItems({ limit: 50 }), enabled: open === "saved" });

  const draftList = draftsOf(drafts.data ?? []);
  const publishedRows = (published.data ?? []).filter((row) => row.origin === "published");
  const savedRows = (saved.data?.items ?? []).filter((item) => SAVED_KINDS.has(item.kind));

  const addLink = async () => {
    setLinkNote(null);
    try {
      const found = await resolveWorkLink(link, userId);
      if (found.ok === false) return setLinkNote(found.reason);
      setLink("");
      onAdd({ input: found.input, source: found.draft ? PIECE_SOURCE_COPY.draft(found.title, snapshotDay()) : PIECE_SOURCE_COPY.published(found.title), fromDraft: found.draft });
    } catch (error) {
      reportError(error, { source: "openbuilds", context: "resolveWorkLink" });
      setLinkNote(WORK_LINK_COPY.notFound);
    }
  };

  // G30: a read that failed is the shared failed state, with Try again.
  const state = (read: Parameters<typeof PageState>[0]["read"] & { isPending: boolean; isError: boolean }, empty: boolean, rows: ReactNode) =>
    read.isError ? (
      <div style={{ padding: 8 }}>
        <PageState read={read} thing="your work" region="Your work" skeleton={null}>
          {() => null}
        </PageState>
      </div>
    ) : read.isPending ? <Note>{ATTACH_MENU_COPY.loading}</Note> : empty ? <Note>{ATTACH_MENU_COPY.nothing}</Note> : rows;

  return (
    <div data-testid="attach-work-menu" style={{ display: "flex", flexDirection: "column", gap: 2 }}>
      {heading ? <p style={{ ...quiet(13), padding: "4px 12px 6px" }}>{ATTACH_MENU_COPY.title}</p> : null}

      <MenuRow label={ATTACH_MENU_COPY.published.label} line={ATTACH_MENU_COPY.published.line} open={open === "published"} onClick={() => toggle("published")} />
      {open === "published" ? (
        <Nested>
          {state(published, publishedRows.length === 0, publishedRows.map((row) => (
            <PickRow key={pieceKey(inputOf(row))} label={pieceOf(row).tag ?? row.label} line={row.context} onPick={() => onAdd(pieceOf(row))} />
          )))}
        </Nested>
      ) : null}

      <MenuRow label={ATTACH_MENU_COPY.drafts.label} line={draftList.length > 0 ? draftList.slice(0, 3).map((draft) => draft.title).join(" · ") : drafts.isPending ? ATTACH_MENU_COPY.loading : ATTACH_MENU_COPY.drafts.empty} open={open === "drafts"} onClick={() => toggle("drafts")} />
      {open === "drafts" ? (
        <Nested>
          {state(drafts, draftList.length === 0, draftList.map((draft) => {
            const shown = draftOpen === draft.buildId || draftList.length === 1;
            return (
              <div key={draft.buildId}>
                {draftList.length > 1 ? <PickRow label={draft.title} line={shown ? undefined : `${draft.pieces.length}`} onPick={() => setDraftOpen(shown ? null : draft.buildId)} /> : null}
                {shown ? (
                  <section aria-label={ATTACH_MENU_COPY.choose(draft.title)}>
                    <p style={{ ...quiet(13), padding: "4px 12px" }}>{ATTACH_MENU_COPY.choose(draft.title)}</p>
                    {draft.pieces.map((row) => {
                      const piece = pieceOf(row);
                      return <CheckRow key={pieceKey(piece.input)} label={(piece.tag ?? row.label).replace(/^(Session|Step) /, "$1 ")} checked={chosen.has(pieceKey(piece.input))} onChange={() => onToggle(piece)} />;
                    })}
                  </section>
                ) : null}
              </div>
            );
          }))}
        </Nested>
      ) : null}

      <MenuRow label={ATTACH_MENU_COPY.saved.label} line={ATTACH_MENU_COPY.saved.line} open={open === "saved"} onClick={() => toggle("saved")} />
      {open === "saved" ? (
        <Nested>
          {state(saved, savedRows.length === 0, savedRows.map((item) => {
            const piece = savedPieceOf(item, userId);
            return piece ? <PickRow key={item.id} label={piece.tag ?? ""} onPick={() => onAdd(piece)} /> : <PickRow key={item.id} label={savedName(item)} line={ATTACH_MENU_COPY.notYours} disabled />;
          }))}
        </Nested>
      ) : null}

      <MenuRow label={ATTACH_MENU_COPY.link.label} line={ATTACH_MENU_COPY.link.line} open={open === "link"} onClick={() => toggle("link")} />
      {open === "link" ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void addLink();
          }}
          style={{ display: "flex", flexDirection: "column", gap: 6, padding: "4px 12px 8px" }}
        >
          <div style={{ display: "flex", gap: 8 }}>
            <input
              aria-label={ATTACH_MENU_COPY.link.field}
              value={link}
              placeholder="/b2/…"
              onChange={(event) => (setLinkNote(null), setLink(event.target.value))}
              {...field.handlers}
              style={{ boxSizing: "border-box", flex: 1, minWidth: 0, height: 32, padding: "0 10px", ...fieldStyle(field.state), fontFamily: FIGTREE, fontSize: 15, outline: "none" }}
            />
            <PostControl type="submit" disabled={!link.trim()}>
              {ATTACH_MENU_COPY.link.add}
            </PostControl>
          </div>
          {linkNote ? (
            <p role="alert" style={quiet(13)}>
              {linkNote}
            </p>
          ) : null}
        </form>
      ) : null}
    </div>
  );
}

export interface AttachWorkOpener {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** RP-05: the place's own control, in place of the reply box's. */
  trigger?: ReactElement;
  /** RP-05: the layer of the window it opens over (`LAYER`). */
  over?: number;
}

/** Attach work: the button and its menu, a popover on a wide screen and a sheet on a phone, with Done below it. */
export function AttachWorkMenu({ open: asked, onOpenChange, trigger, over: given, ...props }: AttachWorkMenuProps & AttachWorkOpener) {
  const [own, setOwn] = useState(false);
  const open = asked ?? own;
  const setOpen = onOpenChange ?? setOwn;
  const phone = useIsPhone();
  const standsOn = useOverLayer();
  const over = given ?? standsOn;
  /* RP-08: a phone's Back closes the sheet, and leaves what it was opened from. */
  useBackCloses(() => setOpen(false), open && phone);
  const content = <AttachWorkContent {...props} heading={!phone} onAdd={(piece) => (setOpen(false), props.onAdd(piece))} />;
  const opener = trigger ?? <PostControl>{ATTACH_MENU_COPY.title}</PostControl>;

  if (phone) {
    return (
      <>
        {cloneElement(opener as ReactElement<ButtonHTMLAttributes<HTMLButtonElement>>, { "aria-haspopup": "dialog", "aria-expanded": open, onClick: () => setOpen(true) })}
        <PhoneBottomSheet
          open={open}
          onOpenChange={setOpen}
          title={ATTACH_MENU_COPY.title}
          dirty={false}
          over={over}
          footer={{
            fill: true,
            actions: (
              <Button variant="secondary" onClick={() => setOpen(false)} style={{ minHeight: 44 }}>
                {ATTACH_MENU_COPY.done}
              </Button>
            ),
          }}
        >
          <div style={{ padding: "0 8px 12px" }}>{content}</div>
        </PhoneBottomSheet>
      </>
    );
  }

  return (
    // Over a window that holds the page still, the menu holds it too, or its own rows wouldn't scroll.
    <Popover open={open} onOpenChange={setOpen} modal={over !== undefined}>
      <PopoverTrigger asChild>{cloneElement(opener as ReactElement<ButtonHTMLAttributes<HTMLButtonElement>>, { "aria-haspopup": "dialog" })}</PopoverTrigger>
      <PopoverContent
        align="start"
        side="top"
        collisionPadding={16}
        aria-label={ATTACH_MENU_COPY.title}
        style={{ width: 360, maxWidth: "calc(100vw - 32px)", maxHeight: "min(480px, calc(100dvh - 96px), var(--radix-popover-content-available-height))", overflowY: "auto", padding: 8, zIndex: 80, background: t.window, border: `1px solid ${t.windowBorder}`, borderRadius: r.window, boxShadow: t.windowShadow }}
      >
        {content}
      </PopoverContent>
    </Popover>
  );
}
