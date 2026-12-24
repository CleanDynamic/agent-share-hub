/* AG-08 P3: "How did they work together?": six layouts in a two-column grid, "Describe it instead", then what happens as sentences.
   Each sentence is one link (`teamLinks.ts`) with its agents, limits and counts as chips; Edit opens its words and its limit under
   it. Picking a layout writes its sentences; ones the builder had changed can be put back. Nothing here is required. */

import { useId, useState, type CSSProperties, type ReactNode } from "react";
import * as Menu from "@radix-ui/react-dropdown-menu";

import { PhonePickList } from "@/components/phone/PhonePickList";
import { DESCRIBE_IT_COPY, DESCRIBE_TEXT_MAX, describeItOn, foundLines, foundOption, preparedDescription, type DescribeCall } from "@/lib/build/describeIt";
import { describeStepCall } from "@/lib/build/describeCall";
import { LIMIT_UNITS, LIMIT_UNIT_LABEL, limitUnitsFor, type LimitUnit } from "@/lib/build/runLimit";
import {
  DECIDERS,
  LINKS_MAX,
  LINK_KINDS,
  LINK_START,
  LINK_TEXT_MAX,
  LINK_URL_MAX,
  LINK_WORDS,
  LINK_WORDS_MAX,
  TEAM_LAYOUTS,
  TEAM_WORK_COPY,
  bitsText,
  decidesSentence,
  layoutLabel,
  layoutLinks,
  layoutStill,
  leadSentence,
  linesOfDescription,
  linkUrl,
  linksFromLines,
  newLink,
  outputSentence,
  sendsWorkBack,
  sentenceOf,
  withPart,
  type Bit,
  type ChipSlot,
  type Decides,
  type LinkCount,
  type LinkKind,
  type LinkPart,
  type NamedAgent,
  type TeamLayout,
  type TeamLink,
  type TeamWork,
} from "@/lib/build/teamLinks";
import type { AgentPattern } from "@/lib/build/tileExtras";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { hoverFill } from "@/lib/theme/refinedControl";
import { space } from "@/lib/theme/space";
import { t } from "@/lib/theme/tokens";

import { Alert, Block, BlockHead, FieldArea, FieldInput, Hint, Inline, NARROW, OptionGrid, RecipeButton, Row, TextLink } from "./modalRecipes";
import { MenuContent } from "./ComposeMenu";
import { PickMenu } from "./PickMenu";
import { menuItem, menuSurface } from "./refinedStyles";
import { FLOATING_Z } from "./ToolPicker";
import { ADD_START, CHIP, SENTENCE, SENTENCE_EDIT, SENTENCE_ROW } from "./teamRecipes";

export const TOGETHER_COPY = {
  describe: "Describe it instead",
  box: "What happened between them",
  boxHint: "One thing on each line, such as: the drafter sends the letter to the reviewer.",
  sent: "What you type is sent to a language model to write the sentences. Leave out keys and passwords.",
  write: "Write the sentences",
  writing: "Writing the sentences",
  close: "Close",
  add: "+ Add a sentence",
  edit: "Edit",
  editOne: (sentence: string) => `Edit: ${sentence}`,
  done: "Done",
  remove: "Remove this sentence",
  takeOut: "Take out",
  another: "Someone else",
  anotherName: "Who, or what",
  notSaid: "Not recorded",
  replaced: "The layout wrote new sentences.",
  putBack: "Put yours back",
  words: { what: "What", until: "Until", how: "How", store: "Which shared store", text: "What happened", source: "Link to where it is explained" },
  badLink: "Use a full link that starts with https://",
  limit: "Limit",
  most: "Limit at once",
  ran: "Ran at once",
  number: (label: string) => `${label}: number`,
  unit: "What it counts",
  leads: "Someone leads the team",
  decides: "Someone chooses what happens next",
} as const;

export interface TeamTogetherProps {
  work: TeamWork;
  layout: AgentPattern | null;
  onChange: (work: TeamWork, layout: AgentPattern | null) => void;
  agents: readonly NamedAgent[];
  phone: boolean;
  /** A dev page's or a test's stand-in for `describe-step`. */
  call?: DescribeCall;
}

/** The menu's own values: an agent by id, and the rest behind a mark no id has. */
const PERSON = ":person";
const CODE = ":code";
const OTHER = ":other";
const NONE = ":none";
const ADD_LEAD = "lead";
const ADD_DECIDES = "decides";

