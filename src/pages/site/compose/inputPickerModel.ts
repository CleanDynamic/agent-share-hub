/* TR-04: what the input picker lists. PURE. Every piece the step may take in, under the session it is in, newest session last; before
   them the build's own files and tools, which sit in no session. A search keeps the rows that hold every word typed. */

import type { InputOption, InputVersion } from "./detailsModel";

export const INPUT_PICKER_COPY = {
  find: "Find a piece or branch",
  none: "Nothing matches.",
  outside: "Files and tools",
  versions: (n: number) => `${n} versions`,
  which: (name: string) => `Which version of ${name}?`,
  newest: "Newest before this step",
  back: "All pieces",
} as const;

export interface InputRow {
  key: string;
  name: string;
  /** Under the name: "Code · 2 versions". */
  line: string;
  /** At the right: the piece's own number. */
  number: string | null;
  option: InputOption;
  version?: InputVersion;
}

export interface InputRowGroup {
  /** Absent for what sits in no session while nothing else is listed. */
  head?: string;
  rows: InputRow[];
}

const rowOf = (option: InputOption): InputRow => ({
  key: option.key,
  name: option.name ?? option.label,
  line: [option.kind ?? option.sub, option.note, option.versions ? INPUT_PICKER_COPY.versions(option.versions.length) : null].filter(Boolean).join(" · "),
  number: option.number ?? null,
  option,
});

export function inputRowGroups(options: readonly InputOption[], query = ""): InputRowGroup[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const outside: InputRow[] = [];
  const sessions = new Map<number, InputRowGroup>();
  for (const option of options) {
    const row = rowOf(option);
    // How much is on a branch is not searched: "session 1" is not Session 2's "1 step of changes".
    const said = `${row.name} ${rowOf({ ...option, note: undefined }).line} ${row.number ?? ""} ${option.group?.label ?? ""} ${option.group?.title ?? ""} ${option.label}`.toLowerCase();
    // A single character is a number or a first letter: "session 1" is not "2.1".
    if (!words.every((word) => (word.length > 1 ? said.includes(word) : ` ${said}`.includes(` ${word}`)))) continue;
    if (!option.group) outside.push(row);
    else {
      const found = sessions.get(option.group.order) ?? { head: option.group.label, rows: [] };
      // LP-03: a session's branch is the whole of its work, so it stands before the pieces.
      if (option.use.kind === "branch") found.rows.unshift(row);
      else found.rows.push(row);
      sessions.set(option.group.order, found);
    }
  }
  const inOrder = [...sessions].sort(([a], [b]) => a - b).map(([, group]) => group);
  return [...(outside.length > 0 ? [{ ...(inOrder.length > 0 ? { head: INPUT_PICKER_COPY.outside } : null), rows: outside }] : []), ...inOrder];
}

/** A piece's versions as rows, newest first: the one a step takes in unless another is picked. */
export const versionRows = (option: InputOption): InputRow[] =>
  (option.versions ?? []).map((version, at) => ({ key: version.key, name: `${version.number} · ${version.step}`, line: at === 0 ? INPUT_PICKER_COPY.newest : "", number: null, option, version }));
