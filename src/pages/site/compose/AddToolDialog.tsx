/* CA-02 P6, CA-12 P7, CA-15 P4, SW-07 P1: Add › "Tool": an external application the model used during the build.

   Since SW-07 it is the Tool progression (`ProgressionWindow`): one question per screen, then the review.

   1. Which tool? Any tool (RT-02), the build's own first, then the tools that do the job ("Select a tool"). Required: Next waits.
   2. How was it connected? The nine ways (`CONNECTION_LABEL`), the six most used first and "Show all 8" for the rest, in the
      choice grid. For an MCP server, a second control on the same screen: Local (stdio) or Remote (HTTP), stored where an MCP
      server's place always was (`payload.runs_at`: `local`, `web`).
      RT-04: under it, "Which server": the tool's own, or another by its link (`toolServer.ts`, `payload.server`).
   3. Which models did it run? (RT-04) Only for a tool that offers models or routes to them: its models with their marks, the
      first six then "Show all n", then "Another model" (RT-03's window). Several can be chosen (`payload.models`).
   4. What did it do? Actions performed (`scopes`), then what it could do: Read only or Read and write (`permissions`).
   5. Whose account did it use? `account`: the builder's own, a shared or team account, a separate service account, or none.
      A tool stored with `permissions: "delegated"` reads as Read and write with the builder's own account (`toolAccessOf`);
      the stored value is never rewritten unless the builder changes the answer.
   6. What does it need? Required plan, setup steps (key names only) and alternatives, each optional.

   SW-09: added (never edited), with Describe it on, the window first offers a description that fills these answers.

   RT-03, Decision 7: under the picker's list, after a rule, two rows of its own.
   - "Add another MCP server": question 1 becomes "Which MCP server?" in the same window (Name, Link, Where it ran, Made by),
     with Back to the picker. Next goes on to the connection, MCP server already chosen. The server is saved as a custom entry
     in `service` and to the maker's account for reuse (`saveCustomEntry`).
   - "Paste an MCP config": a text area read by `readMcpConfig`, every key in it cut to its prefix as it is pasted (`maskSecrets`). Under it the servers found (mark, where each ran, whether the
     registry lists it) and one line for each value dropped, by name. "Add n" adds one Tool tile per server, and closes.

   Opened on a tool that is there (`edit`), it opens on the review, and what only that window has (tools used, used by, how it
   runs) is under More detail. No secret value is ever asked for, shown or stored. */

import { useId, useMemo, useRef, useState } from "react";

import { useIsPhone } from "@/components/shell/useMinWidth";
import { foundOption, foundText, preparedDescription, type Found } from "@/lib/build/describeIt";
import { CONNECTION_LABEL, TOOL_CONNECTIONS, TOOL_RUNS_AT, TOOL_SCOPES_MAX, type ToolConnection, type ToolRunsAt } from "@/lib/build/graph";
import { TOOL_ALTERNATIVES_MAX, TOOL_PLAN_MAX, TOOL_SETUP_LINE_MAX, TOOL_SETUP_MAX, linesOf, type ToolPermission } from "@/lib/build/tileExtras";
import { TOOL_ACCESSES, TOOL_ACCESS_LABEL, TOOL_ACCOUNTS, TOOL_ACCOUNT_LABEL, accessOfPermission, type ToolAccess, type ToolAccount } from "@/lib/build/toolAccess";
import { connectionAfter, connectionLine, partsOfConnection, runsAtOfParts, sameParts, PARTS_COPY, type ConnectionParts } from "@/lib/build/connectionParts";
import { isOfficial, ownServerOf, serverFromLink, toolModelChoices, toolModelName, type ToolServer } from "@/lib/build/toolServer";
import { saveCustomEntry } from "@/lib/build/customEntries";
import { CUSTOM_LINK_MAX, CUSTOM_NAME_MAX, labelOf, type CustomEntry, type CustomMadeBy } from "@/lib/build/customEntry";
import { commandLine, maskSecrets, readMcpConfig, type FoundServer } from "@/lib/build/mcpConfig";
import { toolFor, toolName } from "@/lib/tools/registry";
import { normaliseModel } from "@/lib/models/registry";
import { ModelMark } from "@/components/brand/ModelMark";

import { AnotherModelDialog } from "./AnotherModelDialog";
import { ChoiceGrid } from "./ChoiceGrid";
import { ChoiceRows } from "./ChoiceRows";
import type { EditMode } from "./ModalFrame";
import { Alert, Block, BlockHead, FieldArea, FieldInput, FoundRow, Hint, OptionGrid, PickerFieldButton, RemovableTag, Row, SegmentedField, TagList, TextLink } from "./modalRecipes";
import { AppMark, ROUTE } from "./tileRecipes";
import { ProgressionWindow, type ProgressionScreen } from "./ProgressionWindow";
import { ConnectionPartsFields } from "./ConnectionPartsFields";
import { ServerField } from "./ServerField";
import { ToolPicker, type PickerExtra } from "./ToolPicker";
import { PICKER_JOBS } from "./toolPickerModel";

