/* SV-13, CL-09: the Classification view of Builds, pure: each build's classification as a card, every value saying where it
   came from and linking to this view filtered by it. The picture is `design/reference/classification/03-proposed-cards.jpg`.

   Like Maps, there is no filter column, so this draws the whole page: the head with its sentence and the view switch, one
   row (Filters with the active count, "Labels shown n of 17"), the Table's chip row (BF-04), the key to the small marks
   (its own line, directly above the grid) and the grid. Filters opens the one Filters dialog (BF-06) with the Table's own
   panel, given as `filters`. Labels shown opens a checklist; the choice is the page's (`labels`, `onLabels`), and the last
   label cannot be unchecked.

   A card is a tile: the main result's kind and the builder, the title, then one row per label shown: its name with the
   source mark under it in a 128 column, and the values as links with a note under them. Pressing the card opens the
   classification window: a button the size of the card sits under its words, and the title and the values, which go
   elsewhere, sit over it. Cards past the first screen are skipped by the browser until they come near
   (`content-visibility`). */

import { Fragment, useState, type CSSProperties, type ReactNode } from "react";
import { Link } from "react-router-dom";

import { Checkbox } from "@/components/brand/Checkbox";
import { ClassificationWindowLazy } from "@/components/build/ClassificationWindowLazy";
import { OPEN_CLASSIFICATION } from "@/components/build/ClassificationSection";
import { useIsPhone } from "@/components/shell/useMinWidth";
import type { GalleryViewMode } from "@/lib/build/galleryParams";
import { SourceMark } from "@/components/classify/ClassificationBits";
import { LABELS, type LabelId } from "@/lib/classify/labels";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { r } from "@/lib/theme/radius";
import { phoneUpdating } from "@/lib/theme/motion";
import { space } from "@/lib/theme/space";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";

import { BUILDS_PANEL, BuildsControl, panelFor, BuildsHead, FiltersButton, UpdatingStatus, ViewSwitch, ellipsis, hitArea, text, useCardColumns } from "./BuildsFrame";
import { useColumnPanels } from "@/components/shell/frameChrome";
import { BuildsFilters, type BuildsFiltersViewProps } from "./BuildsFiltersView";
import { ActiveFilters, type TableChip } from "./BuildsTableView";
import { CheckSheet, PhoneShowMore, phoneText } from "./BuildsPhone";
import { type ClassCardView, type ClassRowView, type ClassValueView } from "./classificationModel";

export interface BuildsClassificationViewProps {
  view: GalleryViewMode;
  hrefFor: (view: GalleryViewMode) => string;
  onViewIntent?: (view: GalleryViewMode) => void;
  /** "18 builds". */
  /** G25: "n builds", drawn under the title only once the list has answered with builds; null before. */
  buildsLabel: string | null;
  activeCount: number;
  /** BF-04 (X3): every active filter, drawn as the Table draws them, under the toolbar. */
  chips: readonly TableChip[];
  onRemoveChip: (key: string) => void;
  onClearAll: () => void;
  /** BF-09 (A8): the open saved set's name, on the Filters button. */
  setName?: string;
  /** The Table's filters, drawn in the Filters dialog (BF-06). BF-07: the props, not a drawn panel, since the dialog holds the
      name search the panel reads. Absent: Filters is disabled. */
  filters?: BuildsFiltersViewProps;
  /** The labels shown, and a change to them. */
  labels: readonly LabelId[];
  onLabels: (labels: readonly LabelId[]) => void;
  cards: readonly ClassCardView[];
  /** The rest of the matching builds are one press away. */
  onMore?: () => void;
  loadingMore?: boolean;
  empty?: ReactNode;
  /** BF-02 (C2): the cards are the last address's, kept until the new page lands. */
  updating?: boolean;
}

const ROOT: CSSProperties = { fontFamily: FIGTREE, fontSize: 13, lineHeight: "20px", color: t.text, fontVariantNumeric: "tabular-nums" };