export interface Pick {
  value: string;
  label: string;
}

/** A chip in a sentence: pressed, it opens its choices, or with none it opens the sentence's editor. */
export function Chip({ label, says = label, name, missing, picks, value, onPick, onPress, phone }: { label: string; /** The whole of what a short label stands for, read out: "Session 5" for "5". */ says?: string; name: string; missing?: boolean; picks?: readonly Pick[]; value?: string; onPick?: (value: string) => void; onPress?: () => void; phone: boolean }) {
  const [open, setOpen] = useState(false);
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  const style: CSSProperties = { ...CHIP(phone), ...(missing ? { color: t.text2, fontWeight: 400 } : null), ...(state.hovered || open ? { background: hoverFill() } : null), ...ring(state.focusVisible) };
  if (!picks || !onPick) {
    return (
      <button type="button" data-testid="sentence-chip" data-missing={missing || undefined} aria-label={`${name}: ${says}`} onClick={onPress} {...handlers} style={style}>
        {label}
      </button>
    );
  }
  if (phone) {
    return (
      <>
        <button type="button" data-testid="sentence-chip" data-missing={missing || undefined} aria-label={`${name}: ${says}`} aria-haspopup="dialog" onClick={() => setOpen(true)} {...handlers} style={style}>
          {label}
        </button>
        <PhonePickList open={open} onClose={() => setOpen(false)} title={name} value={value ?? null} groups={[{ items: picks }]} onPick={(next) => onPick(next)} />
      </>
    );
  }
  return (
    <Menu.Root open={open} onOpenChange={setOpen}>
      <Menu.Trigger asChild>
        <button type="button" data-testid="sentence-chip" data-missing={missing || undefined} aria-label={`${name}: ${says}`} {...handlers} style={style}>
          {label}
        </button>
      </Menu.Trigger>
      <Menu.Portal>
        <MenuContent align="start" sideOffset={4} style={{ ...menuSurface(), zIndex: FLOATING_Z, maxHeight: "min(360px, var(--radix-dropdown-menu-content-available-height))", overflowY: "auto" }}>
          {picks.map((pick) => (
            <Menu.Item key={pick.value} onSelect={() => onPick(pick.value)} style={menuItem(true, phone)}>
              {pick.label}
            </Menu.Item>
          ))}
        </MenuContent>
      </Menu.Portal>
    </Menu.Root>
  );
}

const SLOT_NAME = (slot: ChipSlot): string => (slot === "limit" ? TOGETHER_COPY.limit : slot === "most" ? TOGETHER_COPY.most : slot === "ran" ? TOGETHER_COPY.ran : TEAM_WORK_COPY.chooseWho);

/** A number, "Chosen during the run" or "Not recorded". Any whole number from 1. */
export function CountField({ label, value, onChange, phone, unit, units, onUnit, chosen = true }: { label: string; /** LP-04: false where "Chosen during the run" is no answer. LP-06: or the words for it. */ chosen?: boolean | string; value: LinkCount | null; onChange: (value: LinkCount | null) => void; phone: boolean; unit?: LimitUnit; /** The kinds to offer; every one when not given. */ units?: readonly LimitUnit[]; onUnit?: (unit: LimitUnit) => void }) {
  const uid = useId();
  const [typed, setTyped] = useState(typeof value === "number" ? String(value) : "");
  return (
    <Row id={`${uid}-n`} label={label} phone={phone} noRule group>
      <Inline>
        <FieldInput
          phone={phone}
          id={`${uid}-n`}
          width={NARROW.count}
          inputMode="numeric"
          aria-label={TOGETHER_COPY.number(label)}
          value={value === "run" ? "" : typed}
          maxLength={9}
          onChange={(event) => {
            const digits = event.target.value.replace(/[^0-9]/g, "").replace(/^0+/, "");
            setTyped(digits);
            onChange(digits ? Number(digits) : null);
          }}
        />
        {unit && onUnit ? <PickMenu<LimitUnit> label={TOGETHER_COPY.unit} options={(units ?? LIMIT_UNITS).map((of) => ({ value: of, label: LIMIT_UNIT_LABEL[of] }))} value={unit} phone={phone} onChange={onUnit} /> : null}
        <OptionGrid<"run" | "none">
          label={label}
          phone={phone}
          // LP-06: words of their own are longer than half the column holds.
          columns={typeof chosen === "string" ? 1 : 2}
          items={[
            ...(chosen ? [{ value: "run" as const, label: typeof chosen === "string" ? chosen : TEAM_WORK_COPY.chosenInRun }] : []),
            { value: "none", label: TEAM_WORK_COPY.notRecorded },
          ]}
          chosen={value === "run" ? ["run"] : value === null ? ["none"] : []}
          onPick={(next) => {
            setTyped("");
            onChange(next === "run" ? "run" : null);
          }}
        />
      </Inline>
    </Row>
  );
}

