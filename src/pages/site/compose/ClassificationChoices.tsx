/* CL-07: how the builder answers in the classification window: a row of choices, the full list behind "Search n", the panel a
   row opens in place, the correction with its "What's wrong?", and the cost with its date. */

import { useId, useMemo, useState, type ReactNode } from "react";

import { STATES_COPY, type AnswerState } from "@/lib/classify/states";
import { answerOf } from "@/lib/classify/answers";
import { labelFor } from "@/lib/classify/lines";
import { LISTS, rootOf, type List, type TaxonomyValue } from "@/lib/classify/taxonomy";
import { isCustomEntry, type Classification, type CostEstimate, type Entry } from "@/lib/classify/types";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { r } from "@/lib/theme/radius";
import { SELECTED, controlPaint } from "@/lib/theme/refinedControl";
import { size, space } from "@/lib/theme/space";
import { t } from "@/lib/theme/tokens";
import { textStep } from "@/lib/theme/type";

import { ClassificationPicker, withPrimary } from "./ClassificationPicker";
import { isOne, maxOf, pressed } from "./classificationCardModel";
import { FLUSH } from "./ClassificationRows";
import { FieldInput, HINT, LABEL, RecipeButton, TextLink } from "./modalRecipes";
import { PickMenu } from "./PickMenu";
import { text } from "./refinedStyles";

export const CHOICE_COPY = {
  search: (n: number) => `Search ${n}`,
  closeSearch: "Close search",
  wrong: "What's wrong?",
  correct: "Correct this",
  undo: "Use what the steps show",
  sources: "Show the steps",
  amount: "Amount",
  currency: "Currency",
  unit: "How it's charged",
  covers: "What it covers",
  saveCost: "Save cost",
  removeCost: "Remove cost",
} as const;

/** The states a builder can give in place of an answer. "Not recorded" is what an empty row already says. */
const SAYABLE: readonly AnswerState[] = ["unknown", "not_applicable", "not_shared"];

/** The values of a list that can be chosen. */
export const choosable = (list: List): TaxonomyValue[] => LISTS[list].filter((value) => value.selectable && !value.legacy);

/** One choice: 32 tall (44 on a phone); on, the control's chosen edge. */
export function Choice({ label, on, onPress, phone, dimmed = false }: { label: string; on: boolean; onPress: () => void; phone: boolean; dimmed?: boolean }) {
  const { state, handlers } = useInteractive<HTMLButtonElement>({}, { disabled: dimmed });
  return (
    <button
      type="button"
      aria-pressed={on}
      disabled={dimmed || undefined}
      onClick={onPress}
      {...handlers}
      style={{ ...controlPaint(dimmed ? {} : state), boxSizing: "border-box", minHeight: phone ? size.touch : size.control, padding: `${space[1]}px ${space[3]}px`, borderRadius: r.control, border: "1px solid transparent", ...text(textStep.meta, 400, on ? t.text : t.text2), textAlign: "left", cursor: dimmed ? "default" : "pointer", ...(on ? { background: t.controlOn, ...SELECTED } : null), ...(dimmed ? { filter: t.dimFilter } : null), ...ring(state.focusVisible) }}
    >
      {label}
    </button>
  );
}

const idOf = (entry: Entry): string => (isCustomEntry(entry) ? `custom:${entry.custom}` : entry.id);
const entryOf = (id: string): Entry => (id.startsWith("custom:") ? { custom: id.slice(7) } : { id });

export function Choices({ list, label, values, chosen, onChange, phone }: { list: List; label: string; values: readonly string[]; chosen: readonly Entry[]; onChange: (next: Entry[]) => void; phone: boolean }) {
  const on = new Set(chosen.map(idOf));
  const max = maxOf(list);
  const full = max !== undefined && chosen.length >= max && !isOne(list);
  return (
    <div role="group" aria-label={label} style={{ display: "flex", flexWrap: "wrap", gap: space[1], minWidth: 0 }}>
      {values.map((id) => (
        <Choice key={id} label={labelFor(list, id)} on={on.has(id)} dimmed={full && !on.has(id)} phone={phone} onPress={() => onChange(pressed(list, chosen, entryOf(id)))} />
      ))}
    </div>
  );
}

