/* LP-12 Part 2: a group's tasks when there are more than ten: a sheet on a phone, a window elsewhere. What was included and what was not
   supplied stands at the top, then a search, then the tasks under the setup each started from. Only the rows in view are drawn, so a list
   of any length opens and scrolls as one of twenty does. A task opens its conversation, and closing that comes back here. */

import * as Dialog from "@radix-ui/react-dialog";
import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";

import { useIsPhone } from "@/components/shell/useMinWidth";
import { stepLabel, stepTitle } from "@/lib/build/graph";
import { GROUP_TASKS_COPY, holdsTasks, linesInView, taskCount, taskLines, type TaskLine } from "@/lib/build/groupTasks";
import { groupEyebrow, LINK_GROUP_COPY } from "@/lib/build/linkGroups";
import { refTo } from "@/lib/build/thread";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { r } from "@/lib/theme/radius";
import { space } from "@/lib/theme/space";
import { t } from "@/lib/theme/tokens";
import { textStep } from "@/lib/theme/type";
import { FieldInput, IconSquare, LAYER, MODAL_WIDTH, scrimAt, stepSheetStyle, TITLE, windowColumn, WindowHeader, windowPlacement } from "@/pages/site/compose/modalRecipes";
import { text, tnum } from "@/pages/site/compose/refinedStyles";

import { useLinksHeld } from "./DefinedLinks";
import { landInPlace, type WindowPlace } from "./groupTrail";
import { NUMBER_CHIP, QUIET } from "./windowParts";

