/* CN-04: the one list a box completes from. It is `MentionInput`'s, taken out so every box uses it: as wide as its box, 4 under it (over
   it for a box pinned to the bottom), at most 192 high, each row a 24 round, the name and a second line. The caller keeps the focus in
   the box, so a row takes the press without taking the focus. */

import { useEffect, useRef } from "react";

import { r } from "@/lib/theme/radius";
import { t } from "@/lib/theme/tokens";
import { textStep } from "@/lib/theme/type";

export interface ReferenceRow {
  id: string;
  name: string;
  /** The second line: a build's title for a step, a handle for a person. */
  detail: string;
  /** In the round: a step's number, or a first letter. */
  mark: string;
  picture?: string | null;
}

export const REFERENCE_LIST_COPY = { label: "Link to", step: "Step", build: "Build" } as const;

export function ReferenceList({ id, rows, active = -1, above = false, onPick }: { id?: string; rows: readonly ReferenceRow[]; active?: number; above?: boolean; onPick: (index: number) => void }) {
  const box = useRef<HTMLDivElement>(null);
  // An arrow key can choose a row that is scrolled away.
  useEffect(() => {
    const list = box.current;
    const row = list?.children[active] as HTMLElement | undefined;
    if (!list || !row) return;
    if (row.offsetTop < list.scrollTop) list.scrollTop = row.offsetTop;
    else if (row.offsetTop + row.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = row.offsetTop + row.offsetHeight - list.clientHeight;
  }, [active]);
  return (
    <div
      ref={box}
      id={id}
      role="listbox"
      aria-label={REFERENCE_LIST_COPY.label}
      data-testid="reference-list"
      className={`absolute left-0 right-0 z-50 border border-border rounded-lg bg-card shadow-lg max-h-48 overflow-y-auto ${above ? "bottom-full mb-1" : "top-full mt-1"}`}
    >
      {rows.map((row, index) => (
        <button
          key={row.id}
          id={id ? `${id}-${index}` : undefined}
          type="button"
          role="option"
          aria-selected={index === active}
          tabIndex={-1}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => onPick(index)}
          className={`flex items-center gap-2.5 w-full px-3 py-2 text-left hover:bg-accent transition-colors ${index === active ? "bg-accent" : ""}`}
        >
          <span aria-hidden="true" className="h-6 w-6 bg-muted flex items-center justify-center font-medium text-muted-foreground overflow-hidden shrink-0" style={{ borderRadius: r.full, fontSize: textStep.meta }}>
            {row.picture ? <img src={row.picture} alt="" className="h-full w-full object-cover" /> : row.mark}
          </span>
          <span className="min-w-0" style={{ display: "block" }}>
            <span className="text-sm text-foreground truncate" style={{ display: "block" }}>{row.name}</span>
            <span className="truncate" style={{ display: "block", fontSize: textStep.meta, lineHeight: "15px", color: t.label }}>{row.detail}</span>
          </span>
        </button>
      ))}
    </div>
  );
}
