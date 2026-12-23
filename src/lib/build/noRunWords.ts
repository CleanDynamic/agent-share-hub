// SW-07a Part 2: no "run", "runs" or "running" on screen for what an agent, tool, session or step does (README: never the word run).
// The one place the scan's rule and its exceptions live, for the unit scan of every `*_COPY` object and the browser scan of the
// grouped build. PURE.
//
// The exceptions are exact strings, never files, so a new "run" in the same file still fails. Each is something a reader types or
// does at their own terminal or harness, where "Run" is the instruction to the person (Miles, answering SW-07a Part 0): the setup
// text's commands, a script's comments, and the connector guide's terminal line.

/** The words the scan refuses, as whole words in any case. */
export const RUN_WORD = /\b(run|runs|running)\b/i;

/** Text a reader types or follows at their own terminal or harness: allowed, by exact string. */
export const RUN_EXCEPTIONS: readonly string[] = [
  // setupPrompt.ts `runsLine` and the place it worked: instructions to the reader's own harness.
  "Run it on a schedule",
  "Run it again until",
  "Run it all the time as a background service",
  "Run it when",
  "Run it from a script",
  "Run it on",
  "Run several at the same time",
  "Add a hook that runs",
  "before running",
  // runtimeFolder.ts: a heading inside the README the reader downloads.
  "# Run it",
  // pipelineSetup.ts: an instruction to the reader's eval.
  "Run each case",
  // harnessMap.ts: the setting the reader turns on in Claude Code.
  "run Claude Code in a container",
  "run Claude Code in a virtual machine",
  // ConnectorGuide.tsx: an instruction to the person at a terminal.
  "Run this in your terminal:",
  // CM-10: people run a space (the CM series README: "Made by" becomes "Run by"). Never a tool, agent, session or step.
  "Run by",
  "Who will run it",
  "anyone running it with you",
  "You run this space",
  "Runs this space",
  "The people who run it",
  "They run it from then on",
  "runs this space now",
  "People who run the space",
  "spaces nobody runs",
  // AddToolDialog.tsx: RT-04's question, in the words its prompt and its picture give.
  "Which models did it run?",
  // AgentPathFields.tsx: AG-02's answer, its question and the line under pasting a file, in the words the AG prompts give.
  "A run that started on its own",
  "What ends each run",
  // AG-09: the row that question fills.
  "Ends each run",
  // AddAgentDialog.tsx: AG-02's row for "Just this run".
  "This run",
  "Read, never run.",
  "Did the agent change, or just this run?",
  "Just this run",
  // answerSource.ts, teamLinks.ts: an answer and a count the AG prompts give in these words.
  "Chosen during the run",
  // ModelPicker.tsx: RT-07's group heading, in the words its prompt and its picture give ("Claude Code runs"), as the scan says it.
  "Claude Code runs",
  "Name runs",
  "Alpha,Beta runs",
  "undefined runs",
  "1 runs",
  "2 runs",
  // commandFacts.ts: TR-05's line under a command typed at a terminal, in the words its prompt and its picture give.
  "Run in the project root",
];

/** "Run N at the same time" (setupPrompt.ts), with any count. */
const RUN_COUNT = /\bRun (two|three|four|five|six|seven|eight|nine|ten|\d+) at the same time\b/g;

/** The run words left in `text` once the exceptions are taken out, each with a little of what is around it. */
export function runWordsIn(text: string): string[] {
  let rest = text.replace(RUN_COUNT, " ");
  for (const allowed of RUN_EXCEPTIONS) rest = rest.split(allowed).join(" ");
  const found: string[] = [];
  const all = new RegExp(RUN_WORD.source, "gi");
  for (let match = all.exec(rest); match; match = all.exec(rest)) found.push(rest.slice(Math.max(0, match.index - 40), match.index + match[0].length + 40).replace(/\s+/g, " ").trim());
  return found;
}