export const TOOL_DIALOG_COPY = {
  title: "Add a tool",
  subtitle: "External app the model used",
  tool: "Tool",
  selectTool: "Select a tool",
  connected: "Connection method",
  did: "Actions performed",
  didPlaceholder: "Read issues, opened pull requests",
  /** The stored permission's row in Details and the tile's sections (`toolRows`). */
  permissions: "Permissions",
  permissionsLine: "Read only or read and write, and whose account",
  canDo: "What it could do",
  account: "Whose account",
  plan: "Required plan",
  planLine: "Free or plan name",
  planPlaceholder: "Free",
  setup: "Setup steps",
  setupPlaceholder: "One step per line",
  setupKeyHint: "Key names only, like GITHUB_TOKEN",
  alternatives: "Alternatives",
  alternativesLine: "Apps that do the same job",
  selectAlternatives: "Select apps",
  removeAlternative: (name: string) => `Remove ${name}`,
  /** SW-07 P1: the Tool progression's questions, in their order. */
  questions: {
    app: "Which tool?",
    connection: "How was it connected?",
    /** RT-04. */
    models: "Which models did it run?",
    did: "What did it do?",
    account: "Whose account did it use?",
    needs: "What does it need?",
  },
  /** "Show all 8": the three ways after the six most used. */
  showAll: (n: number) => `Show all ${n}`,
  transport: "Where the server ran",
  transportLocal: "Local (stdio)",
  transportRemote: "Remote (HTTP)",
  /** RT-04: which MCP server, and the models it ran. */
  whichServer: "Which server",
  ownServer: (tool: string, host: string | null) => [`${tool}'s own`, host].filter(Boolean).join(" · "),
  anotherByLink: "Or another: paste its link, npm package or repo",
  serverLink: "Its link, npm package or repo",
  /** A server's address or link may hold a key: what was taken out, by name only. */
  linkNotSaved: (name: string) => `Not saved: ${name}.`,
  models: (tool: string, n: number) => (n > 0 ? `${tool}: ${n} ${n === 1 ? "model" : "models"}` : "Models"),
  anotherModel: "Another model",
  anotherModelPlaceholder: "Type a model name",
  setupCount: (n: number) => `${n} setup ${n === 1 ? "step" : "steps"}`,
  alternativesAnswer: (names: readonly string[]) => `Alternatives: ${names.join(", ")}`,
  moreDetail: "More detail",
  /** AG-06: the four parts, folded. */
  lessDetail: "Less detail",
  /** RT-03: a server the registry doesn't list, and a pasted config. */
  anotherServer: "Add another MCP server",
  pasteConfig: "Paste an MCP config",
  server: {
    title: "Which MCP server?",
    name: "Name",
    link: "Link",
    linkPlaceholder: "A repo, npm package or URL",
    ranAt: "Where it ran",
    madeBy: "Made by",
    /** The app's maker, by the app's name when the server's name gives it ("Blender MCP" is Blender's). */
    maker: (app: string) => app || "The app's maker",
    someoneElse: "Someone else",
  },
  paste: {
    title: "Paste an MCP config",
    box: "MCP config",
    count: (n: number) => `${n} ${n === 1 ? "server" : "servers"}`,
    listed: "listed",
    /** RT-03: a value dropped from the config, by its name only. */
    notSaved: (name: string) => `Not saved: the value of ${name}.`,
    unreadable: "This isn't a config this can read. Paste the JSON that holds mcpServers.",
    none: "No servers found. Paste the JSON that holds mcpServers.",
    add: (n: number) => `Add ${n}`,
  },
} as const;

/** "Blender MCP" is Blender's: the server's name without "MCP" or "server". */
const appOfServer = (name: string): string => name.replace(/[\s_-]*\b(mcp|server)\b[\s_-]*/gi, " ").trim();

/** Where the server ran, in the window's words. */
const ranAtLabel = (at: ToolRunsAt | null): string | null => (at === "local" ? TOOL_DIALOG_COPY.transportLocal : at === "web" ? TOOL_DIALOG_COPY.transportRemote : null);

/** A server found in a pasted config, as the tile it becomes: a listed tool by its name, else a custom server. */
export function inputOfServer(server: FoundServer): AddToolInput {
  const base: AddToolInput = { service: server.tool ? server.tool.name : server.key, connection: "mcp", scopes: "", permissions: null, plan: "", setup: [], alternatives: [], runsAt: server.runsAt, account: null };
  if (server.tool) return base;
  return { ...base, custom: { custom: true, kind: "server", name: server.key, ...(server.link ? { link: server.link } : null), ...(server.runsAt ? { runs_at: server.runsAt } : null) } };
}