/** Cards past the first screen (two rows of three) are not drawn until they come near. */
const FIRST_SCREEN_CARDS = 6;
/** The label column: the windows' own fact key (`FACT_KEY`), wide enough for "From 12 steps". */
const FACT_COLUMN = 128;
/** About a card's height: its padding and head, then a row with its mark. */
const cardHeight = (rows: number): number => 48 + 60 + rows * 66;

export const LABELS_COPY = {
  shown: "Labels shown",
  key: "Under each label: where it came from. Made with is how it was made, Result is what was made.",
  none: "Not classified yet",
} as const;

/** A value: `--text`, underlined dotted at rest and solid on hover with no fade (BF-04 E2); the maker's own words are plain text. */
function ValueLink({ value }: { value: ClassValueView }) {
  const { state, handlers } = useInteractive<HTMLAnchorElement>();
  if (value.href === null) return <span>{value.label}</span>;
  return (
    <Link
      to={value.href}
      preventScrollReset
      {...handlers}
      style={{
        ...OVER,
        color: t.text,
        textDecorationLine: "underline",
        textDecorationStyle: state.hovered ? "solid" : "dotted",
        textDecorationColor: t.label,
        textUnderlineOffset: 3,
        // BF-05 (G3): an inline link, so the padding grows its hit area and leaves the line alone.
        padding: "4px 0",
        borderRadius: r.chip,
        ...ring(state.focusVisible),
      }}
    >
      {value.label}
    </Link>
  );
}

/** The words of a card that go somewhere of their own sit over the button that opens its window. */
const OVER: CSSProperties = { position: "relative", zIndex: 1 };

function LabelLine({ row }: { row: ClassRowView }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: `${FACT_COLUMN}px minmax(0, 1fr)`, columnGap: space[3], alignItems: "start", padding: `${space[3]}px 0`, borderTop: `1px solid ${t.hairline}` }}>
      <dt style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: space[1], ...text(13, 500, t.text2) }}>
        {row.name}
        {row.source ? <SourceMark>{row.source}</SourceMark> : null}
      </dt>
      <dd style={{ margin: 0, minWidth: 0, ...text(15, 400, t.text), lineHeight: "22px", overflowWrap: "anywhere" }}>
        {row.values.length === 0 ? (
          <span data-testid="label-state" style={{ color: t.label }}>
            {row.state}
          </span>
        ) : (
          row.values.map((value, index) => (
            <Fragment key={`${value.label}-${index}`}>
              {index > 0 ? <span style={{ color: t.label }}>, </span> : null}
              <ValueLink value={value} />
            </Fragment>
          ))
        )}
        {row.note ? <span style={{ display: "block", ...text(13, 400, t.label) }}>{row.note}</span> : null}
      </dd>
    </div>
  );
}

/** CL-07: the whole classification in its window, opened by pressing the card. */
function OpenCard({ card, onOpen }: { card: ClassCardView; onOpen: () => void }) {
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  return (
    <button type="button" aria-haspopup="dialog" aria-label={`${OPEN_CLASSIFICATION}: ${card.title}`} onClick={onOpen} {...handlers} style={{ position: "absolute", inset: 0, appearance: "none", border: 0, background: "none", padding: 0, cursor: "pointer", borderRadius: r.card, ...(state.hovered ? { boxShadow: `inset 0 0 0 1px ${t.controlBorder}` } : null), ...ring(state.focusVisible) }} />
  );
}

export function ClassificationCard({ card, index, onOpen }: { card: ClassCardView; index: number; onOpen?: () => void }) {
  /* BF-04 (E4): a build with nothing in any shown label is one sentence, not rows that each say nothing. */
  const blank = card.rows.every((row) => row.values.length === 0 && row.source === null);
  return (
    <article
      data-testid="classification-card"
      style={{
        position: "relative",
        background: t.module,
        border: `1px solid ${t.moduleBorder}`,
        borderRadius: r.card,
        padding: space[6],
        minWidth: 0,
        ...(index >= FIRST_SCREEN_CARDS ? { contentVisibility: "auto", containIntrinsicSize: `auto ${cardHeight(blank ? 1 : card.rows.length)}px` } : null),
      }}
    >
      {onOpen ? <OpenCard card={card} onOpen={onOpen} /> : null}
      <div style={{ ...text(13, 400, t.label), ...ellipsis }}>{card.eyebrow}</div>
      <Link to={card.href} style={{ ...OVER, display: "block", width: "fit-content", maxWidth: "100%", ...ellipsis, ...hitArea(4), ...text(17, 500, t.text), lineHeight: "24px", textDecoration: "none", borderRadius: r.chip }}>
        {card.title}
      </Link>
      {blank ? (
        <p style={{ ...text(13, 400, t.label), margin: `${space[4]}px 0 0` }}>{LABELS_COPY.none}</p>
      ) : (
        <dl style={{ margin: `${space[4]}px 0 0` }}>
          {card.rows.map((row) => (
            <LabelLine key={row.id} row={row} />
          ))}
        </dl>
      )}
    </article>
  );
}

