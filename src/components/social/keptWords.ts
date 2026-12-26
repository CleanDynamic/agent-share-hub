/* RP-08: what is typed in a conversation, kept while the reader looks at another in the same place: a session's comments and one of its
   steps' take turns in one panel, and what was begun in either is there on the way back. The place gives the store (`KeptWordsContext`), which
   lasts as long as the place does; without one, a box's words are its own and go when it does.

   The box, a reply and an edit each have their own key. A key is there from when it is begun until it is posted or cancelled. */

import { createContext, useCallback, useContext, useMemo, useState } from "react";

export type KeptWords = Map<string, unknown>;

export const KeptWordsContext = createContext<{ store: KeptWords; of: string } | null>(null);

export interface Kept<T> {
  /** What was kept under this name, if anything was. */
  read: () => T | undefined;
  /** Undefined lets it go. */
  keep: (value: T | undefined) => void;
}

/** One name's keep, in the conversation it is asked in. */
export function useKept<T>(name: string): Kept<T> {
  const place = useContext(KeptWordsContext);
  const store = place?.store;
  const key = place ? `${place.of} ${name}` : name;
  return useMemo(
    () => ({
      read: () => store?.get(key) as T | undefined,
      keep: (value) => {
        if (value === undefined) store?.delete(key);
        else store?.set(key, value);
      },
    }),
    [store, key],
  );
}

/** State that is kept. */
export function useKeptState<T>(name: string, initial: T): [T, (value: T) => void, () => void] {
  const kept = useKept<T>(name);
  const [value, setValue] = useState<T>(() => kept.read() ?? initial);
  const set = useCallback(
    (next: T) => {
      kept.keep(next);
      setValue(next);
    },
    [kept],
  );
  const drop = useCallback(() => kept.keep(undefined), [kept]);
  return [value, set, drop];
}