/** The nine ways a tool was connected, in the words the tile uses. */
export const CONNECTION_CHOICES: readonly { value: ToolConnection; label: string }[] = TOOL_CONNECTIONS.map((value) => ({ value, label: CONNECTION_LABEL[value] }));

/** SW-07 P1: the six most used ways come first; the rest wait for "Show all 8". */
const CHOICES_ORDER = TOOL_CONNECTIONS;
export const CONNECTIONS_SHOWN = 6;

/** RT-04: the models shown before "Show all n". */
export const MODELS_SHOWN = 6;

/** Local (stdio) is `local`, Remote (HTTP) is `web`: the keys an MCP server's place always had. */
const TRANSPORTS: readonly { value: ToolRunsAt; label: string }[] = [
  { value: "local", label: TOOL_DIALOG_COPY.transportLocal },
  { value: "web", label: TOOL_DIALOG_COPY.transportRemote },
];

export interface AddToolInput {
  /** The application's name, as the integration node's `service`: a listed application's name, or as typed. */
  service: string;
  connection: ToolConnection | null;
  /** The actions it performed: one line, or empty. */
  scopes: string;
  /** What it could do: `read` or `write`. A stored `delegated` comes in as `write` with `account: "own"`. */
  permissions: ToolPermission | null;
  /** The plan it needed: one line, or empty. */
  plan: string;
  /** One step per entry; empty when none. */
  setup: string[];
  /** Other applications that could do the same job, by name. */
  alternatives: string[];
  /** SW-07: where an MCP server ran (`runs_at`); null when not said or not an MCP server. */
  runsAt?: ToolRunsAt | null;
  /** SW-07: whose account it used (`account`); null when not said. */
  account?: ToolAccount | null;
  /** SW-09: the builder's description, saved as the step's note once it is added. */
  note?: string;
  /** RT-03: a tool the registry doesn't list, stored in `service` in place of its name. */
  custom?: CustomEntry | null;
  /** RT-04: the MCP server it went through; absent when not said or not an MCP server. */
  server?: ToolServer | null;
  /** RT-04: the models it ran, by id, or whole when custom; absent when none was said. */
  models?: (string | CustomEntry)[];
  /** AG-06: the connection's four parts, when More detail said other than the choice fills. */
  parts?: ConnectionParts;
}

export interface AddToolDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Each tile added; a pasted config adds one per server, each waited for in turn. */
  onAdd?: (input: AddToolInput) => void | Promise<unknown>;
  /** The tools the build already uses, first in the application picker. */
  inBuild?: readonly string[];
  /** CA-18: what the form starts with, when it is opened on a tool that is there. */
  seed?: Partial<AddToolInput> | null;
  /** CA-18: opened on a tool that is there: its own line as the title, Save. `after` is kept under More detail. */
  edit?: EditMode<AddToolInput>;
  /** A dev page's screen to open on: a question's id or "review". */
  start?: string | null;
}

/** What a screen holds when it opens, put back by Skip. */
interface Held {
  picked: string | null;
  connection: ToolConnection | null;
  runsAt: ToolRunsAt | null;
  did: string;
  access: ToolAccess | null;
  account: ToolAccount | null;
  plan: string;
  setup: string;
  alternatives: string[];
  all: boolean;
  custom: CustomEntry | null;
  own: boolean;
  link: string;
  models: (string | CustomEntry)[];
  parts: ConnectionParts | null;
}