/** The labels as checkboxes; at least one stays. */
function LabelChooser({ labels, onLabels }: Pick<BuildsClassificationViewProps, "labels" | "onLabels">) {
  return (
    <div role="group" aria-label={LABELS_COPY.shown} style={{ background: t.module, border: `1px solid ${t.moduleBorder}`, borderRadius: r.card, padding: 16, display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", columnGap: 24 }}>
      {LABELS.map(({ id, name }) => {
        const on = labels.includes(id);
        return (
          <label key={id} style={{ display: "grid", gridTemplateColumns: "14px 1fr", columnGap: 10, alignItems: "center", minHeight: 30, cursor: "pointer", ...text(13, 400, on ? t.text : t.text2) }}>
            <Checkbox checked={on} disabled={on && labels.length === 1} onChange={() => toggleLabel(labels, id, onLabels)} style={{ width: 14, height: 14 }} />
            <span>{name}</span>
          </label>
        );
      })}
    </div>
  );
}

const toggleLabel = (labels: readonly LabelId[], id: LabelId, onLabels: (labels: readonly LabelId[]) => void): void => {
  const next = labels.includes(id) ? labels.filter((entry) => entry !== id) : [...labels, id];
  if (next.length > 0) onLabels(next);
};

export default function BuildsClassificationView(props: BuildsClassificationViewProps) {
  const { view, hrefFor, onViewIntent, buildsLabel, activeCount, chips, onRemoveChip, onClearAll, filters, setName, labels, onLabels, cards, onMore, loadingMore, empty, updating } = props;
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [labelsOpen, setLabelsOpen] = useState(false);
  /* CL-07: the open card's window, and the cards either side of it that have a classification. */
  const [opened, setOpened] = useState<{ id: string; open: boolean } | null>(null);
  const openerOf = (card: ClassCardView) => (card.window ? () => setOpened({ id: card.id, open: true }) : undefined);
  const withWindow = cards.filter((card) => card.window);
  const at = opened ? withWindow.findIndex((card) => card.id === opened.id) : -1;
  const beside = (card: ClassCardView | undefined) => (card ? { label: card.title, go: () => setOpened({ id: card.id, open: true }) } : null);
  const shownWindow =
    opened && at >= 0 && withWindow[at].window ? <ClassificationWindowLazy build={withWindow[at].window} open={opened.open} onOpenChange={(open) => setOpened({ ...opened, open })} nav={{ previous: beside(withWindow[at - 1]), next: beside(withWindow[at + 1]) }} /> : null;
  const columns = useCardColumns();
  const count = `${labels.length} of ${LABELS.length}`;
  const phone = useIsPhone();
  useColumnPanels(true);
  if (phone) {
    return (
      <div data-testid="builds-classification" style={{ ...ROOT, ...panelFor(true) }}>
        <BuildsHead figure="Builds" parts={buildsLabel ? [{ text: buildsLabel }] : [{ text: "\u00a0" }]} updating={updating} switcher={<ViewSwitch view={view} hrefFor={hrefFor} onIntent={onViewIntent} />} />
        <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "0 16px", overflowX: "auto", scrollbarWidth: "none" }}>
          <FiltersButton activeCount={activeCount} setName={setName} disabled={!filters} onClick={() => setFiltersOpen(true)} />
          <BuildsControl aria-haspopup="dialog" aria-expanded={labelsOpen} onClick={() => setLabelsOpen(true)}>
            <span style={{ color: t.text2 }}>{LABELS_COPY.shown}</span>
            <span>{count}</span>
          </BuildsControl>
          <UpdatingStatus updating={updating} />
        </div>
        <ActiveFilters chips={chips} onRemove={onRemoveChip} onClearAll={onClearAll} />
        {filters ? <BuildsFilters {...filters} open={filtersOpen} onOpenChange={setFiltersOpen} /> : null}
        <CheckSheet
          open={labelsOpen}
          onOpenChange={setLabelsOpen}
          title={LABELS_COPY.shown}
          titleNote={count}
          groups={[{ rows: LABELS.map(({ id, name }) => ({ id, label: name, checked: labels.includes(id), disabled: labels.includes(id) && labels.length === 1 })) }]}
          onToggle={(id) => toggleLabel(labels, id as LabelId, onLabels)}
        />
        <p data-testid="classification-key" style={{ margin: 0, padding: "12px 16px 0", ...phoneText(13, 400, t.label) }}>
          {LABELS_COPY.key}
        </p>
        {cards.length === 0 && empty ? (
          <div style={{ margin: "20px 16px 0" }}>{empty}</div>
        ) : (
          <div data-testid="builds-cards" aria-busy={updating === true} style={{ display: "flex", flexDirection: "column", gap: space[6], padding: `${space[4]}px 16px 0`, ...phoneUpdating(updating) }}>
            {cards.map((card, index) => (
              <ClassificationCard key={card.id} card={card} index={index} onOpen={openerOf(card)} />
            ))}
          </div>
        )}
        {onMore ? <PhoneShowMore onMore={onMore} loading={loadingMore} /> : null}
        {shownWindow}
      </div>
    );
  }
  return (
    <div data-testid="builds-classification" style={{ ...ROOT, ...BUILDS_PANEL }}>
      <BuildsHead figure="Builds" parts={buildsLabel ? [{ text: buildsLabel }] : [{ text: "\u00a0" }]} updating={updating} switcher={<ViewSwitch view={view} hrefFor={hrefFor} onIntent={onViewIntent} />} />

      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px 16px", margin: "16px 20px 0" }}>
        <FiltersButton activeCount={activeCount} setName={setName} disabled={!filters} onClick={() => setFiltersOpen(true)} />
        <BuildsControl aria-expanded={labelsOpen} onClick={() => setLabelsOpen((value) => !value)}>
          <span style={{ color: t.text2 }}>{LABELS_COPY.shown}</span>
          <span>{count}</span>
        </BuildsControl>
        <UpdatingStatus updating={updating} />
      </div>

      <div style={{ padding: "0 20px" }}>
        <ActiveFilters chips={chips} onRemove={onRemoveChip} onClearAll={onClearAll} />
      </div>

      {filters ? <BuildsFilters {...filters} open={filtersOpen} onOpenChange={setFiltersOpen} /> : null}
      {labelsOpen ? (
        <div style={{ margin: "16px 20px 0" }}>
          <LabelChooser labels={labels} onLabels={onLabels} />
        </div>
      ) : null}

      <p data-testid="classification-key" style={{ ...text(13, 400, t.label), margin: "16px 20px 0" }}>
        {LABELS_COPY.key}
      </p>

      {cards.length === 0 && empty ? (
        <div style={{ margin: "16px 20px 0" }}>{empty}</div>
      ) : (
        <div data-testid="builds-cards" aria-busy={updating === true} style={{ display: "grid", gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, gap: 24, alignItems: "start", margin: "16px 20px 0", paddingBottom: onMore ? 24 : 0, ...(updating ? { opacity: 0.5 } : null) }}>
          {cards.map((card, index) => (
            <ClassificationCard key={card.id} card={card} index={index} onOpen={openerOf(card)} />
          ))}
        </div>
      )}
      {onMore ? (
        <div style={{ padding: "0 20px" }}>
          <BuildsControl onClick={onMore} disabled={loadingMore}>
            {loadingMore ? "Loading" : "Show more builds"}
          </BuildsControl>
        </div>
      ) : null}
      {shownWindow}
    </div>
  );
}
