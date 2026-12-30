/* CS-05: the piece menu. One menu, the same items in the same order, on every piece of every size, wherever pieces appear:
   the build page's List, the map, a quote or suggestion in a comment, an attachment in an OpenBuilds post, a Library item.

   Built on the composer's menu pieces (`MenuContent`, `MenuRow`, `menuSurface`). The items and their order are `pieceMenuModel`'s;
   what each does is the page's (`PieceActionsProvider`). An item the page gives no action for, or that does not apply to the
   size, is left out. Add to a draft keeps `attach.ts`'s rule (published work is read from the published build, a draft's is a
   copy) through `AddToDraft`'s flow. */

import * as Menu from "@radix-ui/react-dropdown-menu";
import { useMemo, useState, type ReactElement } from "react";
import { toast } from "sonner";

import { copyText } from "@/lib/connect/copyText";
import type { WorkSize } from "@/lib/openbuilds/types";
import { t } from "@/lib/theme/tokens";
import { MenuContent, MenuSubContent } from "@/pages/site/compose/ComposeMenu";
import { MenuRow } from "@/pages/site/compose/MenuRow";
import { menuItem, menuSurface } from "@/pages/site/compose/refinedStyles";
import { TileOptions } from "@/pages/site/compose/tileRecipes";
import { useAddToDraft } from "@/pages/site/openbuilds/AddToDraft";
import { couldntLoad } from "@/lib/copy/copy";

import { Glyph } from "@/components/brand/Glyph";
import { size as glyphSize } from "@/lib/theme/space";
import { useWatch } from "@/lib/watch/useBuildWatch";
import { WATCH_LEVELS, isWatchLevel } from "@/lib/watch/watches";

import { MakeRows, type MakeSource } from "./make/MakeMenu";
import { pieceAddress, usePieceActions, type PieceActions, type PieceBuild, type PieceRef } from "./pieceActions";
import { PIECE_MENU_COPY, pieceMenuExtras, pieceMenuItems } from "./pieceMenuModel";


/** In an OpenBuilds post the menu says Reply, and has one extra item after a separator. */
export interface PieceInPost {
  onReply: () => void;
  onShowReplies: () => void;
}

export interface PieceMenuProps {
  size: WorkSize;
  piece: PieceRef;
  /** Absent: the page's. */
  build?: PieceBuild;
  /** Absent: the page's. */
  viewerIsBuilder?: boolean;
  phone?: boolean;
  /** The button that opens the menu. Absent: the List's `···`. */
  trigger?: ReactElement;
  post?: PieceInPost;
  /** CS-09b: the comment this piece is the quote or suggestion of; Rebuild from here then answers it. */
  answersCommentId?: string;
  /** A dev page draws the menu open. */
  defaultOpen?: boolean;
  /** SW-03 P3: a tile inside a step: its menu acts on the tile alone, and offers "Open Step 2" after a separator. */
  inStep?: { number: string; onOpen: () => void };
  /** SW-05: a session's setup item: no Add to a draft and no Rebuild from here. */
  setup?: boolean;
}

export const LINK_COPIED = "Link copied.";
export const LINK_FAILED = "The link didn't copy.";

/** Add to a draft: the reader's drafts as a sub-menu; signed out it asks to sign in. */
function DraftRows({ size, piece, actions, phone }: { size: WorkSize; piece: PieceRef; actions: PieceActions; phone: boolean }) {
  const [open, setOpen] = useState(false);
  const source = actions.draft?.(size, piece) ?? null;
  const menu = useAddToDraft(source ?? { kind: "copy", snapshot: {} }, open && source !== null);
  if (!source) return null;
  if (!menu.signedIn) return <MenuRow phone={phone} onSelect={menu.signIn}>{PIECE_MENU_COPY.addToDraft}</MenuRow>;
  return (
    <Menu.Sub open={open} onOpenChange={setOpen}>
      <Menu.SubTrigger style={menuItem(true, phone)}>{PIECE_MENU_COPY.addToDraft}</Menu.SubTrigger>
      <Menu.Portal>
        <MenuSubContent aria-label={PIECE_MENU_COPY.addToDraft} sideOffset={4} style={menuSurface()}>
          {menu.failed ? (
            <MenuRow phone={phone} disabled>{couldntLoad("your drafts")}</MenuRow>
          ) : (
            <>
              {menu.list.map((draft) => (
                <MenuRow key={draft.id} phone={phone} onSelect={() => void menu.add({ id: draft.id, title: draft.title })}>
                  {draft.title}
                </MenuRow>
              ))}
              {menu.list.length > 0 ? <Menu.Separator style={{ height: 1, margin: "4px 0", background: t.hairline }} /> : null}
              <MenuRow phone={phone} onSelect={() => void menu.add("new")}>{PIECE_MENU_COPY.newDraft}</MenuRow>
            </>
          )}
        </MenuSubContent>
      </Menu.Portal>
    </Menu.Sub>
  );
}

