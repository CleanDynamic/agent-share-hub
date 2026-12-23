/* CA-16 P7: the build page's Classification section: three lines, one module of label and value rows (UX-03 follow-up P17).
   CL-02: the Regulated area notice is gone; Sensitive use arrives in CL-04. Nothing at all for a build that has no classification (P9): old builds read exactly as before. */

import { Fragment, useState, type CSSProperties, type ReactNode } from "react";

import { ModelMark } from "@/components/brand/ModelMark";
import { Row } from "@/components/brand/Row";
import { PANEL_RADIUS, PHONE_MARGIN } from "@/components/shell/chromeSize";
import { useIsPhone } from "@/components/shell/useMinWidth";
import { SectionHead } from "@/components/vision/SectionHead";
import { hasClassification, shownValues } from "@/lib/classify/facets";
import { labelFor } from "@/lib/classify/lines";
import { FACET_LABEL, type Facet, type List } from "@/lib/classify/taxonomy";
import { isCustomEntry, type Classification, type Entry, type Provenance } from "@/lib/classify/types";
import { useInRouterContext } from "react-router-dom";
import { galleryHref, cleanFacetKeys } from "@/lib/build/galleryParams";
import { PageLink } from "@/lib/routing/PageLink";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { t } from "@/lib/theme/tokens";
import { DM_MONO, FIGTREE, textStep } from "@/lib/theme/type";

import { ClassificationWindowLazy } from "./ClassificationWindowLazy";
import type { ClassificationWindowProps } from "./ClassificationWindow";

interface Shown {
  label: string;
  provenance: Provenance;
  /** `<facet>:<id>`, the Builds filter for this value. Absent for a value the maker typed. */
  key?: string;
}

const declared = (facet: Facet, entries: readonly Entry[]): Shown[] => entries.map((entry) => ({ label: isCustomEntry(entry) ? entry.custom : labelFor(facet, entry.id), provenance: "stated", ...(isCustomEntry(entry) ? null : { key: `${facet}:${entry.id}` }) }));

const read = (c: Classification, facet: List): Shown[] => {
  const shown = shownValues(c, facet);
  return shown.values.map((id) => ({ label: labelFor(facet, id), provenance: shown.provenance, key: `${facet}:${id}` }));
};

/** The three lines of the section, each a list of facets with their values. */
export function classificationRows(c: Classification): { key: string; facet: Facet; values: Shown[] }[][] {
  const decl = (facet: "field" | "task" | "setting" | "data" | "stack"): Shown[] => declared(facet, c.declared[facet]);
  const age: Shown[] = c.declared.age ? [{ label: labelFor("age", c.declared.age), provenance: "stated", key: `age:${c.declared.age}` }] : [];
  const stack = [...read(c, "stack"), ...decl("stack").filter((value) => !read(c, "stack").some((have) => have.label.toLowerCase() === value.label.toLowerCase()))];
  return [
    [
      { key: "field", facet: "field", values: decl("field") },
      { key: "task", facet: "task", values: decl("task") },
      { key: "setting", facet: "setting", values: decl("setting") },
    ],
    [
      { key: "built", facet: "built", values: read(c, "built") },
      { key: "role", facet: "role", values: read(c, "role") },
      { key: "technique", facet: "technique", values: read(c, "technique") },
      { key: "modality", facet: "modality", values: read(c, "modality") },
      { key: "method", facet: "method", values: read(c, "method") },
      { key: "autonomy", facet: "autonomy", values: read(c, "autonomy") },
      { key: "stack", facet: "stack", values: stack },
    ],
    [
      { key: "data", facet: "data", values: decl("data") },
      { key: "age", facet: "age", values: age },
      // CL-06: Review replaces it; a build not opened since still says what it did.
      { key: "oversight", facet: "oversight", values: c.derived.review || c.disputes.review ? read(c, "review") : read(c, "oversight") },
      { key: "skill", facet: "skill", values: read(c, "skill") },
      { key: "cost", facet: "cost", values: read(c, "cost") },
    ],
  ];
}

/** Facets a maker sets themselves: on their own build, when they are empty the section says Not stated, rather than leaving a gap. */
/** Where the maker fills in what they left empty. */
export const OPEN_CLASSIFICATION = "Open Classification";

const MAKER_SET: readonly Facet[] = ["field", "task", "setting", "data", "age"];

/** What a derived value says to anyone who asks: in its tooltip and its accessible name. */
export const DERIVED_NOTE = "Derived from the build";

