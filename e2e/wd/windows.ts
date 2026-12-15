// WD-02: the 72 windows, by the names `design/audits/wd/wd-01/` files them under, and the dev kit address each opens at
// (the table in `design/audits/wd/wd-00-before.md`, Part 0 step 2, and WD-00's `wd-<state>` states).

export interface WdWindowEntry {
  /** The picture's stem, as in wd-01: `<stem>-<dusk|exhibition>-<1440|390>.jpg`. */
  stem: string;
  /** The dev kit address, without the theme and viewport. */
  path: string;
}

const CONNECTED = "/dev/kit/pages/connected?shot=windows&window=";
const SANDBOX = "/dev/kit/pages/sandbox?";

const EDIT = ["agent", "check", "code", "dataset", "decision", "manual", "repo", "result", "retrieval", "system_prompt", "team", "tool"];
const NEW: Array<[string, string]> = [
  ["agent-first", "build=ca28&window=agent&question=first"],
  ["agent-review", "build=ca28&window=agent&question=review"],
  ["check-first", "build=ca28&window=check&question=first"],
  ["check-review", "build=ca28&window=check&question=review"],
  ["code", "build=ca28&window=code"],
  ["dataset", "build=ca28&window=dataset"],
  ["decision", "build=ca28&window=decision"],
  ["manual-first", "build=ca28&window=manual&question=first"],
  ["manual-review", "build=ca28&window=manual&question=review"],
  ["prompt", "build=ca28&window=prompt"],
  ["repo", "build=ca28&window=repo"],
  ["result", "build=ca28&window=result"],
  ["retrieval", "build=ca28&window=retrieval"],
  ["session-first", "build=ca28&window=session&question=harness"],
  ["session-review", "build=ca28&window=session&question=review"],
  ["system-prompt", "build=ca28&window=system-prompt"],
  ["team-first", "build=ca28&window=team&question=first"],
  ["team-review", "build=ca28&window=team&question=review"],
  ["tool-first", "build=ca28&window=tool&question=first"],
  ["tool-review", "build=ca28&window=tool&question=review"],
];

/** `WD_WINDOW_STATES` of `src/pages/dev/WdDemo.tsx`, spelled out (a Playwright spec does not take the app's path aliases). */
const WD_STATES = [
  "prompt-reader",
  "prompt-builder",
  "prompt-reader-long",
  "prompt-builder-long",
  ...["dataset", "dataset2", "repo", "file", "agent", "check", "manual", "code", "decision", "tool", "result", "session"].flatMap((piece) => [`${piece}-reader`, piece === "file" ? null : `${piece}-builder`]).filter((state): state is string => state !== null),
  "dataset-new",
];

export const WD_WINDOWS: WdWindowEntry[] = [
  ...EDIT.map((k) => ({ stem: `builder-edit-${k}`, path: `${CONNECTED}edit-${k}` })),
  { stem: "builder-edit-prompt", path: `${CONNECTED}prompt-maker` },
  { stem: "builder-edit-session", path: `${CONNECTED}session` },
  ...NEW.map(([name, query]) => ({ stem: `builder-new-${name}`, path: `${SANDBOX}${query}` })),
  ...["check", "code", "dataset", "repo", "session"].map((k) => ({ stem: `reader-${k}`, path: `${CONNECTED}part-${k}` })),
  { stem: "reader-prompt", path: `${CONNECTED}prompt-reader` },
  { stem: "part-agent", path: `${CONNECTED}part-agent` },
  { stem: "part-result", path: `${CONNECTED}part-result` },
  { stem: "connected-wd-agent", path: `${CONNECTED}wd-agent` },
  { stem: "connected-wd-file", path: `${CONNECTED}wd-file` },
  ...WD_STATES.map((state) => ({ stem: `wd-${state}`, path: `${SANDBOX}build=wd&window=${state}` })),
];
