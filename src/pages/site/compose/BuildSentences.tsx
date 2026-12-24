/* LP-04 Part 2: the build's links as sentences (`linkSentences.ts`), in the group's window. A reader reads them, each chip going to its
   piece. The builder edits them with AG-08's own sentence editor: a chip opens its choices, Edit opens the words, and "+ Add a sentence"
   starts another. A new sentence is stored once it says enough to keep, and the words of one as each field is left. */

import { useState, type ReactNode } from "react";

import { useIsPhone } from "@/components/shell/useMinWidth";
import { sessionsOfLink, type BuildLink, type BuildLinkPart, type LinkRule } from "@/lib/build/buildLinks";
import { LINK_LINE_MAX } from "@/lib/build/buildLinkWrites";
import { stepTitle, groupKey, type SessionGroup, type Step } from "@/lib/build/graph";
import { stepWord, type LinkPieces } from "@/lib/build/linkPieces";
import { BUILD_LINK_STARTS, linkBits, newBuildLink, partAt, saysEnough, startLabel, withLinkPart, type BuildLinkStart } from "@/lib/build/linkSentences";
import type { LimitUnit } from "@/lib/build/runLimit";
import { bitsText, type Bit, type ChipSlot, TEAM_WORK_COPY } from "@/lib/build/teamLinks";

import { FieldInput, Inline, Row, TextLink } from "./modalRecipes";
import { AddSentence, Chip, CountField, TOGETHER_COPY, type Pick } from "./TeamTogether";
import { SENTENCE, SENTENCE_EDIT, SENTENCE_ROW } from "./teamRecipes";

export const SENTENCES_COPY = {
  what: "What repeats?",
  rule: { when: "When", then: "Then", continue: "Continue", stop: "Stop" } satisfies Record<keyof LinkRule, string>,
  part: "Which one",
  where: "Where it came together",
} as const;

const NONE = ":none";
const PERSON = ":person";
const CODE = ":code";

const valueOf = (part: BuildLinkPart): string => ("node" in part ? `${part.type}:${part.node}` : "key" in part ? `session:${part.key}` : `:${part.type}`);

/** What the build has to choose from: its sessions, its steps, and the setups it holds (`pieces.setups`). */
export interface SentencePieces {
  pieces: LinkPieces;
  sessions: readonly SessionGroup[];
  steps: readonly Step[];
}

/** What the sentences call each part, as the build stands. */
const namesIn = ({ nameOf, session }: LinkPieces) => ({ nameOf, numberOf: (key: string) => session(key)?.number });

/** The choices of one chip: only the kinds of part the sentence takes there. */
function picksFor(link: BuildLink, slot: ChipSlot, { sessions, steps, pieces }: SentencePieces): { picks: Pick[]; partOf: (value: string) => BuildLinkPart | null } {
  const step = (one: Step): [Pick, BuildLinkPart] => [{ value: `step:${one.id}`, label: `${stepWord(one.number)} · ${stepTitle(one)}` }, { type: "step", node: one.id }];
  const session = (one: SessionGroup): [Pick, BuildLinkPart] => [{ value: `session:${groupKey(one)}`, label: [`Session ${one.number}`, one.title ?? one.tool].filter(Boolean).join(" · ") }, { type: "session", key: groupKey(one) }];
  const agent = (one: Step): [Pick, BuildLinkPart] => [{ value: `agent:${one.id}`, label: `${stepTitle(one)} v${one.version ?? 1}` }, { type: "agent", node: one.id, version: String(one.version ?? 1) }];
  const list: [Pick, BuildLinkPart][] =
    slot === "by" ? steps.map(step)
    : link.kind === "parallel" ? sessions.map(session)
    : link.kind === "repeats" ? steps.map(step)
    : link.kind === "each" ? (slot === "from" ? steps.map(step) : pieces.setups.map(agent))
    : [...sessions.map(session), ...steps.map(step), ...pieces.setups.map(agent), [{ value: PERSON, label: TEAM_WORK_COPY.person }, { type: "person" }], [{ value: CODE, label: TEAM_WORK_COPY.code }, { type: "code" }]];
  return { picks: list.map(([pick]) => pick), partOf: (value) => list.find(([pick]) => pick.value === value)?.[1] ?? null };
}

