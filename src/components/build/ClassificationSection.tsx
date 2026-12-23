/* CA-16 P7, CL-09: the build page's Classification: the one notice (Decision 13), then the reader's sections as rows, each value
   a link to Builds filtered by it, with where it came from under it. The sections, their words and their order are the
   reader's window's (`reader.ts`), so the page and the window cannot disagree. The page leaves out a row nobody answered;
   the window says "Not recorded". Nothing at all for a build that has no classification (P9). */

import { Fragment, useState, type CSSProperties, type ReactNode } from "react";

import { ModelMark } from "@/components/brand/ModelMark";
import { Row } from "@/components/brand/Row";
import { PANEL_RADIUS, PHONE_MARGIN } from "@/components/shell/chromeSize";
import { useIsPhone } from "@/components/shell/useMinWidth";
import { SectionHead } from "@/components/vision/SectionHead";
import { SourceMark } from "@/components/classify/ClassificationBits";
import type { ShownValue } from "@/lib/classify/answers";
import { hasClassification } from "@/lib/classify/facets";
import { cardLines } from "@/lib/classify/lines";
import { CLASSIFICATION_COPY, readerSections, type ReaderRow, type ReaderSection } from "@/lib/classify/reader";
import type { List } from "@/lib/classify/taxonomy";
import type { Classification } from "@/lib/classify/types";
import { useInRouterContext } from "react-router-dom";
import { galleryHref, cleanFacetKeys } from "@/lib/build/galleryParams";
import { PageLink } from "@/lib/routing/PageLink";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { space } from "@/lib/theme/space";
import { t } from "@/lib/theme/tokens";
import { DM_MONO, FIGTREE, textStep } from "@/lib/theme/type";

import { ClassificationWindowLazy } from "./ClassificationWindowLazy";
import type { ClassificationWindowProps } from "./ClassificationWindow";

/** Where the maker fills in what they left empty. */
export const OPEN_CLASSIFICATION = "Open Classification";

/** The rows only the maker can answer: on their own build an empty one says Not recorded, rather than leaving a gap. */
const MAKER_SET: readonly List[] = ["field", "task", "code-changes", "setup", "payment", "information", "content-notices"];

/** The sections as the page draws them: the rows with an answer or a state, and the maker's own empty ones. */
export function pageSections(c: Classification, own: boolean): ReaderSection[] {
  return readerSections(c)
    .map((section) => ({ ...section, rows: section.rows.filter((row) => !row.missing || (own && MAKER_SET.includes(row.list))) }))
    .filter((section) => section.rows.length > 0);
}

/** One value: its words, or a link to Builds filtered by it (SV-25). LG-03: a tool's logo sits before its name, the two one unit
    that never breaks: the units wrap, not inside. */
function Value({ value }: { value: ShownValue }) {
  const stack = value.key?.startsWith("stack:") ? value.key.slice("stack:".length) : null;
  if (!stack) return <ValueLabel value={value} />;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 6, verticalAlign: "middle", whiteSpace: "nowrap" }}>
      <ModelMark stack={stack} size={14} />
      <ValueLabel value={value} />
    </span>
  );
}

/** SV-25: a value is a link to Builds filtered by it, when the Builds filter knows it. */
function ValueLabel({ value }: { value: ShownValue }) {
  const inRouter = useInRouterContext();
  const known = inRouter && value.key && cleanFacetKeys([value.key]).length > 0;
  if (!known) return <>{value.label}</>;
  return (
    <PageLink to={galleryHref({ facets: [value.key as string] })} data-testid="classification-link" style={{ color: "inherit", textDecoration: "none" }}>
      {value.label}
    </PageLink>
  );
}

/** A row of the page: the label, then the values with their source mark and lines under them. */
function AnswerLine({ row, last }: { row: ReaderRow; last: boolean }) {
  return (
    <Row
      inModule
      label={<span data-facet={row.list}>{row.label}</span>}
      value={
        <span style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: space[1], padding: `${space[2]}px 0` }}>
          {row.values.length === 0 ? (
            <span style={{ color: t.label, fontWeight: 400 }}>{row.words}</span>
          ) : (
            <span style={row.list === "stack" ? { fontFamily: DM_MONO } : undefined}>
              {row.values.map((value, at) => (
                <Fragment key={`${value.label}-${at}`}>
                  {at > 0 ? (row.list === "autonomy" ? " \u00B7 " : ", ") : null}
                  <Value value={value} />
                </Fragment>
              ))}
            </span>
          )}
          {row.mark ? <SourceMark>{row.mark}</SourceMark> : null}
          {row.lines.map((line) => (
            <span key={line} style={{ color: t.label, fontWeight: 400 }}>
              {line}
            </span>
          ))}
        </span>
      }
      style={last ? { borderBottom: 0 } : undefined}
    />
  );
}

