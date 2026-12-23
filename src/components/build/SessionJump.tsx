// CA-14 P6: the session list, a row for jumping between sessions.
//
// On a computer, a slim row of chips: "1 Claude", "2 Cursor", "3 Claude · 25 Sep", each the number and the session's app,
// with its day when two have the same app (SV-05). The chip of the session in view is the current one (`aria-current`, `--text`); the others are `--text2`. The row scrolls
// sideways when it must. On a phone, one menu: "Session 2 of 3 · Router". TR-11: with `onStep` the menu lists each session's steps too, and a computer has it as Contents, before the chips. Pressing a chip scrolls to that session's head and
// focuses it. The composer shows it when the maker turns it on; the build page shows it to readers once a build has three
// sessions. Nothing here writes.

import { clipTo } from "@/lib/theme/truncate";
import { scrollToShow } from "@/pages/site/compose/pageScroll";
import * as Menu from "@radix-ui/react-dropdown-menu";
import { Fragment, useEffect, useRef, useState, type CSSProperties } from "react";

import { MenuButton } from "@/components/brand/MenuButton";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { t } from "@/lib/theme/tokens";
import { menuItem, menuSurface, text } from "@/pages/site/compose/refinedStyles";
import { MenuContent } from "@/pages/site/compose/ComposeMenu";

import { textStep } from "@/lib/theme/type";
export interface SessionJumpItem {
  key: string;
  number: number;
  /** Its app, with its day when another session has the same app (`jumpItemsOf`). */
  label: string;
  /** CA-17 P6: its part, "Part B · Support agent", when the build has two or more. The list then groups its items by part. */
  group?: string;
  /** TR-11: its steps, for the contents control: the id, the number and the title. */
  steps?: readonly { id: string; number: string; title: string }[];
}

/** TR-11: the contents control's words. */
export const CONTENTS_COPY = { contents: "Contents", label: "Contents: sessions and steps", session: (n: number, label: string) => `Session ${n} · ${label}` } as const;

/**
 * SV-05 P1, F49: what each chip says after its number: the session's harness, then its day, "Claude · 25 Sep", for every
 * session. The items keep the order given, the List's.
 */
export function jumpItemsOf(rows: readonly { key: string; number: number; tool: string; date?: string; group?: string }[]): SessionJumpItem[] {
  return rows.map((row) => ({
    key: row.key,
    number: row.number,
    // F49: every tab reads number, harness, date; a missing value leaves no gap and no separator.
    label: [row.tool, row.date].filter(Boolean).join(" · "),
    ...(row.group ? { group: row.group } : null),
  }));
}

/** The items in runs of one part, in order: [{ group, items }]. One run with no group when none has one. */
export function jumpGroups(items: readonly SessionJumpItem[]): { group: string | null; items: SessionJumpItem[] }[] {
  const out: { group: string | null; items: SessionJumpItem[] }[] = [];
  for (const item of items) {
    const group = item.group ?? null;
    const last = out[out.length - 1];
    if (last && last.group === group) last.items.push(item);
    else out.push({ group, items: [item] });
  }
  return out;
}

/** A head this close to the top of the screen, or above it, is the one in view. */
export const IN_VIEW_FROM = 160;

/** "Session 2 of 3 · Router". */
export const jumpLine = (items: readonly SessionJumpItem[], current: string | null): string => {
  const at = Math.max(0, items.findIndex((item) => item.key === current));
  const item = items[at];
  return item ? `Session ${item.number} of ${items.length} · ${item.label}` : "";
};

/**
 * The key of the session in view: the last whose head has reached the top of the screen, else the first. `find` gives a
 * session's head element. Read on scroll and resize, once a frame.
 */
