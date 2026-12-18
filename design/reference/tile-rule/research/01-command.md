<!-- Perplexity research, 18 December 2026. Signed upload links removed. -->

## Executive summary

Add a **Command** tile, but define it as “a command that was run, with whatever output was recorded”—not as a miniature run report, a check result, or a terminal replay.

Its main home should be among the things that came back from a prompt step. The same tile should work inside a Manual step when the builder ran the command. Who requested the command is a fact about the occurrence, not a reason to create two tile kinds.

The strongest argument for a separate tile is structural: coding harnesses already distinguish executable commands and their returned output from file edits and conversational text. Codex exposes a `command_execution` item; Claude Code exposes Bash inputs and results; Jupyter associates executable source with recorded outputs. These are close matches to the missing piece in your model. [github](https://github.com/openai/codex/blob/main/sdk/typescript/src/items.ts)

The strongest argument against your current proposal is that importing every command would make a build less readable. Session-sharing tools preserve an execution history; OpenBuilds needs to help someone follow and reuse selected work. Keep the records available during review, but do not turn every `ls`, search, polling request and repeated install into a published tile.

My recommendation is:

- One occurrence per tile; one shell invocation may contain several chained commands.
- Command text is the only required content. Output may be missing, withheld or genuinely empty.
- Keep output folded, but distinguish folding from source truncation, builder omissions and redaction.
- Keep exit code and duration as neutral facts, never success badges.
- Link to a Check when there is an actual check to describe; do not make every test command create a Check.
- Copying or adding to a draft must never imply execution.
- Redact before public persistence, not merely in the display.

### Scope and source dates

All cited sources were checked on **18 December 2026**. That is the access date throughout this report, not necessarily the source’s publication date. Vendor documentation and repository default branches are moving targets; the format recommendations below distinguish documented fields from inference.

There is good evidence that command/output records are a normal part of agentic coding. There is not good evidence here for a numerical comparison between non-programmer “vibe coders” and professional developers. Treat that population question as unresolved, not as permission to substitute developer-tool adoption statistics.

## 1. Reality: what actually appears in AI builds

### Commands are part of the working conversation

The useful unit is usually:

> The user asked for something → the harness requested a command → the execution environment returned output → the model continued.

Claude’s tool protocol explicitly separates the requested command from the returned `tool_result`, linked to the originating tool call. Codex’s public TypeScript SDK represents a command execution with `command`, `aggregated_output`, optional `exit_code`, and `status`. [github](https://github.com/openai/codex/blob/main/sdk/typescript/src/items.ts)

This matters because a command is neither just source code nor just something the assistant said. It is an action in the middle of the work, with potentially useful text coming back.

Commands also occur outside local professional development. Simon Willison’s public account of ChatGPT containers shows Bash execution and package installation inside ChatGPT, illustrating that command execution can sit behind a conversational interface rather than a developer’s terminal. That example establishes the interface pattern, not how frequently novices use it. [simonwillison](https://simonwillison.net/2026/Jan/26/chatgpt-containers/)

### Public examples worth learning from

| Public example, checked 18 December 2026 | What it establishes | Design implication |
|---|---|---|
| Simon Willison’s `claude-code-transcripts` release write-up includes a lengthy, 12-page session example, links transcripts for changes to the tool itself, and describes asking Codex to run `npx prettier` while investigating JavaScript. | Builders publish the commands surrounding real development work, not just finished prompts or code. [simonw.substack](https://simonw.substack.com/p/a-new-way-to-extract-detailed-transcripts) | A command can explain how the builder inspected, transformed or understood something—not only how they tested it. |
| `masonc15/codex-transcript-viewer` renders each tool call’s command or arguments and output; long outputs initially show 2,000 characters, with expansion. | A command/output pair is independently readable in a shared transcript. [github](https://github.com/masonc15/codex-transcript-viewer) | Reuse the pairing and progressive disclosure, but not its green/red outcome coloring. |
| SpecStory saves coding-agent conversations to local Markdown and supports sharing; its current CLI documents default secret redaction using the Betterleaks ruleset. | Session preservation and public sharing already require a sanitization layer. [github](https://github.com/specstoryai/getspecstory/blob/dev/specstory-cli/README.md) | A proposal importer must handle privacy before publication, not delegate it entirely to the builder. |
| A Codex issue reports `aggregated_output` being empty even though output deltas were streamed. | An empty saved field need not mean the command printed nothing. This is a reported failure mode, not evidence that every current version is affected. [github](https://github.com/openai/codex/issues/10141) | Record capture completeness separately from content. |
| A Codex issue documents nested command results being truncated by an outer output budget. | Output may be incomplete before OpenBuilds receives it. Again, this is a public report, not a universal behavior claim. [github](https://github.com/openai/codex/issues/33402) | “Show all” must mean all recorded output, not all output that ever existed. |

Willison’s collection of mostly LLM-built HTML/JavaScript tools also publishes a colophon with commit messages and transcripts. This is a useful adjacent model: shared process attached to a usable artifact, rather than a log presented as proof. It remains a technically experienced builder’s example, not a representative novice sample. [tools.simonwillison](https://tools.simonwillison.net/)

### How common is it for your audience?

The defensible conclusion is narrower than “everyone needs this.”

- For people using terminal-capable coding agents, commands are a built-in part of the supported workflow. Claude Code documents Bash execution; Codex documents command-execution events; Copilot documents local and cloud command execution. [claude](https://code.claude.com/docs/en/agent-sdk/typescript)
- For people working mainly through browser-based conversations, commands may exist behind the interface, may not be visible, or may not survive the available export. Copilot’s SDK, for example, distinguishes persisted events from ephemeral live terminal output. [github](https://docs.github.com/en/enterprise-cloud@latest/copilot/how-tos/copilot-sdk/features/streaming-events)
- Professional developers and non-programmers can use the same execution mechanisms. The sources reviewed do not quantify how their frequency, attention to output, or sharing behavior differs.

My product inference: demand will track the harness and task more reliably than the label “vibe coder.” A non-programmer debugging a deployment may need one command desperately; a professional sharing a visual prototype may need none.

Make Command easy to import and optional to encounter. Do not make it another form every builder must fill.

## 2. Should it be a tile?

### Recommendation: a distinct tile kind, not a new size of piece

Your four sizes should stay unchanged. Command is content inside a Step, not a fifth structural level.

| Option | Assessment |
|---|---|
| Separate Command tile | Best fit. It gives the command/output pair an address, copy behavior, discussion target and provenance without pretending it is written code. |
| Code variant | Technically workable, but conceptually muddles “text to edit” with “an invocation that happened.” Use shared code-rendering components internally, not the same public meaning. |
| State on a Step | Too coarse. One prompt can cause several commands, some concurrent, with different outputs. |
| Session field | Appropriate for defaults such as environment, but loses sequence and the relationship to the prompt that caused the command. |
| Manual step only | Incorrect for agent-requested commands and awkward for mixed human/agent work. |
| Nothing; leave it in transcript text | Cheapest, but loses precise reuse, linking, folding and safe-copy behavior. |

The decisive benefit is not “another fact we can collect.” It is that someone can point to the exact invocation that installed a dependency, exposed a problem, generated a file or deployed an application.

### What comparable tools get right—and what not to copy

| Tool category | Existing pattern | Borrow | Do not borrow |
|---|---|---|---|
| Harness UI and event formats | Commands and results appear as tool activity inside a conversation. Codex has a dedicated command-execution item. [github](https://github.com/openai/codex/blob/main/sdk/typescript/src/items.ts) | Pair invocation and response; preserve source IDs. | Treat a tool’s completion status as the quality of the build. |
| Claude/Codex transcript sharing | HTML transcripts expose detailed tool activity; Codex viewers offer search, filtering and expandable output. [github](https://github.com/simonw/claude-code-transcripts) | Addressable detail and progressive disclosure. | Publish an undifferentiated transcript as the main build experience. |
| SpecStory | Git-friendly Markdown histories, sharing, and redaction. [github](https://github.com/specstoryai/getspecstory/blob/dev/specstory-cli/README.md) | Preserve readable source material and sanitize exports. | Assume a readable export retains every native field. |
| Copilot sharing/capture | Live SDK output includes ephemeral `tool.shell_output`; it is not replayed after resume. [github](https://docs.github.com/en/enterprise-cloud@latest/copilot/how-tos/copilot-sdk/features/streaming-events) | Make missing capture explicit. | Assume a resumed or shared conversation is a full terminal record. |
| Aider history | `/run` optionally adds output to chat; `/test` adds output on non-zero exit; `/git` excludes output from chat. [aider](https://aider.chat/docs/usage/commands.html) | Respect what the source actually retained. | Interpret missing output as silence or success. |
| Observability | Langfuse records tool observations with inputs, outputs, timing and parent context. [langfuse](https://langfuse.com/docs/observability/sdk/instrumentation) | Keep parent/child relationships and source metadata. | Import evaluation machinery, latency dashboards or scores. |
| Notebooks | Code cells associate executable source with typed outputs; metadata can mark output collapsed or scrolled. [nbformat](https://nbformat.readthedocs.io/en/latest/format_description.html) | Keep command and recorded output together. | Imply that reading or copying the cell reruns it. |
| CI/workflows | GitHub and GitLab support expandable log groups; GitHub supports searching and downloading job logs. [github](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-commands) | Structured folding and access to recorded detail. | Pipeline status conventions and build-wide “passed” presentation. |

Aider is particularly instructive: conversation history is selective by design. A successful `/test` may contribute no output to the chat, whereas a failing one does. An importer that ignores those semantics will invent misleading completeness. [aider](https://aider.chat/docs/usage/commands.html)

## 3. Proposed design

The following is a product recommendation, not a claim about existing OpenBuilds behavior.

### Name and meaning

Use Command as the tile name.

Composer action:

> Add a command you ran

Hint:

> The terminal command and any output you kept.

Avoid “Run,” which is ambiguous with your rejected proof model, and “Terminal,” which suggests a whole terminal session. Avoid using “Bash” as the generic name: the content may come from PowerShell or another shell.

### Where it sits

| Situation | Placement |
|---|---|
| AI requested the command while answering a prompt | A tile that came back from that Step. |
| Builder ran it independently | Inside a Manual step. |
| Builder pasted an earlier command and its output to help the AI | Sent with the later Step, preferably as a reference to the original tile. |
| Command installed or configured something before the first prompt | Record the occurrence in an initial Manual/setup step if useful; reference it from setup rather than storing an event as a setup property. |
| Command is merely suggested, never recorded as run | Keep it in prompt/code/text content. Do not create a completed Command occurrence. |

Use the same tile for human- and agent-requested commands. In Facts, call the distinction “Requested by,” not “Executed by”: in client-tool architectures, the model requests an action and the client environment actually executes it. Claude documents this distinction explicitly. [platform.claude](https://platform.claude.com/docs/en/agents-and-tools/tool-use/bash-tool)

An approval click does not turn an agent-requested command into a builder-requested one.

### Sections in the existing window order

Keep your global order unchanged:

| Section | Required? | One-line hint |
|---|---|---|
| Inputs | No | “Link the earlier work this command used.” |
| Command | Yes | “Paste the command as it was run, including flags.” |
| Output | No | “What it printed; leave out anything private.” |
| Outputs | No | “Link files or other pieces this command produced.” |
| Facts | No builder entry required | “Where it ran and what the record says happened.” |
| More details | No | “Add context someone would need to try it.” |

There are only two substantive content fields: command and output.

Put these compact facts together rather than asking separate questions:

- Requested by: AI, builder, automation, unknown.
- Where: environment label and folder, when known.
- End: recorded exit code, interrupted, timed out, or end not recorded.
- Duration: only when available.
- Source: imported from the relevant session, pasted, or typed.

Within More details, offer an optional note, shell/platform override and relevant setup reference. Inherit session context where applicable, but label inherited values.

Do not require the builder to answer all missing facts. Your existing Not recorded, Unknown, Not applicable and Not shared states are sufficient.

Separately, maintain system-owned output conditions:

- Capture completeness: complete, partial, unknown.
- Publication treatment: unmodified, redacted, excerpted, withheld.

Those are not interchangeable. Output can be completely captured and deliberately excerpted, or already partial before the builder sees it.

### A filled example

Illustrative example—not a transcript of an observed build:

> Step 6: “Fix the CSV upload so blank lines are ignored.”
>
> 6.3 · Command · Came back from Step 6

Command:

```sh
npm run test -- src/lib/parseCsv.test.ts
```

Output:

```text
> neighbourhood-directory@0.1.0 test
> vitest run src/lib/parseCsv.test.ts

 ❯ src/lib/parseCsv.test.ts (3 tests | 1 failed)
   × ignores blank lines
     AssertionError: expected 3 to equal 2

 Test Files  1 failed (1)
      Tests  1 failed | 2 passed (3)
```

Facts:

- Requested by: Claude Code.
- Where: local machine · project root.
- End: exit code 1.
- Duration: 1.8 seconds.
- Source: imported session.

Inputs:

- 6.2 · Code · CSV parser changes.

Outputs:

- None linked.

Related Check:

- “Blank lines are ignored when importing a CSV.”

Folded on the build page:

> 6.3 · Command · Came back from Step 6  
> `npm run test -- src/lib/parseCsv.test.ts`  
> Local · project root · Exit code 1 · Output recorded

Open:

Inputs first, full command, expandable output, Outputs, then Facts. No red failure banner, green tick or “build failed” conclusion. The terminal text can say what the test runner printed without OpenBuilds adopting it as a claim about the whole build.

A relationship to the Check should appear as “Used for: Blank lines are ignored…” rather than forcing the Check into Inputs or Outputs when neither relationship is true.

## 4. Folding and trimming without losing the useful part

### First distinguish four different operations

1. Folding hides content that is still available.
2. Source truncation means some output never reached OpenBuilds.
3. Excerpting deliberately publishes only selected recorded content.
4. Redaction removes sensitive values.

Current tools illustrate why these must remain distinct. The Codex viewer embeds recorded output and folds long displays; Claude Code documents middle-truncation markers in some error strings; Copilot documents live output that is never persisted. [github](https://github.com/masonc15/codex-transcript-viewer)

Never label all four “trimmed.”

### Recommended display behavior

These are starting design values to test, not research-derived optimums:

- Build page: show the command and one neutral fact line; keep output closed.
- Open tile: expand short output automatically.
- Longer output: show the first 10 and last 20 lines, with an explicit gap.
- Provide “Show all recorded output,” search, and “Copy recorded output.”
- Let the builder pin a diagnostic excerpt from the middle.
- Always preserve the full published command; visually collapse multiline commands rather than shortening the copied value.

A tail-only preview often preserves a final summary but can lose the original error. A head-only preview can preserve startup noise and lose the outcome. Head-and-tail is a reasonable generic default; builder-selected excerpts handle the exceptions without requiring an AI to rewrite the log.

Do not silently remove every line that looks repetitive. Fold repeated progress lines in the display, with a count, while retaining the sanitized recorded text if it is being published.

GitHub’s expandable groups and GitLab’s named collapsible sections are useful precedents for hiding bulk without changing its meaning. GitLab also supports sections collapsed by default. [github](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-commands)

### Very large output

Set an explicit publication-size limit. For a first version, a conservative configurable text limit is preferable to building terminal streaming and large-log infrastructure.

If the limit is exceeded:

- Ask the builder to publish an excerpt or a sanitized File attachment.
- Show “Excerpt: 42 of 8,104 recorded lines” only when those counts are known.
- If the source was already truncated, show “Source output was incomplete.”
- Do not upload an unredacted “full log” behind an otherwise redacted preview.

A source path such as `persistedOutputPath` is a pointer to possible additional material, not the material itself. Claude’s SDK exposes such paths and sizes; an importer must separately obtain and sanitize the file before offering it. [claude](https://code.claude.com/docs/en/agent-sdk/typescript)

## 5. What can fill it

### Field-by-field sourcing

| Field | Exact sources available | Inference/confirmation rule |
|---|---|---|
| Command | Claude Bash `tool_input.command`; Claude tool-use `input.command`; Codex `command_execution.command`. [code.claude](https://code.claude.com/docs/en/hooks) | Typed/pasted history requires builder confirmation that it was actually run. Never convert an assistant’s suggested command into an occurrence automatically. |
| Output | Claude `tool_result` or Bash output; Codex `aggregated_output`; supported saved Markdown sections; captured live events. [platform.claude](https://platform.claude.com/docs/en/agents-and-tools/tool-use/bash-tool) | Preserve source text after sanitization. Mark an AI summary as a note, not output. |
| Requested by | Assistant-originating tool call establishes agent request; explicitly human-requested records can establish builder request. [platform.claude](https://platform.claude.com/docs/en/agents-and-tools/tool-use/bash-tool) | Do not infer human authorship merely because permission was granted. Otherwise confirm or leave unknown. |
| Environment | An explicit source environment identifier or session context. | A folder name alone does not establish local versus cloud. Inherit only from known session context; otherwise ask optionally. |
| Folder | Claude hook `cwd` is recorded context; some commands include explicit directory changes. [code.claude](https://code.claude.com/docs/en/hooks) | Hook context is not guaranteed to be the effective directory of every subprocess. Do not implement shell inference by searching for the string `cd`. Confirm uncertain cases. |
| Exit code | Codex `exit_code`; Claude failure-hook documented `Exit code N` first line where present. [github](https://github.com/openai/codex/blob/main/sdk/typescript/src/items.ts) | Never infer zero from absent errors, empty output, or assistant prose. |
| End condition | Codex `status`; Claude `interrupted`, background-task and timeout-related fields; explicit failure records. [github](https://github.com/openai/codex/blob/main/sdk/typescript/src/items.ts) | “Completed,” “process exited,” and “background task launched” are different conditions. Preserve that distinction. |
| Duration | Claude hook/SDK `duration_ms` when present. [code.claude](https://code.claude.com/docs/en/hooks) | Do not substitute configured timeout. If deriving from timestamps, label it elapsed time and ensure both refer to the same execution. |
| Parent Step | Source call/turn identity and session chronology. Claude results reference their call; Codex events carry item IDs. [platform.claude](https://platform.claude.com/docs/en/agents-and-tools/tool-use/bash-tool) | Match identifiers first. Do not pair parallel results using proximity alone. |
| Inputs/Outputs | Explicit references and available artifact records. | A mentioned filename is only a suggested link. Require actual artifact identity or builder confirmation before asserting production/use. |
| Note | An imported tool description or builder text. Claude documents optional Bash `description`. [code.claude](https://code.claude.com/docs/en/hooks) | Treat descriptions as statements of intent, not evidence of effects. |

### Important December 2026 corrections

Do not hard-code “Claude Bash has stdout and stderr, therefore we have separate streams.”

The current Claude SDK documentation says Bash `stdout` contains the command’s stdout and stderr merged in order, while its `stderr` field contains notices added by the tool. Field names alone would lead to the wrong display. [claude](https://code.claude.com/docs/en/agent-sdk/typescript)

Likewise, do not take a surrounding process’s exit code as the inner command’s exit code. Claude documents cases where a non-interactive invocation exits with code zero before a background command finishes. [code.claude](https://code.claude.com/docs/en/headless)

The failure-hook documentation also distinguishes a command that exited from a shell process that could not start. Only some failures have the documented `Exit code N` prefix; the rest of the error text is display text, not a stable structured schema. [code.claude](https://code.claude.com/docs/en/hooks)

### Native formats versus sharing formats

For the first implementation, support exact command extraction from the formats you have inspected and can fixture-test:

- Claude tool-use/result messages and documented hooks.
- Codex `exec --json` events and its documented command-execution item.
- Recognized transcript/Markdown export versions, with weaker completeness guarantees.

Codex `exec --json` is an event interface; local rollout files are another ingestion surface. Do not assume one parser or one schema covers both simply because both use JSONL. The official non-interactive documentation describes the event stream, while transcript-sharing tools separately consume local session files. [github](https://github.com/masonc15/codex-transcript-viewer)

For Aider, preserve the capture semantics of `/run`, `/test` and `/git`. A Markdown conversation is not automatically a terminal history. [aider](https://aider.chat/docs/usage/commands.html)

For Copilot SDK capture, `tool.shell_output` is append-only and ephemeral. It carries `toolCallId`, text and an optional stream designation; `"terminal"` means merged PTY output whose original stdout/stderr separation cannot be recovered. Subscribe to one representation during the migration from `tool.execution_partial_result`, or duplicate text can appear. [github](https://docs.github.com/en/enterprise-cloud@latest/copilot/how-tos/copilot-sdk/features/streaming-events)

I would leave Gemini, v0 and other source-specific adapters as explicit implementation follow-ups rather than repeat the earlier export research or promise exact fields not validated here.

## 6. Links, classification and AI composition

### Inputs and Outputs

Recommended relationship rules:

- Inputs point to earlier artifacts actually used: a repository snapshot, script, dataset or file.
- Outputs point to artifacts actually captured or explicitly linked.
- Printed text stays inside Command; it is not automatically a second Text output tile.
- File changes belong in Code/File tiles, linked to the command where appropriate.
- A deployment link may be an output of a deployment command, but the build still has only its one overall Result.
- The parent Step relationship comes from containment; it need not be duplicated as an Input.

Do not infer that a command produced a file solely because it could have done so. The command text describes an invocation, not a complete filesystem change record.

### Check relationship

Keep purpose separate from execution:

> Check: what was examined.  
> Command: what was invoked and what was recorded.

One Check may reference several Command occurrences. One command may support multiple checks, or none.

A command named `npm test` can propose a Check link, but should not automatically manufacture a claim about what was checked. Where the intended check is not recorded, just publish the command.

Do not require a separate Check tile for a simple test invocation. Add it when describing the intended behavior, method or scope helps a reader.

### Classification

A Command should not automatically change:

- Autonomy.
- Build method.
- Approval gates.
- Stack.
- Retrieval/RAG.
- Verification or “works” state—there should be no such derived state.

An agent-requested shell command does not establish autonomous decision-making or approval policy. Likewise, `curl` does not establish retrieval, and a string mentioning a package does not establish that the package is part of the application.

Commands may propose stack suggestions for confirmation, but established Repository, Code and configuration records should remain the stronger source.

### AI composing a build through the connector

Use the connector to propose selected, source-linked occurrences:

1. Extract candidate invocations and match results by source ID.
2. Consolidate updates to the same execution; keep actual retries separate.
3. Preserve ordering, including background commands whose final output arrives later.
4. Sanitize command, output and metadata before creating publishable content.
5. Associate each occurrence with its originating Step.
6. Suggest relevant artifact and Check links.
7. Let the builder keep, fold or hide the proposals.

Do not have the connector execute anything to “complete” missing fields.

Default selection should be editorial, not exhaustive: propose commands that explain setup, a meaningful change, a breakage, a fix, a generated artifact or deployment. Fold routine inspection and repetitive polling unless the builder wants them.

Keep the reason for the suggestion private to the review interface:

> “Suggested because the next prompt discusses this error.”

Do not turn it into a public importance score.

### Copy and rebuild behavior

- Copy copies the sanitized command, not output mixed into executable shell text.
- A separate “Copy output” action copies recorded output.
- Missing secrets become named replacement variables, never usable credentials.
- Adding to a draft preserves `source_ref` and credit, while clearly retaining its status as a source-build occurrence.
- Editing a copied command makes it an adaptation, not a record that the new builder ran it.
- Rebuild from here never executes automatically.

That distinction prevents an imported historical occurrence from silently becoming a claim about a new build.

## 7. Risks and controls

### Secrets and personal data

Inspect the whole tile and its attachments, not only output.

| Surface | Examples to remove or review |
|---|---|
| Command | Inline tokens, `Authorization` headers, database URLs, passwords, private URLs, sensitive shell assignments. |
| Output | Environment dumps, request/response bodies, cookies, credentials, personal records, private repository content. |
| Paths | Usernames in home directories, client names, sensitive project/folder names. |
| Metadata | Raw working directories, log-storage paths, source URLs and filenames. |
| Attachments | Full logs, screenshots and artifacts containing material absent from the preview. |

Do not remove all environment values indiscriminately: `NODE_ENV=production` can be useful context. Remove sensitive values and unnecessary personal identifiers; preserve non-sensitive configuration.

Prefer project-relative paths. If a username is unnecessary, replace the home-directory prefix consistently, while making clear that the published text was edited.

GitHub warns that secret masking relies heavily on matching known values and can fail with structured or transformed data; it also notes that secrets can reach either stdout or stderr. Its guidance includes rotating exposed secrets, not simply hiding a later display. [github](https://docs.github.com/actions/security-guides/security-hardening-for-github-actions)

SpecStory’s default credential redaction is a useful baseline, not a guarantee of safe publication. Langfuse’s client-side masking provides the stronger architectural lesson: redact before sensitive trace data leaves the originating application where possible. [github](https://github.com/specstoryai/getspecstory/blob/dev/specstory-cli/README.md)

Recommended pipeline:

> Local/connector sanitization where available → server-side safety pass → private review → sanitized public record.

Do not promise “secret-free.” Explain that automatic redaction can miss things, and make full-text review available.

### Terminal and rendering hazards

Render terminal output as untrusted text, not HTML. Neutralize terminal control sequences and unsafe links rather than replaying them in a privileged terminal emulator.

Copilot explicitly warns that terminal output can contain control sequences and requires normal terminal-text handling. [github](https://docs.github.com/en/enterprise-cloud@latest/copilot/how-tos/copilot-sdk/features/streaming-events)

For your scope, a safe text renderer with limited styling is sufficient. A full interactive terminal replay would add complexity without materially improving reuse.

### False impressions of proof

Avoid:

- Green/red tile chrome based on exit code.
- “Verified,” “working,” “passed build” or “successful deployment” labels.
- Automatic outcomes synthesized from logs.
- Promoting command counts or test totals into build-level claims.

Use literal wording:

- “Exit code 0.”
- “Output recorded.”
- “End not recorded.”
- “Interrupted.”
- “Source output incomplete.”

Show a short explanation in the details window when useful:

> This records a command and its captured output. It does not establish that the whole build is correct.

The distinction should come primarily from the product’s structure and language, not repeated warning banners.

## Conclusion

The idea deserves to exist, but the useful object is smaller than the proposal initially suggests.

Add a Command tile for a recorded invocation and its captured output. Put it under the Step that caused it, reuse it for commands the builder ran, and leave environment, end condition and timing as optional facts.

The critical design work is not collecting more execution metadata. It is preserving the boundaries between requested and run, recorded and missing, folded and removed, output and artifact, process completion and correctness.

Get those boundaries right, and Command fills a real gap: readers can copy the line they need, understand what came back, and discuss that particular moment without OpenBuilds becoming a run-verification platform.