function LinkEditor({ link, reviews, onChange, onRemove, onDone, phone }: { link: TeamLink; reviews: boolean; onChange: (link: TeamLink) => void; onRemove: () => void; onDone: () => void; phone: boolean }) {
  const uid = useId();
  const limit = link.limit ?? null;
  const [unit, setUnit] = useState<LimitUnit>(limit && limit !== "run" ? limit.of : link.kind === "repeats" && reviews ? "cycles" : "times");
  const [source, setSource] = useState(link.source ?? "");
  const put = (patch: Partial<TeamLink>) => onChange(Object.fromEntries(Object.entries({ ...link, ...patch }).filter(([, value]) => value !== undefined)) as unknown as TeamLink);
  const limited = (n: LinkCount | null, of: LimitUnit) => put({ limit: n === null ? undefined : n === "run" ? "run" : { n, of } });
  return (
    <div data-testid="sentence-editor" style={SENTENCE_EDIT}>
      {LINK_WORDS[link.kind].map((word) => (
        <Row key={word} id={`${uid}-${word}`} label={TOGETHER_COPY.words[word]} phone={phone} noRule>
          {word === "source" ? (
            <>
              <FieldInput
                phone={phone}
                id={`${uid}-source`}
                value={source}
                maxLength={LINK_URL_MAX}
                inputMode="url"
                onChange={(event) => {
                  setSource(event.target.value);
                  put({ source: linkUrl(event.target.value) ?? undefined });
                }}
              />
              {source.trim() && !linkUrl(source) ? <Alert>{TOGETHER_COPY.badLink}</Alert> : null}
            </>
          ) : (
            <FieldInput phone={phone} id={`${uid}-${word}`} value={link[word] ?? ""} maxLength={word === "text" ? LINK_TEXT_MAX : LINK_WORDS_MAX} onChange={(event) => put({ [word]: event.target.value || undefined })} />
          )}
        </Row>
      ))}
      {link.kind === "parallel" ? (
        <>
          <CountField label={TOGETHER_COPY.most} value={link.most ?? null} phone={phone} onChange={(most) => put({ most: most ?? undefined })} />
          <CountField label={TOGETHER_COPY.ran} value={link.ran ?? null} phone={phone} onChange={(ran) => put({ ran: ran ?? undefined })} />
        </>
      ) : (
        <CountField
          label={TOGETHER_COPY.limit}
          value={limit === null ? null : limit === "run" ? "run" : limit.n}
          phone={phone}
          unit={unit}
          units={limitUnitsFor(reviews, unit)}
          onUnit={(of) => {
            setUnit(of);
            if (limit && limit !== "run") limited(limit.n, of);
          }}
          onChange={(n) => limited(n, unit)}
        />
      )}
      <Inline>
        <TextLink phone={phone} onClick={onDone}>{TOGETHER_COPY.done}</TextLink>
        <TextLink phone={phone} onClick={onRemove}>{TOGETHER_COPY.remove}</TextLink>
      </Inline>
    </div>
  );
}

/** "Someone else": a name typed for a part that is no agent, person or code. */
function OtherName({ phone, onSave, onCancel }: { phone: boolean; onSave: (name: string) => void; onCancel: () => void }) {
  const [name, setName] = useState("");
  return (
    <div style={SENTENCE_EDIT}>
      <Inline>
        <FieldInput phone={phone} autoFocus aria-label={TOGETHER_COPY.anotherName} placeholder={TOGETHER_COPY.anotherName} value={name} maxLength={LINK_WORDS_MAX} onChange={(event) => setName(event.target.value)} />
        <RecipeButton small phone={phone} onClick={() => (name.trim() ? onSave(name.trim()) : onCancel())}>{TOGETHER_COPY.done}</RecipeButton>
      </Inline>
    </div>
  );
}