export function useCurrentSession(keys: readonly string[], find: (key: string) => HTMLElement | null, active = true): string | null {
  const [current, setCurrent] = useState<string | null>(keys[0] ?? null);
  const signature = keys.join("\n");
  useEffect(() => {
    if (!active) return;
    let frame = 0;
    const read = () => {
      frame = 0;
      let found = keys[0] ?? null;
      for (const key of keys) {
        const element = find(key);
        if (element && element.getBoundingClientRect().top <= IN_VIEW_FROM) found = key;
      }
      setCurrent(found);
    };
    const ask = () => {
      if (frame === 0) frame = window.requestAnimationFrame(read);
    };
    read();
    window.addEventListener("scroll", ask, { passive: true });
    window.addEventListener("resize", ask);
    return () => {
      window.removeEventListener("scroll", ask);
      window.removeEventListener("resize", ask);
      if (frame !== 0) window.cancelAnimationFrame(frame);
    };
    // `signature` stands for `keys`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, active]);
  return current;
}

/**
 * Scroll to a session's head and focus it, through the build page's one scroll helper (SV-06 P7), which stops on the maker's input.
 * CA-27 P3: in a large build the tiles above the session were guessed at and shift as the jump passes them: once it has arrived the
 * head is kept at the top of the page for a moment (`hold`). In a smaller build it is there already and nothing moves.
 */
export function jumpTo(head: HTMLElement | null): void {
  if (!head) return;
  scrollToShow(head, { align: "start", hold: true });
  head.focus({ preventScroll: true });
}

function Chip({ item, current, onJump }: { item: SessionJumpItem; current: boolean; onJump: () => void }) {
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  return (
    <button
      type="button"
      aria-current={current ? "true" : undefined}
      onClick={onJump}
      {...handlers}
      style={{
        flexShrink: 0,
        maxWidth: 200,
        height: 28,
        boxSizing: "border-box",
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        padding: "0 8px",
        borderRadius: 6,
        border: "1px solid transparent",
        background: state.hovered ? t.controlOn : "transparent",
        cursor: "pointer",
        ...text(textStep.body, current ? 500 : 400, current ? t.text : t.text2),
        ...ring(state.focusVisible),
      }}
    >
      <span style={{ fontVariantNumeric: "tabular-nums" }}>{item.number}</span>
      <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{item.label}</span>
    </button>
  );
}

/** The phone's menu button says "Session 2 of 20 · Title": a long title is cut here, and all of it is in the tooltip. */
const SESSION_LINE_MAX = 44;

/** TR-11: the steps listed under their session are indented by the session's number, and each is one line: its number, then its title. */
const STEP_LINE: CSSProperties = { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 };

export interface SessionJumpProps {
  items: readonly SessionJumpItem[];
  current: string | null;
  phone: boolean;
  onJump: (key: string) => void;
  /** TR-11: goes to a step. Given with the items' `steps`, the menu lists both, and a computer has it beside the chips. */
  onStep?: (id: string) => void;
}

export function SessionJump({ items, current, phone, onJump, onStep }: SessionJumpProps) {
  const [open, setOpen] = useState(false);
  /** What was chosen, gone to once the menu has closed: before that the menu still holds the page and would take the focus back. */
  const chosen = useRef<(() => void) | null>(null);
  if (items.length < 2) return null;
  const line = jumpLine(items, current);
  const trigger = phone ? (
    <MenuButton data-testid="session-list" aria-label={`${clipTo(line, SESSION_LINE_MAX)}, ${onStep ? "sessions and steps" : "sessions"}`} title={line} label="" value={clipTo(line, SESSION_LINE_MAX)} open={open} style={{ height: 44, maxWidth: "100%" }} />
  ) : (
    <MenuButton data-testid="contents" aria-label={CONTENTS_COPY.label} label="" value={CONTENTS_COPY.contents} open={open} style={{ height: 28, flexShrink: 0 }} />
  );
  const menu = (
    <Menu.Root open={open} onOpenChange={setOpen}>
      <Menu.Trigger asChild>{trigger}</Menu.Trigger>
      <Menu.Portal>
        <MenuContent
          align="start"
          sideOffset={4}
          data-testid="contents-menu"
          onCloseAutoFocus={(event) => {
            const go = chosen.current;
            chosen.current = null;
            if (!go) return;
            event.preventDefault();
            go();
          }}
          style={{ ...menuSurface(), ...(onStep ? { maxWidth: "min(360px, calc(100vw - 32px))" } : null) }}
        >
          {jumpGroups(items).map((run, at) => (
            <Fragment key={`${run.group ?? "none"}:${at}`}>
              {run.group ? <Menu.Label style={{ ...text(textStep.meta, 500, t.label), padding: "8px 12px 4px" }}>{run.group}</Menu.Label> : null}
              {run.items.map((item) => (
                <Fragment key={item.key}>
                  <Menu.Item onSelect={() => (chosen.current = () => onJump(item.key))} aria-current={item.key === current ? "true" : undefined} style={{ ...menuItem(true, phone), ...text(textStep.body, item.key === current || onStep ? 500 : 400, item.key === current || onStep ? t.text : t.text2) }}>
                    <span style={STEP_LINE}>
                      {onStep ? CONTENTS_COPY.session(item.number, item.label) : `${item.number} ${item.label}`}
                    </span>
                  </Menu.Item>
                  {onStep
                    ? item.steps?.map((step) => (
                        <Menu.Item key={step.id} data-testid="contents-step" textValue={step.title} onSelect={() => (chosen.current = () => onStep(step.id))} style={{ ...menuItem(true, phone), paddingLeft: 28, ...text(textStep.body, 400, t.text2) }}>
                          <span style={STEP_LINE}>
                            {step.number} {step.title}
                          </span>
                        </Menu.Item>
                      ))
                    : null}
                </Fragment>
              ))}
            </Fragment>
          ))}
        </MenuContent>
      </Menu.Portal>
    </Menu.Root>
  );
  if (phone) return menu;
  const chips = (
    <nav aria-label="Sessions" data-testid="session-list" style={{ display: "flex", alignItems: "center", gap: 4, overflowX: "auto", minWidth: 0, paddingBottom: 2, userSelect: "none" }}>
      {jumpGroups(items).map((run, at) => (
        <Fragment key={`${run.group ?? "none"}:${at}`}>
          {run.group ? (
            <span data-testid="session-list-part" style={{ ...text(textStep.meta, 500, t.label), flexShrink: 0, whiteSpace: "nowrap", padding: at > 0 ? "0 4px 0 12px" : "0 4px 0 0" }}>
              {run.group}
            </span>
          ) : null}
          {run.items.map((item) => (
            <Chip key={item.key} item={item} current={item.key === current} onJump={() => onJump(item.key)} />
          ))}
        </Fragment>
      ))}
    </nav>
  );
  if (!onStep) return chips;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
      {menu}
      {chips}
    </div>
  );
}
