/* AG-09: what ends each run, with its limits, and when the schedule ends. The Agent progression's and the Team progression's.

   What ends a run is ticks, as the starts are: "Until the tests pass, at most 3 times" is a condition and a limit. Each tick shows
   what it needs under it: which condition, what it keeps doing, and the limits, each a number and what it counts. A limit with no
   number yet is `n: 0` here; `finishesOf` leaves it out when it is saved. */

import { Checkbox } from "@/components/brand/Checkbox";
import { BEHAVIOUR_COPY, FINISH_DETAIL_MAX, RUN_ENDS, RUN_END_LABEL, SCHEDULE_ENDS, SCHEDULE_END_LABEL, type AgentFinish, type RunEnd, type ScheduleEnd, type ScheduleEndHow } from "@/lib/build/agentBehaviour";
import { LIMIT_UNITS, LIMIT_UNIT_LABEL, limitUnitsFor, type LimitUnit, type RunLimit } from "@/lib/build/runLimit";

import { ChoiceRows } from "./ChoiceRows";
import { BODY_TEXT, FieldInput, Inline, NARROW, PANEL_LIST, TextLink } from "./modalRecipes";
import { PickMenu } from "./PickMenu";

export const RUN_END_COPY = {
  condition: "The condition",
  conditionPlaceholder: "the review has no changes",
  goal: "The ongoing goal",
  goalPlaceholder: "Keep the docs current",
  atMost: "At most",
  number: (unit: string) => `At most: number of ${unit}`,
  unit: (unit: string) => `What the limit counts: ${unit}`,
  add: "Add a limit",
  remove: "Remove",
  removeOne: (unit: string) => `Remove the limit on ${unit}`,
  scheduleDate: "The date",
  scheduleDatePlaceholder: "31 January 2027",
  scheduleRuns: "How many times",
  times: "times",
  scheduleCondition: "The condition that ends the schedule",
  scheduleConditionPlaceholder: "the sale closes",
} as const;

const digits = (value: string): number => Number(value.replace(/[^0-9]/g, "")) || 0;
/** The longest number typed. */
const NUMBER_MAX = 9;

function LimitRows({ limits, onChange, reviews, phone }: { limits: readonly RunLimit[]; onChange: (next: RunLimit[]) => void; reviews: boolean; phone: boolean }) {
  const taken = (of: LimitUnit) => limits.some((limit) => limit.of === of);
  const free = limitUnitsFor(reviews).find((of) => !taken(of));
  const put = (at: number, patch: Partial<RunLimit>) => onChange(limits.map((limit, i) => (i === at ? { ...limit, ...patch } : limit)));
  return (
    <div data-testid="run-limits" style={PANEL_LIST}>
      {limits.map((limit, at) => {
        const unit = LIMIT_UNIT_LABEL[limit.of];
        return (
          <Inline key={LIMIT_UNITS.indexOf(limit.of)}>
            <span style={BODY_TEXT}>{RUN_END_COPY.atMost}</span>
            <FieldInput phone={phone} width={NARROW.count} inputMode="numeric" aria-label={RUN_END_COPY.number(unit)} value={limit.n ? String(limit.n) : ""} maxLength={NUMBER_MAX} onChange={(event) => put(at, { n: digits(event.target.value) })} />
            <PickMenu<LimitUnit> label={RUN_END_COPY.unit(unit)} options={limitUnitsFor(reviews, limit.of).filter((of) => of === limit.of || !taken(of)).map((of) => ({ value: of, label: LIMIT_UNIT_LABEL[of] }))} value={limit.of} phone={phone} onChange={(of) => put(at, { of })} />
            {limits.length > 1 ? (
              <TextLink phone={phone} aria-label={RUN_END_COPY.removeOne(unit)} onClick={() => onChange(limits.filter((_, i) => i !== at))}>
                {RUN_END_COPY.remove}
              </TextLink>
            ) : null}
          </Inline>
        );
      })}
      {free ? (
        <span>
          <TextLink phone={phone} onClick={() => onChange([...limits, { n: 0, of: free }])}>
            {RUN_END_COPY.add}
          </TextLink>
        </span>
      ) : null}
    </div>
  );
}

