/** TR-07: a workflow file as it is read, cleaned, said and changed by hand. */

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { workflowForStorage } from "../../../supabase/functions/_shared/format/workflow.ts";

import { completenessOf, removedKindLabel } from "./completeness";
import { outputEyebrowOf } from "./outputKind";
import { filePayloadOf, fileRefusal, graphPlacesOf, nodeTypeLabel, removedLines, toUseLine, toUseOf, workflowFactsOf, workflowFooterOf, type FileInput, type WorkflowFacts } from "./workflowFacts";
import { readWorkflow } from "./workflowFile";

const fixture = (name: string) => readFileSync(`supabase/functions/_shared/intake/readers/fixtures/${name}`, "utf8");
/** Built here, so no file holds a key. */
const TOKEN = ["xoxb", "4815162342", "AbCdEfGhIjKlMnOp"].join("-");
const HEADER = `Bearer ${"q8Zr2".repeat(6)}`;
const withKeys = (text: string) => text.split("__INLINE_TOKEN__").join(TOKEN).split("__AUTH_HEADER__").join(HEADER);

const read = (text: string) => {
  const found = readWorkflow(text);
  if (!found) throw new Error("not a workflow");
  return found;
};
const factsOf = (text: string): WorkflowFacts => {
  const { title, workflow, text: kept, secretsRemoved } = read(text);
  return workflowFactsOf({ title, workflow, text: kept, completeness: { secrets_removed: secretsRemoved } }) as WorkflowFacts;
};

describe("an n8n file read by hand", () => {
  const issue = withKeys(fixture("n8n-1.x-send-issue.json"));

  it("keeps the names and takes the token and the header out, counted", () => {
    const { text, workflow, secretsRemoved } = read(issue);
    expect(text + JSON.stringify(workflow)).not.toContain(TOKEN);
    expect(text + JSON.stringify(workflow)).not.toContain(HEADER);
    expect(Object.fromEntries(secretsRemoved.map((one) => [one.kind, one.count]))).toEqual({ slack_token: 1, authentication_header: 1 });
    expect(workflow.nodes.map((node) => node.credential).filter(Boolean)).toContain("Newsletter Notion");
    const facts = factsOf(issue);
    expect(removedLines(facts, removedKindLabel)).toContain("1 auth header removed from node 4");
  });

  it("says what to connect once for each credential, and which ids are the maker's own", () => {
    const rows = read(issue).workflow.to_use;
    expect(rows.filter((row) => row.action === "connect").map((row) => row.what)).toEqual(["Newsletter Notion", "Newsletter Mailchimp"]);
    expect(rows.filter((row) => row.action === "replace").length).toBeGreaterThan(0);
  });

  it("reads an id in n8n's picker and as a plain value, and never an expression", () => {
    const flow = {
      name: "Ids",
      connections: {},
      nodes: [
        { id: "a", name: "Get", type: "n8n-nodes-base.notion", parameters: { databaseId: { __rl: true, value: "1f0c8a77", mode: "list" }, pageId: "={{ $json.id }}" } },
        { id: "b", name: "Send", type: "n8n-nodes-base.mailchimp", parameters: { audienceId: "9ab31cd2", list: "weekly", sheetName: { __rl: true, value: "", mode: "id" } } },
      ],
    };
    expect(read(JSON.stringify(flow)).workflow.to_use).toEqual([
      { action: "replace", what: "Database ID", where: "a" },
      { action: "replace", what: "Audience ID", where: "b" },
    ]);
  });

  it("is null for JSON that is no workflow, and for text that is not JSON", () => {
    expect(readWorkflow('{"name":"config"}')).toBeNull();
    expect(readWorkflow("nodes: 5")).toBeNull();
  });
});

describe("a branching workflow's node list", () => {
  const facts = factsOf(fixture("n8n-1.x-branching.json"));

  it("keeps every branch, in words", () => {
    const at = (name: string) => facts.nodes.find((node) => node.name === name);
    expect(at("Which kind?")?.goes).toEqual(["output 1 goes to node 3", "output 2 goes to node 4", "output 3 goes to node 8"]);
    expect(at("Urgent?")?.goes).toEqual(["if false, goes to node 6"]);
    expect(at("Support form")?.goes).toEqual([]);
  });

  it("says where a branch stops", () => {
    const flow = workflowFactsOf({ workflow: { platform: "n8n", nodes: [{ key: "a", name: "Approved?", type: "Filter" }, { key: "b", name: "Send", type: "Mailchimp" }], edges: [{ from: "a", to: "b", label: "true" }], to_use: [], importable: true } });
    expect(flow?.nodes[0].goes).toEqual(["if false, stops"]);
  });

  it("puts each node under what leads to it, and a loop back moves nothing", () => {
    const places = graphPlacesOf(4, [{ from: 1, to: 2, label: "true" }, { from: 1, to: 3, label: "false" }, { from: 2, to: 4, label: null }, { from: 4, to: 1, label: null }]);
    expect(places).toEqual([{ at: 1, row: 0, column: 0 }, { at: 2, row: 1, column: 0 }, { at: 3, row: 1, column: 1 }, { at: 4, row: 2, column: 0 }]);
  });
});