/** CN-02 H29: Watch, a sub-menu of the four levels with the reader's checked. It reads the watch only once opened. CN-03: at a step's address too. */
function WatchRows({ slug, address, phone }: { slug: string; address: string; phone: boolean }) {
  const [open, setOpen] = useState(false);
  const watch = useWatch(slug, address, open);
  return (
    <Menu.Sub open={open} onOpenChange={setOpen}>
      <Menu.SubTrigger style={menuItem(true, phone)}>{PIECE_MENU_COPY.watch}</Menu.SubTrigger>
      <Menu.Portal>
        <MenuSubContent aria-label={PIECE_MENU_COPY.watch} sideOffset={4} style={menuSurface()}>
          <Menu.RadioGroup value={watch.level ?? ""} onValueChange={(value) => (isWatchLevel(value) ? watch.set(value) : undefined)}>
            {WATCH_LEVELS.map((one) => (
              <Menu.RadioItem key={one} value={one} data-testid={`watch-${one}`} style={{ ...menuItem(true, phone), display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
                <span>{PIECE_MENU_COPY.watchLevels[one]}</span>
                <Menu.ItemIndicator style={{ display: "inline-flex" }}>
                  <Glyph name="check" size={glyphSize.icon} />
                </Menu.ItemIndicator>
              </Menu.RadioItem>
            ))}
          </Menu.RadioGroup>
        </MenuSubContent>
      </Menu.Portal>
    </Menu.Sub>
  );
}

/** RE-13: Use with my AI: the build page's own choices, for this piece. */
function UseRows({ source, phone }: { source: () => MakeSource | null; phone: boolean }) {
  const [open, setOpen] = useState(false);
  const made = useMemo(() => (open ? source() : null), [open, source]);
  return (
    <Menu.Sub open={open} onOpenChange={setOpen}>
      <Menu.SubTrigger style={menuItem(true, phone)}>{PIECE_MENU_COPY.makeUse}</Menu.SubTrigger>
      <Menu.Portal>
        <MenuSubContent aria-label={PIECE_MENU_COPY.makeUse} sideOffset={4} style={menuSurface()}>
          {made ? <MakeRows source={made} phone={phone} /> : null}
        </MenuSubContent>
      </Menu.Portal>
    </Menu.Sub>
  );
}

export function PieceMenu({ size, piece, build, viewerIsBuilder, phone = false, trigger, post, answersCommentId, defaultOpen, inStep, setup = false }: PieceMenuProps) {
  const actions = usePieceActions();
  if (!actions) return null;
  const from = build ?? actions.build;
  const builder = viewerIsBuilder ?? actions.viewerIsBuilder ?? false;

  const link = from ? pieceAddress(size, from, piece) : null;
  const copyLink = actions.copyLink
    ? () => actions.copyLink?.(size, piece)
    : link
      ? () => void copyText(`${window.location.origin}${link}`).then((done) => (done ? toast(LINK_COPIED) : toast.error(LINK_FAILED)))
      : undefined;
  const save = actions.save;
  const saved = save?.isSaved(size, piece) ?? false;
  const reply = post ? post.onReply : actions.comment ? () => actions.comment?.(size, piece) : undefined;

  // A build under a comment is another build: its pieces are made from its own page.
  const makeUse = from?.id === actions.build?.id ? actions.makeUse?.(size, piece) : null;

  /* Each item with the action behind it; no action, no item. */
  const rows: Record<string, ReactElement | null> = {
    copy: actions.copy ? <MenuRow key="copy" phone={phone} onSelect={() => actions.copy?.(size, piece)}>{PIECE_MENU_COPY.copy}</MenuRow> : null,
    copyLink: copyLink ? <MenuRow key="copyLink" phone={phone} onSelect={copyLink}>{PIECE_MENU_COPY.copyLink}</MenuRow> : null,
    makeUse: makeUse ? <UseRows key="makeUse" source={makeUse} phone={phone} /> : null,
    comment: reply ? <MenuRow key="comment" phone={phone} onSelect={reply}>{post ? PIECE_MENU_COPY.reply(size) : PIECE_MENU_COPY.comment(size)}</MenuRow> : null,
    suggest: actions.suggest ? <MenuRow key="suggest" phone={phone} onSelect={() => actions.suggest?.(size, piece)}>{PIECE_MENU_COPY.suggest}</MenuRow> : null,
    edit: actions.edit ? <MenuRow key="edit" phone={phone} onSelect={() => actions.edit?.(size, piece)}>{PIECE_MENU_COPY.edit}</MenuRow> : null,
    discuss: actions.discuss ? <MenuRow key="discuss" phone={phone} onSelect={() => actions.discuss?.(size, piece)}>{PIECE_MENU_COPY.discuss}</MenuRow> : null,
    askHelp: actions.askHelp ? <MenuRow key="askHelp" phone={phone} hint={PIECE_MENU_COPY.askHelpHint(size)} onSelect={() => actions.askHelp?.(size, piece)}>{PIECE_MENU_COPY.askHelp}</MenuRow> : null,
    addToDraft: actions.draft?.(size, piece) ? <DraftRows key="addToDraft" size={size} piece={piece} actions={actions} phone={phone} /> : null,
    save:
      /* Library keeps a step and a session; a part (a group of sessions) cannot be kept yet, so it has no Save rather than one that does nothing. */
      size !== "part" && save !== undefined && (save !== null || actions.signIn)
        ? <MenuRow key="save" phone={phone} onSelect={() => (save ? save.toggle(size, piece) : actions.signIn?.(size, piece))}>{saved ? PIECE_MENU_COPY.unsave : PIECE_MENU_COPY.save}</MenuRow>
        : null,
    watch: actions.watch && (size === "build" || size === "step") && from?.slug && link ? <WatchRows key="watch" slug={from.slug} address={link} phone={phone} /> : null,
    edits: actions.edits ? <MenuRow key="edits" phone={phone} onSelect={() => actions.edits?.(size, piece)}>{PIECE_MENU_COPY.edits}</MenuRow> : null,
    rebuild: actions.rebuild ? <MenuRow key="rebuild" phone={phone} hint={PIECE_MENU_COPY.rebuildHint} onSelect={() => actions.rebuild?.(size, piece, answersCommentId)}>{PIECE_MENU_COPY.rebuild}</MenuRow> : null,
  };
  const shown = pieceMenuItems(size, builder, setup).filter((item) => rows[item] && (!actions.only || actions.only.includes(item)));
  const extras = actions.only ? [] : pieceMenuExtras(size, { inPost: Boolean(post), inStep: Boolean(inStep), opens: Boolean(actions.openSession), hide: Boolean(actions.hide), report: Boolean(actions.report) });
  if (shown.length === 0 && extras.length === 0) return null;

  return (
    <Menu.Root defaultOpen={defaultOpen}>
      <Menu.Trigger asChild>{trigger ?? <TileOptions label={PIECE_MENU_COPY.options(piece.name)} phone={phone} onClick={(event) => event.stopPropagation()} />}</Menu.Trigger>
      <Menu.Portal>
        <MenuContent align="end" sideOffset={4} style={menuSurface()} aria-label={PIECE_MENU_COPY.options(piece.name)} onClick={(event) => event.stopPropagation()}>
          {shown.map((item) => rows[item])}
          {extras.length > 0 ? <Menu.Separator style={{ height: 1, margin: "4px 0", background: t.hairline }} /> : null}
          {extras.map((extra) =>
            extra === "showReplies" && post ? (
              <MenuRow key={extra} phone={phone} onSelect={post.onShowReplies}>{PIECE_MENU_COPY.showReplies}</MenuRow>
            ) : extra === "openStep" && inStep ? (
              <MenuRow key={extra} phone={phone} onSelect={inStep.onOpen}>{PIECE_MENU_COPY.openStep(inStep.number)}</MenuRow>
            ) : extra === "openSession" ? (
              <MenuRow key={extra} phone={phone} onSelect={() => actions.openSession?.(size, piece)}>{PIECE_MENU_COPY.openSession}</MenuRow>
            ) : extra === "hide" ? (
              <MenuRow key={extra} phone={phone} onSelect={() => actions.hide?.(size, piece)}>{PIECE_MENU_COPY.hide}</MenuRow>
            ) : extra === "report" ? (
              <MenuRow key={extra} phone={phone} onSelect={() => actions.report?.(size, piece)}>{PIECE_MENU_COPY.report}</MenuRow>
            ) : null,
          )}
        </MenuContent>
      </Menu.Portal>
    </Menu.Root>
  );
}