/** One sentence to read: its chips go to their pieces. `where` false: the page says beside it where the work came together. */
export function ReadSentence({ link, pieces, onOpen, where }: { link: BuildLink; pieces: LinkPieces; onOpen?: (part: BuildLinkPart) => void; where?: boolean }) {
  const phone = useIsPhone();
  const bits = linkBits(link, { ...namesIn(pieces), where });
  if (bits.length === 0) return null;
  const chip = (bit: Extract<Bit, { chip: ChipSlot }>): ReactNode => {
    const part = partAt(link, bit.chip);
    const goes = part && !bit.missing && "node" in part ? part : part && !bit.missing && "key" in part ? part : null;
    return goes && onOpen ? <Chip label={bit.label} says={bit.name} name={SENTENCES_COPY.part} phone={phone} onPress={() => onOpen(goes)} /> : bit.label;
  };
  return (
    <p data-testid="build-sentence" style={SENTENCE}>
      {bits.map((bit, at) => <span key={at}>{"text" in bit ? bit.text : chip(bit)}</span>)}
    </p>
  );
}

/** A sentence's own words: a loop's four lines, what repeats, until when, and at most how often; or the builder's sentence. */
function Words({ link, phone, onChange, onRemove, onDone }: { link: BuildLink; phone: boolean; onChange: (link: BuildLink) => void; onRemove: () => void; onDone: () => void }) {
  const custom = link.parts.flatMap((part) => (part.type === "custom" ? [part.text] : [])).join(" ");
  const [typed, setTyped] = useState<Record<string, string>>({ what: link.what ?? "", until: link.until ?? "", text: custom, ...link.rule });
  const [unit, setUnit] = useState<LimitUnit>(link.limit?.of ?? "times");
  const keep = (key: string) => {
    const value = (typed[key] ?? "").trim();
    if (key === "text") {
      if (value !== custom) onChange({ ...link, parts: [...link.parts.filter((part) => part.type !== "custom"), ...(value ? [{ type: "custom", text: value } as const] : [])] });
    } else if (key === "what" || key === "until") {
      if (value !== (link[key] ?? "")) onChange({ ...link, [key]: value || undefined });
    } else if (value !== (link.rule?.[key as keyof LinkRule] ?? "")) onChange({ ...link, rule: { ...link.rule, [key]: value || undefined } });
  };
  const field = (key: string, label: string) => (
    <Row key={key} id={`${link.id}-${key}`} label={label} phone={phone} noRule>
      <FieldInput phone={phone} id={`${link.id}-${key}`} value={typed[key] ?? ""} maxLength={LINK_LINE_MAX} onChange={(event) => setTyped((now) => ({ ...now, [key]: event.target.value }))} onBlur={() => keep(key)} />
    </Row>
  );
  return (
    <div data-testid="sentence-editor" style={SENTENCE_EDIT}>
      {link.kind === "custom" ? field("text", TOGETHER_COPY.words.text) : null}
      {link.kind === "repeats" ? (
        <>
          {field("what", SENTENCES_COPY.what)}
          {(Object.keys(SENTENCES_COPY.rule) as (keyof LinkRule)[]).map((key) => field(key, SENTENCES_COPY.rule[key]))}
          {field("until", TOGETHER_COPY.words.until)}
          <CountField
            chosen={false}
            label={TOGETHER_COPY.limit}
            value={link.limit?.n ?? null}
            phone={phone}
            unit={unit}
            onUnit={(of) => (setUnit(of), link.limit && onChange({ ...link, limit: { n: link.limit.n, of } }))}
            onChange={(n) => onChange({ ...link, limit: typeof n === "number" ? { n, of: unit } : undefined })}
          />
        </>
      ) : null}
      <Inline>
        <TextLink phone={phone} onClick={onDone}>{TOGETHER_COPY.done}</TextLink>
        <TextLink phone={phone} onClick={onRemove}>{TOGETHER_COPY.remove}</TextLink>
      </Inline>
    </div>
  );
}

export interface BuildSentencesProps {
  /** The sentences to show, in order. */
  links: readonly BuildLink[];
  from: SentencePieces;
  /** What a new sentence is about, before anything is chosen. */
  about: readonly BuildLinkPart[];
  phone: boolean;
  onChange: (link: BuildLink) => void;
  onRemove: (id: string) => void;
}

