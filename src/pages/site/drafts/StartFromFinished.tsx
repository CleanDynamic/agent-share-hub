/* RE-08: "Make a build from something finished", the panel. What it is and where it is, then what to do there: a command to paste in a
 * coding tool on the builder's own computer, or a request to open in a chat. The builder's own AI does the work, and the person is
 * always the one who sends: a link only fills the box. */
import { useId, useState } from "react";

import { FilterChip } from "@/components/brand/FilterChip";
import { Button } from "@/components/brand/Button";
import { useIsPhone } from "@/components/shell/useMinWidth";
import { copyText } from "@/lib/connect/copyText";
import type { HubTool } from "@/lib/build/hub";
import { r } from "@/lib/theme/radius";
import { t } from "@/lib/theme/tokens";
import { DM_MONO } from "@/lib/theme/type";
import { toolFor } from "@/lib/tools/registry";

import { Field, HubSheet, NEW_TAB, label, sub } from "./hubPieces";
import { HUB_COPY, askLinks } from "./hubModel";

export const START_COPY = {
  title: "Make a build",
  line: "From something you've finished",
  what: "What did you make?",
  placeholder: "The inheritance tax calculator",
  where: "Where is it?",
  paste: (tools: string) => `Paste this in ${tools}`,
  pasteLine: "Open it in the project's folder. Your own AI does the work. Nothing is posted.",
  ask: "Ask your AI",
  askLine: "Your own AI does the work. Nothing is posted.",
  noTools: "No coding tool is connected yet. Connect one to read a project on this computer.",
  connect: "Connect a tool",
  something: "what I made",
} as const;

export type Where = "computer" | "repository" | "chat" | "elsewhere";
export const WHERE: ReadonlyArray<{ value: Where; label: string }> = [
  { value: "computer", label: "On this computer" },
  { value: "repository", label: "In a repository" },
  { value: "chat", label: "In a chat" },
  { value: "elsewhere", label: "Somewhere else" },
];

const named = (what: string) => what.replace(/\s+/g, " ").trim();
/** Only Claude Code has the plugin's command. Everywhere else the skill is asked for by name. */
const HAS_COMMAND = "claude-code";

/** What to paste, for each kind of coding tool that is connected. */
export function pasteFor(what: string, tools: readonly Pick<HubTool, "name" | "blocked">[]): Array<{ tools: string; text: string }> {
  const known = tools.filter((tool) => !tool.blocked).map((tool) => toolFor(tool.name)).filter((tool) => tool?.group === "coding");
  const coding = [...new Map(known.map((tool) => [tool!.id, tool!])).values()];
  const others = coding.filter((tool) => tool.id !== HAS_COMMAND).map((tool) => tool.name);
  const out: Array<{ tools: string; text: string }> = [];
  if (coding.some((tool) => tool.id === HAS_COMMAND)) out.push({ tools: toolFor(HAS_COMMAND)!.name, text: `/openbuilds make ${named(what)}`.trim() });
  if (others.length) out.push({ tools: others.length === 1 ? others[0] : `${others.slice(0, -1).join(", ")} or ${others[others.length - 1]}`, text: `Use the openbuilds skill to make a build from ${named(what) || "the project in this folder"}.` });
  return out;
}

const AT: Record<Exclude<Where, "computer">, string> = {
  repository: "It is in a repository. Ask me which.",
  chat: "It was made in a chat. Ask me for the chat or an export of it.",
  elsewhere: "Ask me where it is.",
};

/** The request, naming the project and nothing else. */
export function startRequest(what: string, where: Exclude<Where, "computer">): string {
  const name = named(what).replace(/"/g, "'");
  return `Make a build on OpenBuilds from something I've finished: ${name ? `"${name}"` : START_COPY.something}. ${AT[where]} Start a breakdown of it.`;
}

export function StartFromFinished({ open, onClose, tools }: { open: boolean; onClose: () => void; tools: readonly HubTool[] }) {
  const id = useId();
  const [what, setWhat] = useState("");
  const [where, setWhere] = useState<Where | null>(null);
  const paste = pasteFor(what, tools);
  return (
    <HubSheet open={open} onClose={onClose} title={START_COPY.title} description={START_COPY.line} testId="start-from-finished">
      <Field id={`${id}-what`} label={START_COPY.what} value={what} onChange={setWhat} max={200} placeholder={START_COPY.placeholder} />
      <div role="group" aria-labelledby={`${id}-where`} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <span id={`${id}-where`} style={label}>{START_COPY.where}</span>
        <WhereChips value={where} onChange={setWhere} />
      </div>
      {where === "computer" && paste.length === 0 ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 10, alignItems: "flex-start" }}>
          <p style={{ ...sub, margin: 0 }}>{START_COPY.noTools}</p>
          <ConnectButton />
        </div>
      ) : null}
      {where === "computer" ? paste.map((one) => <Request key={one.tools} head={START_COPY.paste(one.tools)} line={START_COPY.pasteLine} text={one.text} />) : null}
      {where && where !== "computer" ? <Request head={START_COPY.ask} line={START_COPY.askLine} text={startRequest(what, where)} links /> : null}
    </HubSheet>
  );
}

function WhereChips({ value, onChange }: { value: Where | null; onChange: (where: Where) => void }) {
  const phone = useIsPhone();
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
      {WHERE.map((one) => (
        <FilterChip key={one.value} label={one.label} on={value === one.value} onClick={() => onChange(one.value)} style={phone ? { height: 44, borderRadius: 22 } : undefined} />
      ))}
    </div>
  );
}

function ConnectButton() {
  const phone = useIsPhone();
  return (
    <Button variant="secondary" size={phone ? 44 : 32} href="/connect">
      {START_COPY.connect}
    </Button>
  );
}

/** Words to hand to an AI, to copy, and with `links` to open in a chat. */
export function Request({ head, line, text, links = false }: { head: string; line: string; text: string; links?: boolean }) {
  const phone = useIsPhone();
  const [copied, setCopied] = useState<string | null>(null);
  const size = phone ? 44 : 32;
  return (
    <section aria-label={head} data-testid="request" style={{ display: "flex", flexDirection: "column", gap: 10, padding: 16, borderRadius: r.card, background: t.control }}>
      <div>
        <h3 style={label}>{head}</h3>
        <p style={{ ...sub, margin: "4px 0 0" }}>{line}</p>
      </div>
      <p data-testid="request-text" style={{ margin: 0, fontFamily: DM_MONO, fontSize: 13, lineHeight: "20px", color: t.text, overflowWrap: "anywhere" }}>{text}</p>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {links
          ? askLinks(text).map((link, index) => (
              <Button key={link.href} variant={index === 0 ? "primary" : "secondary"} size={size} href={link.href} {...NEW_TAB}>
                {link.label}
              </Button>
            ))
          : null}
        <Button variant={links ? "secondary" : "primary"} size={size} onClick={() => void copyText(text).then((ok) => setCopied(ok ? text : null))}>
          {copied === text ? HUB_COPY.copied : HUB_COPY.copy}
        </Button>
        <span role="status" className="sr-only">{copied === text ? HUB_COPY.copied : ""}</span>
      </div>
    </section>
  );
}

export default StartFromFinished;
