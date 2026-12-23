/* Prompt 21: the Filters window and the saved filter sets on a phone, as sheets from the bottom. The behaviour is the window's: the
   choices are a draft, Done applies it once, and closing drops it. CL-08: the full sheet holds the window's own body, in the same
   order (`BuildsFiltersView`). The saved sets are a content sheet of their own, reached from the footer. Pure. */

import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";

import { MobileIcon } from "@/components/brand/MobileIcon";
import { ActionSheet } from "@/components/phone/ActionSheet";
import { BigButton } from "@/components/phone/BigButton";
import { PhoneBottomSheet } from "@/components/phone/BottomSheet";
import { PhoneField } from "@/components/phone/PhoneField";
import { PhonePills } from "@/components/phone/PhonePills";
import { PHONE_MARGIN } from "@/components/shell/chromeSize";
import { SAVE_FAILED } from "@/lib/copy/copy";
import { ring } from "@/lib/theme/controls";
import { TOUCH_MIN } from "@/lib/theme/density";
import { useInteractive } from "@/lib/theme/interactive";
import { t } from "@/lib/theme/tokens";
import { DM_MONO } from "@/lib/theme/type";

import { phoneText } from "./BuildsPhone";
import { SET_NAME_MAX } from "./SetDialogs";
import { type BuildsFiltersViewProps, type OpenSetView, type SavedSetRow, type SavedSetsProps } from "./BuildsFiltersView";

/** A footer button that is words only: no fill. */
function Ghost({ children, onClick, disabled }: { children: ReactNode; onClick: () => void; disabled?: boolean }) {
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  return (
    <button type="button" onClick={onClick} disabled={disabled} {...handlers} style={{ minHeight: 48, padding: "0 12px", border: 0, background: "none", cursor: disabled ? "default" : "pointer", opacity: disabled ? 0.48 : 1, ...phoneText(15, 600, t.text2), ...ring(state.focusVisible) }}>
      {children}
    </button>
  );
}

/** The footer's buttons are 48 tall with a little less padding than the big button's, so three fit a 360 screen. */
const FOOT_BUTTON = { padding: "0 14px" } as const;

/* ── the sheet ── */

export interface PhoneFiltersSheetProps {
  props: BuildsFiltersViewProps;
  open: boolean;
  /** Close, the scrim and Escape: the draft is dropped. */
  onClose: () => void;
  /** Done: the draft is applied. */
  onDone: () => void;
  children: ReactNode;
}

export function PhoneFiltersSheet({ props, open, onClose, onDone, children }: PhoneFiltersSheetProps) {
  const { savedSets, matchCount, dirty, onClear, activeCount } = props;
  const [saving, setSaving] = useState(false);
  return (
    <>
      <PhoneBottomSheet
        open={open}
        onOpenChange={(next) => (next ? undefined : onClose())}
        title="Filters"
        line={`${activeCount} on`}
        height="full"
        dirty={dirty}
        data-testid="builds-filters-dialog"
        footer={{
          actions: (
            <>
              <Ghost onClick={onClear}>Clear all</Ghost>
              {savedSets ? (
                <BigButton style={FOOT_BUTTON} onClick={() => setSaving(true)} aria-haspopup="dialog">
                  Save these filters
                </BigButton>
              ) : null}
              <BigButton main style={FOOT_BUTTON} onClick={onDone}>
                Done
              </BigButton>
            </>
          ),
        }}
      >
        <p role="status" style={{ margin: 0, padding: `0 ${PHONE_MARGIN}px 8px`, ...phoneText(13, 400, t.text2) }}>
          {matchCount === null ? "" : `${matchCount} ${matchCount === 1 ? "build matches" : "builds match"}`}
        </p>
        {children}
      </PhoneBottomSheet>
      {savedSets ? <PhoneSavedSets savedSets={savedSets} open={saving} onOpenChange={setSaving} onNavigate={() => { setSaving(false); onClose(); }} /> : null}
    </>
  );
}

/* ── saved filter sets ── */

const privacy = [
  { value: "private", label: "Private to you" },
  { value: "public", label: "Public" },
] as const;

function SheetRow({ children, onSelect, danger }: { children: ReactNode; onSelect: () => void; danger?: boolean }) {
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  return (
    <button type="button" onClick={onSelect} {...handlers} style={{ boxSizing: "border-box", width: "100%", minHeight: 52, display: "flex", alignItems: "center", padding: `0 ${PHONE_MARGIN}px`, border: 0, background: "none", textAlign: "left", cursor: "pointer", ...phoneText(15, 400, danger ? t.dangerText : t.text), ...ring(state.focusVisible) }}>
      {children}
    </button>
  );
}