/** One value: its words, or a link to Builds filtered by it (SV-25). A derived value carries where it came from; a stated one carries nothing extra. */
function Value({ value }: { value: Shown }) {
  /* LG-03: a Tools and stack value's logo sits before its name, the two one unit that never breaks: the units wrap, not inside. */
  const stack = value.key?.startsWith("stack:") ? value.key.slice("stack:".length) : null;
  const inner = stack ? (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 6, verticalAlign: "middle", whiteSpace: "nowrap" }}>
      <ModelMark stack={stack} size={14} />
      <ValueLabel value={value} />
    </span>
  ) : (
    <ValueLabel value={value} />
  );
  return value.provenance === "derived" ? (
    <span role="group" title={DERIVED_NOTE} aria-label={`${value.label}. ${DERIVED_NOTE}`}>
      {inner}
    </span>
  ) : (
    <span>{inner}</span>
  );
}

/** SV-25: a value is a link to Builds filtered by it, when the Builds filter knows it. */
function ValueLabel({ value }: { value: Shown }) {
  const inRouter = useInRouterContext();
  const known = inRouter && value.key && cleanFacetKeys([value.key]).length > 0;
  if (!known) return <>{value.label}</>;
  return (
    <PageLink to={galleryHref({ facets: [value.key as string] })} data-testid="classification-link" style={{ color: "inherit", textDecoration: "none" }}>
      {value.label}
    </PageLink>
  );
}

/**
 * UX-03 follow-up P17: Classification as one module of label and value rows. The head says how many facts it holds. The
 * rows sit in two columns filled down then across (one column on a phone); each column's last row has no hairline. The
 * maker, on their own build, also sees the empty maker-set facets as `Not stated`, after the facets that have values.
 */
/** CL-07: opens the reader's window. The words the maker's own way to the composer's window uses. */
function OpenWindow({ window, phone }: { window: Omit<ClassificationWindowProps, "open" | "onOpenChange">; phone: boolean }) {
  const [open, setOpen] = useState<boolean | null>(null);
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  return (
    <>
      <button type="button" data-testid="classification-window-open" aria-haspopup="dialog" onClick={() => setOpen(true)} {...handlers} style={{ alignSelf: "flex-start", appearance: "none", border: 0, background: "none", padding: 0, cursor: "pointer", minHeight: phone ? 44 : undefined, margin: phone ? `0 ${PHONE_MARGIN}px` : 0, fontFamily: FIGTREE, fontSize: textStep.meta, color: state.hovered ? t.text : t.text2, textDecoration: "underline", textUnderlineOffset: 3, ...ring(state.focusVisible) }}>
        {OPEN_CLASSIFICATION}
      </button>
      {open === null ? null : <ClassificationWindowLazy {...window} open={open} onOpenChange={setOpen} />}
    </>
  );
}

