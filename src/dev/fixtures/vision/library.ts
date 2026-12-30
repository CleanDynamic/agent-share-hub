/* SV-09: the Library vision board's sample data, as `LibraryView` takes it.

   Copied from the `<script type="text/x-dc">` block of `design/reference/vision/source/Library.dc.html` and the board's
   selected step and collection preview. DEV ONLY (the dev page `vision-library` and the view's tests). Every name,
   number and sentence is sample content. */

import { readOf } from "@/components/pagestate/pageStateModel";
import type { MakingRow, MakingState } from "@/lib/making/makings";
import type { DesignState } from "@/dev/useDesignTheme";
import type { LibraryViewProps } from "@/pages/site/library/LibraryView";
import { LIBRARY_KINDS, type CollectionEntry, type ItemState, type LibraryChange, type LibraryRow } from "@/pages/site/library/libraryModel";

const noop = () => undefined;

const KIND_COUNTS = [64, 18, 4, 9, 27, 3, 3];

export const visionLibraryCollections: CollectionEntry[] = [
  ["Sales prompts", "Public", 9],
  ["Agents to try", "Private", 6],
  ["Call tooling kit", "Private", 5],
  ["Best of Opus 5.5", "Public · @kit", 12],
  ["Research briefs", "Filter set", 21],
].map(([name, meta, count], index) => ({ id: `vc${index + 1}`, name: name as string, meta: meta as string, count: count as number }));

export const visionLibraryChanges: LibraryChange[] = [
  { id: "ch1", tag: "EDITED", item: "Summary on one prompt", detail: "1 line changed", age: "2d" },
  { id: "ch2", tag: "REMOVED", item: "Tone checker agent", detail: "your saved copy is kept", age: "" },
];

const STATES: Record<string, ItemState> = { Same: "same", Edited: "edited", Removed: "removed" };

export const visionLibraryRows: LibraryRow[] = (
  [
    ["Summary on one prompt", "Step 7 · Call notes · @maya", "Prompt", "Edited", 4, "today"],
    ["Clean-up agent", "Session 2 · Call notes · @maya", "Agent", "Same", 3, "yesterday"],
    ["Search plan", "Step 2 · Research brief agent · @mira", "Prompt", "Same", 7, "3d ago"],
    ["Tone checker agent", "Step 3 · Cold email personaliser · @jay", "Agent", "Removed", 2, "1w ago"],
    ["Label list for triage", "Step 1 · Inbox triage · @kit", "Prompt", "Same", 19, "1w ago"],
    ["Lead score rubric", "Step 4 · Lead scoring · @luke", "Prompt", "Same", 5, "2w ago"],
    ["Objection classifier", "Step 2 · Objection coach · @ava", "Prompt", "Same", 1, "1mo ago"],
  ] as const
).map(([title, detail, type, state, usedIn, lastUsed], index) => ({ id: `vr${index + 1}`, title, detail, type, state: STATES[state], usedIn, lastUsed }));