function SetMore({ row, onRename, onTogglePublic, onDelete }: { row: SavedSetRow; onRename?: () => void; onTogglePublic?: (isPublic: boolean) => void; onDelete?: () => void }) {
  const [open, setOpen] = useState(false);
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  const then = (action: () => void) => () => {
    setOpen(false);
    action();
  };
  return (
    <>
      <button type="button" aria-label={`More for ${row.name}`} aria-haspopup="dialog" onClick={() => setOpen(true)} {...handlers} style={{ width: TOUCH_MIN, height: TOUCH_MIN, flexShrink: 0, padding: 0, border: 0, background: "none", color: t.text2, display: "inline-flex", alignItems: "center", justifyContent: "center", cursor: "pointer", borderRadius: 999, ...ring(state.focusVisible) }}>
        <MobileIcon name="more" size={20} />
      </button>
      <PhoneBottomSheet open={open} onOpenChange={setOpen} title="More" line={row.name} height="content" dirty={false}>
        <div style={{ paddingBottom: 8 }}>
          {onRename ? <SheetRow onSelect={then(onRename)}>Rename</SheetRow> : null}
          {onTogglePublic ? <SheetRow onSelect={then(() => onTogglePublic(!row.isPublic))}>{row.isPublic ? "Make private" : "Make public"}</SheetRow> : null}
          {onDelete ? (
            <SheetRow danger onSelect={then(onDelete)}>
              Delete
            </SheetRow>
          ) : null}
        </div>
      </PhoneBottomSheet>
    </>
  );
}

function SetLink({ row, menu, onNavigate }: { row: SavedSetRow; menu?: ReactNode; onNavigate: () => void }) {
  const { state, handlers } = useInteractive<HTMLAnchorElement>();
  return (
    <div style={{ display: "flex", alignItems: "center", paddingRight: 4 }}>
      <Link
        to={row.href}
        aria-current={row.current ? "true" : undefined}
        onClick={onNavigate}
        {...handlers}
        style={{ flex: 1, minWidth: 0, boxSizing: "border-box", minHeight: 52, display: "flex", alignItems: "center", gap: 8, padding: `0 0 0 ${PHONE_MARGIN}px`, textDecoration: "none", ...phoneText(15, row.current ? 600 : 400, t.text), ...ring(state.focusVisible) }}
      >
        <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{row.name}</span>
        {row.note ? <span style={phoneText(13, 400, t.text2)}>{row.note}</span> : row.count !== undefined ? <span style={{ fontFamily: DM_MONO, fontSize: 13, color: t.text2 }}>{row.count}</span> : null}
      </Link>
      {menu}
    </div>
  );
}

function OpenSet({ open }: { open: OpenSetView }) {
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  const followers = `${open.members} ${open.members === 1 ? "follower" : "followers"}`;
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, padding: `4px ${PHONE_MARGIN}px 0` }}>
      <span style={phoneText(13, 400, t.label)}>{open.isPublic ? `${open.mine ? "Your filter set" : "Filter set"} · ${followers}` : "Private to you"}</span>
      {!open.mine && open.isPublic ? (
        <button type="button" onClick={open.member ? open.onLeave : open.onJoin} aria-pressed={open.member} aria-label={`Follow ${open.name}`} {...handlers} style={{ minHeight: TOUCH_MIN, padding: "0 8px", border: 0, background: "none", cursor: "pointer", ...phoneText(13, 500, open.member ? t.text : t.text2), ...ring(state.focusVisible) }}>
          {open.member ? "Following" : "Follow"}
        </button>
      ) : null}
    </div>
  );
}

/** A name for a set: the field the sheets share. */
function NameField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return <PhoneField label="Filter set" value={value} maxLength={SET_NAME_MAX} autoComplete="off" onChange={(event) => onChange(event.target.value)} />;
}

