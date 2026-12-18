<!-- Perplexity research, 18 December 2026. Signed upload links removed. -->

## Executive summary

Add a **Workflow** tile, implemented as a structured view over a reusable workflow artifact—not as a new session type, execution record, or graph editor.

It should hold a particular saved configuration: the n8n workflow, Make scenario, Zapier Zap, or ComfyUI graph that someone built, supplied, or adapted. Keep the platform-native file or sharing link central. Draw a graph when you can interpret the source faithfully; otherwise show a node list, source link, screenshot, or description without inventing structure.

The evidence supports three important distinctions:

1. A workflow definition is not the conversation that created it. Zapier explicitly supports conversational creation and editing of Zaps; ComfyUI separately distinguishes an editable graph from its execution-oriented API representation. These are different artifacts with different roles. [zapier](https://help.zapier.com/hc/en-us/articles/15703650952077-Use-the-power-of-AI-to-generate-Zap-workflows)
2. A workflow file is not a complete environment. Make recipients must connect their own accounts; ComfyUI graphs do not include model weights, input assets or custom-node packages. [make](https://help.make.com/blueprints)
3. A drawn connection does not always mean “then run this.” n8n connections include typed relationships such as `ai_languageModel`, and ComfyUI links connect output and input slots. Flattening either into a simple numbered recipe would lose meaning. [github](https://github.com/n8n-io/n8n/issues/25318)

Your proposal is right about the missing object, but too ambitious about the viewer and too optimistic about portability. “Draw the graph and show every node’s settings” should be a progressive capability, not the minimum viable feature.

For a one-person implementation, the priorities should be:

- Source artifact or native sharing link.
- Readable summary and node list.
- Requirements and replacements.
- Copy/download in the source platform’s format.
- Read-only graph previews for explicitly supported formats.
- No execution, automatic installation, compatibility score or “ready to run” claim.

### Research date and limits

All cited sources were checked on **18 December 2026**. This is the access date for each source, not a claim that every example was published that day. Documentation and repository branches can change.

The strongest evidence is official documentation, published schemas and public workflow examples. Public examples establish real practices, not their prevalence across all users. I found no defensible measurement comparing workflow sharing by non-programmer vibe coders with professional developers.

## 1. Reality: workflows are shared programs, not just attachments

### Four overlapping practices

These products support different kinds of work despite their common graph appearance.

| Platform | What the shared object represents | What reuse entails |
|---|---|---|
| n8n | Configured nodes, connections and workflow settings, including AI and application integrations. | Import configuration, reconnect credentials, and supply referenced resources. Current package exports can describe additional dependencies explicitly. [n8n](https://docs.n8n.io/build/manage-workflows/export-and-import) |
| Make | A scenario composed of modules, settings and mapped values. | Import a blueprint or copy a shared scenario, then establish the recipient’s connections. [make](https://help.make.com/blueprints) |
| Zapier | A Zap connecting triggers and actions; current documentation distinguishes Classic Zaps from newer AI/Workflow Manager Zaps. | Use the appropriate copying, template or import route for that product generation. The documented JSON backup route explicitly covers Classic Zaps. [zapier](https://help.zapier.com/hc/en-us/articles/22234847450893-Zap-workflows-quick-start-guide) |
| ComfyUI | A configured visual program for generation and processing. | Load the graph and supply models, custom nodes and input assets separately. [comfy](https://docs.comfy.org/) |

Do not treat these as four skins on one execution model. What they share is a reusable configuration artifact—not a universal workflow language.

### Public examples that reveal the actual need

#### n8n: the useful instructions are partly inside and partly outside the graph

The public “Human in the loop email response system” template describes receiving mail, converting it, summarizing it, drafting a response, requesting approval and sending the approved reply. Its setup instructions separately identify IMAP, SMTP and model credentials, while sticky notes inside the workflow explain configuration. [n8n](https://n8n.io/workflows/6082-human-in-the-loop-email-response-system-ai-imap/)

That is a good model for OpenBuilds: graph, explanation and requirements together. The graph alone does not explain the whole handoff.

Another public template, a multimodal Slack assistant, instructs builders to put a bot token directly into HTTP Request headers. This is a concrete reason not to assume that workflow exports contain only safe credential references. [n8n](https://n8n.io/workflows/9149-multimodal-slack-ai-assistant-with-voice-image-and-video-processing/)

#### Make: sharing has moved beyond sending JSON files

Make supports both blueprint files and public scenario pages. Its public sharing page includes modules, mapped settings, metadata and scenario notes, while recipients supply their own connections. The link can reflect subsequent changes without repeated export/import handoffs. [make](https://help.make.com/blueprints)

OpenBuilds therefore needs link-first support as well as file support. A mutable native link and an uploaded snapshot are useful, but they are not interchangeable.

#### ComfyUI/Civitai: dependency lists are often incomplete recollections

A Civitai builder’s “Workflow I use” post shares workflow JSON and videos of its creation, followed by a long list of installed custom-node packages. The author explicitly says that only some are used in the workflow, “if I remember correctly.” [civitai](https://civitai.com/articles/10130/workflow-i-use-3)

That is unusually useful evidence for your product. Builders often have the artifact but cannot confidently reconstruct its requirements. Do not solve this by asking them to type a more elaborate dependency form. Extract what the graph records, distinguish it from the surrounding installation, and ask about unresolved items.

A separate Civitai IPAdapter walkthrough shares downloadable JSON, describes four conceptual sections, and links the relevant node and model repositories. It also explains that the author adapted an earlier example workflow. That combination—artifact, explanation, dependencies and attribution—is very close to OpenBuilds’ intended reuse model. [civitai](https://civitai.com/articles/3099/combine-multiple-images-with-ipadapter-a-workflow-for-comfyui)

#### Official ComfyUI templates: requirements before execution

ComfyUI’s template browser exposes required model files, target folders and download sources. Its desktop requirements view can identify the nodes using each model before anything runs; gated models require a separate manual acquisition step. [comfy](https://docs.comfy.org/interface/features/template)

Borrow the requirements-to-node relationship. Do not borrow “installed/missing on your machine” states unless OpenBuilds actually knows the reader’s environment—which it currently does not.

### How common is this among your users?

The evidence supports availability and established practice:

- n8n publishes beginner-oriented AI workflow examples alongside more elaborate integrations. [n8n](https://n8n.io/workflows/9306-beginners-guide-to-workflow-automation-with-openai-langchain-and-api-integrations/)
- Make explicitly supports community-created public templates and scenario copying. [make](https://help.make.com/scenario-sharing)
- Zapier supports plain-language creation and editing through Copilot. [zapier](https://help.zapier.com/hc/en-us/articles/15703650952077-Use-the-power-of-AI-to-generate-Zap-workflows)
- ComfyUI and Civitai examples demonstrate graph remixing among visual-AI experimenters. [civitai](https://civitai.com/articles/3099/combine-multiple-images-with-ipadapter-a-workflow-for-comfyui)

It does not support a percentage or a reliable novice-versus-professional ranking.

My inference: workflow artifacts are especially relevant when the builder’s output is an automation or visual-generation pipeline. Occupation is a weaker predictor than task and platform. Make the feature easy to encounter through drops and links, not something every build must contain.

## 2. December 2026 formats: what travels, and what does not

### n8n: support workflow JSON, but notice the package format

Ordinary n8n workflow JSON remains an official export/import route. Official documentation warns that it includes credential names and IDs, that names can be sensitive, and that HTTP Request nodes imported from cURL may contain authentication headers. [n8n](https://docs.n8n.io/build/manage-workflows/export-and-import)

Public workflow records show the familiar structure:

- `nodes[]`: identifiers, names, node types, `typeVersion`, `parameters`, positions and credential references.
- `connections`: source-node names, connection types, output branches and destination nodes.
- Other fields can include `settings`, `pinData` and `meta`. [github](https://github.com/n8n-io/n8n/issues/25318)

These examples establish observable fields, not a promise that every export has an identical envelope.

A significant December 2026 addition to account for is n8n’s documented `.n8np` package format. It contains a root `manifest.json`, individual workflow files, workflow metadata and potentially other entities. The manifest records `packageFormatVersion`, `sourceN8nVersion` and requirements such as credentials, node types, sub-workflows, variables and data tables. [n8n](https://docs.n8n.io/build/manage-workflows/n8n-packages/package-format)

For OpenBuilds:

- Start with ordinary JSON.
- Recognize `.n8np` as a package, not an unknown file or a single graph.
- Let a package propose multiple linked pieces.
- Use manifest requirements when present rather than reconstructing them from names.

Do not generalize the package’s credential protections to arbitrary JSON. Packages have a documented policy for credential expression values; plain workflow parameters still require review. [n8n](https://docs.n8n.io/build/manage-workflows/export-and-import)

### Make: blueprint structure is not a flat nodes-and-edges array

Official Make documentation says blueprints contain modules, module settings and mapped values. They are JSON files or clipboard JSON; recipients still create their connections. The current help page also specifies an import size limit below 2 MB. [make](https://help.make.com/blueprints)

Public blueprint examples expose:

- Top-level `name` and `flow`.
- Module `id`, `module`, `version`, `parameters` and `mapper`.
- Layout under `metadata.designer`.
- Nested branches under `routes[].flow`. [gist.github](https://gist.github.com/helLf1nGer/ac8c7351411c65e660f700b575629947)

These are observed structures, including older examples—not a verified, comprehensive public schema for every current module.

Implications:

- Traverse nested routes rather than reading only `flow.length`.
- Treat mapping references separately from execution order.
- Preserve unfamiliar module fields.
- Never discard an unsupported branch merely to make a clean diagram.

### Zapier: do not promise one universal export adapter

The official JSON import/export article was updated on 8 December 2026 and explicitly covers Classic Zaps. It directs users of Zaps built with an AI tool or Workflow Manager elsewhere. Current glossary documentation also distinguishes the two creation routes. [zapier](https://help.zapier.com/hc/en-us/articles/8496308481933-Import-and-export-Classic-Zaps-in-your-Team-or-Enterprise-account)

There is an evidence conflict worth stating plainly: the export article’s title still says “Team or Enterprise,” while the retrieved body lists Free, Professional, Team and Enterprise. It also says import is unavailable during a free trial. I would not encode a universal plan restriction from this page without checking the actual account/product route. [zapier](https://help.zapier.com/hc/en-us/articles/8496308481933-Import-and-export-Classic-Zaps-in-your-Team-or-Enterprise-account)

Guided templates are another distinct handoff: creators configure editable fields and help text; recipients connect accounts, fill fields and publish their own Classic Zap. [zapier](https://help.zapier.com/hc/en-us/articles/43465487495181-Guided-templates)

Recommendation:

- Record `Zapier` plus the known product/export variant.
- Support native template/share links immediately.
- Only advertise parsed JSON support for inspected, fixture-tested variants.
- Do not invent field mappings for a supposedly stable universal Zapier graph schema; I did not establish one from authoritative documentation in this research.

### ComfyUI: distinguish editable workflow, API graph and image container

These are three different source forms.

| Source | What it records | Main limitation |
|---|---|---|
| UI workflow JSON | Nodes, links, positions, groups, widget values and other editor information. Current documentation covers schema 1.0 and legacy 0.4. [comfy](https://docs.comfy.org/specs/workflow_json) | Values may need node-specific schemas to interpret correctly. |
| API-format JSON | Node IDs mapped to `class_type`, named `inputs` and optional `_meta`; linked inputs reference another node and output slot. [comfy](https://docs.comfy.org/development/api-development/workflow-api-format) | Omits editor layout, colors, groups and other UI information. |
| PNG metadata | Standard fields `workflow` and `prompt`, stored as PNG text metadata when provided and enabled. [comfy](https://docs.comfy.org/development/api-development/workflow-metadata) | Either field may be absent; metadata is optional and untrusted. |

“Prompt” in this metadata is not just the user’s text prompt. It is the execution-oriented graph. [comfy](https://docs.comfy.org/development/api-development/workflow-api-format)

The 1.0 UI schema uses object-shaped links; legacy 0.4 is a separately documented format. Build explicit version adapters rather than assuming all links are positional arrays. [comfy](https://docs.comfy.org/specs/workflow_json)

Some current templates embed:

- `properties.cnr_id`.
- `properties.ver`.
- `properties.models[]`, containing names, URLs and directories.

The schema also documents model metadata at workflow level. These are valuable when present, not guaranteed completeness for arbitrary community graphs. [comfy](https://docs.comfy.org/specs/workflow_json)

Most importantly, none of these graph representations includes the model weights, input assets or custom-node packages themselves. [comfy](https://docs.comfy.org/development/api-development/workflow-metadata)

### Stability policy

Use “supported format version,” not “all exports supported.”

For every adapter, preserve:

- Detected platform and variant.
- Source format/version, when recorded.
- Parser version.
- What could be read.
- What remains uninterpreted.

Keep unknown fields in the sanitized downloadable artifact. A viewer can be incomplete without silently making the reusable source incomplete too.

## 3. Should Workflow be a tile, File variant, Result or Session?

### Recommendation: a semantic tile backed by file infrastructure

Give it its own public tile kind, but reuse your File storage, source metadata, permissions and download machinery.

Why not leave it as File? Because the reader’s main questions are not filename and size. They are:

> What does this connect? What must I supply? Where do I import it? Which settings do I replace?

Those questions recur across platforms. Make’s sharing instructions, Zapier’s guided templates and ComfyUI’s requirements browser all address them explicitly. [make](https://help.make.com/scenario-sharing)

| Alternative | Judgment |
|---|---|
| Workflow tile | Best public meaning; can support files, links and partial descriptions. |
| File variant | Good internal implementation; insufficient as the only reader-facing identity. |
| Result kind | Workflow can be the build’s Result, but intermediate and reused versions also need a home. |
| State on a Step | Wrong level: one Step can supply, create or alter multiple workflows. |
| Session | Wrong object: configuration does not establish a conversation or its chronology. |
| Nothing beyond a file | Acceptable temporary fallback, but misses the most useful reuse context. |

A Result should reference the Workflow tile when the workflow is what the build made. Do not create two competing copies of the artifact.

### What comparable tools teach

- Workflow editors preserve configuration and expose node-level settings; Zapier’s visual editor lets readers inspect steps in the context of the whole flow. [zapier](https://help.zapier.com/hc/en-us/articles/16722578092429-Use-the-editor-to-build-and-view-your-Classic-Zaps)
- Sharing tools emphasize copying and reconnecting accounts, not reconstructing the author’s conversation. [make](https://help.make.com/scenario-sharing)
- ComfyUI distinguishes the editable graph from the API representation and from the runtime environment. RunComfy goes further by separately packaging graphs with models, libraries and custom nodes. OpenBuilds should describe that distinction, not attempt to provide that environment. [comfy](https://docs.comfy.org/development/api-development/workflow-api-format)
- Notebook formats associate source with recorded outputs; observability tools associate tool observations with runtime input/output and timing. Neither is a reason to merge a workflow definition with a run history. [readthedocs](https://nbformat.readthedocs.io/en/latest/format_description.html)

Borrow read-only inspection and dependency explanation. Do not build an editor, execution engine, environment packager or observability console.

## 4. Proposed design

Everything in this section is a product recommendation.

### Name and placement

Use Workflow as the shared name, with the platform’s own term underneath:

- n8n workflow.
- Make scenario.
- Zapier Zap.
- ComfyUI workflow.

“Graph” is useful technical language, but it should not be the primary name.

| Situation | Placement |
|---|---|
| Existing workflow supplied to an AI | Sent with the Step. |
| AI creates or changes a workflow | Made by the Step. |
| Builder creates or edits it manually | Inside a Manual step. |
| Workflow is present before work starts | Referenced from session setup; keep its actual artifact address. |
| Workflow is the overall deliverable | Referenced by the build’s single Result. |

Do not infer a session or prompt history from a workflow file. If only the artifact exists, let the builder add a truthful Manual step such as “Added the workflow I built in Make.” Do not manufacture a conversation or require empty cost/token/model fields for an imagined session.

### Sections in the existing window order

| Section | Required? | One-line hint |
|---|---|---|
| Inputs | Optional | “Link the earlier work or assets used to make this workflow.” |
| Workflow | Required | “Add the workflow file, native sharing link, or what you can share.” |
| To use it | Optional, proposed automatically | “What must someone connect, install or replace?” |
| Outputs | Optional | “Link actual files, images or other pieces produced using it.” |
| Facts | Automatic where possible | “Platform, source and recorded version details.” |
| More details | Optional | “Explain anything the workflow itself cannot tell us.” |

Within Workflow, show the title, a short purpose statement and the best available representation:

1. Read-only graph, if supported.
2. Searchable node list.
3. Native sharing link.
4. Screenshot or description.

Do not require a file. However, distinguish clearly:

- Importable file shared.
- Native template/share link.
- Preview only.
- Description only.

A screenshot is not an importable workflow. A native link is not necessarily a frozen snapshot.

### “To use it” should combine the proposed requirements sections

Do not make credentials, custom nodes, models and setup into four forms.

Use one short generated list, grouped only when useful:

- Connect: OpenAI account; Google Sheets account.
- Replace: spreadsheet ID; destination channel.
- Install: custom-node package and recorded version.
- Download: model filename, source and target folder.
- Supply: input image or referenced sub-workflow.
- Access: required feature, account permission or builder-reported plan.

Credential labels should default to generic roles—“Google Sheets connection”—rather than preserving potentially identifying names.

OpenBuilds cannot say “missing” for the reader. Say “required by this workflow” or “not included.”

### Node settings: inspect, do not duplicate

Selecting a graph node should reveal its recorded settings within the same window.

Start with readable known fields, with a sanitized raw-data fallback. Do not make every node an independent top-level tile. That would multiply pieces and forms while fragmenting the workflow.

Node anchors can support focused discussion:

> Comment on node “Summarize message” in Workflow 4.2.

Keep the Workflow tile as the addressable reusable whole. Extract a Prompt, Code, Decision or Retrieval tile only when it is useful independently; retain a link to the originating node instead of maintaining two unrelated copies.

### Filled example

Illustrative configuration, not a claim of an observed execution:

> 4.2 · Workflow · Made by Step 4  
> Summarize a support message · n8n  
> Receives a message through a webhook and returns a short summary.

Main path:

```text
Webhook → Prepare message → Summarize message → Respond to Webhook
                                  ↑
                          OpenAI Chat Model
```

The model attachment should be visually different from the main data path.

Workflow:

- Source: uploaded n8n JSON.
- Five configured nodes.
- Node “Prepare message”: selects the incoming message.
- Node “Summarize message”: “Summarize the support request in two sentences. Do not add information.”
- Source role: made by Step 4.

To use it:

- Connect your own OpenAI credential.
- Choose the model available to your account.
- Send a request containing `message`.
- Configure the webhook in your own n8n instance.
- Source account/version: not recorded.

Inputs:

- 3.3 · File · Sample support messages.

Outputs:

- None linked.

Folded:

> 4.2 · Workflow · Made by Step 4  
> Summarize a support message · n8n · 5 nodes  
> Importable JSON · Connect OpenAI; configure webhook

Open:

Inputs first, then the graph and node list, source action, “To use it,” actual Outputs, Facts and More details.

Do not display “returns a summary” as an observed output. It is the described behavior. No actual output is linked until the builder shares one.

## 5. What fills each section

### Source-to-field map

| Section/field | Read exactly | Infer with a stated rule | Builder confirmation or typing |
|---|---|---|---|
| Platform and variant | Explicit package metadata or known source route. | Detect structural signatures, not just `.json`. | Confirm ambiguous files or links. |
| Title | n8n `name`; Make `name`; known source title; optional ComfyUI metadata. [github](https://github.com/n8n-io/n8n/issues/4485) | Filename as a fallback, visibly editable. | Give a meaningful title when absent. |
| Purpose | Existing description or notes. | AI may propose a plain-language explanation of configured behavior. | Confirm; never describe it as an observed outcome. |
| Graph | n8n `nodes`/`connections`; Make nested `flow`/`routes`; ComfyUI version-specific nodes/links or API inputs. [github](https://github.com/n8n-io/n8n/issues/4485) | Generate layout for API graphs without positions. Label it “layout generated by OpenBuilds.” | No manual graph transcription required. |
| Node settings | n8n `parameters`; Make `parameters`/`mapper`; ComfyUI `widgets_values` or API `inputs`. [github](https://github.com/n8n-io/n8n/issues/11895) | Friendly labels only from known node schemas. | Explain unknown or private fields optionally. |
| Connections/accounts | n8n credential references; n8n package `requirements.credentials`; explicit Make connection metadata where available. [n8n](https://docs.n8n.io/build/manage-workflows/export-and-import) | Map known node types to a service requirement. | Confirm scopes, account permissions and unusual auth requirements. |
| Node packages | n8n package `requirements.nodeTypes`; ComfyUI `properties.cnr_id` and `ver` when present. [n8n](https://docs.n8n.io/build/manage-workflows/n8n-packages/package-format) | Known registry mapping can suggest a package. | Confirm unresolved type-to-package matches. |
| Models | ComfyUI model metadata and recognized loader settings; named model parameters in known nodes. [comfy](https://docs.comfy.org/interface/features/template) | A filename is a reference, not a resolved model identity. | Supply exact source/version where absent. |
| Source/version | Filename, repository path/commit, package version metadata, declared workflow schema. [n8n](https://docs.n8n.io/build/manage-workflows/n8n-packages/package-format) | None needed. | App version may need confirmation; do not infer it from format version. |
| Replacements | Explicit literal IDs, file paths and known configurable fields. | Suggest account-specific values for replacement. | Confirm which values are intended to travel. |
| Access/plan/hardware | Explicit source notes or platform requirements. | Avoid generic automatic tier claims. | Builder-reported requirements, clearly labeled. |
| Actual Outputs | Explicitly linked artifacts. | Propose relationships, not outcomes. | Confirm that the shared output belongs to this workflow version. |
| Inputs | Explicit source associations and existing build links. | Suggest referenced assets or prior versions. | Confirm ambiguous provenance. |

### Two extraction traps

#### Positional settings are not self-describing

ComfyUI’s UI schema allows `widgets_values` as an array or object. A positional array does not, by itself, tell a generic viewer which value is “steps,” “seed” or a custom option. [comfy](https://docs.comfy.org/specs/workflow_json)

Use a known node schema when available. RunComfy documents `object_info.json` as a catalog of node inputs for a running environment, illustrating the extra information needed. Do not execute or import a custom node merely to discover its labels. [runcomfy](https://docs.runcomfy.com/serverless/workflow-files)

#### Versions describe different things

Keep separate fields for:

- File-format version.
- Source application version.
- Node or module version.
- Model identity/version.
- OpenBuilds artifact revision.

For example, n8n’s package format records both `packageFormatVersion` and `sourceN8nVersion`; Make modules expose their own `version`; ComfyUI node properties can contain `ver`. These are not substitutes for one another. [n8n](https://docs.n8n.io/build/manage-workflows/n8n-packages/package-format)

## 6. Relationships, revisions and classification

### Two graphs, not one

OpenBuilds already has a graph of work:

> Earlier artifact → prompt/manual action → later artifact.

A workflow contains another graph:

> Trigger/data/model/tool relationships inside the configured program.

Keep them separate. Internal workflow wires are not automatically OpenBuilds Inputs and Outputs.

For example:

- A loader referencing `portrait.png` suggests an asset requirement.
- A linked File tile can identify the actual supplied portrait.
- A Save Image node suggests a configured output operation.
- It does not establish that an image was produced or shared.

### Workflow versions should follow the work

When a prompt changes a workflow:

- Link the earlier Workflow as an Input.
- Create a new artifact revision made by the Step.
- Show a structural change summary where supported.
- Preserve access to the resulting native artifact.

A useful change summary might say:

> Added one branch; changed the model setting; changed two field mappings.

Do not treat node movement as a logic change. Conversely, do not assume unchanged visible wires mean unchanged behavior: mappings and expressions can reference other nodes. n8n explicitly documents references to earlier nodes through expressions such as `$('<node-name>').item.json`. [github](https://github.com/n8n-io/n8n-docs/blob/main/docs/build/work-with-data/reference-data/reference-previous-nodes.md)

Do not silently replace a snapshot when a native sharing link changes. Make’s public sharing links deliberately avoid repeated exports after changes, making the distinction important. [make](https://help.make.com/scenario-sharing)

### Classification

Recommended rules:

| Observation | Classification effect |
|---|---|
| Workflow is n8n/Make/Zapier/ComfyUI | Record the platform; do not automatically rewrite the build’s creation method. |
| Claude Code generated n8n JSON | Preserve Claude Code as the authoring harness and n8n as the configured target platform. |
| Workflow contains an AI Agent node | Propose extraction/linking of the configured Agent; do not infer autonomy from the label alone. |
| Workflow contains a classifier | Propose a Decision mapping only when the question/output semantics are understood. |
| Workflow contains a vector-store node | Do not automatically classify as RAG. Apply your existing rule to the interpreted path and use. |
| Workflow contains a human-review branch | Record configured review behavior separately from an approval the builder performed while building. |
| Workflow contains Code nodes | Do not infer the whole stack from unparsed strings or comments. |

There is a subtle distinction in the approval rule: a business automation awaiting an email approver is not the same event as a builder approving an agent action in the build process. Keep those categories separate.

### AI composition through the connector

Recommended pipeline:

1. Detect candidate workflow sources.
2. Identify platform, variant and supported format version.
3. Parse inert data only.
4. Extract a normalized read-only view, keeping the native artifact.
5. Sanitize the artifact, preview, notes and metadata.
6. Propose title, purpose, requirements and relationships.
7. Place it according to actual source history.
8. Let the builder keep, fold or hide it before writing.

For a ComfyUI PNG, propose an Image/File piece and an extracted Workflow relationship. Inspect the original uploaded file before image resizing or re-encoding. Do not assume a social preview retains the metadata; community guidance reports precisely that failure mode. [civitai](https://civitai.com/articles/26592/the-workflow-in-a-png-trick-in-comfyui)

If the PNG contains both UI and API graphs, preserve them as separate representations. Do not assume they are identical merely because they share a container.

If there is no source conversation, the connector must not invent one.

### Copy and rebuild

“Copy” must say what it copies:

- Native workflow JSON.
- API-format JSON.
- Native template link.
- Setup instructions.

Do not produce one supposedly universal “workflow JSON.”

Adding to a draft preserves attribution and `source_ref`, but does not publish to the platform, reconnect accounts, install packages or activate triggers.

For selected-node copying, defer platform-specific partial-graph support until you can preserve its external references. A selected branch may depend on settings or nodes outside the selection.

## 7. Risks and controls

### Secrets are not confined to credential objects

n8n explicitly warns about credential names and embedded authentication headers. Make blueprints preserve mapped values; public examples include account-specific identifiers. ComfyUI prompts, paths and custom settings can also be present inside image metadata. [make](https://help.make.com/blueprints)

Inspect:

- HTTP headers, query strings and request bodies.
- Webhook addresses and capability-bearing URLs.
- Database connection strings.
- Embedded code and expressions.
- Notes and labels containing customer names or emails.
- Pinned/sample data.
- Input paths and private model URLs.
- Unknown fields in downloadable originals.

“Credential names only” is not a sufficient privacy policy. Names themselves may identify people, employers or production systems. [n8n](https://docs.n8n.io/build/manage-workflows/export-and-import)

Sanitize before public persistence. Never publish a redacted graph alongside an unredacted “original download.”

### Sanitization can reduce portability

Do not pretend otherwise.

Replacing a secret with `{API_KEY}` inside an expression may make a native import invalid or alter its behavior. Prefer platform-appropriate empty credential bindings and a separate replacement checklist where the format supports it.

Show:

> Sanitized copy. Reconnect these accounts and replace these values.

If preserving importability safely is not possible, share a preview or description instead of labeling the file ready to import.

### Embedded workflow metadata is a privacy surface

ComfyUI documents that metadata can be disabled and should be treated as optional, untrusted input. It may preserve more of the process than the image visibly reveals. [comfy](https://docs.comfy.org/development/api-development/workflow-metadata)

Before public image publication:

- Detect embedded workflows.
- Explain that prompts/settings may be included.
- Let the builder publish or remove that metadata deliberately.
- If a separate workflow is shared, ensure both public representations receive the same privacy treatment.

### Workflows can perform consequential actions

Viewing and copying must remain inert.

ComfyUI custom nodes involve installing code and Python dependencies. Native workflow integrations can send messages, publish content or modify external systems. Official installation documentation separates node-code installation from dependency installation. [n8n](https://n8n.io/workflows/6082-human-in-the-loop-email-response-system-ai-imap/)

OpenBuilds should not:

- Install referenced packages.
- Fetch every model automatically.
- Execute expressions for previews.
- Resolve webhooks by calling them.
- Activate an imported workflow.

Use “Open in…” or “Import…” wording that leaves the external action explicit.

### Large or unfamiliar graphs

Set separate limits for:

- Source file size.
- Expanded archive size and file count.
- Parsed nodes/links.
- Displayed settings.
- PNG metadata.
- Graph rendering.

When the graph exceeds the rendering limit, fall back to a node list and sanitized source download. Never silently omit the unsupported half of a graph.

Treat archive paths, URLs and arbitrary JSON keys as untrusted input. Packages should be inspected without running bundled code or following references automatically.

### Avoid implying proof

Use:

- “Configured to…”
- “Referenced by this workflow.”
- “Not included.”
- “Version recorded in source.”
- “Requirements partly identified.”

Avoid:

- “Verified.”
- “Compatible.”
- “All dependencies found.”
- “Ready to run.”
- “Successfully produces…”

Even a model filename is not assurance of the exact file someone used. A graph may contain disabled branches, dynamic expressions and external resources that the export cannot fully explain.

## 8. A realistic implementation boundary

For your stack and team size, I would separate the semantic feature from graph-rendering coverage.

### First release

- Workflow tile with file, paste and native-link entry.
- Sanitized native source storage.
- Title and short purpose.
- Node list and requirements suggestions.
- ComfyUI PNG metadata detection.
- Basic read-only previews for known n8n and ComfyUI versions.
- Make blueprint recognition with explicit partial-view fallback.
- Zapier link-first support and named, limited export coverage.
- No node editor and no execution.

### Later, only when useful

- More complete Make branch/filter rendering.
- Workflow-aware differences between revisions.
- Node anchors for discussion.
- Supported partial-workflow copying.
- Additional package formats and dependency metadata.

Do not delay the useful object until every platform has a perfect graph renderer. Conversely, do not call a generic JSON diagram a faithful workflow view.

## Conclusion

The proposal should survive, but with a narrower promise:

> A Workflow is a saved configuration someone can understand, obtain and adapt, together with the requirements that do not travel with it.

Its public identity should be a tile; its technical foundation should reuse your file and link infrastructure. It can be an input, an intermediate artifact or the build’s final Result without becoming a fake conversation or execution record.

The most valuable addition is not the canvas. It is the handoff: the source, the meaningful structure, what the next builder must supply, and how this version relates to the work that produced it.