/** `reviews`: a reviewer sends work back in this team, so a review cycle can be counted. */
export function FinishesField({ finishes, onChange, reviews = false, phone }: { finishes: AgentFinish | null; onChange: (next: AgentFinish | null) => void; reviews?: boolean; phone: boolean }) {
  const ends = finishes?.ends ?? [];
  const toggle = (end: RunEnd, on: boolean) => {
    const next: AgentFinish = { ...finishes, ends: RUN_ENDS.filter((key) => (key === end ? on : ends.includes(key))) };
    // What was typed under an end goes with it.
    if (end === "condition" && !on) delete next.condition;
    if (end === "ongoing" && !on) delete next.goal;
    if (end === "limit") {
      if (on) next.limits = [{ n: 0, of: "times" }];
      else delete next.limits;
    }
    onChange(next.ends.length > 0 ? next : null);
  };
  const under = (end: RunEnd) => {
    if (!finishes || !ends.includes(end)) return null;
    if (end === "limit") return <LimitRows limits={finishes.limits ?? []} onChange={(limits) => onChange({ ...finishes, limits })} reviews={reviews} phone={phone} />;
    if (end !== "condition" && end !== "ongoing") return null;
    const key = end === "condition" ? "condition" : "goal";
    return (
      <FieldInput
        phone={phone}
        aria-label={RUN_END_COPY[key]}
        value={finishes[key] ?? ""}
        maxLength={FINISH_DETAIL_MAX[key]}
        placeholder={key === "condition" ? RUN_END_COPY.conditionPlaceholder : RUN_END_COPY.goalPlaceholder}
        onChange={(event) => onChange({ ...finishes, [key]: event.target.value })}
      />
    );
  };
  return (
    <div role="group" aria-label={BEHAVIOUR_COPY.finishes} style={PANEL_LIST}>
      {RUN_ENDS.map((end) => (
        <div key={end} style={PANEL_LIST}>
          <label style={BODY_TEXT}>
            <Inline>
              <Checkbox checked={ends.includes(end)} onChange={(event) => toggle(end, event.target.checked)} />
              {RUN_END_LABEL[end]}
            </Inline>
          </label>
          {under(end)}
        </div>
      ))}
    </div>
  );
}

export function ScheduleEndField({ name, value, onChange, phone }: { name: string; value: ScheduleEnd | null; onChange: (next: ScheduleEnd) => void; phone: boolean }) {
  return (
    <>
      <ChoiceRows<ScheduleEndHow>
        label={BEHAVIOUR_COPY.scheduleEnds}
        name={name}
        phone={phone}
        value={value?.how ?? ("" as ScheduleEndHow)}
        onChange={(how) => onChange(value?.how === how ? value : { how })}
        rows={SCHEDULE_ENDS.map((how) => ({ value: how, label: SCHEDULE_END_LABEL[how] }))}
      />
      {value?.how === "date" || value?.how === "condition" ? (
        <FieldInput
          phone={phone}
          aria-label={value.how === "date" ? RUN_END_COPY.scheduleDate : RUN_END_COPY.scheduleCondition}
          value={value.detail ?? ""}
          maxLength={FINISH_DETAIL_MAX.schedule}
          placeholder={value.how === "date" ? RUN_END_COPY.scheduleDatePlaceholder : RUN_END_COPY.scheduleConditionPlaceholder}
          onChange={(event) => onChange({ how: value.how, detail: event.target.value })}
        />
      ) : null}
      {value?.how === "runs" ? (
        <Inline>
          <FieldInput phone={phone} width={NARROW.count} inputMode="numeric" aria-label={RUN_END_COPY.scheduleRuns} value={value.runs ? String(value.runs) : ""} maxLength={NUMBER_MAX} onChange={(event) => onChange({ how: "runs", runs: digits(event.target.value) })} />
          <span style={BODY_TEXT}>{RUN_END_COPY.times}</span>
        </Inline>
      ) : null}
    </>
  );
}