describe("what a workflow says", () => {
  const payload = { title: "Send the issue", workflow: { platform: "n8n", nodes: [{ key: "1", name: "A", type: "n8n-nodes-base.httpRequest" }], to_use: [{ action: "connect", what: "Notion" }, { action: "connect", what: "Mailchimp" }, { action: "replace", what: "Database ID" }, { action: "replace", what: "Audience ID" }], importable: true } };

  it("in its line, its foot and its row under What you need", () => {
    const facts = workflowFactsOf(payload) as WorkflowFacts;
    expect(outputEyebrowOf({ type: "document", payload })).toBe("Workflow · n8n · 1 node");
    expect(workflowFooterOf(facts)).toEqual(["Connect Notion and Mailchimp"]);
    expect(toUseLine(facts)).toBe("Connect Notion and Mailchimp, then replace the database and audience IDs.");
    expect(facts.filename).toBe("send-the-issue.json");
    expect(toUseLine({ toUse: [] })).toBeNull();
  });

  it("spells a type in words", () => {
    expect(["n8n-nodes-base.scheduleTrigger", "@n8n/n8n-nodes-langchain.lmChatOpenAi", "n8n-nodes-base.httpRequest", "Schedule Trigger", "gmail"].map(nodeTypeLabel)).toEqual(["Schedule Trigger", "Lm Chat Open AI", "HTTP Request", "Schedule Trigger", "Gmail"]);
  });
});

describe("To use it, changed by hand", () => {
  const was = { title: "Send the issue", made_by: "s7", order: 1, summary: "Old", text: "{}", workflow: { platform: "n8n", nodes: [{ key: "n1", name: "A", type: "Notion" }], edges: [], to_use: [{ action: "connect", what: "Notion", where: "n1", note: "notionApi" }, { action: "replace", what: "Database ID", where: "n1" }], importable: true } };
  const input = (toUse: NonNullable<FileInput["workflow"]>["toUse"]): FileInput => ({ title: "Send the issue", description: "Sends it.", workflow: { platform: "n8n", toUse } });

  it("marks a row that was added or changed as the builder's, and leaves the file's own", () => {
    const next = filePayloadOf(input([{ action: "connect", what: "Notion", where: "n1", note: "notionApi" }, { action: "replace", what: "Database ID", where: "n1", note: "The newsletter's" }, { action: "supply", what: "A sender address" }]), was);
    expect(toUseOf(next.workflow)).toEqual([
      { action: "connect", what: "Notion", where: "n1", note: "notionApi" },
      { action: "replace", what: "Database ID", where: "n1", note: "The newsletter's", by: "builder" },
      { action: "supply", what: "A sender address", by: "builder" },
    ]);
    expect(next).toMatchObject({ made_by: "s7", order: 1, summary: "Sends it.", text: "{}", workflow: { importable: true, nodes: [{ key: "n1" }] } });
  });

  it("holds a workflow for a platform nobody reads yet", () => {
    const next = filePayloadOf({ title: "scenario.blueprint.json", description: null, workflow: { platform: "Make", toUse: [{ action: "connect", what: "Airtable" }] } }, { title: "scenario.blueprint.json", made_by: "s1" });
    expect(next.workflow).toEqual({ nodes: [], importable: false, platform: "Make", to_use: [{ action: "connect", what: "Airtable", by: "builder" }] });
    expect(workflowFactsOf(next)?.platformName).toBe("Make");
  });

  it("refuses a workflow with no platform and a row about nothing", () => {
    expect(fileRefusal({ title: "a.json", description: null, workflow: { platform: " ", toUse: [] } })).not.toBeNull();
    expect(fileRefusal(input([{ action: "connect", what: " " }]))).not.toBeNull();
    expect(fileRefusal(input([]))).toBeNull();
  });
});

describe("what is stored", () => {
  it("never holds a key, however the file came, and is the same the second time", () => {
    const dirty = { title: "Hook", workflow: { platform: "Make", nodes: [], to_use: [{ action: "supply", what: "Token", note: TOKEN }], importable: false }, text: JSON.stringify({ headers: [{ name: "Authorization", value: HEADER }] }) };
    const once = workflowForStorage(dirty);
    expect(JSON.stringify(once)).not.toContain(TOKEN);
    expect(JSON.stringify(once)).not.toContain(HEADER);
    expect(completenessOf(once).secrets).toEqual([{ kind: "authentication_header", count: 1 }]);
    expect(workflowForStorage(once)).toEqual(once);
  });

  it("leaves a file that is no workflow alone", () => {
    const plain = { title: "a.md", text: "words" };
    expect(workflowForStorage(plain)).toBe(plain);
  });
});