/** A long list: the search, then the register's headings, each opening its own values. */
export function FullList({ id, list, label, chosen, onChange, phone }: { id: string; list: List; label: string; chosen: readonly Entry[]; onChange: (next: Entry[]) => void; phone: boolean }) {
  const [heading, setHeading] = useState<string | null>(null);
  const groups = useMemo(() => {
    const out = new Map<string, string[]>();
    for (const value of choosable(list)) {
      const root = rootOf(value.id, list) ?? value.id;
      out.set(root, [...(out.get(root) ?? []), value.id]);
    }
    return [...out].filter(([root, ids]) => ids.length > 1 || ids[0] !== root);
  }, [list]);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: space[2], minWidth: 0 }}>
      <ClassificationPicker id={id} facet={list} label={`Search ${label}`} entries={chosen} max={maxOf(list)} phone={phone} placeholder={label} searchOnly onChange={onChange} />
      <ul aria-label={`${label}, headings`} style={{ listStyle: "none", margin: 0, padding: 0, maxHeight: 280, overflowY: "auto" }}>
        {groups.map(([root, ids]) => (
          <li key={root} style={{ borderTop: `1px solid ${t.controlBorder}`, padding: `${space[1]}px 0` }}>
            <div style={FLUSH}>
              <TextLink phone={phone} aria-label={`${labelFor(list, root)}, ${ids.length}`} onClick={() => setHeading(heading === root ? null : root)}>
                {`${labelFor(list, root)} · ${ids.length}`}
              </TextLink>
            </div>
            {heading === root ? (
              <div style={{ padding: `${space[1]}px 0 ${space[2]}px` }}>
                <Choices list={list} label={labelFor(list, root)} values={ids} chosen={chosen} onChange={onChange} phone={phone} />
              </div>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** A label above a row of choices, why they are offered at its right, a hint under them, and the full list behind "Search n". */
export function ChoiceField({ id, list, label, chosen, offered, why, hint, onChange, phone }: { id: string; list: List; label: string; chosen: readonly Entry[]; offered: readonly string[]; why?: string | null; hint?: string | null; onChange: (next: Entry[]) => void; phone: boolean }) {
  const [searching, setSearching] = useState(false);
  const values = [...new Set([...chosen.map(idOf), ...offered])];
  const all = choosable(list).length;
  const commit = (next: Entry[]) => onChange(list === "task" ? withPrimary(next) : next);
  return (
    <div data-testid={`${id}-field`} style={{ display: "flex", flexDirection: "column", gap: space[2], minWidth: 0 }}>
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: space[3] }}>
        <span style={{ ...LABEL, lineHeight: "20px" }}>{label}</span>
        {why ? <span style={{ ...HINT, lineHeight: "20px" }}>{why}</span> : null}
      </div>
      {values.length > 0 ? <Choices list={list} label={label} values={values} chosen={chosen} onChange={commit} phone={phone} /> : null}
      {hint ? <span style={{ ...HINT, lineHeight: "20px" }}>{hint}</span> : null}
      {all > values.length ? (
        <div style={FLUSH}>
          <TextLink phone={phone} aria-label={`${searching ? CHOICE_COPY.closeSearch : CHOICE_COPY.search(all)}: ${label}`} onClick={() => setSearching(!searching)}>
            {searching ? CHOICE_COPY.closeSearch : CHOICE_COPY.search(all)}
          </TextLink>
        </div>
      ) : null}
      {searching ? <FullList id={id} list={list} label={label} chosen={chosen} onChange={commit} phone={phone} /> : null}
    </div>
  );
}

/** The most choices drawn as buttons in a row's panel; a longer list is searched. */
const PANEL_CHOICES = 14;

function ListChoices({ id, list, label, chosen, onChange, phone }: { id: string; list: List; label: string; chosen: readonly Entry[]; onChange: (next: Entry[]) => void; phone: boolean }) {
  const all = useMemo(() => choosable(list).map((value) => value.id), [list]);
  if (all.length <= PANEL_CHOICES) return <Choices list={list} label={label} values={[...new Set([...chosen.map(idOf), ...all])]} chosen={chosen} onChange={onChange} phone={phone} />;
  return (
    <>
      {chosen.length > 0 ? <Choices list={list} label={label} values={chosen.map(idOf)} chosen={chosen} onChange={onChange} phone={phone} /> : null}
      <FullList id={id} list={list} label={label} chosen={chosen} onChange={onChange} phone={phone} />
    </>
  );
}

export interface AnswerPanelProps {
  id: string;
  list: List;
  label: string;
  classification: Classification;
  phone: boolean;
  onAnswer: (entries: Entry[]) => void;
  onState: (state: AnswerState | null) => void;
  /** Decision 10: the corrected values and the builder's reason; no values takes the correction off. */
  onCorrect: (values: string[], reason: string) => void;
  onSource?: (tileId: string) => void;
}

/**
 * What a row opens. An answer of the builder's own is chosen and saved at once. A worked-out one is corrected: the choices, "What's
 * wrong?" in the builder's words, then Correct this.
 */
export function AnswerPanel({ id, list, label, classification, phone, onAnswer, onState, onCorrect, onSource }: AnswerPanelProps) {
  const answer = answerOf(classification, list);
  const derived = classification.derived[list];
  const workedOut = Boolean(derived && (derived.values.length > 0 || derived.state));
  if (workedOut) return <Correction key={answer.source} id={id} list={list} label={label} answer={answer.ids} corrected={answer.source === "corrected"} reason={classification.disputes[list]?.reason ?? ""} from={derived?.from ?? []} phone={phone} onCorrect={onCorrect} onSource={onSource} />;
  const chosen = answer.ids.map(entryOf);
  const canSay = list !== "autonomy" && list !== "technique" && list !== "method" && list !== "input" && list !== "output";
  return (
    <>
      <ListChoices id={id} list={list} label={label} chosen={chosen} onChange={onAnswer} phone={phone} />
      {canSay ? (
        <div role="group" aria-label={`${label}, no answer`} style={{ display: "flex", flexWrap: "wrap", gap: space[1] }}>
          {SAYABLE.map((state) => (
            <Choice key={state} label={STATES_COPY[state]} on={answer.state === state} phone={phone} onPress={() => onState(answer.state === state ? null : state)} />
          ))}
        </div>
      ) : null}
    </>
  );
}

function Correction({ id, list, label, answer, corrected, reason: before, from, phone, onCorrect, onSource }: { id: string; list: List; label: string; answer: readonly string[]; corrected: boolean; reason: string; from: readonly string[]; phone: boolean; onCorrect: (values: string[], reason: string) => void; onSource?: (tileId: string) => void }) {
  const [values, setValues] = useState<Entry[]>(() => answer.map(entryOf));
  const [reason, setReason] = useState(before);
  const uid = useId();
  const same = JSON.stringify(values.map(idOf)) === JSON.stringify(answer) && reason.trim() === before;
  return (
    <>
      <ListChoices id={id} list={list} label={label} chosen={values} onChange={setValues} phone={phone} />
      <div style={{ display: "flex", flexDirection: "column", gap: space[2] }}>
        <label htmlFor={`${uid}-why`} style={{ ...LABEL, lineHeight: "20px" }}>
          {CHOICE_COPY.wrong}
        </label>
        <FieldInput id={`${uid}-why`} phone={phone} value={reason} maxLength={200} autoComplete="off" onChange={(event) => setReason(event.target.value)} />
      </div>
      <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: space[3] }}>
        <RecipeButton small phone={phone} disabled={values.length === 0 || !reason.trim() || same} onClick={() => onCorrect(values.map(idOf), reason.trim())}>
          {CHOICE_COPY.correct}
        </RecipeButton>
        {corrected ? (
          <TextLink phone={phone} onClick={() => onCorrect([], "")}>
            {CHOICE_COPY.undo}
          </TextLink>
        ) : null}
        {from.length > 0 && onSource ? (
          <TextLink phone={phone} aria-label={`${CHOICE_COPY.sources}: ${label}`} onClick={() => onSource(from[0])}>
            {CHOICE_COPY.sources}
          </TextLink>
        ) : null}
      </div>
    </>
  );
}

/* ── cost ── */

type Unit = CostEstimate["unit"];
const UNITS: { value: Unit; label: string }[] = [
  { value: "one_off", label: "Once" },
  { value: "per_month", label: "Each month" },
  { value: "per_run", label: "Each run" },
];
const CURRENCIES = ["GBP", "USD", "EUR"].map((value) => ({ value, label: value }));

/** A dated estimate: the amount, how it is charged and what it covers. The date is the day it was said. */
export function CostPanel({ cost, monthly, onChange, phone }: { cost: CostEstimate | null; /** The build's own monthly figure, to start from. */ monthly?: string; onChange: (cost: CostEstimate | null) => void; phone: boolean }) {
  const [amount, setAmount] = useState(typeof cost?.amount === "number" ? String(cost.amount) : (monthly ?? ""));
  const [currency, setCurrency] = useState(cost?.currency ?? "GBP");
  const [unit, setUnit] = useState<Unit>(cost?.unit ?? (monthly ? "per_month" : "one_off"));
  const [covers, setCovers] = useState(cost?.workload ?? "");
  const uid = useId();
  const n = Number(amount.trim().replace(/^[£$€]/, ""));
  const good = amount.trim() !== "" && Number.isFinite(n) && n >= 0;
  const field = (key: string, label: string, control: ReactNode) => (
    <div style={{ display: "flex", flexDirection: "column", gap: space[2], flex: "1 1 96px", minWidth: 0 }}>
      <label htmlFor={`${uid}-${key}`} style={{ ...LABEL, lineHeight: "20px" }}>
        {label}
      </label>
      {control}
    </div>
  );
  return (
    <>
      <div style={{ display: "flex", flexWrap: "wrap", gap: space[3] }}>
        {field("amount", CHOICE_COPY.amount, <FieldInput id={`${uid}-amount`} phone={phone} inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} />)}
        {field("currency", CHOICE_COPY.currency, <PickMenu id={`${uid}-currency`} field label={CHOICE_COPY.currency} options={CURRENCIES} value={currency} onChange={setCurrency} phone={phone} />)}
        {field("unit", CHOICE_COPY.unit, <PickMenu<Unit> id={`${uid}-unit`} field label={CHOICE_COPY.unit} options={UNITS} value={unit} onChange={setUnit} phone={phone} />)}
      </div>
      {field("covers", CHOICE_COPY.covers, <FieldInput id={`${uid}-covers`} phone={phone} value={covers} maxLength={200} onChange={(event) => setCovers(event.target.value)} />)}
      <div style={{ display: "flex", alignItems: "center", gap: space[3] }}>
        <RecipeButton
          small
          phone={phone}
          disabled={!good}
          onClick={() => onChange({ stage: unit === "one_off" ? "rebuild" : "run", amount: n, currency, unit, quantity: null, workload: covers.trim(), required: cost?.required ?? true, checked: new Date().toISOString().slice(0, 10), source: "builder", excludes: cost?.excludes ?? "" })}
        >
          {CHOICE_COPY.saveCost}
        </RecipeButton>
        {cost ? (
          <TextLink phone={phone} onClick={() => onChange(null)}>
            {CHOICE_COPY.removeCost}
          </TextLink>
        ) : null}
      </div>
    </>
  );
}