function DescribeTogether({ agents, phone, call, onFound, onClose }: { agents: readonly NamedAgent[]; phone: boolean; call?: DescribeCall; onFound: (links: TeamLink[], layout: TeamLayout | null) => void; onClose: () => void }) {
  const [text, setText] = useState("");
  const [waiting, setWaiting] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const uid = useId();
  const sends = Boolean(call) || describeItOn();
  const write = async () => {
    const { text: kept } = preparedDescription(text);
    if (!kept || waiting) return;
    setProblem(null);
    const own = linksFromLines(linesOfDescription(kept), agents);
    if (!sends) return onFound(own, null);
    setWaiting(true);
    // The agents' names go with it, so each line can name them.
    const outcome = await (call ?? describeStepCall)("team", preparedDescription(`Agents: ${agents.map((agent) => agent.name).join(", ")}.\n${kept}`).text);
    setWaiting(false);
    if (!outcome.ok || !outcome.found) return setProblem(outcome.line ?? DESCRIBE_IT_COPY.failed);
    const layout = foundOption(outcome.found, "pattern", TEAM_LAYOUTS);
    const links = linksFromLines(foundLines(outcome.found, "happens"), agents);
    if (links.length > 0) return onFound(links, layout);
    if (layout) return onFound(layoutLinks(layout, agents.map((agent) => agent.id)), layout);
    // Nothing found: the builder's own lines, as they wrote them.
    onFound(own, null);
  };
  return (
    <div role="group" aria-label={TOGETHER_COPY.box} data-testid="describe-together" style={{ display: "flex", flexDirection: "column", gap: space[3], minWidth: 0 }}>
      <BlockHead label={TOGETHER_COPY.box} htmlFor={`${uid}-text`} />
      <FieldArea phone={phone} id={`${uid}-text`} rows={4} value={text} maxLength={DESCRIBE_TEXT_MAX} onChange={(event) => setText(event.target.value)} />
      <Hint>{sends ? `${TOGETHER_COPY.boxHint} ${TOGETHER_COPY.sent}` : TOGETHER_COPY.boxHint}</Hint>
      {problem ? <Alert>{problem}</Alert> : null}
      <Inline>
        <RecipeButton small phone={phone} disabled={waiting || !text.trim()} aria-busy={waiting || undefined} onClick={() => void write()}>
          {waiting ? TOGETHER_COPY.writing : TOGETHER_COPY.write}
        </RecipeButton>
        <TextLink phone={phone} onClick={onClose}>{TOGETHER_COPY.close}</TextLink>
      </Inline>
    </div>
  );
}

