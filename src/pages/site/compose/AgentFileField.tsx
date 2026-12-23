/* AG-03 Part 2: "Paste its file". The file's text, pasted, dropped or chosen; under it what was read, and what is left to answer.
   The text the caller holds is always the redacted one: a key is out before anything is read, shown or stored. Nothing in the file
   is run, and no link in it is opened. */

import { useId, useState } from "react";

import { ModelMark } from "@/components/brand/ModelMark";
import { redactAgentFile, removedFrom } from "@/lib/agents/agentFileRedact";
import { FILE_HARNESS, contextFileName, type AgentFileRead, type AgentFileResult } from "@/lib/agents/agentFiles";
import { AGENT_FILE_COPY, AGENT_FILE_FORMATS, AGENT_FILE_MAX, type AgentFileFormat } from "@/lib/agents/agentSource";
import { toolName } from "@/lib/tools/registry";

import { Alert, BODY_TEXT, Block, BlockHead, FactList, FactRow, FieldArea, FileButton, GROW, Hint, Inline, REVIEW_NOTE, Row, Spread, TextLink } from "./modalRecipes";
import { PickMenu } from "./PickMenu";

export const PASTE_FILE_COPY = {
  title: "Paste its file",
  eyebrow: (where: string, path: string) => `${where} · ${path}`,
  box: "The agent's file",
  choose: "Choose a file",
  input: "Choose the agent's file",
  kept: "Kept with it. Readers can see it.",
  format: "Which harness is it for?",
  read: "Read from the file",
  name: "Name",
  model: "Model",
  effort: "Effort",
  tools: "Tools",
  approval: "Without asking",
  instructions: "Instructions",
  words: (n: number) => `${n} ${n === 1 ? "word" : "words"}`,
  skills: "Skills",
  hooks: "Hooks",
  servers: "MCP servers",
  /** Fields the reader has no question for: named here, and kept in the file. */
  kept_fields: "Also in it",
  left: (least: number, most = least) => `${least === most ? least : `${least} ${most === least + 1 ? "or" : "to"} ${most}`} left to answer`,
  notSaved: (name: string) => `Not saved: the value of ${name}.`,
  notSavedKey: "Not saved: a key.",
  unreadable: "This isn't an agent file this can read. Paste the whole file, with the lines above the instructions.",
  tooLong: `An agent's file: ${AGENT_FILE_MAX.toLocaleString("en-GB")} characters max.`,
  context: (name: string) => `${name} is for a whole project, not one agent.`,
  addFile: "Add it as a file",
  unread: "Couldn't read that file. Paste its text instead.",
} as const;

export const wordsIn = (text: string): number => text.split(/\s+/).filter(Boolean).length;

export interface PastedFile {
  /** Redacted. */
  text: string;
  /** A dropped or chosen file's name. */
  path: string | null;
  /** The format the builder picked when the text did not settle it. */
  as: AgentFileFormat | null;
}
export const NO_FILE: PastedFile = { text: "", path: null, as: null };