/** The sections, each its name over its rows; in two columns on a computer, a section never split between them. */
function Sections({ sections, phone }: { sections: readonly ReaderSection[]; phone: boolean }) {
  return (
    <div style={phone ? undefined : { columnCount: 2, columnGap: space[8] }}>
      {sections.map((section) => (
        <div key={section.id} role="group" aria-label={section.title} style={{ breakInside: "avoid", padding: `${space[3]}px 0` }}>
          <h3 style={{ margin: 0, fontFamily: FIGTREE, fontSize: textStep.meta, fontWeight: 500, lineHeight: "20px", color: t.label }}>{section.title}</h3>
          {section.rows.map((row, index) => (
            <AnswerLine key={row.list} row={row} last={index === section.rows.length - 1} />
          ))}
        </div>
      ))}
    </div>
  );
}

/** The one notice, at the top; a sensitive use says that nobody has assessed it. */
function Notice({ notice, sensitive, phone }: { notice: string; sensitive: boolean; phone: boolean }) {
  return (
    <p data-testid="classification-notice" style={{ margin: phone ? `0 ${PHONE_MARGIN}px 8px` : 0, fontFamily: FIGTREE, fontSize: textStep.body, lineHeight: "22px", color: t.text, overflowWrap: "anywhere" }}>
      {notice}
      {sensitive ? <span style={{ color: t.label }}>{` \u00B7 ${CLASSIFICATION_COPY.notAssessed}`}</span> : null}
    </p>
  );
}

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

export function ClassificationSection({ classification, maker, window }: { classification: Classification | null | undefined; /** The build is the viewer's own: the rows only they can answer say Not recorded, with the way to the Classification window. */ maker?: { editHref: string }; /** CL-07: the build as the reader's window names it. Absent: there is no way to open it. */ window?: Omit<ClassificationWindowProps["build"], "classification"> & Pick<ClassificationWindowProps, "stepOf"> }): ReactNode {
  const phone = useIsPhone();
  if (!classification || !hasClassification(classification)) return null;
  const sections = pageSections(classification, Boolean(maker));
  const rows = sections.flatMap((section) => section.rows);
  if (rows.length === 0) return null;
  const facts = rows.filter((row) => row.values.length > 0).length;
  const heading = `${facts} ${facts === 1 ? "fact" : "facts"}`;
  const asked = maker && rows.some((row) => row.missing) ? maker : null;
  const { notice } = cardLines(classification);
  const noticeLine = notice ? <Notice notice={notice} sensitive={classification.declared.sensitive_use.length > 0} phone={phone} /> : null;
  const opener = window && !asked ? <OpenWindow phone={phone} window={{ build: { ...window, classification }, stepOf: window.stepOf }} /> : null;
  const way: CSSProperties = { alignSelf: "flex-start", fontFamily: FIGTREE, fontSize: textStep.meta, color: t.text2, textDecoration: "underline", textUnderlineOffset: 3 };
  const fillIn = asked ? (
    <PageLink to={asked.editHref} data-testid="classification-open" style={phone ? { ...way, display: "inline-flex", alignItems: "center", minHeight: 44, margin: `0 ${PHONE_MARGIN}px` } : { ...way, textDecorationColor: t.line }}>
      {OPEN_CLASSIFICATION}
    </PageLink>
  ) : null;
  if (phone) {
    /* Prompt 22: the fact as the phone's section head, the rows in a Panel module, and "Open Classification" under it. */
    return (
      <section aria-label="Classification" data-testid="build-classification" style={{ display: "flex", flexDirection: "column", minWidth: 0, fontFamily: FIGTREE }}>
        <h2 style={{ margin: 0, padding: `20px ${PHONE_MARGIN}px 8px`, fontSize: 20, fontWeight: 500, lineHeight: "24px", letterSpacing: "-0.01em", color: t.text }}>{heading}</h2>
        {noticeLine}
        <div style={{ margin: `0 ${PHONE_MARGIN}px`, padding: "4px 16px", borderRadius: PANEL_RADIUS, background: t.surface, minWidth: 0 }}>
          <Sections sections={sections} phone />
        </div>
        {fillIn}
        {opener}
      </section>
    );
  }
  return (
    <section aria-label="Classification" data-testid="build-classification" style={{ display: "flex", flexDirection: "column", gap: 16, minWidth: 0 }}>
      <SectionHead headingLevel={2} title={heading} />
      {noticeLine}
      <div style={{ ...moduleBox, padding: "4px 16px" }}>
        <Sections sections={sections} phone={false} />
      </div>
      {fillIn}
      {opener}
    </section>
  );
}

const moduleBox: CSSProperties = { background: t.module, border: `1px solid ${t.moduleBorder}`, borderRadius: 8, boxShadow: t.moduleShadow, boxSizing: "border-box", minWidth: 0 };
