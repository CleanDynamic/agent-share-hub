// RP-10 Part 5: reads that several places on one screen make at the same moment, made as one. Twenty cards that each want their own build
// are one request, not twenty.

type Wait<T> = { id: string; done: (found: T | undefined) => void; failed: (error: unknown) => void };

/** The most one request asks for: a page of a feed. */
export const TOGETHER_MAX = 20;

/**
 * `read(ids)` asked by everyone who calls the answer with one id before the browser gets its turn back. Undefined for an id the read has
 * nothing for. A read that fails, fails for everyone who asked in it.
 */
export function together<T>(read: (ids: string[]) => Promise<ReadonlyMap<string, T>>, most = TOGETHER_MAX): (id: string) => Promise<T | undefined> {
  let waiting: Wait<T>[] = [];
  const flush = () => {
    const asked = waiting;
    waiting = [];
    const ids = [...new Set(asked.map((one) => one.id))];
    for (let at = 0; at < ids.length; at += most) {
      const some = ids.slice(at, at + most);
      const theirs = asked.filter((one) => some.includes(one.id));
      read(some).then(
        (found) => theirs.forEach((one) => one.done(found.get(one.id))),
        (error: unknown) => theirs.forEach((one) => one.failed(error)),
      );
    }
  };
  return (id) =>
    new Promise((done, failed) => {
      waiting.push({ id, done, failed });
      if (waiting.length === 1) queueMicrotask(flush);
    });
}