export function AgentFileField({ file, result, left, waiting, onChange, onAddFile, phone }: { file: PastedFile; result: AgentFileResult; left: readonly string[]; /** How many more an answer can call for. */ waiting: number; onChange: (next: PastedFile) => void; onAddFile?: (file: File) => void; phone: boolean }) {
  const uid = useId();
  const [failed, setFailed] = useState<string | null>(null);
  const { read, problem } = result;
  const paste = (text: string, path: string | null) => {
    setFailed(null);
    onChange({ ...file, text: redactAgentFile(text), path: text.trim() ? path : null });
  };
  const choose = async (files: FileList | null) => {
    const picked = files?.[0];
    if (!picked) return;
    // A file far over the limit is not read at all.
    if (picked.size > AGENT_FILE_MAX * 4) return setFailed(PASTE_FILE_COPY.tooLong);
    try {
      paste(await picked.text(), picked.name);
    } catch {
      setFailed(PASTE_FILE_COPY.unread);
    }
  };
  const context = problem === "context" ? (contextFileName(file.text, file.path) ?? "AGENTS.md") : null;
  const said = failed ?? (problem === "unreadable" ? PASTE_FILE_COPY.unreadable : problem === "tooLong" ? PASTE_FILE_COPY.tooLong : null);
  return (
    <div
      data-testid="paste-agent-file"
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        if (event.dataTransfer.files.length === 0) return;
        event.preventDefault();
        void choose(event.dataTransfer.files);
      }}
    >
      <Block label={PASTE_FILE_COPY.box} noRule>
        <FieldArea id={`${uid}-file`} aria-label={PASTE_FILE_COPY.box} phone={phone} rows={8} mono capped titled={false} spellCheck={false} value={file.text} onChange={(event) => paste(event.target.value, file.path)} />
        <Spread>
          <div style={GROW}>
            <Hint>{PASTE_FILE_COPY.kept}</Hint>
          </div>
          <FileButton phone={phone} accept=".md,.toml,.txt,text/markdown,text/plain" inputLabel={PASTE_FILE_COPY.input} testId="agent-file-input" onFiles={(files) => void choose(files)}>
            {PASTE_FILE_COPY.choose}
          </FileButton>
        </Spread>
        {said ? <Alert>{said}</Alert> : null}
        {context ? (
          <>
            <Alert>{PASTE_FILE_COPY.context(context)}</Alert>
            {onAddFile ? (
              <span>
                <TextLink phone={phone} onClick={() => onAddFile(new File([file.text], context, { type: "text/markdown" }))}>
                  {PASTE_FILE_COPY.addFile}
                </TextLink>
              </span>
            ) : null}
          </>
        ) : null}
        {removedFrom(file.text).map((name) => (
          <Hint key={name ?? ""} testId="not-saved">
            {name ? PASTE_FILE_COPY.notSaved(name) : PASTE_FILE_COPY.notSavedKey}
          </Hint>
        ))}
      </Block>
      {read && !read.sure ? (
        <Row id={`${uid}-format`} label={PASTE_FILE_COPY.format} group phone={phone}>
          <PickMenu<AgentFileFormat> id={`${uid}-format`} label={PASTE_FILE_COPY.format} options={AGENT_FILE_FORMATS.filter((format) => format !== "codex").map((format) => ({ value: format, label: toolName(FILE_HARNESS[format]) ?? format }))} value={read.format} onChange={(as) => onChange({ ...file, as })} placeholder={PASTE_FILE_COPY.format} phone={phone} field />
        </Row>
      ) : null}
      {read ? <ReadRows read={read} /> : null}
      {read && left.length > 0 ? (
        <Block label={PASTE_FILE_COPY.left(left.length, left.length + waiting)} noRule testId="left-to-answer">
          <BlockHead label={PASTE_FILE_COPY.left(left.length, left.length + waiting)} />
          <div>
            {left.map((title) => (
              <p key={title} data-testid="left-row" style={{ ...BODY_TEXT, margin: 0 }}>
                {title}
              </p>
            ))}
          </div>
        </Block>
      ) : null}
    </div>
  );
}

function ReadRows({ read }: { read: AgentFileRead }) {
  const names = (list: readonly string[]) => (list.length > 0 ? list.join(", ") : null);
  const tools = read.tools.map((tool) => toolName(tool) ?? tool);
  const rows: { label: string; value: React.ReactNode }[] = [
    { label: PASTE_FILE_COPY.name, value: read.name },
    {
      label: PASTE_FILE_COPY.model,
      value: read.model ? (
        <Inline>
          <ModelMark model={read.model.name} size={16} />
          {read.model.name}
        </Inline>
      ) : null,
    },
    { label: PASTE_FILE_COPY.effort, value: read.effort },
    {
      label: PASTE_FILE_COPY.tools,
      value:
        read.builtInTools.length > 0 || tools.length > 0 ? (
          <>
            {names(read.builtInTools)}
            {read.builtInTools.length > 0 ? <span style={REVIEW_NOTE}>{` · ${AGENT_FILE_COPY.builtIn}`}</span> : null}
            {tools.length > 0 ? `${read.builtInTools.length > 0 ? ", " : ""}${tools.join(", ")}` : null}
          </>
        ) : null,
    },
    { label: PASTE_FILE_COPY.approval, value: read.mode },
    { label: PASTE_FILE_COPY.instructions, value: read.instructions ? PASTE_FILE_COPY.words(wordsIn(read.instructions)) : null },
    { label: PASTE_FILE_COPY.skills, value: names(read.skills) },
    { label: PASTE_FILE_COPY.hooks, value: names(read.hooks) },
    { label: PASTE_FILE_COPY.servers, value: names(read.mcpServers) },
    { label: PASTE_FILE_COPY.kept_fields, value: names(read.kept) },
  ];
  return (
    <Block label={PASTE_FILE_COPY.read} noRule testId="read-from-file">
      <BlockHead label={PASTE_FILE_COPY.read} />
      <FactList>
        {rows.flatMap(({ label, value }) =>
          value
            ? [
                <FactRow key={label} label={label} testId="read-row">
                  {value}
                </FactRow>,
              ]
            : [],
        )}
      </FactList>
    </Block>
  );
}