export function BuildSentences({ links, from, about, phone, onChange, onRemove }: BuildSentencesProps) {
  /** Sentences that do not say enough to store yet, and the one whose words are open. */
  const [drafts, setDrafts] = useState<readonly BuildLink[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const shown = [...links, ...drafts.filter((draft) => !links.some((link) => link.id === draft.id))];
  const change = (link: BuildLink) => {
    if (saysEnough(link)) {
      setDrafts((now) => now.filter((draft) => draft.id !== link.id));
      onChange(link);
    } else setDrafts((now) => (now.some((draft) => draft.id === link.id) ? now.map((draft) => (draft.id === link.id ? link : draft)) : now));
  };
  const remove = (link: BuildLink) => {
    setEditing(null);
    setDrafts((now) => now.filter((draft) => draft.id !== link.id));
    if (links.some((one) => one.id === link.id)) onRemove(link.id);
  };
  const add = (kind: BuildLinkStart) => {
    const link = newBuildLink(crypto.randomUUID(), kind, about);
    // The same sessions beside each other again would say nothing new.
    const said = links.some((one) => one.kind === kind && sessionsOfLink(one).join() === sessionsOfLink(link).join());
    const start = said ? { ...link, parts: [] } : link;
    if (saysEnough(start)) onChange(start);
    else setDrafts((now) => [...now, start]);
    setEditing(kind === "custom" || kind === "repeats" ? link.id : null);
  };
  return (
    <div data-testid="build-sentences">
      <div role="list" aria-label={TEAM_WORK_COPY.what}>
        {shown.map((link) => {
          const bits = linkBits(link, { ...namesIn(from.pieces), builder: true });
          const open = editing === link.id;
          return (
            <div key={link.id} role="listitem" data-testid="sentence" style={SENTENCE_ROW}>
              <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
                <p style={SENTENCE}>
                  {bits.map((bit, at) => {
                    if ("text" in bit) return <span key={at}>{bit.text}</span>;
                    if (bit.chip === "limit") return <Chip key={at} label={bit.label} name={TOGETHER_COPY.limit} phone={phone} onPress={() => setEditing(open ? null : link.id)} />;
                    const { picks, partOf } = picksFor(link, bit.chip, from);
                    const now = partAt(link, bit.chip);
                    const without = now ? withLinkPart(link, bit.chip, null) : null;
                    const last = without && saysEnough(without) ? [{ value: NONE, label: bit.chip === "by" ? TOGETHER_COPY.notSaid : TOGETHER_COPY.takeOut }] : [];
                    return (
                      <Chip
                        key={bit.chip}
                        label={bit.label}
                        says={bit.name}
                        name={bit.chip === "by" ? SENTENCES_COPY.where : SENTENCES_COPY.part}
                        missing={bit.missing}
                        phone={phone}
                        value={now ? valueOf(now) : undefined}
                        picks={[...picks, ...last]}
                        onPick={(value) => change(withLinkPart(link, bit.chip, value === NONE ? null : partOf(value)))}
                      />
                    );
                  })}
                </p>
                <span style={{ flexShrink: 0, whiteSpace: "nowrap" }}>
                  {link.kind === "custom" || link.kind === "repeats" ? (
                    <TextLink phone={phone} aria-label={TOGETHER_COPY.editOne(bitsText(bits))} onClick={() => setEditing(open ? null : link.id)}>{TOGETHER_COPY.edit}</TextLink>
                  ) : (
                    <TextLink phone={phone} aria-label={`${TOGETHER_COPY.remove}: ${bitsText(bits)}`} onClick={() => remove(link)}>{TOGETHER_COPY.takeOut}</TextLink>
                  )}
                </span>
              </div>
              {open ? <Words link={link} phone={phone} onChange={change} onRemove={() => remove(link)} onDone={() => setEditing(null)} /> : null}
            </div>
          );
        })}
      </div>
      <AddSentence phone={phone} picks={BUILD_LINK_STARTS.map((kind) => ({ value: kind, label: startLabel(kind) }))} onPick={(kind) => add(kind as BuildLinkStart)} />
    </div>
  );
}
