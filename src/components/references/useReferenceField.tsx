/* CN-04 (H19): a text box that completes references. The box shows words; `value` and `onChange` carry the text to keep, with each
   reference's address in it (`lib/references`). Spread `field` on a textarea inside a `position: relative` box and draw `list` after it.

   The list holds the steps of `buildSlug` first, then builds, then people. No row is chosen until an arrow key is used, so Enter and Tab
   mean what they always do while writing. The build's steps are read once, when a step or a title is first asked for. */

import { useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useId, useMemo, useRef, useState, type ChangeEvent, type KeyboardEvent, type ReactNode } from "react";

import { useBuildReader } from "@/components/build/useBuildReader";
import { pieceAddress } from "@/lib/build/addresses";
import { untitledName } from "@/lib/build/graph";
import type { ReaderStep } from "@/lib/build/readerSteps";
import { askedAt, editReferences, insertReference, phraseFor, placedReferences, type Asked, type Reference } from "@/lib/references/references";
import { findBuilds, findPeople, REFERENCE_ROWS } from "@/lib/references/search";

import { REFERENCE_LIST_COPY, ReferenceList, type ReferenceRow } from "./ReferenceList";

const WAIT = 200;

interface Choice extends ReferenceRow {
  reference: Reference;
  start: number;
}

function* everyStep(steps: readonly ReaderStep[]): Generator<ReaderStep> {
  for (const entry of steps) {
    yield entry;
    yield* everyStep(entry.children);
    yield* everyStep(entry.sentWith);
    yield* everyStep(entry.made);
  }
}

/** The steps an ask names: by number, or by the start of their title. */
export function stepChoices(asked: Asked | null, steps: readonly ReaderStep[], build: { slug: string; title: string }): Choice[] {
  if (!asked || asked.kind === "person") return [];
  const out: Choice[] = [];
  for (const { step, title } of everyStep(steps)) {
    if (!step.number) continue;
    const start = asked.kind === "step" ? (step.number.startsWith(asked.query) ? asked.start : null) : (phraseFor(asked.phrases, title)?.start ?? null);
    const to = pieceAddress(build.slug, { kind: "node", id: step.id });
    if (start === null || !to) continue;
    const name = untitledName(step);
    out.push({ id: step.id, name, detail: build.title, mark: step.number, reference: { words: name, to }, start });
    if (out.length === REFERENCE_ROWS) break;
  }
  return out;
}

function useSettled<T>(value: T): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setSettled(value), WAIT);
    return () => window.clearTimeout(timer);
  }, [value]);
  return settled;
}

export interface ReferenceFieldOptions {
  value: string;
  onChange: (kept: string) => void;
  /** The build whose steps come first. Absent: builds and people only. */
  buildSlug?: string | null;
  /** The box's limit on the text to keep, addresses included. */
  maxLength?: number;
  /** The box is pinned to the bottom of the screen: the list opens over it. */
  above?: boolean;
}

export interface ReferenceField {
  field: {
    value: string;
    maxLength?: number;
    onChange: (event: ChangeEvent<HTMLTextAreaElement>) => void;
    onKeyDown: (event: KeyboardEvent<HTMLTextAreaElement>) => void;
    "aria-autocomplete": "list";
    "aria-haspopup": "listbox";
    "aria-controls"?: string;
    "aria-activedescendant"?: string;
  };
  /** Call when the box loses the focus. */
  close: () => void;
  list: ReactNode;
}