export function TeamTogether({ work, layout, onChange, agents, phone, call }: TeamTogetherProps) {
  const [describing, setDescribing] = useState(false);
  /** The sentence whose words are open, and the chip waiting for a typed name. */
  const [editing, setEditing] = useState<number | null>(null);
  const [naming, setNaming] = useState<{ at: number; slot: ChipSlot } | null>(null);
  /** What a layout wrote over, while it can be put back. */
  const [before, setBefore] = useState<{ work: TeamWork; layout: AgentPattern | null } | null>(null);
  /** Asked for with "+ Add a sentence", before anyone is chosen; shown from the start for a conversation, where who speaks next matters. */
  const [asked, setAsked] = useState<{ lead?: true; decides?: true }>({});

  const ids = agents.map((agent) => agent.id);
  const nameOf = (id: string) => agents.find((agent) => agent.id === id)?.name ?? null;
  const as = { nameOf };
  const setLinks = (links: TeamLink[]) => onChange({ ...work, links }, layoutStill(layout, links));
  const setLink = (at: number, link: TeamLink) => setLinks(work.links.map((entry, i) => (i === at ? link : entry)));

  const write = (links: TeamLink[], next: AgentPattern | null) => {
    const own = layout ? layoutLinks(layout, ids) : [];
    setBefore(work.links.length > 0 && JSON.stringify(work.links) !== JSON.stringify(own) ? { work, layout } : null);
    setEditing(null);
    setNaming(null);
    onChange({ ...work, links }, next);
  };

  const who: Pick[] = agents.map((agent) => ({ value: agent.id, label: agent.name }));
  const partPicks: Pick[] = [...who, { value: PERSON, label: TEAM_WORK_COPY.person }, { value: CODE, label: TEAM_WORK_COPY.code }, { value: OTHER, label: TOGETHER_COPY.another }];
  const partOf = (value: string): LinkPart => (value === PERSON ? { by: "person" } : value === CODE ? { by: "code" } : { agent: value });

  const pickPart = (at: number, slot: ChipSlot, value: string) => {
    if (value === OTHER) return setNaming({ at, slot });
    setNaming(null);
    setLink(at, withPart(work.links[at], slot, value === NONE ? null : partOf(value)));
  };

  const chipsOf = (bits: readonly Bit[], chipFor: (bit: Extract<Bit, { chip: ChipSlot }>) => ReactNode): ReactNode => bits.map((bit, i) => ("text" in bit ? <span key={i}>{bit.text}</span> : <span key={i}>{chipFor(bit)}</span>));

  const decides: Decides | null = work.decides;
  const extra: { key: string; bits: Bit[]; picks: Pick[]; name: string; onPick: (value: string) => void }[] = [
    ...(decides || asked.decides || layout === "group"
      ? [
          {
            key: "decides",
            bits: decidesSentence(decides, as),
            name: TOGETHER_COPY.decides,
            picks: [...who, ...DECIDERS.map((by) => ({ value: `:${by}`, label: TEAM_WORK_COPY.decider[by] })), { value: NONE, label: TOGETHER_COPY.notSaid }],
            onPick: (value: string) => onChange({ ...work, decides: value === NONE ? null : value.startsWith(":") ? { by: value.slice(1) as (typeof DECIDERS)[number] } : { agent: value } }, layout),
          },
        ]
      : []),
    ...(work.lead || asked.lead
      ? [{ key: "lead", bits: leadSentence(work.lead, as), name: TOGETHER_COPY.leads, picks: [...who, { value: NONE, label: TOGETHER_COPY.notSaid }], onPick: (value: string) => onChange({ ...work, lead: value === NONE ? null : value }, layout) }]
      : []),
    ...(work.output && outputSentence(work.output, as)
      ? [{ key: "output", bits: outputSentence(work.output, as) as Bit[], name: TEAM_WORK_COPY.output, picks: who, onPick: (value: string) => onChange({ ...work, output: { ...work.output!, agent: value } }, layout) }]
      : []),
  ];

  const add = (value: string) => {
    if (value === ADD_LEAD) return setAsked((now) => ({ ...now, lead: true }));
    if (value === ADD_DECIDES) return setAsked((now) => ({ ...now, decides: true }));
    const link = value === "custom" ? ({ kind: "custom", text: "" } as TeamLink) : newLink(value as LinkKind);
    setLinks([...work.links, link]);
    setEditing(value === "custom" ? work.links.length : null);
  };
  const addPicks: Pick[] = [
    ...(work.links.length < LINKS_MAX ? LINK_KINDS.map((kind) => ({ value: kind, label: LINK_START[kind] })) : []),
    ...(work.lead || asked.lead ? [] : [{ value: ADD_LEAD, label: TOGETHER_COPY.leads }]),
    ...(decides || asked.decides || layout === "group" ? [] : [{ value: ADD_DECIDES, label: TOGETHER_COPY.decides }]),
  ];

  return (
    <div data-testid="team-together">
      <Block label={TEAM_WORK_COPY.question} noRule testId="team-layouts">
        <OptionGrid<TeamLayout> label={TEAM_WORK_COPY.question} wraps columns={2} phone={phone} items={TEAM_LAYOUTS.map((value) => ({ value, label: layoutLabel(value) }))} chosen={TEAM_LAYOUTS.filter((value) => value === layout)} onPick={(next) => write(layoutLinks(next, ids), next)} />
        {before ? (
          <Inline>
            <span role="status"><Hint>{TOGETHER_COPY.replaced}</Hint></span>
            <TextLink
              phone={phone}
              onClick={() => {
                onChange(before.work, before.layout);
                setBefore(null);
              }}
            >
              {TOGETHER_COPY.putBack}
            </TextLink>
          </Inline>
        ) : null}
        {describing ? null : (
          <span>
            <TextLink phone={phone} onClick={() => setDescribing(true)}>{TOGETHER_COPY.describe}</TextLink>
          </span>
        )}
      {describing ? (
        <DescribeTogether
          agents={agents}
          phone={phone}
          call={call}
          onClose={() => setDescribing(false)}
          onFound={(links, next) => {
            write(links, layoutStill(next, links));
            setDescribing(false);
          }}
        />
      ) : null}
      <div role="group" aria-label={TEAM_WORK_COPY.what} data-testid="team-happens" style={{ display: "flex", flexDirection: "column", gap: space[2], minWidth: 0 }}>
        <BlockHead label={TEAM_WORK_COPY.what} />
        <div role="list" aria-label={TEAM_WORK_COPY.what}>
          {work.links.map((link, at) => {
            const bits = sentenceOf(link, as) ?? [];
            const said = bitsText(bits);
            const open = editing === at;
            return (
              <div key={at} role="listitem" data-testid="sentence" style={SENTENCE_ROW}>
                <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
                  <p style={SENTENCE}>
                    {chipsOf(bits, (bit) => {
                      const counts = bit.chip === "limit" || bit.chip === "most" || bit.chip === "ran";
                      const several = bit.chip.startsWith("who:");
                      return (
                        <Chip
                          label={bit.label}
                          name={SLOT_NAME(bit.chip)}
                          missing={bit.missing}
                          phone={phone}
                          {...(counts ? { onPress: () => setEditing(open ? null : at) } : { picks: several ? [...partPicks, { value: NONE, label: TOGETHER_COPY.takeOut }] : bit.chip === "by" && !bit.missing ? [...partPicks, { value: NONE, label: TOGETHER_COPY.notSaid }] : partPicks, onPick: (value: string) => pickPart(at, bit.chip, value) })}
                        />
                      );
                    })}
                  </p>
                  <TextLink phone={phone} aria-label={TOGETHER_COPY.editOne(said)} onClick={() => setEditing(open ? null : at)}>
                    {TOGETHER_COPY.edit}
                  </TextLink>
                </div>
                {naming?.at === at ? (
                  <OtherName
                    phone={phone}
                    onCancel={() => setNaming(null)}
                    onSave={(name) => {
                      setLink(at, withPart(link, naming.slot, { custom: name }));
                      setNaming(null);
                    }}
                  />
                ) : null}
                {open ? (
                  <LinkEditor
                    reviews={sendsWorkBack(work.links)}
                    link={link}
                    phone={phone}
                    onChange={(next) => setLink(at, next)}
                    onDone={() => setEditing(null)}
                    onRemove={() => {
                      setEditing(null);
                      setLinks(work.links.filter((_, i) => i !== at));
                    }}
                  />
                ) : null}
              </div>
            );
          })}
          {extra.map((row, at) => (
            <div key={row.key} role="listitem" data-testid="sentence" style={SENTENCE_ROW}>
              <p style={SENTENCE}>
                {chipsOf(row.bits, (bit) => (
                  <Chip label={bit.label} name={row.name} missing={bit.missing} phone={phone} picks={row.picks} onPick={row.onPick} />
                ))}
              </p>
            </div>
          ))}
        </div>
        <AddSentence phone={phone} picks={addPicks} onPick={add} />
      </div>
      </Block>
    </div>
  );
}