function Form({ onAdd, onClose, phone, inBuild = [], seed, edit, start }: Pick<AddToolDialogProps, "onAdd" | "inBuild" | "seed" | "edit" | "start"> & { onClose: () => void; phone: boolean }) {
  const first = accessOfPermission(seed?.permissions, seed?.account);
  const [picked, setPicked] = useState<string | null>(seed?.service ?? null);
  const [connection, setConnection] = useState<ToolConnection | null>(seed?.connection ?? null);
  const [runsAt, setRunsAt] = useState<ToolRunsAt | null>(seed?.runsAt ?? null);
  /** AG-06: the four parts as More detail said them; null while they are what the choice fills. */
  const [said, setSaid] = useState<ConnectionParts | null>(seed?.parts ?? null);
  const [detail, setDetail] = useState(false);
  const [did, setDid] = useState(seed?.scopes ?? "");
  const [access, setAccess] = useState<ToolAccess | null>(first.access);
  const [account, setAccount] = useState<ToolAccount | null>(first.account);
  const [plan, setPlan] = useState(seed?.plan ?? "");
  const [setup, setSetup] = useState((seed?.setup ?? []).join("\n"));
  const [alternatives, setAlternatives] = useState<string[]>(seed?.alternatives ?? []);
  const shownAt = TOOL_CONNECTIONS.indexOf(connection as ToolConnection);
  const [all, setAll] = useState(shownAt >= CONNECTIONS_SHOWN);
  const [description, setDescription] = useState("");
  const uid = useId();
  /** RT-03: what question 1 shows: the picker, a server by hand, or a pasted config. */
  const [mode, setMode] = useState<"pick" | "server" | "paste">("pick");
  const [custom, setCustom] = useState<CustomEntry | null>(seed?.custom ?? null);
  const [pasted, setPasted] = useState("");
  const found = useMemo(() => readMcpConfig(pasted), [pasted]);

  /** RT-04: the tool's own server (once MCP server is chosen, unless a link says another), and the link as typed. */
  const [own, setOwn] = useState(isOfficial(seed?.server));
  const seedServer = seed?.server && !isOfficial(seed.server) ? seed.server : null;
  const [link, setLink] = useState(seedServer ? (seedServer.link ?? seedServer.name) : "");
  const [models, setModels] = useState<(string | CustomEntry)[]>(seed?.models ?? []);
  const [allModels, setAllModels] = useState(false);
  const [another, setAnother] = useState(false);

  /** RT-04: another tool runs other models, through another server. */
  const chooseTool = (next: string | null) => {
    if (next !== picked) {
      setModels([]);
      setAllModels(false);
      setLink("");
      setOwn(connection === "mcp");
    }
    setPicked(next);
  };
  const chooseConnection = (next: ToolConnection | null) => {
    setConnection(next);
    setSaid(null);
    setOwn(next === "mcp");
  };
  /** AG-06: where the server ran is one of the four; the other three stay as said. */
  const chooseRunsAt = (next: ToolRunsAt | null) => {
    setRunsAt(next);
    setSaid((now) => {
      if (!now) return null;
      const { ran_at: _was, ...rest } = now;
      return { ...rest, ...partsOfConnection("mcp", next) };
    });
  };

  /** SW-09: found answers into the controls; the questions they answered. */
  const applyFound = (found: Found): string[] => {
    const ids: string[] = [];
    const named = foundText(found, "service");
    if (named) {
      chooseTool(toolFor(named)?.id ?? named);
      ids.push("app");
    }
    const how = foundOption(found, "connection", TOOL_CONNECTIONS);
    if (how) {
      chooseConnection(how);
      if (TOOL_CONNECTIONS.indexOf(how) >= CONNECTIONS_SHOWN) setAll(true);
      const at = foundOption(found, "runs_at", TOOL_RUNS_AT);
      if (how === "mcp" && at) setRunsAt(at);
      ids.push("connection");
    }
    const scopes = foundText(found, "scopes");
    const can = foundOption(found, "permissions", TOOL_ACCESSES);
    if (scopes) setDid(scopes.slice(0, TOOL_SCOPES_MAX));
    if (can) setAccess(can);
    if (scopes || can) ids.push("did");
    const whose = foundOption(found, "account", TOOL_ACCOUNTS);
    if (whose) {
      setAccount(whose);
      ids.push("account");
    }
    const needs = foundText(found, "plan");
    if (needs) {
      setPlan(needs.slice(0, TOOL_PLAN_MAX));
      ids.push("needs");
    }
    return ids;
  };

  const service = custom ? custom.name : picked ? (toolName(picked) ?? picked.trim()) : "";
  const steps = linesOf(setup);
  /* RT-04: a server by hand is the tool itself, so nothing is asked of it again. */
  const asksServer = connection === "mcp" && custom?.kind !== "server";
  const ownServer = custom ? null : ownServerOf(picked);
  const linked = useMemo(() => serverFromLink(link), [link]);
  /** The stored server while its link stays as it was, so what it holds beside the link is kept. */
  const linkedServer = linked && seedServer && link === (seedServer.link ?? seedServer.name) ? seedServer : linked?.server;
  const server: ToolServer | null = !asksServer ? null : linkedServer ? { ...linkedServer, ...(runsAt ? { runs_at: runsAt } : null) } : ownServer && own ? { official: true } : null;
  const choicesOfModels = custom ? null : toolModelChoices(picked);
  /* AG-06: the choice and its four parts are one answer: either side follows the other. */
  const fills = partsOfConnection(connection, runsAt, service);
  const parts = said ?? fills;
  const chooseParts = (next: ConnectionParts) => {
    const how = connectionAfter(next, connection);
    if (how !== connection) setOwn(how === "mcp");
    setConnection(how);
    setRunsAt(runsAtOfParts(next));
    if (how && CHOICES_ORDER.indexOf(how) >= CONNECTIONS_SHOWN) setAll(true);
    setSaid(next);
  };
  const input = (): AddToolInput => ({
    service,
    connection,
    scopes: did.trim(),
    permissions: access,
    plan: plan.trim(),
    setup: steps.slice(0, TOOL_SETUP_MAX).map((line) => line.slice(0, TOOL_SETUP_LINE_MAX)),
    alternatives,
    runsAt: connection === "mcp" ? runsAt : null,
    account,
    ...(custom ? { custom: { ...custom, ...(connection === "mcp" && runsAt ? { runs_at: runsAt } : null) } } : null),
    ...(server ? { server } : null),
    ...(models.length > 0 ? { models } : null),
    ...(sameParts(parts, fills) ? null : { parts }),
  });
  const opened = useRef(JSON.stringify(input()));

  const snapshot = (): Held => ({ picked, connection, runsAt, did, access, account, plan, setup, alternatives, all, custom, own, link, models, parts: said });
  const restore = (held: Held) => {
    setPicked(held.picked);
    setConnection(held.connection);
    setRunsAt(held.runsAt);
    setDid(held.did);
    setAccess(held.access);
    setAccount(held.account);
    setPlan(held.plan);
    setSetup(held.setup);
    setAlternatives(held.alternatives);
    setAll(held.all);
    setCustom(held.custom);
    setOwn(held.own);
    setLink(held.link);
    setModels(held.models);
    setSaid(held.parts);
  };

  /** RT-03: a server by hand: question 1 becomes its rows, MCP server chosen. */
  const openServer = () => {
    setCustom((now) => now ?? { custom: true, kind: "server", name: "" });
    chooseTool(null);
    setConnection("mcp");
    setMode("server");
  };
  const setServer = (patch: Partial<CustomEntry>) => setCustom((now) => ({ ...(now ?? { custom: true, kind: "server", name: "" }), ...patch }));
  const backToPicker = () => {
    setCustom(null);
    setMode("pick");
  };
  const extras: PickerExtra[] | undefined = edit
    ? undefined
    : [
        { id: "server", label: TOOL_DIALOG_COPY.anotherServer, mark: "plus", onChoose: openServer },
        { id: "paste", label: TOOL_DIALOG_COPY.pasteConfig, mark: { text: "{ }" }, onChoose: () => setMode("paste") },
      ];
  /** RT-03: each server found, added in turn as its own Tool tile. */
  const addPasted = async () => {
    for (const server of found.servers) {
      const one = inputOfServer(server);
      if (one.custom) void saveCustomEntry(one.custom);
      await onAdd?.(one);
    }
    onClose();
  };
  const madeByItems: readonly { value: CustomMadeBy; label: string }[] = [
    { value: "maker", label: TOOL_DIALOG_COPY.server.maker(appOfServer(custom?.name ?? "")) },
    { value: "other", label: TOOL_DIALOG_COPY.server.someoneElse },
  ];

  const transport = connection === "mcp" && runsAt ? TRANSPORTS.find((entry) => entry.value === runsAt)?.label : null;
  const needs = [plan.trim() || null, steps.length > 0 ? TOOL_DIALOG_COPY.setupCount(steps.length) : null, alternatives.length > 0 ? TOOL_DIALOG_COPY.alternativesAnswer(alternatives) : null].filter(Boolean).join(" · ");
  // AG-06: copying by hand is a Manual step, so it is offered only on a tool that already says it.
  const offered = CONNECTION_CHOICES.filter((choice) => choice.value !== "manual" || connection === "manual" || seed?.connection === "manual");
  const choices = all ? offered : offered.slice(0, CONNECTIONS_SHOWN);

  /** RT-04: a model's stored value as a choice's key: its id, or a custom model's name. */
  const keyOf = (model: string | CustomEntry): string => labelOf(model) ?? "";
  const modelsQuestion = (offered: readonly string[]): ProgressionScreen<null> => {
    const typed = models.filter((model) => !offered.includes(keyOf(model)));
    const late = offered.slice(MODELS_SHOWN).some((id) => models.includes(id));
    const open = allModels || late || offered.length <= MODELS_SHOWN;
    const items = [...(open ? offered : offered.slice(0, MODELS_SHOWN)), ...typed].map((model) => ({
      value: keyOf(model),
      label: toolModelName(model),
      mark: <ModelMark model={toolModelName(model)} size={16} />,
    }));
    const heading = TOOL_DIALOG_COPY.models(service, offered.length);
    const add = (model: string | CustomEntry) => setModels((now) => (now.some((one) => keyOf(one).toLowerCase() === keyOf(model).toLowerCase()) ? now : [...now, model]));
    return {
      id: "models",
      title: TOOL_DIALOG_COPY.questions.models,
      answer: models.length > 0 ? models.map(toolModelName).join(", ") : null,
      render: () => (
        <>
          <Block noRule testId="tool-models">
            <BlockHead label={heading} />
            {items.length > 0 ? (
              <OptionGrid
                label={heading}
                multiple
                columns={2}
                items={items}
                chosen={models.map(keyOf)}
                onPick={(key) => setModels((now) => (now.some((one) => keyOf(one) === key) ? now.filter((one) => keyOf(one) !== key) : [...now, key]))}
                phone={phone}
              />
            ) : null}
            {open ? null : (
              <span>
                <TextLink phone={phone} onClick={() => setAllModels(true)}>
                  {TOOL_DIALOG_COPY.showAll(offered.length)}
                </TextLink>
              </span>
            )}
          </Block>
          <Row id={`${uid}-another-model`} label={TOOL_DIALOG_COPY.anotherModel} group phone={phone} noRule>
            <PickerFieldButton aria-label={TOOL_DIALOG_COPY.anotherModel} aria-haspopup="dialog" value={null} placeholder={TOOL_DIALOG_COPY.anotherModelPlaceholder} phone={phone} open={another} onClick={() => setAnother(true)} />
          </Row>
          {another ? <AnotherModelDialog max={CUSTOM_NAME_MAX} onName={(name) => add(normaliseModel(name)?.id ?? name)} onEntry={add} onClose={() => setAnother(false)} /> : null}
        </>
      ),
    };
  };

  const questions: ProgressionScreen<null>[] = [
    mode === "server"
      ? {
          id: "app",
          title: TOOL_DIALOG_COPY.server.title,
          required: true,
          answer: service.trim() || null,
          back: backToPicker,
          render: () => (
            <div data-testid="server-by-hand">
              <Row id={`${uid}-server-name`} label={TOOL_DIALOG_COPY.server.name} phone={phone} noRule column={ROUTE.labelColumn}>
                <FieldInput id={`${uid}-server-name`} phone={phone} value={custom?.name ?? ""} maxLength={CUSTOM_NAME_MAX} onChange={(event) => setServer({ name: event.target.value })} />
              </Row>
              <Row id={`${uid}-server-link`} label={TOOL_DIALOG_COPY.server.link} phone={phone} noRule column={ROUTE.labelColumn}>
                <FieldInput id={`${uid}-server-link`} phone={phone} value={custom?.link ?? ""} maxLength={CUSTOM_LINK_MAX} placeholder={TOOL_DIALOG_COPY.server.linkPlaceholder} onChange={(event) => setServer({ link: event.target.value })} />
              </Row>
              <Row id={`${uid}-server-at`} label={TOOL_DIALOG_COPY.server.ranAt} group phone={phone} noRule column={ROUTE.labelColumn}>
                <SegmentedField<ToolRunsAt> label={TOOL_DIALOG_COPY.server.ranAt} phone={phone} items={TRANSPORTS} value={runsAt} onChange={(next) => chooseRunsAt(runsAt === next ? null : next)} />
              </Row>
              <Row id={`${uid}-server-by`} label={TOOL_DIALOG_COPY.server.madeBy} group phone={phone} noRule column={ROUTE.labelColumn}>
                <SegmentedField<CustomMadeBy> label={TOOL_DIALOG_COPY.server.madeBy} phone={phone} items={madeByItems} value={custom?.made_by ?? null} onChange={(next) => setServer({ made_by: custom?.made_by === next ? undefined : next })} />
              </Row>
            </div>
          ),
        }
      : mode === "paste"
        ? {
            id: "app",
            title: TOOL_DIALOG_COPY.paste.title,
            required: true,
            answer: null,
            uncounted: true,
            back: backToPicker,
            primary: { label: TOOL_DIALOG_COPY.paste.add(found.servers.length), onClick: () => void addPasted(), disabled: found.servers.length === 0 },
            render: () => (
              <div data-testid="pasted-config">
                <Block label={TOOL_DIALOG_COPY.paste.box} noRule>
                  <FieldArea id={`${uid}-config`} aria-label={TOOL_DIALOG_COPY.paste.box} phone={phone} rows={8} mono titled={false} value={pasted} onChange={(event) => setPasted(maskSecrets(event.target.value))} />
                  {found.problem ? <Alert>{found.problem === "unreadable" ? TOOL_DIALOG_COPY.paste.unreadable : TOOL_DIALOG_COPY.paste.none}</Alert> : null}
                </Block>
                {found.servers.length > 0 ? (
                  <Block label={TOOL_DIALOG_COPY.paste.count(found.servers.length)} testId="found-servers">
                    <BlockHead label={TOOL_DIALOG_COPY.paste.count(found.servers.length)} />
                    {found.servers.map((server) => (
                      <FoundRow
                        key={server.key}
                        mark={server.tool ? <ModelMark tool={server.tool.id} size={16} /> : <AppMark name={server.key} small />}
                        name={server.tool?.name ?? server.key}
                        line={[ranAtLabel(server.runsAt), commandLine(server), server.tool ? TOOL_DIALOG_COPY.paste.listed : null].filter(Boolean).join(" · ")}
                      />
                    ))}
                    {found.dropped.map((value) => (
                      <Hint key={`${value.server}-${value.name}`} testId="not-saved">
                        {TOOL_DIALOG_COPY.paste.notSaved(value.name)}
                      </Hint>
                    ))}
                  </Block>
                ) : null}
              </div>
            ),
          }
        : {
            id: "app",
            title: TOOL_DIALOG_COPY.questions.app,
            required: true,
            answer: service || null,
            render: () => (
              <Row id={`${uid}-tool`} label={TOOL_DIALOG_COPY.tool} group phone={phone} noRule>
                <ToolPicker
                  label={TOOL_DIALOG_COPY.tool}
                  value={custom ? custom.name : picked}
                  onChange={(next) => {
                    setCustom(null);
                    chooseTool(next);
                  }}
                  onEntry={(entry) => {
                    chooseTool(null);
                    setCustom(entry);
                    if (entry.kind === "server") {
                      setConnection("mcp");
                      if (entry.runs_at) setRunsAt(entry.runs_at);
                    }
                  }}
                  inBuild={inBuild}
                  phone={phone}
                  jobs={PICKER_JOBS.addTool}
                  placeholder={TOOL_DIALOG_COPY.selectTool}
                  field
                  extras={extras}
                />
              </Row>
            ),
          },
    {
      id: "connection",
      title: TOOL_DIALOG_COPY.questions.connection,
      answer: said && !sameParts(said, fills) ? [connectionLine(said), server && !isOfficial(server) ? server.name : null].filter(Boolean).join(" · ") || null : connection ? [CONNECTION_LABEL[connection], transport, server && !isOfficial(server) ? server.name : null].filter(Boolean).join(" · ") : null,
      render: () => (
        <>
          <Block noRule testId="tool-connection">
            <BlockHead label={TOOL_DIALOG_COPY.connected} />
            <ChoiceGrid<ToolConnection> label={TOOL_DIALOG_COPY.connected} items={choices} value={connection} onChange={chooseConnection} phone={phone} allowClear />
            {all ? null : (
              <span>
                <TextLink phone={phone} onClick={() => setAll(true)}>
                  {TOOL_DIALOG_COPY.showAll(offered.length)}
                </TextLink>
              </span>
            )}
          </Block>
          {connection === "mcp" ? (
            <Row id={`${uid}-transport`} label={TOOL_DIALOG_COPY.transport} group phone={phone} top>
              <SegmentedField<ToolRunsAt> label={TOOL_DIALOG_COPY.transport} phone={phone} items={TRANSPORTS} value={runsAt} onChange={(next) => setRunsAt((current) => (current === next ? null : next))} />
            </Row>
          ) : null}
          {asksServer ? (
            <Row id={`${uid}-which-server`} label={TOOL_DIALOG_COPY.whichServer} phone={phone} noRule>
              <ServerField
                id={`${uid}-which-server`}
                phone={phone}
                own={ownServer ? { tool: ownServer.tool.id, label: TOOL_DIALOG_COPY.ownServer(ownServer.tool.name, ownServer.host), said: own } : null}
                link={link}
                onLink={(next) => {
                  setLink(next);
                  if (!next.trim()) setOwn(true);
                }}
              />
              {linked?.dropped.map((name) => (
                <Hint key={name} testId="link-not-saved">
                  {TOOL_DIALOG_COPY.linkNotSaved(name)}
                </Hint>
              ))}
            </Row>
          ) : null}
          <Block noRule={!detail} testId="connection-detail">
            <span>
              <TextLink phone={phone} aria-expanded={detail} onClick={() => setDetail((now) => !now)}>
                {detail ? TOOL_DIALOG_COPY.lessDetail : TOOL_DIALOG_COPY.moreDetail}
              </TextLink>
            </span>
            {detail ? <ConnectionPartsFields parts={parts} onChange={chooseParts} phone={phone} /> : null}
            <Hint>{PARTS_COPY.byHand}</Hint>
          </Block>
        </>
      ),
    },
    ...(choicesOfModels ? [modelsQuestion(choicesOfModels)] : []),
    {
      id: "did",
      title: TOOL_DIALOG_COPY.questions.did,
      answer: [did.trim() || null, access ? TOOL_ACCESS_LABEL[access] : null].filter(Boolean).join(" · ") || null,
      render: () => (
        <>
          <Row id={`${uid}-did`} label={TOOL_DIALOG_COPY.did} phone={phone} noRule>
            {phone ? (
              <FieldArea id={`${uid}-did`} phone rows={3} value={did} maxLength={TOOL_SCOPES_MAX} onChange={(event) => setDid(event.target.value)} />
            ) : (
              <FieldInput id={`${uid}-did`} phone={phone} value={did} maxLength={TOOL_SCOPES_MAX} placeholder={TOOL_DIALOG_COPY.didPlaceholder} onChange={(event) => setDid(event.target.value)} />
            )}
          </Row>
          <Row id={`${uid}-permissions`} label={TOOL_DIALOG_COPY.canDo} group phone={phone} top>
            <SegmentedField<ToolAccess>
              label={TOOL_DIALOG_COPY.canDo}
              phone={phone}
              items={TOOL_ACCESSES.map((value) => ({ value, label: TOOL_ACCESS_LABEL[value] }))}
              value={access}
              onChange={(next) => setAccess((current) => (current === next ? null : next))}
            />
          </Row>
        </>
      ),
    },
    {
      id: "account",
      title: TOOL_DIALOG_COPY.questions.account,
      answer: account ? TOOL_ACCOUNT_LABEL[account] : null,
      render: () => (
        <Block noRule testId="tool-account">
          <ChoiceRows<ToolAccount> label={TOOL_DIALOG_COPY.account} name={`${uid}-account`} phone={phone} value={account ?? ("" as ToolAccount)} onChange={setAccount} rows={TOOL_ACCOUNTS.map((value) => ({ value, label: TOOL_ACCOUNT_LABEL[value] }))} />
        </Block>
      ),
    },
    {
      id: "needs",
      title: TOOL_DIALOG_COPY.questions.needs,
      answer: needs || null,
      render: () => (
        <>
          <Row id={`${uid}-plan`} label={TOOL_DIALOG_COPY.plan} phone={phone} noRule>
            <FieldInput id={`${uid}-plan`} phone={phone} value={plan} maxLength={TOOL_PLAN_MAX} placeholder={TOOL_DIALOG_COPY.planPlaceholder} onChange={(event) => setPlan(event.target.value)} />
          </Row>
          <Block label={TOOL_DIALOG_COPY.setup} testId="tool-setup">
            <BlockHead label={TOOL_DIALOG_COPY.setup} htmlFor={`${uid}-setup`} />
            <FieldArea id={`${uid}-setup`} phone={phone} rows={3} value={setup} placeholder={TOOL_DIALOG_COPY.setupPlaceholder} onChange={(event) => setSetup(event.target.value)} />
            <Hint testId="setup-key-hint">{TOOL_DIALOG_COPY.setupKeyHint}</Hint>
          </Block>
          <Block label={TOOL_DIALOG_COPY.alternatives} testId="tool-alternatives">
            <BlockHead label={TOOL_DIALOG_COPY.alternatives} />
            {alternatives.length > 0 ? (
              <TagList label={TOOL_DIALOG_COPY.alternatives}>
                {alternatives.map((name) => (
                  <RemovableTag key={name} removeLabel={TOOL_DIALOG_COPY.removeAlternative(name)} phone={phone} onRemove={() => setAlternatives((now) => now.filter((other) => other !== name))}>
                    {name}
                  </RemovableTag>
                ))}
              </TagList>
            ) : null}
            <ToolPicker
              label={TOOL_DIALOG_COPY.alternatives}
              value={null}
              onChange={(next) => {
                if (!next) return;
                const name = (toolName(next) ?? next).trim();
                setAlternatives((now) => (now.some((other) => other.toLowerCase() === name.toLowerCase()) || now.length >= TOOL_ALTERNATIVES_MAX || name.toLowerCase() === service.toLowerCase() ? now : [...now, name]));
              }}
              inBuild={inBuild}
              phone={phone}
              jobs={PICKER_JOBS.addTool}
              placeholder={TOOL_DIALOG_COPY.selectAlternatives}
              small
            />
          </Block>
        </>
      ),
    },
  ];

  const more = edit?.after ? edit.after(input()) : null;

  return (
    <ProgressionWindow<null, Held>
      where={edit ? edit.title : TOOL_DIALOG_COPY.title}
      eyebrow={edit?.eyebrow}
      place={edit?.place}
      nav={edit?.nav}
      scopeKey={edit?.id}
      questions={questions}
      answers={null}
      held={Boolean(edit)}
      start={start}
      more={more}
      moreLabel={TOOL_DIALOG_COPY.moreDetail}
      snapshot={snapshot}
      restore={restore}
      isDirty={() => JSON.stringify(input()) !== opened.current}
      onSave={() => {
        if (!service.trim()) return;
        const note = preparedDescription(description).text;
        const entry = input().custom;
        if (entry && !edit) void saveCustomEntry(entry);
        // RT-04: another server is kept for reuse, like one added by hand.
        if (linkedServer && linkedServer !== seedServer && asksServer) void saveCustomEntry(linkedServer);
        if (edit) edit.onSave(input());
        else onAdd?.({ ...input(), ...(note ? { note } : null) });
        onClose();
      }}
      onClose={onClose}
      testId={edit ? "edit-tool-dialog" : "add-tool-dialog"}
      describe={edit ? undefined : { kind: "tool", text: description, onText: setDescription, apply: applyFound }}
    />
  );
}

export function AddToolDialog({ open, onOpenChange, onAdd, inBuild, seed, edit, start }: AddToolDialogProps) {
  const phone = useIsPhone();
  if (!open) return null;
  return <Form inBuild={inBuild} seed={seed} edit={edit} start={start} onAdd={onAdd} onClose={() => onOpenChange(false)} phone={phone} />;
}

export default AddToolDialog;