/** Each line is one height, so the list knows where any of them stands without drawing it. */
const TALL = { setup: 40, task: 60 } as const;
/** Before it is measured: about a phone's worth. */
const FIRST = 640;
const ONE_LINE: CSSProperties = { display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" };

function Row({ line, at, of, top, onOpen }: { line: Extract<TaskLine, { kind: "task" }>; at: number; of: number; top: number; onOpen?: () => void }) {
  const { state, handlers } = useInteractive<HTMLButtonElement>({}, { disabled: !onOpen });
  const look: CSSProperties = { display: "flex", alignItems: "center", gap: space[3], width: "100%", height: TALL.task, boxSizing: "border-box", padding: 0, border: 0, borderTop: `1px solid ${t.hairline}`, background: "none", textAlign: "left", cursor: onOpen ? "pointer" : "default", borderRadius: r.control, ...ring(state.focusVisible) };
  const inside = (
    <>
      <span style={{ ...NUMBER_CHIP, flexShrink: 0, minWidth: 32 }}>{line.number}</span>
      <span style={{ minWidth: 0, flex: 1 }}>
        <span style={{ ...text(textStep.body, 400, t.text), ...ONE_LINE, lineHeight: "20px", textDecoration: state.hovered ? "underline" : "none", textUnderlineOffset: 3 }}>{line.name}</span>
        {line.detail ? <span style={{ ...QUIET, ...ONE_LINE }}>{line.detail}</span> : null}
      </span>
    </>
  );
  return (
    <li data-testid="group-task-row" aria-posinset={at} aria-setsize={of} style={{ position: "absolute", left: 0, right: 0, top }}>
      {onOpen ? <button type="button" {...handlers} onClick={onOpen} style={look}>{inside}</button> : <span style={look}>{inside}</span>}
    </li>
  );
}

function Lines({ lines, onGo }: { lines: readonly TaskLine[]; onGo: (to: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [view, setView] = useState({ top: 0, tall: FIRST });
  const read = () => {
    const el = box.current;
    if (el) setView((before) => (before.top === el.scrollTop && before.tall === (el.clientHeight || FIRST) ? before : { top: el.scrollTop, tall: el.clientHeight || FIRST }));
  };
  useLayoutEffect(() => {
    read();
    const el = box.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const watch = new ResizeObserver(read);
    watch.observe(el);
    return () => watch.disconnect();
  }, [lines]);
  const heights = useMemo(() => lines.map((line) => TALL[line.kind]), [lines]);
  const tasks = useMemo(() => lines.reduce<number[]>((sum, line) => [...sum, (sum[sum.length - 1] ?? 0) + (line.kind === "task" ? 1 : 0)], []), [lines]);
  const { from, to, before, total } = linesInView(heights, view.top, view.tall);
  let y = before;
  return (
    <div ref={box} data-window-scroll="" data-testid="group-tasks-list" onScroll={read} style={{ flex: "1 1 auto", minHeight: 0, overflowY: "auto", overscrollBehavior: "contain", position: "relative", padding: `0 ${space[1]}px` }}>
      <ul style={{ listStyle: "none", margin: 0, padding: 0, position: "relative", height: total }}>
        {lines.slice(from, to).map((line, n) => {
          const top = y;
          y += TALL[line.kind];
          return line.kind === "setup" ? (
            <li key={line.key} data-testid="group-task-setup" style={{ position: "absolute", left: 0, right: 0, top, height: TALL.setup, boxSizing: "border-box", paddingTop: space[3], ...text(textStep.meta, 500, t.text2), ...tnum, ...ONE_LINE }}>{`${line.name} · ${line.count.toLocaleString("en-GB")}`}</li>
          ) : (
            <Row key={line.key} line={line} at={tasks[from + n]} of={tasks[tasks.length - 1]} top={top} onOpen={line.id ? () => onGo(refTo({ kind: "node", id: line.id as string })) : undefined} />
          );
        })}
      </ul>
    </div>
  );
}

export function GroupTasksWindow({ id, place, onClose, onGo, onCloseAutoFocus }: { id: string; place?: WindowPlace | null; onClose: () => void; onGo: (to: string) => void; onCloseAutoFocus?: (event: Event) => void }) {
  const phone = useIsPhone();
  const { groups, build } = useLinksHeld();
  const group = groups?.byId.get(id);
  const [query, setQuery] = useState(place?.query ?? "");
  const heading = useRef<HTMLHeadingElement>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const lines = useMemo(() => (holdsTasks(group) ? taskLines(group, query) : []), [group, query]);
  if (!holdsTasks(group) || !groups || !build) return null;
  const many = taskCount(group);
  const found = lines.filter((line) => line.kind === "task").length;
  const coverage = group.kind === "started" ? [group.about, group.coverage] : [group.source];
  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay data-motion="scrim" style={scrimAt(LAYER.promptWindow)} />
        <Dialog.Content
          ref={dialog}
          data-testid="group-tasks-window"
          aria-describedby={undefined}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            // The rows at the place it was left are drawn once the list has scrolled there.
            if (place) {
              landInPlace(dialog.current, { ...place, nth: -1 });
              requestAnimationFrame(() => requestAnimationFrame(() => landInPlace(dialog.current, place)));
            }
            heading.current?.focus({ preventScroll: true });
          }}
          onCloseAutoFocus={onCloseAutoFocus}
          data-motion={phone ? "sheet" : undefined}
          style={phone ? { ...stepSheetStyle(0, LAYER.promptWindow), overflowY: "hidden", display: "flex", flexDirection: "column" } : { ...windowPlacement(MODAL_WIDTH.standard, LAYER.promptWindow), height: "min(720px, 86vh)" }}
        >
          <div style={{ ...windowColumn(false), minWidth: 0 }}>
            <WindowHeader
              phone={phone}
              eyebrow={groupEyebrow(group, build, groups.pieces)}
              title={<Dialog.Title ref={heading} tabIndex={-1} style={{ ...TITLE, outline: "none" }}>{group.kind === "started" ? group.name : LINK_GROUP_COPY.delegated(group.tasks.length)}</Dialog.Title>}
              place={group.step ? `${stepLabel(group.step.number)} · ${stepTitle(group.step)}` : ""}
              close={<Dialog.Close asChild><IconSquare glyph="x" label="Close" phone={phone} /></Dialog.Close>}
            />
            <div style={{ display: "flex", flexDirection: "column", gap: space[3], flex: "1 1 auto", minHeight: 0, padding: phone ? `${space[2]}px 0 0` : `${space[4]}px ${space[6]}px 0` }}>
              <div data-testid="group-tasks-coverage">{coverage.filter(Boolean).map((line) => <p key={line} style={{ ...QUIET, ...tnum }}>{line}</p>)}</div>
              <div style={{ flexShrink: 0, display: "flex", flexDirection: "column" }}><FieldInput phone={phone} type="search" aria-label={GROUP_TASKS_COPY.find} placeholder={GROUP_TASKS_COPY.find} value={query} onChange={(event) => setQuery(event.target.value)} /></div>
              <p role="status" data-testid="group-tasks-found" style={{ ...QUIET, ...tnum }}>{found === 0 ? GROUP_TASKS_COPY.none : query.trim() ? GROUP_TASKS_COPY.found(found, many) : null}</p>
              <Lines lines={lines} onGo={onGo} />
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