export function AddSentence({ phone, picks, onPick }: { phone: boolean; picks: readonly Pick[]; onPick: (value: string) => void }) {
  const [open, setOpen] = useState(false);
  if (picks.length === 0) return null;
  if (phone) {
    return (
      <>
        <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)} style={ADD_START(phone)}>{TOGETHER_COPY.add}</button>
        <PhonePickList open={open} onClose={() => setOpen(false)} title={TOGETHER_COPY.add.slice(2)} value={null} groups={[{ items: picks }]} onPick={(next) => onPick(next)} />
      </>
    );
  }
  return (
    <Menu.Root open={open} onOpenChange={setOpen}>
      <Menu.Trigger asChild>
        <button type="button" style={ADD_START(phone)}>{TOGETHER_COPY.add}</button>
      </Menu.Trigger>
      <Menu.Portal>
        <MenuContent align="start" sideOffset={4} style={{ ...menuSurface(), zIndex: FLOATING_Z, maxHeight: "min(360px, var(--radix-dropdown-menu-content-available-height))", overflowY: "auto" }}>
          {picks.map((pick) => (
            <Menu.Item key={pick.value} onSelect={() => onPick(pick.value)} style={menuItem(true, phone)}>
              {pick.label}
            </Menu.Item>
          ))}
        </MenuContent>
      </Menu.Portal>
    </Menu.Root>
  );
}