export function ClassificationSection({ classification, maker, window }: { classification: Classification | null | undefined; /** The build is the viewer's own: the empty maker-set facets say Not stated, with the way to the Classification window. */ maker?: { editHref: string }; /** CL-07: the build as the reader's window names it. Absent: there is no way to open it. */ window?: Omit<ClassificationWindowProps["build"], "classification"> & Pick<ClassificationWindowProps, "stepOf"> }): ReactNode {
  const own = Boolean(maker);
  const phone = useIsPhone();
  if (!classification || !hasClassification(classification)) return null;
  const all = classificationRows(classification).flat();
  const withValues = all.filter((entry) => entry.values.length > 0);
  const notStated = own ? all.filter((entry) => entry.values.length === 0 && MAKER_SET.includes(entry.facet)) : [];
  const rows = [...withValues.map((entry) => ({ ...entry, empty: false })), ...notStated.map((entry) => ({ ...entry, empty: true }))];
  const opener = window && !(maker && notStated.length > 0) ? <OpenWindow phone={phone} window={{ build: { ...window, classification }, stepOf: window.stepOf }} /> : null;
  const perColumn = phone ? rows.length : Math.ceil(rows.length / 2);
  if (phone) {
    /* Prompt 22: the fact as the phone's section head, "Derived from the build" beside it when a value was, the rows in a Panel
       module, and "Open Classification" under it. */
    const derived = withValues.some((entry) => entry.values.some((value) => value.provenance === "derived"));
    return (
      <section aria-label="Classification" data-testid="build-classification" style={{ display: "flex", flexDirection: "column", minWidth: 0, fontFamily: FIGTREE }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 12, padding: `20px ${PHONE_MARGIN}px 8px` }}>
          <h2 style={{ flex: 1, minWidth: 0, margin: 0, fontSize: 20, fontWeight: 500, lineHeight: "24px", letterSpacing: "-0.01em", color: t.text }}>{`${withValues.length} ${withValues.length === 1 ? "fact" : "facts"}`}</h2>
          {derived ? <span style={{ flexShrink: 0, fontSize: 13, lineHeight: "16px", color: t.label }}>{DERIVED_NOTE}</span> : null}
        </div>
        <div style={{ margin: `0 ${PHONE_MARGIN}px`, padding: "4px 16px", borderRadius: PANEL_RADIUS, background: t.surface, display: "flex", flexDirection: "column", minWidth: 0 }}>
          {rows.map((entry, index) => (
            <Row
              key={entry.key}
              inModule
              label={<span data-facet={entry.facet}>{FACET_LABEL[entry.facet]}</span>}
              value={entry.empty ? <span style={{ color: t.label, fontWeight: 400 }}>Not stated</span> : <FacetValues facet={entry.facet} values={entry.values} />}
              style={index === rows.length - 1 ? { borderBottom: 0 } : undefined}
            />
          ))}
        </div>
        {maker && notStated.length > 0 ? (
          <PageLink to={maker.editHref} data-testid="classification-open" style={{ alignSelf: "flex-start", display: "inline-flex", alignItems: "center", minHeight: 44, margin: `0 ${PHONE_MARGIN}px`, fontSize: 13, color: t.text2, textDecoration: "underline", textUnderlineOffset: 3 }}>
            {OPEN_CLASSIFICATION}
          </PageLink>
        ) : null}
        {opener}
      </section>
    );
  }
  return (
    <section aria-label="Classification" data-testid="build-classification" style={{ display: "flex", flexDirection: "column", gap: 16, minWidth: 0 }}>
      <SectionHead headingLevel={2} title={`${withValues.length} ${withValues.length === 1 ? "fact" : "facts"}`} />
      <div
        style={{
          ...moduleBox,
          padding: "4px 16px",
          display: "grid",
          gridAutoFlow: "column",
          gridTemplateRows: `repeat(${Math.max(perColumn, 1)}, auto)`,
          gridTemplateColumns: phone ? "minmax(0, 1fr)" : "repeat(2, minmax(0, 1fr))",
          columnGap: 32,
        }}
      >
        {rows.map((entry, index) => (
          <Row
            key={entry.key}
            inModule
            label={<span data-facet={entry.facet}>{FACET_LABEL[entry.facet]}</span>}
            value={
              entry.empty ? (
                <span style={{ color: t.label, fontWeight: 400 }}>Not stated</span>
              ) : (
                <span style={entry.facet === "stack" ? { fontFamily: DM_MONO } : undefined}>
                  {entry.values.map((value, at) => (
                    <Fragment key={`${value.label}-${at}`}>
                      {at > 0 ? ", " : null}
                      <Value value={value} />
                    </Fragment>
                  ))}
                </span>
              )
            }
            style={(index + 1) % perColumn === 0 || index === rows.length - 1 ? { borderBottom: 0 } : undefined}
          />
        ))}
      </div>
      {maker && notStated.length > 0 ? (
        <PageLink to={maker.editHref} data-testid="classification-open" style={{ alignSelf: "flex-start", fontFamily: FIGTREE, fontSize: textStep.meta, color: t.text2, textDecoration: "underline", textUnderlineOffset: 3, textDecorationColor: t.line }}>
          {OPEN_CLASSIFICATION}
        </PageLink>
      ) : null}
      {opener}
    </section>
  );
}

/** A facet's values, joined by commas; the stack in mono. */
function FacetValues({ facet, values }: { facet: Facet; values: readonly Shown[] }) {
  return (
    <span style={facet === "stack" ? { fontFamily: DM_MONO } : undefined}>
      {values.map((value, at) => (
        <Fragment key={`${value.label}-${at}`}>
          {at > 0 ? ", " : null}
          <Value value={value} />
        </Fragment>
      ))}
    </span>
  );
}

const moduleBox: CSSProperties = { background: t.module, border: `1px solid ${t.moduleBorder}`, borderRadius: 8, boxShadow: t.moduleShadow, boxSizing: "border-box", minWidth: 0 };
