/* UX-06 Part 4: Add to a draft. The reader's eight most recently edited drafts, then New draft; choosing one copies the step into
   it (`addStepToDraft`, SV-18's insert path), and the toast says `Added to <draft title>.` with Open draft. Signed out, it goes to
   sign in and back.

   Two forms of the one menu: a text button in a reply's action row (`AddToDraftButton`), and a sub-menu inside the piece menu
   (`PieceMenu`, through `useAddToDraft`). The drafts are read when the menu opens, on the key Drafts and Home read them on. */

import { cloneElement, useState, type ReactElement, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";

import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useAuth } from "@/contexts/AuthContext";
import { createBuild } from "@/lib/build/builds";
import { listDraftsWithSessions } from "@/lib/build/drafts";
import { reportError } from "@/lib/errors/report";
import { addSessionsToDraft, addSharedSessionToDraft, type PieceToCopy } from "@/lib/openbuilds/addPieceToDraft";
import { addStepToDraft, stepSnapshotFor, type StepToCopy } from "@/lib/openbuilds/addToDraft";

import { MENU_Z, TextButton } from "./PostReplies";
import { couldntLoad } from "@/lib/copy/copy";

/** The drafts the menu lists. */
export const RECENT_DRAFTS = 8;
export const UNTITLED_DRAFT = "Untitled build";
export const ADD_FAILED = "That step didn't copy. Try again.";
export const ADD_PIECE_FAILED = "That didn't copy. Try again.";

const isStep = (piece: PieceToCopy): piece is StepToCopy => piece.kind === "published" || piece.kind === "copy";

const draftsKey = (userId: string | null) => ["build", "listDraftsWithSessions", userId] as const;

/** The menu's state and its one action, shared by both forms. */
export function useAddToDraft(step: PieceToCopy, open: boolean) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const drafts = useQuery({ queryKey: draftsKey(userId), queryFn: () => listDraftsWithSessions(userId), enabled: open && userId !== null });
  const signIn = () => navigate(`/login?redirect=${encodeURIComponent(`${location.pathname}${location.search}`)}`);

  const add = async (target: { id: string; title: string } | "new") => {
    try {
      const snapshot = isStep(step) ? await stepSnapshotFor(step) : null;
      const draft = target === "new" ? await createBuild({ title: UNTITLED_DRAFT }) : null;
      const id = draft ? draft.id : (target as { id: string }).id;
      const title = draft ? (draft.title ?? UNTITLED_DRAFT) : (target as { title: string }).title;
      if (step.kind === "session") await addSessionsToDraft(id, step.buildId, [step.sessionKey]);
      else if (step.kind === "part") await addSessionsToDraft(id, step.buildId, step.sessionKeys);
      else if (step.kind === "session_copy") await addSharedSessionToDraft(id, step.sessionKey, step.snapshot);
      else await addStepToDraft(id, snapshot as Record<string, unknown>);
      void qc.invalidateQueries({ queryKey: ["build", "listDraftsWithSessions"] });
      toast(`Added to ${title}.`, { action: { label: "Open draft", onClick: () => navigate(`/compose/${id}`) } });
    } catch (error) {
      reportError(error, { source: "openbuilds", context: "addStepToDraft" });
      toast.error(isStep(step) ? ADD_FAILED : ADD_PIECE_FAILED);
    }
  };

  const items: ReactNode =
    drafts.isError ? (
      // G30: the copy module's sentence; a disabled menu item has no button to try again with.
      <DropdownMenuItem disabled>{couldntLoad("your drafts")}</DropdownMenuItem>
    ) : (
      <>
        {(drafts.data ?? []).slice(0, RECENT_DRAFTS).map((draft) => {
          const title = draft.title?.trim() || UNTITLED_DRAFT;
          return (
            <DropdownMenuItem key={draft.id} onSelect={() => void add({ id: draft.id, title })}>
              {title}
            </DropdownMenuItem>
          );
        })}
        {(drafts.data ?? []).length > 0 ? <DropdownMenuSeparator /> : null}
        <DropdownMenuItem onSelect={() => void add("new")}>New draft</DropdownMenuItem>
      </>
    );
  const list = (drafts.data ?? []).slice(0, RECENT_DRAFTS).map((draft) => ({ id: draft.id, title: draft.title?.trim() || UNTITLED_DRAFT }));
  return { signedIn: userId !== null, signIn, items, list, failed: drafts.isError, add };
}

/** In a reply's action row. */
/** CM-06: `label` is "Save to a draft" under a step written in the reply itself. */
export function AddToDraftButton({ step, label = "Add to a draft" }: { step: PieceToCopy; label?: string }) {
  return (
    <AddToDraftMenu step={step} label={label}>
      <TextButton icon="new">{label}</TextButton>
    </AddToDraftMenu>
  );
}

/** The same menu under any button (CN-12: Compare's). Signed out, the button goes to sign in and back. */
export function AddToDraftMenu({ step, label, children }: { step: PieceToCopy; label: string; children: ReactElement<{ onClick?: () => void }> }) {
  const [open, setOpen] = useState(false);
  const menu = useAddToDraft(step, open);
  if (!menu.signedIn) return cloneElement(children, { onClick: menu.signIn });
  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        {children}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" aria-label={label} style={{ zIndex: MENU_Z }}>
        {menu.items}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
