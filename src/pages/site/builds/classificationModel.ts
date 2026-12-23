/* SV-13, CL-09: what a Classification card says, and which labels it shows. PURE, but for the choice's two storage functions.

   A label's answer and where it came from are `labels.ts`'s, the ones the table and the window read too.

   WHAT LINKS. A value from a list links to the page filtered by it (`field:<id>`), in the view the reader is on; the
   builder's own words have no id to filter by and are plain text. Where a link goes is the page's to say (`hrefOf`).

   WHICH LABELS. All of `LABEL_IDS`, the picture's eight by default. The choice is the viewer's, kept in `localStorage` under a
   versioned key holding only the ids (`client-localstorage-schema`); every read and write is in try/catch, and a choice that
   cannot be read is the default eight. A choice kept under the old key, in facet ids, is read as the labels that replaced them. */

import type { ClassificationWindowBuild } from "@/components/build/ClassificationWindow";
import type { BuildsTableBuild } from "@/lib/build/gallery";
import { isFacetKey } from "@/lib/classify/facets";
import { LABEL_IDS, labelRow, type LabelId, type LabelRow } from "@/lib/classify/labels";
import type { Facet } from "@/lib/classify/taxonomy";

import { shapeWord } from "./buildsModel";

/** The eight a card shows until the reader chooses, in the card's order. */
export const DEFAULT_LABELS: readonly LabelId[] = ["field", "task", "built", "technique", "autonomy", "stack", "information", "payment"];

export interface ClassValueView {
  label: string;
  /** The page filtered by it, in the view the reader is on; null for the maker's own words. */
  href: string | null;
}

export interface ClassRowView extends Omit<LabelRow, "values"> {
  values: ClassValueView[];
}

export interface ClassCardView {
  id: string;
  href: string;
  title: string;
  /** "Report · @mira": the main result's kind and the builder. */
  eyebrow: string;
  rows: ClassRowView[];
  /** CL-07: the build as the classification window opens it; absent when it has no classification. */
  window?: ClassificationWindowBuild;
}

/** A build as a card: only the labels chosen, in the card's order. */
export function cardOf(build: BuildsTableBuild, labels: readonly LabelId[], hrefOf: (key: string) => string): ClassCardView {
  const c = build.classifiedAs;
  const kind = labelRow(c, "built").values[0]?.label ?? (build.shape ? shapeWord(build.shape) : "");
  return {
    id: build.id,
    href: `/b2/${build.slug}`,
    title: build.title || "Untitled",
    eyebrow: [kind, build.maker?.handle ? `@${build.maker.handle}` : ""].filter(Boolean).join(" · "),
    rows: LABEL_IDS.filter((id) => labels.includes(id)).map((id) => {
      const row = labelRow(c, id);
      return { ...row, values: row.values.map(({ label, key }) => ({ label, href: key && isFacetKey(key) ? hrefOf(key) : null })) };
    }),
    ...(c ? { window: { title: build.title || "Untitled", slug: build.slug, handle: build.maker?.handle ?? null, sessions: build.sessionCount, steps: build.stepCount, classification: c } } : null),
  };
}

/* ── which labels are shown ── */

export const LABEL_CHOICE_KEY = "builds:labels:v1";
/** Where the choice was kept until CL-09, as facet ids. Read once there is no newer choice, never written. */
export const OLD_CHOICE_KEY = "builds:facets:v1";

/** The labels that replaced each facet. */
const LABELS_OF: Readonly<Record<Facet, readonly LabelId[]>> = {
  field: ["field"],
  task: ["task"],
  setting: ["use-context"],
  built: ["built"],
  role: ["ai-making", "ai-when-used"],
  technique: ["technique"],
  modality: ["inputs-outputs"],
  method: ["method"],
  autonomy: ["autonomy"],
  stack: ["stack"],
  data: ["information"],
  oversight: ["review"],
  age: ["content-notices"],
  skill: ["code-changes", "setup"],
  cost: ["payment"],
};

const listIn = (key: string): unknown[] | null => {
  const raw = localStorage.getItem(key);
  if (raw === null) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

/** The viewer's labels, or the default eight when none were kept, the key is unreadable or storage is blocked. */
export function readLabelChoice(): LabelId[] {
  try {
    const kept = listIn(LABEL_CHOICE_KEY) ?? (listIn(OLD_CHOICE_KEY) ?? []).flatMap((facet) => (typeof facet === "string" && Object.prototype.hasOwnProperty.call(LABELS_OF, facet) ? LABELS_OF[facet as Facet] : []));
    const chosen = LABEL_IDS.filter((id) => kept.includes(id));
    return chosen.length > 0 ? chosen : [...DEFAULT_LABELS];
  } catch {
    return [...DEFAULT_LABELS];
  }
}

export function writeLabelChoice(labels: readonly LabelId[]): void {
  try {
    localStorage.setItem(LABEL_CHOICE_KEY, JSON.stringify(LABEL_IDS.filter((id) => labels.includes(id))));
  } catch {
    // Blocked storage: the choice lasts for the visit only.
  }
}