export function useReferenceField({ value, onChange, buildSlug = null, maxLength, above = false }: ReferenceFieldOptions): ReferenceField {
  const id = useId();
  const box = useRef<HTMLTextAreaElement | null>(null);
  const [asked, setAsked] = useState<{ asked: Asked; caret: number } | null>(null);
  const [active, setActive] = useState(-1);
  const shown = useMemo(() => placedReferences(value).shown, [value]);

  const wants = asked?.asked ?? null;
  const reading = useBuildReader(buildSlug, Boolean(buildSlug) && (wants?.kind === "step" || wants?.kind === "title"));
  const key = wants === null || wants.kind === "step" ? "" : wants.kind === "person" ? `@${wants.query}` : wants.phrases.map((one) => one.text).join("\n");
  const settled = useSettled(key);
  const found = useQuery({
    queryKey: ["references", settled],
    queryFn: async () => (settled.startsWith("@") ? { people: await findPeople(settled.slice(1)), builds: [] } : { people: [], builds: await findBuilds(settled.split("\n")) }),
    enabled: settled !== "" && settled === key,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
    retry: false,
  });

  const choices = useMemo<Choice[]>(() => {
    if (!wants) return [];
    const steps = reading.view && reading.build?.slug ? stepChoices(wants, reading.view.steps, { slug: reading.build.slug, title: reading.build.title?.trim() || REFERENCE_LIST_COPY.build }) : [];
    if (settled !== key || !found.data) return steps;
    const builds = wants.kind === "title" ? found.data.builds.flatMap((build) => {
      const phrase = phraseFor(wants.phrases, build.title);
      return phrase ? [{ id: build.id, name: build.title.trim(), detail: REFERENCE_LIST_COPY.build, mark: build.title.trim()[0].toUpperCase(), reference: { words: build.title, to: `/b2/${build.slug}` }, start: phrase.start }] : [];
    }) : [];
    const people = wants.kind === "person" ? found.data.people.map((person) => ({ id: person.id, name: person.display_name || person.username, detail: `@${person.username}`, mark: (person.display_name || person.username)[0].toUpperCase(), picture: person.avatar_url, reference: { words: `@${person.username}`, to: `/profile/${encodeURIComponent(person.username)}` }, start: wants.start })) : [];
    return [...steps, ...builds, ...people];
  }, [wants, reading.view, reading.build, settled, key, found.data]);

  const close = useCallback(() => {
    setAsked(null);
    setActive(-1);
  }, []);
  const open = choices.length > 0;

  // Escape closes the list and nothing else: a dialog listens on the document first, so this listens before it.
  useEffect(() => {
    if (!open) return;
    const escape = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopImmediatePropagation();
      close();
    };
    window.addEventListener("keydown", escape, true);
    return () => window.removeEventListener("keydown", escape, true);
  }, [open, close]);

  const pick = (index: number) => {
    const choice = choices[index];
    if (!choice || !asked) return;
    const next = insertReference(value, choice.start, asked.caret, choice.reference);
    if (maxLength !== undefined && next.kept.length > maxLength) return close();
    onChange(next.kept);
    close();
    window.requestAnimationFrame(() => {
      box.current?.focus();
      box.current?.setSelectionRange(next.caret, next.caret);
    });
  };

  return {
    field: {
      value: shown,
      ...(maxLength === undefined ? null : { maxLength: Math.max(0, maxLength - (value.length - shown.length)) }),
      onChange: (event) => {
        const area = event.currentTarget;
        const caret = area.selectionStart ?? area.value.length;
        const kept = editReferences(value, area.value, caret);
        box.current = area;
        onChange(kept);
        setActive(-1);
        // Text put in from elsewhere (the notepad) is not typing.
        const next = document.activeElement === area && area.selectionEnd === caret ? askedAt(kept, caret) : null;
        setAsked(next ? { asked: next, caret } : null);
      },
      onKeyDown: (event) => {
        if (!open || event.nativeEvent.isComposing) return;
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          event.preventDefault();
          setActive((current) => (event.key === "ArrowDown" ? (current + 1) % choices.length : current <= 0 ? choices.length - 1 : current - 1));
        } else if ((event.key === "Enter" || event.key === "Tab") && active >= 0) {
          event.preventDefault();
          pick(active);
        } else if (event.key === "ArrowLeft" || event.key === "ArrowRight" || event.key === "Home" || event.key === "End") {
          close();
        }
      },
      "aria-autocomplete": "list",
      "aria-haspopup": "listbox",
      ...(open ? { "aria-controls": id } : null),
      ...(open && active >= 0 ? { "aria-activedescendant": `${id}-${active}` } : null),
    },
    close,
    list: open ? <ReferenceList id={id} rows={choices} active={active} above={above} onPick={pick} /> : null,
  };
}