/** The view's props for a state; `?state=` on the dev page picks one. */
export function visionLibraryProps(state: DesignState = "populated"): LibraryViewProps {
  const status = state === "loading" ? "loading" : state === "error" ? "error" : "ready";
  const read = readOf(status, []);
  const empty = state === "empty";
  return {
    head: { title: "Library", meta: empty ? "0 saved · 0 collections" : "64 saved · 5 collections" },
    kinds: {
      // The board draws the seven kinds it was made with; UX-07's Topics is not on it.
      items: LIBRARY_KINDS.filter((kind) => kind.value !== "topics").map((kind, index) => ({ ...kind, count: empty ? 0 : KIND_COUNTS[index], href: `?kind=${kind.value}` })),
      value: "steps",
      onChange: noop,
    },
    collections: {
      read,
      items: empty ? [] : visionLibraryCollections,
      current: null,
      hrefFor: (id) => `?collection=${id}`,
      onNew: noop,
      emptyLine: "No collections yet.",
    },
    changes:
      status === "ready" && !empty
        ? {
            figure: "2 changes",
            parts: [{ text: "Last 14 days" }, { text: "1 edited" }, { text: "1 removed", tone: "breakage" }],
            to: "/notifications",
            rows: visionLibraryChanges,
          }
        : undefined,
    items: {
      tabs: [
        { value: "all", label: "Steps" },
        { value: "changed", label: "Changed" },
        { value: "removed", label: "Removed" },
      ],
      tab: "all",
      onTab: noop,
      controls: { filters: 2, sort: "Last used", onFilters: noop, onSort: noop },
      chips: [
        { name: "Step type", value: "Prompt, Agent", onRemove: noop },
        { name: "Subject", value: "Sales", onRemove: noop },
      ],
      sameAsBuilds: true,
      read,
      thing: "your library",
      empty: { title: "Nothing saved yet", line: "Save a build, a session or a step and it waits for you here.", action: { label: "Browse builds", href: "/builds" } },
      itemColumn: "Step",
      rows: empty ? [] : visionLibraryRows,
      selected: "vr1",
      onSelect: noop,
    },
    selected:
      status === "ready" && !empty
        ? {
            kind: "step",
            id: "vr1",
            chip: "PROMPT",
            state: { text: "Edited 2d ago", tone: "lit" },
            title: "Summary on one prompt",
            source: "Step 7 · Call notes that write themselves · @maya",
            versions: {
              value: "saved",
              onChange: noop,
              saved: [
                { text: "Summarise the cleaned transcript in five sections: decisions, owners, dates, risks, next call." },
                { text: "Keep it under 200 words.", change: "removed" },
                { text: "Keep each section under 40 words. Quote the customer once.", change: "added" },
              ],
              current: [
                { text: "Summarise the cleaned transcript in five sections: decisions, owners, dates, risks, next call." },
                { text: "Keep each section under 40 words. Quote the customer once." },
              ],
              changed: "1 line changed since you saved it on 12 Oct",
            },
            rows: [
              { label: "Model", value: "Opus 5.5" },
              { label: "Used in", value: "4 builds · 1 yours" },
              { label: "In collections", value: "Sales prompts" },
            ],
            note: { value: "Good section split. Try with the call notes build.", onChange: noop },
            onUse: noop,
            onCopy: noop,
            openHref: "/builds",
          }
        : null,
    preview:
      status === "ready" && !empty
        ? {
            name: "Sales prompts",
            meta: "Public · 9 items · saved by 14 people",
            to: "?collection=vc1",
            read: readOf("ready", []),
            rows: [
              { id: "p1", title: "Summary on one prompt", type: "Prompt" },
              { id: "p2", title: "Clean-up agent", type: "Agent" },
              { id: "p3", title: "Objection handling", type: "Session" },
            ],
            onStart: noop,
          }
        : undefined,
  };
}

/* ── RE-12: builds you're making (`design/reference/your-ai/pictures/09-builds-youre-making.jpg`) ── */

const making = (over: Partial<MakingRow>): MakingRow => ({
  id: "vm1", build_id: "vb1", title: "Inheritance tax desk calculator", builder: "amara", what: "build", what_key: null, what_name: null, place: "harness", tool: "Claude Code", wants: null, variables: {}, state: "making",
  on_step: 8, step_count: 15, created_at: "", worked_at: "", done: 7, changed: 3, served: true, slug: "inheritance-tax-desk-calculator", build_changed: false, ...over,
});

export const visionMakings = (now: number): MakingRow[] => {
  const at = (days: number, hours: number, minutes: number) => { const d = new Date(now - days * 86_400_000); d.setHours(hours, minutes, 0, 0); return d.toISOString(); };
  return [
    making({ worked_at: at(0, 11, 42) }),
    making({ id: "vm2", title: "Inbox triage with a daily digest", builder: "kit", place: "page", tool: null, on_step: 3, step_count: 9, worked_at: at(1, 16, 5) }),
    making({ id: "vm3", title: "Lead scoring from call notes", builder: "luke", place: "chat", tool: "Claude", state: "finished", on_step: 11, step_count: 11, worked_at: at(9, 9, 30) }),
  ];
};

export const visionMakingState = (now: number): MakingState => ({
  ...visionMakings(now)[0],
  build_changed: true,
  frame: {},
  next: 8,
  steps: Array.from({ length: 15 }, (_, index) => ({
    at: index + 1, number: index + 1, step_id: `vs${index + 1}`, type: index === 4 || index === 6 ? "eval_run" : "prompt",
    title: ({ 4: "Compare 40 estates worked by hand", 6: "Check the taper on five gifts", 7: "Draw the gift timeline" } as Record<number, string>)[index] ?? `Step ${index + 1}`,
    session: null, reached: index < 8, can_read: true, done: index < 7,
    changes: ({ 1: [{ what: "Rules for 2027/28 in place of 2026/27" }], 3: [{ what: "Two rates kept in a file, not in the code" }], 5: [{ what: "The header shows our own reference" }] } as Record<number, { what: string }[]>)[index] ?? [],
    outcome: index === 4 ? "as_expected" : index === 6 ? "not_as_expected" : null, got: null, said_by: index === 6 ? "your_ai" : index === 4 ? "you" : null, went_on: index === 6,
  })),
});