function RenameSheet({ row, onClose, onRename }: { row: SavedSetRow | null; onClose: () => void; onRename: (id: string, name: string) => void | Promise<void> }) {
  const [name, setName] = useState(row?.name ?? "");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [seen, setSeen] = useState(row?.id ?? null);
  if ((row?.id ?? null) !== seen) {
    setSeen(row?.id ?? null);
    setName(row?.name ?? "");
    setFailed(false);
    setBusy(false);
  }
  const ready = name.trim().length > 0 && !busy;
  const submit = async () => {
    if (!row || !ready) return;
    setBusy(true);
    setFailed(false);
    try {
      await onRename(row.id, name);
      onClose();
    } catch {
      setFailed(true);
      setBusy(false);
    }
  };
  return (
    <PhoneBottomSheet
      open={row !== null}
      onOpenChange={(next) => (next || busy ? undefined : onClose())}
      title="Rename filter set"
      height="content"
      dirty={false}
      footer={{
        actions: (
          <>
            <BigButton onClick={onClose} disabled={busy}>
              Close
            </BigButton>
            <BigButton main onClick={() => void submit()} disabled={!ready}>
              {busy ? "Saving" : "Rename"}
            </BigButton>
          </>
        ),
      }}
    >
      <div style={{ padding: `0 ${PHONE_MARGIN}px 16px` }}>
        <NameField value={name} onChange={setName} />
        {failed ? (
          <p role="alert" style={{ margin: "12px 0 0", ...phoneText(13, 400, t.text2) }}>
            {SAVE_FAILED}
          </p>
        ) : null}
      </div>
    </PhoneBottomSheet>
  );
}

/** Saved filter sets: the form that saves the filters now (a name and who can open it), then the sets as rows. */
export function PhoneSavedSets({ savedSets, open, onOpenChange, onNavigate }: { savedSets: SavedSetsProps; open: boolean; onOpenChange: (open: boolean) => void; onNavigate: () => void }) {
  const { rows, canSave, saveHint, onSaveCurrent, open: openSet, onRename, onTogglePublic, onDelete } = savedSets;
  const [name, setName] = useState("");
  const [isPublic, setPublic] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [renaming, setRenaming] = useState<SavedSetRow | null>(null);
  const [deleting, setDeleting] = useState<SavedSetRow | null>(null);
  const hasName = name.trim().length > 0;
  const ready = canSave && hasName && !busy;
  const hint = !hasName ? "Give it a name to save." : saveHint;

  const save = async () => {
    if (!ready) return;
    setBusy(true);
    setFailed(false);
    try {
      await onSaveCurrent(name, isPublic);
      setName("");
      setPublic(false);
      setBusy(false);
      onOpenChange(false);
    } catch {
      setFailed(true);
      setBusy(false);
    }
  };

  return (
    <>
      <PhoneBottomSheet
        open={open}
        onOpenChange={(next) => (next || busy ? undefined : onOpenChange(false))}
        title="Saved filter sets"
        height="full"
        dirty={false}
        data-testid="saved-sets-sheet"
        footer={{
          actions: (
            <>
              <BigButton onClick={() => onOpenChange(false)} disabled={busy}>
                Close
              </BigButton>
              <BigButton main onClick={() => void save()} disabled={!ready} aria-describedby={hint ? "phone-set-hint" : undefined}>
                {busy ? "Saving" : "Save"}
              </BigButton>
            </>
          ),
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 4, padding: `0 ${PHONE_MARGIN}px` }}>
          <NameField value={name} onChange={setName} />
        </div>
        <PhonePills<"private" | "public"> label="Who can open it" value={isPublic ? "public" : "private"} onChange={(value) => setPublic(value === "public")} pills={privacy} />
        {hint ? (
          <p id="phone-set-hint" style={{ margin: 0, padding: `0 ${PHONE_MARGIN}px`, ...phoneText(13, 400, t.label) }}>
            {hint}
          </p>
        ) : null}
        {failed ? (
          <p role="alert" style={{ margin: 0, padding: `8px ${PHONE_MARGIN}px 0`, ...phoneText(13, 400, t.text2) }}>
            {SAVE_FAILED}
          </p>
        ) : null}
        <section aria-label="Saved filter sets" style={{ paddingTop: 8, paddingBottom: 16 }}>
          {rows.map((row) => (
            <SetLink
              key={row.id}
              row={row}
              onNavigate={onNavigate}
              menu={
                onRename || onDelete ? (
                  <SetMore row={row} onRename={onRename ? () => setRenaming(row) : undefined} onTogglePublic={onTogglePublic ? (next) => onTogglePublic(row.id, next) : undefined} onDelete={onDelete ? () => setDeleting(row) : undefined} />
                ) : undefined
              }
            />
          ))}
          {openSet ? <OpenSet open={openSet} /> : null}
        </section>
      </PhoneBottomSheet>
      {onRename ? <RenameSheet row={renaming} onClose={() => setRenaming(null)} onRename={onRename} /> : null}
      <ActionSheet
        open={deleting !== null}
        onOpenChange={(next) => (next ? undefined : setDeleting(null))}
        title="Delete this filter set?"
        explanation="The filters in it stay as they are."
        action={{
          label: "Delete",
          danger: true,
          onSelect: () => {
            const target = deleting;
            setDeleting(null);
            if (target) void Promise.resolve(onDelete?.(target.id)).catch(() => undefined);
          },
        }}
      />
    </>
  );
}
