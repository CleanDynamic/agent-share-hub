# OpenBuilds technical classification: research and proposed specification

## Executive summary

Your technical classification has a useful foundation, but it is not yet deep enough for machine-learning practitioners, and it puts several things vibe coders care about in the wrong places.

The main changes I recommend are:

1. Keep Field, What was built, Techniques and Tools separate, but define their boundaries precisely.
2. Expand both application engineering and ML. Your current ML branch is heavily weighted towards language-model applications, not machine learning as a whole.
3. Add an App pattern dimension for internal tools, SaaS products, marketplaces, portals and similar products.
4. Add ML lifecycle, execution location, compute, model-access and reproduction metadata, mostly derived from facts you already record or could add to tiles.
5. Do not create one “AI use case” list mixing chatbot, agent, RAG, classification and forecasting. Those describe different dimensions.
6. Replace the transformation-only Modality list with linked inputs and outputs, while retaining familiar transformation labels for browsing.
7. Keep model families as broad filters, but expose exact model, size, precision, licence and serving information from your existing model registry.
8. Replace unrestricted automatic inference with evidence-qualified rules: mentioned, configured, used, observed and delivered are different states.

These distinctions are supported across research classifications, model registries, workflow documentation and agent guides, although none prescribes one complete taxonomy for a site like OpenBuilds.[1][2][3][4][5]

One factual correction: the supplied technical Field branch contains **14** domain headings, not 15.

### Implementation companions

I have supplied:

- A complete technical vocabulary register, with labels, synonyms, change status, assignment mode, scope, source basis and derivation predicates.
- A migration table covering **457** original value occurrences, including hierarchical parents.
- A vocabulary-bridge table distinguishing synonyms from related searches and ambiguous expressions.
- A structured metadata specification.
- Implementation and migration notes.

The migration table covers every supplied technical label/path. It cannot safely supply every actual old ID because the production ID catalogue was not provided. Unknown old IDs are left blank rather than reconstructed from guessed slugs. Proposed new IDs are initial persistent identifiers, not discovered OpenBuilds IDs.

The counts treat parenthetical qualifiers correctly: “Retrieval (RAG)”, “Language (NLP)” and “Adapters (LoRA)” are concepts, not additional child values. These technical files supersede the technical portion of the earlier broad audit’s tables.

### Evidence limits

This is a researched design specification, not a measured validation of your production classifier. I had no OpenBuilds corpus, search logs or classifier implementation.

Platform galleries establish what platforms publish and how they organise it. They do not establish which filters OpenBuilds readers will use most. Enterprise surveys do not represent all vibe coders. Proposed labels, selection limits and interface priorities are therefore recommendations to test, not standards-backed facts.

***

## 1. Verdict on each technical list

| List | Verdict | Reason |
|---|---|---|
| Field, technical branch | Keep and expand | Useful subject coverage, but incomplete in classical ML, statistical foundations, computer systems, human-computer interaction and generative-media engineering. ACM and arXiv cover substantially more than your current LLM-centred branch. [1][2] |
| What was built | Keep and split some values | Missing reusable components, notebooks, adapters, quantised models, media workflows and reproduction packages. Product form must remain separate from application purpose. [6][3][7][8] |
| Techniques | Keep, expand and regroup | The current list mixes prompting, tasks, protocols, architecture and evaluation. It omits major training, inference, retrieval and media techniques documented in current tooling. [9][10][11][12] |
| Modality | Split underlying data; retain familiar views | Store linked inputs and outputs. A hand-maintained list of a few transformations cannot cover modern multimodal workflows. [13][14][15] |
| Build method | Keep and narrow | Describe how the builder assembled the work. “Local models” is execution location, not a construction method. Visual configuration, notebooks, APIs and code can coexist. [16][7][17] |
| Autonomy | Replace underlying rule model | A single ladder cannot accurately summarise permissions, initiation, planning and approval coverage. Keep a plain summary, backed by scoped action facts. [18][19][20] |
| Tools and stack | Keep registry; replace grouping and relationships | Your groups are too broad and some entries are misgrouped. Product identity, capability, build-specific role, model family and exact model version must remain distinct. [3][21][22][23] |

***

## 2. What the comparator schemes tell you

All current product and interface observations below were checked on 16 December 2026. Historical studies and maps retain their original publication dates.

### 2.1 Research, standards and model catalogues

| Comparator | What to borrow | What not to copy |
|---|---|---|
| arXiv `cs.*`, `stat.ML`, related statistics and engineering categories | Coverage of learning theory, statistical ML, graphics, programming languages, systems, networks, numerical methods, robotics and speech | Submission categories are not a ready-made catalogue of app types or techniques. Preserve cross-listings rather than forcing each concept into one branch. [2] |
| ACM Computing Classification System | Broad computing coverage and polyhierarchical relationships | Do not import its whole research vocabulary into the default picker. ACM explicitly describes the current scheme as a polyhierarchical ontology. [1][24] |
| Papers with Code and its successors | Separate tasks, methods, datasets, benchmarks, implementations and papers | Do not assume a paper feed is equivalent to the old task/benchmark catalogue. Current status needs careful qualification. [25][26][27] |
| Hugging Face | Separate task, library, model family/base model, language, licence, dataset and evaluation metadata | A `pipeline_tag` is not a complete system architecture or proof that a particular build used the capability. [3][28] |
| Stanford AI Index | Coverage checks for technical capabilities and application areas | It uses different analytical categories in different chapters. It is not one stable technique ontology. [29][30][31] |
| MLCommons | Separate model quality, system performance, training, inference, storage, energy and safety evaluation | “Benchmark” is not one homogeneous technique, and throughput is not model quality. [32][33] |
| ISO/IEC 22989 | Terminology discipline | Its public scope does not establish a consumer-facing “AI use cases” list. [34] |
| ISO/IEC 23053 | Separate ML-system components and functions | Do not present a proposed OpenBuilds list as an ISO-prescribed taxonomy. [35] |

The ISO comparison here uses public scope and catalogue information, not a clause-by-clause audit of the full standards. The December 2026 catalogue also distinguishes published standards from generative-AI amendments still under development.[36]

### 2.2 An important Papers with Code update

A simple statement that “Papers with Code shut down and Hugging Face Papers replaced it” is now incomplete.

The original catalogue was discontinued, and historical data is preserved. But a May 2026 article by Niels Rogge describes a revival at `paperswithcode.co`, including tasks, methods, benchmarks, implementations and evaluations. The Hugging Face archive explicitly says that its snapshot powers that revival.[25][26][37]

Use three separately identified sources:

1. The historical Papers with Code dataset.
2. Hugging Face Papers for current paper discovery and linked resources.
3. The revived catalogue, with its own provenance and update process.

The revival’s announcement describes AI enrichment of task and method tags. Treat those tags as externally generated assertions, not authoritative ground truth for OpenBuilds.[25]

### 2.3 Developer, industry and commercial schemes

| Comparator | Useful contribution | Limitation |
|---|---|---|
| Stack Overflow survey | Separate languages, databases, frameworks, development environments, model vendors and cloud technology | Survey categories are designed for questions about adoption, not necessarily clean ontology boundaries. [38][39] |
| JetBrains survey | Separate software functionality, development tools, deployment technologies and delegation patterns | Its developer sample is not a representative sample of non-programmer app builders. [40][41] |
| GitHub topics and Octoverse | Search vocabulary, repository ecosystems and observed technology signals | Topics are flexible labels. An AI mention or detectable agent signal is not proof of how a complete project was built. [42][43] |
| StackShare | Practical stack layers including authentication, payments, email, background jobs, databases and delivery | Categories are product-discovery categories and can overlap. [22][44][45] |
| CNCF | Infrastructure, delivery, observability, orchestration, runtime, storage and networking | Too infrastructure-heavy for the default experience of a casual builder. [46] |
| CNCF AI-native and LF AI & Data landscapes | Training, post-training, inference, agent tools, memory, evaluation, gateways and registries | Landscape inclusion is not a quality endorsement or a demand signal from your readers. [21][47] |
| a16z and Sequoia stack maps | Separation of application assembly, model APIs, retrieval, orchestration, hosting and training infrastructure | They are dated investor perspectives, not standards. The 2023 maps should not define a December 2026 catalogue by themselves. [48][49] |
| Menlo Ventures | Distinguishes using AI, building models, applications and infrastructure | Enterprise survey and market-model evidence, not a universal technical classification. [50] |
| Retool reports | Evidence for internal tools, workflow automation, governance and the distinction between prototypes and operational use | Vendor-sponsored samples and self-reported outcomes. [51][52] |

An instructive warning: the reviewed 2026 sources rank programming languages differently because they measure different populations and activities. Do not use any one popularity ranking as a reason to remove supported languages.[38][43][53]

### 2.4 Marketplaces, directories and workflow galleries

| Comparator | Finding relevant to OpenBuilds |
|---|---|
| OpenRouter | Separates input/output support, context, price, parameters and model identity. Its documented `category` option is a past-week usage shortlist, not an exhaustive catalogue filter. [54][55] |
| LMArena | Separates capability-specific evaluations and human preference. WebDev is a particular evaluation setting, not a census of all app development. [56][57][58] |
| Kaggle | Separates dataset file types, sizes, licences, topics, notebook language and artifact type. Tags can mix subject, technique and data type, which is useful for search but not a model to copy uncritically. [59][60] |
| Futurepedia | Uses approachable categories spanning media, productivity, business, automation and coding | Useful language, but overlapping marketing categories such as image tools and art generators should not become separate technical dimensions. [61] |
| There’s An AI For That | Extensive task-first language and separate resource types | Useful synonym and unmet-query source, not a technical authority or a list to import wholesale. [62] |
| Product Hunt | Distinguishes coding agents, code editors, infrastructure, evaluation and developer tools | Product categories and AI-written summaries are not reliable architecture definitions. [63][64][65] |
| Lovable, Bolt and v0 | Repeatedly expose websites, landing pages, internal tools, dashboards, components and commerce-oriented examples | Strong evidence of recognisable product patterns, but selected galleries are not prevalence estimates. [66][67][68] |
| n8n, Make and Zapier | Integrations and practical workflow purposes are prominent | Supports role-aware tool discovery, not treating every workflow as an agent. [69][70][71] |
| ComfyUI, Civitai and OpenArt | Reusable workflows, model compatibility, node dependencies and specific media operations matter | A model resource, workflow and generated image are different artifacts. [7][8][72] |
| MCP Registry | Server identity, version, transport and installation/access information | Using an MCP connection does not mean the builder made a server. [73][74] |

***

## 3. First settle the boundaries

Use the following questions consistently.

| Dimension | Question | Example |
|---|---|---|
| Field | What technical subject is this substantively about? | Database access control |
| Task | What is the person trying to accomplish? | Build an application; analyse records |
| AI function | What computational function does AI perform? | Extraction; classification |
| Result type | What reusable thing was produced? | Web app; adapter; workflow |
| App pattern | What kind of application is it? | Internal tool; marketplace |
| Technique | What mechanism was used? | LoRA training; hybrid retrieval |
| Build method | How was the work assembled? | Prompt-to-app builder; notebook |
| Stack | Which identified products and components were used or required? | Supabase; PyTorch |
| Stack role | What did a component do in this build? | Authentication; training |
| Lifecycle | Which ML development stage does the work address? | Evaluation; serving |
| Model facts | What exact model and configuration were involved? | Revision, precision, parameter counts |
| Compute | What resources were used or required? | GPU model/count and memory |
| Project state | What does the builder report about use and maintenance? | Prototype; regular use |
| Reproduction | What external result or method is being reproduced? | Paper experiment; benchmark result |

This is a proposed OpenBuilds model. It reflects the separations present in model-card metadata, workflow representations, stack catalogues and ML-system frameworks.[5][22][28][35]

### The crucial Field rule

A build using Supabase does not automatically have Field → Database engineering.

A build teaching row-level security design does.

Likewise:

- Using LoRA does not necessarily make the build a contribution about parameter-efficient learning.
- Using a browser agent does not make the delivered product an agent.
- Reproducing a physics paper can have both a scientific subject and a computational-method subject.

Field describes the subject. Techniques and Stack describe implementation.

***

## 4. Revised technical Field hierarchy

### 4.1 Balance: your AI branch is deep in the wrong way

The issue is not that AI has more leaves than other domains. For this audience, extra AI depth is reasonable.

The issue is that “AI and machine learning” currently has little or no explicit coverage of:

- Regression, clustering and tree-based methods.
- Statistical learning theory.
- Probabilistic and Bayesian methods.
- Causal inference.
- Calibration and uncertainty.
- Data curation and contamination.
- Distributed training and checkpointing.
- Preference-learning objectives.
- Model composition.
- Detailed inference engineering.
- Audio understanding beyond recognition and synthesis.

These are not speculative additions. They are represented across arXiv’s ML/statistics categories, Hugging Face libraries and training documentation, MLCommons and current infrastructure landscapes.[2][9][21][32][75]

Your app-development branch is comparatively strong, but missing important production concerns such as tenancy, permissions, storage, webhooks, subscription billing, recovery and release coordination. StackShare and Supabase’s documented service structure make those gaps especially clear.[22][23][76]

### 4.2 Recommended domain headings

Retain the broad range, rename several headings and add a dedicated media-systems domain:

1. Software and app development.
2. AI and machine learning.
3. Data engineering and analytics.
4. Infrastructure and operations.
5. Security.
6. Human-computer interaction and accessibility.
7. Graphics and generative media systems.
8. Embedded systems and hardware.
9. Robotics and autonomous systems.
10. Scientific and research computing.
11. Quantitative finance.
12. Blockchain and decentralised applications.
13. Networking.
14. Computer science foundations.
15. Web publishing and content systems.

This is an editorial structure, not a claim that computing has exactly 15 natural domains.

### 4.3 Detailed recommended coverage

The supplied vocabulary register contains the individual retained and added values. The following is the public hierarchy I would use to organise them.

#### Software and app development

- Frontend web: components, state, forms, design systems, responsive interfaces, accessibility, rendering, performance, internationalisation, progressive web apps and animation.
- Backend and APIs: REST, GraphQL, database schema design, migrations, queues, background jobs, real-time communication, webhooks, storage, search, caching, rate limits and retries.
- Authentication and identity: sign-in, registration, OAuth, social login, single sign-on, roles, permissions, sessions and recovery.
- Product infrastructure: multi-tenancy, subscriptions, billing, transactional email and integrations.
- Mobile: native iOS, native Android, cross-platform, offline sync and release.
- Desktop: native and cross-platform.
- Testing and debugging: unit, integration, end-to-end, visual regression, browser, performance, accessibility, contract and upgrade testing.
- Developer tooling: editors, command-line tools, code/documentation generation, version control, packages, build systems, language tooling and reusable starters.
- Architecture and modernisation: refactoring, migration, modular monoliths, microservices, event-driven systems, offline-first systems and monorepos.
- Game development: gameplay, procedural content, non-player character interaction and engine tooling.

These proposed additions fill practical application layers visible in builder galleries, stack catalogues and developer surveys.[22][41][66][68]

Split your “REST and GraphQL APIs” value. They are recognisable separate subjects and often useful independent filters.

#### AI and machine learning

Use these subdomains:

| Subdomain | Recommended niches |
|---|---|
| Learning foundations | Supervised, unsupervised, self-supervised, semi-supervised and active learning; transfer and representation learning; statistical learning theory |
| Statistical and probabilistic ML | Bayesian modelling; uncertainty; calibration; causal inference; interpretability |
| Classical and tabular ML | Regression; classification; clustering; tree models and boosting; anomaly detection; feature engineering; dimensionality reduction; model selection |
| Data for ML | Collection; curation; labelling; augmentation; dataset versioning; mixtures; deduplication; contamination; preference datasets; synthetic-data quality |
| Model training | Pre-training; continued pre-training; optimisation; training stability; distributed training; checkpoints; experiment tracking |
| Adaptation and post-training | Full fine-tuning; parameter-efficient adaptation; supervised fine-tuning; preference optimisation; reward modelling; reinforcement-learning post-training |
| Compression and composition | Distillation; model merging; pruning; post-training quantisation; quantisation-aware training |
| Inference and serving | Batching; KV cache; prefix cache; speculative decoding; parallelism; conversion; gateways; autoscaling; serving reliability; edge inference |
| Retrieval systems | Parsing; chunking; indexing; sparse/dense/hybrid retrieval; filtering; reranking; graph retrieval; query rewriting; retrieval evaluation |
| Agents and orchestration | Agent loops; routing; handoffs; parallel workers; supervisor-worker designs; evaluator-optimiser loops; state; memory; durable execution; permissions; sandboxing; protocols |
| Evaluation | Offline/online; benchmarks; human preference; model grading; agent/tool use; retrieval; robustness; safety; contamination; statistical uncertainty; systems performance |
| AI operations and observability | Prompt/model/dataset versions; registries; lineage; tracing; cost; latency; throughput; deployment; rollback; drift; feedback |
| Safety and safeguards | Injection defence; untrusted-data isolation; permissions; validation; privacy leakage; adversarial robustness; bias/fairness; provenance |
| NLP | Classification; extraction; question answering; retrieval; summarisation; translation; generation/editing; tokenisation; multilingual systems |
| Computer vision | Classification; detection; segmentation; tracking; restoration; editing; visual question answering; video understanding; depth/3D perception; document understanding |
| Speech and audio | Recognition; synthesis; diarisation; speaker recognition; translation; separation; enhancement; classification; music/sound generation; real-time interaction |
| Recommenders | Collaborative filtering; content-based methods; candidate retrieval; ranking; personalisation; bandits |
| Reinforcement learning | Online/offline RL; model-based RL; imitation learning; multi-agent RL; control; simulation environments |

This is deliberately broader than generative AI. Its coverage is grounded in arXiv, current training libraries, model catalogues and ML infrastructure/benchmark schemes. The exact grouping is my recommendation.[2][9][10][21][32][75]

Important changes to existing labels:

- “Language (NLP)” → “Natural language processing (NLP)”.
- “LLM operations” → “AI operations and observability”, with language-model-specific descendants where needed.
- “Chunking and embedding” → separate chunking/indexing from embedding generation.
- “Planning and memory” → separate planning, session state and persistent memory.
- “Computer and browser use” → separate browser and desktop interaction.
- “Batching and caching” → separate scheduling/batching and distinct cache mechanisms.

#### Graphics and generative media systems

Add this domain rather than hiding every media pipeline under Computer vision.

- Images: generation, editing, inpainting, outpainting, upscaling, reference/identity control, regional conditioning, pose/depth/edge control.
- Video: text/image-guided generation, video transformation, interpolation, motion control, temporal consistency, lip sync and dubbing.
- Audio: music/sound pipelines and voice conversion.
- 3D: assets, meshes, textures, scene reconstruction and materials.
- Graphics systems: rendering, shaders and interactive visual systems.
- Pipeline engineering: node graphs, reusable workflows, custom nodes and model compatibility.

ComfyUI explicitly represents shareable node graphs for image, video, audio and 3D. Its documentation and Civitai resources distinguish LoRAs, control inputs, generation, editing and workflow artifacts.[7][8][12][77]

#### Data engineering and analytics

Keep the existing subdomains, adding:

- Batch processing and change data capture.
- Lake/lakehouse systems.
- Data contracts and lineage.
- Object storage and full-text search.
- Database performance, backups and access controls.
- Experiment analysis and privacy-preserving analytics.

Do not treat “Natural language to SQL” as a database type. It remains an application/function within analytics engineering.

#### Infrastructure and operations

Add:

- GPU infrastructure and accelerator clusters.
- Storage systems.
- Distributed systems.
- Preview environments.
- Feature flags.
- Migration/release coordination.
- Rollback, recovery, fault tolerance and disaster recovery.
- Service-level objectives and error budgets.

The CNCF landscape is a useful coverage check here, particularly for provisioning, runtime, delivery, networking, storage and observability.[46]

#### Security

Retain your current coverage. Add explicit subjects for:

- Threat modelling.
- Authentication and authorisation testing.
- API security.
- Software supply-chain provenance.
- Confidential computing.
- Differential privacy.
- Federated learning.
- Privacy-preserving inference.

Do not assume these all belong exclusively in Security. Some also have legitimate ML or infrastructure browse parents.

#### Human-computer interaction and accessibility

Rename and expand Accessibility engineering:

- User research.
- Interaction design.
- Usability evaluation.
- Human-AI interaction.
- Conversational-interface design.
- Visual analytics.
- Participatory design.
- Assistive technology.
- Accessibility auditing.
- Keyboard/focus behaviour.
- Screen-reader support.
- Accessible forms.
- Captions, transcripts and image descriptions.
- Cognitive accessibility.

ACM gives human-centred computing substantial independent coverage. Your existing three-value branch is too shallow to represent it.[1]

#### Other domains

| Domain | Retain and expand |
|---|---|
| Embedded systems and hardware | Firmware, circuits/PCB, FPGA, IoT, signal processing, CAD/fabrication; add TinyML, edge acceleration and hardware/software co-design |
| Robotics | Control, perception, motion planning, drones, simulation; add robot learning, manipulation, vision-language-action systems, human-robot interaction and sim-to-real |
| Scientific computing | Existing disciplines; add numerical methods, scientific ML, experiment environments and research provenance |
| Quantitative finance | Retain, with cross-links to statistics, optimisation and data engineering |
| Blockchain | Retain smart contracts, auditing, applications and wallets; move general distributed systems out |
| Networking | Expand protocols, wireless/mobile networks, performance and edge networking |
| Computer science foundations | Formal methods, proofs, algorithms and optimisation; add programming languages, compilers, data structures, complexity, operating systems and architecture |
| Web publishing | Retain CMS, static sites and technical SEO; add headless systems, migrations, multilingual publishing, structured metadata and web performance |

These breadth corrections are supported chiefly by ACM and arXiv rather than app-builder galleries.[1][2]

### 4.4 Where to merge, and where merely to cross-link

Do not duplicate a concept just because it has two audiences.

Examples:

- One Hybrid retrieval concept can appear under retrieval-system subjects and technique navigation.
- One Distributed systems subject can have infrastructure and theory browse paths.
- One image-captioning function can be discoverable through accessibility and vision entry points.

However, identical words do not always mean identical concepts. “Model” can mean an ML model, a database model or a 3D asset. Those require disambiguation, not synonym merging.

***

## 5. What vibe coders need

### 5.1 Evidence about what they build

The platform evidence supports explicit recognition of:

- Landing pages and marketing sites.
- Portfolios and content sites.
- Dashboards.
- Internal tools.
- Commerce sites.
- Client portals.
- Trackers and planners.
- Learning applications.
- Components and design systems.
- SaaS-oriented applications.

Lovable, Bolt and v0 expose these patterns directly in their galleries or template navigation.[66][67][68][78]

There is also behavioural evidence, but it must be bounded. LMArena’s May 2025 WebDev analysis reported website design, games and clones among its largest prompt categories. That is evidence about its constrained web-development arena, not the distribution of all vibe-coded products.[57]

Retool’s December 2026 synthesis reports internal tools and workflow automation among the categories its respondents were replacing with custom software. Again, that is its sample, not the entire market.[51]

### 5.2 Add App pattern

Do not put SaaS, marketplace and internal tool alongside Web app as if they were mutually exclusive product forms.

A marketplace can be a web app or mobile app. SaaS is a delivery/business pattern. “Internal” describes intended use or audience.

Use a separate, optional, multi-valued App pattern:

- Internal tool.
- SaaS product.
- Marketplace.
- Online shop.
- Client portal.
- Booking system.
- Directory or listing site.
- Content or publishing site.
- Portfolio or marketing site.
- Community or social app.
- Learning app.
- Tracker or planner.

Declare it, with suggestions from a designated artifact’s description. Do not infer it from a payment SDK or database table.

“AI wrapper” should be a search bridge to applications with runtime AI dependencies, not a canonical type or quality judgement.

“Chrome automation” should lead to browser interaction. It does not imply a browser extension.

### 5.3 Add stack roles, not just more tool names

A single product may provide several services. Supabase explicitly separates database, Auth, Storage, Realtime and Edge Functions. Its presence does not establish that all were used.[23][79]

Record:

```text
component: Supabase
role in this build: authentication
scope: delivered application
relationship: required
evidence: configured Auth integration
```

Recommended roles:

- Frontend.
- Backend platform.
- Authentication.
- Authorisation.
- Database.
- Object storage.
- Payments and billing.
- Email and notifications.
- Hosting and deployment.
- Analytics and observability.
- Search and retrieval.
- Model execution.
- Training.
- Evaluation.
- Agent orchestration.
- Workflow automation.
- Compute acceleration.

This enables useful searches such as:

> Uses Supabase for authentication, Stripe for payments and Vercel for hosting.

Your existing OR-within-Tools filter cannot express that accurately by itself. Add an explicit “Uses all selected tools” mode and role-aware advanced filtering.

### 5.4 Record working patterns as episodes, not personality labels

The following are useful, but should not all become global Techniques:

| Working pattern | Best location |
|---|---|
| Plan first | Technique when a recorded plan guides execution |
| Prompt per feature | Builder-described working pattern |
| Repeated failed fixes | Debugging episode |
| Diagnose, test, then change | Debugging/review episode |
| Move from builder to coding environment | Migration episode |
| Export project to code | Artifact/transition fact |
| Fork a template | Build method and provenance |
| Rebuild from screenshot/design | Build method and input relationship |

JetBrains’ current research distinguishes planning/specification and verification behaviour from simply issuing prompts, while builder documentation supports multiple starting points such as templates, repositories and designs.[53][80]

Recommended episode fields:

```text
problem
symptom
attempts
diagnostic evidence
change
result
what remained unresolved
```

A “How I got unstuck” search view can use these records without pretending that every frustrating loop is an intentional agent-design pattern.

***

## 6. Revised What was built list

Use multiple designated deliverables and one primary deliverable.

### Retain

- Web app.
- Mobile app.
- Browser extension.
- Script or tool.
- Game.
- Chatbot or assistant.
- Multi-agent system.
- Automation workflow.
- Dataset.
- Evaluation suite.
- Document or report.
- Presentation.
- Video.
- Audio.
- MCP server.

### Rename

| Old | New | Reason |
|---|---|---|
| API or service | API or background service | Clearer distinction from a document or interactive app |
| Configured assistant | Assistant configuration | Names the reusable artifact |
| Autonomous agent | AI agent | Agent identity does not establish unrestricted autonomy |
| AI feature in a product | Product feature | AI dependence belongs in a separate runtime fact |
| Fine-tuned model | Trained model | Allows pre-trained-from-scratch results; adaptation remains lineage metadata |
| Image set | Image or image collection | Supports a single image |
| Prompt library | Prompt or prompt collection | Supports one reusable prompt |

### Split

- Spreadsheet or data model → Spreadsheet; Data schema or analytical model.

### Add

- Website or landing page.
- Dashboard or visualisation.
- UI component or design system.
- Library or SDK.
- App starter or template.
- Notebook.
- Model adapter.
- Quantised model.
- Merged model.
- Media workflow.
- Agent skill or instruction pack.
- Benchmark or evaluation dataset.
- 3D asset or design file.
- Hardware or physical object.
- MCP client or connector.
- Reproduction package.

The need for components/templates, model artifacts and shareable media workflows is visible in v0, Hugging Face and ComfyUI/Civitai.[3][6][7][8]

These types can overlap. A reproduction package can contain a notebook, dataset and trained model. Do not force one type to erase the others.

***

## 7. Revised Techniques

### 7.1 The most important training correction

Do not flatten these into alternatives:

```text
Supervised fine-tuning
LoRA
QLoRA
DPO
RL
Quantisation
```

Instead record independent axes:

| Axis | Examples |
|---|---|
| Lifecycle stage | Pre-training; continued pre-training; adaptation |
| Objective | Supervised fine-tuning; preference optimisation; reward optimisation |
| Parameter-update strategy | Full parameters; parameter-efficient |
| Adapter method | LoRA; another named method |
| Base-weight representation | Full precision; low-bit |
| Optimisation algorithm | DPO; PPO; GRPO; another named algorithm |
| Composition/compression | Distillation; merging; pruning; quantisation |

Current TRL documentation explicitly combines SFT, DPO and GRPO trainers with PEFT/LoRA and quantised-base configurations. These are not competing labels.[9][10][81]

Also distinguish:

- LoRA training: an adapter was created or updated.
- LoRA application: an existing adapter was loaded.
- Quantisation: a conversion was performed.
- Quantised inference: an already quantised artifact was used.

ComfyUI’s LoRA documentation describes loading and applying an adapter, which is not evidence that the build trained it.[82]

### 7.2 Recommended grouped list

The full register gives each value its own predicate. The proposed public groups are:

| Group | Values |
|---|---|
| Prompting | System instructions; examples; zero-shot; templates/variables; chaining; decomposition; reasoning prompts; reasoning-effort settings; self-consistency; critique/revision; prompt optimisation |
| Context | Document context; session state; persistent memory; context compaction |
| Retrieval | Chunking; embedding generation; keyword retrieval; vector retrieval; hybrid retrieval; metadata filtering; query rewriting; reranking; graph retrieval; RAG; OCR |
| Orchestration | Conditional routing; parallel execution; handoffs; supervisor-worker coordination; multi-agent coordination; durable execution; agent skills |
| Tools and control | Tool calling; MCP; agent-to-agent protocol; browser interaction; desktop interaction; code execution; sandboxing; human approval gates |
| Training | Pre-training; continued pre-training; SFT; full fine-tuning; PEFT; LoRA; QLoRA; preference optimisation; DPO; reward-model training; RL; PPO; GRPO |
| Data and composition | Synthetic data; augmentation; distillation; merging; pruning |
| Quantisation | Post-training quantisation; quantisation-aware training; quantised inference |
| Training systems | Distributed training; gradient/activation checkpointing |
| Inference | Continuous batching; KV caching; prefix caching; response caching; speculative decoding; tensor/pipeline/expert parallelism; routing/fallback; model conversion |
| Media | LoRA application; ControlNet; reference-image conditioning; inpainting; outpainting; upscaling; interpolation; voice conversion; 3D generation |
| Evaluation | Model grading; human evaluation; pairwise preference; benchmark evaluation; regression evaluation; adversarial testing; contamination testing |
| Constraints and safeguards | Schema-constrained output; input/output/action checks; prompt-injection defence |

Coverage comes from prompting research, current agent frameworks, training/inference documentation and media workflows. The exact organisation is an OpenBuilds proposal.[4][9][11][12][83][84][85]

### 7.3 Remove or move these old values

| Old value | Treatment |
|---|---|
| Classification | Move to AI function |
| Extraction | Move to AI function |
| Single agent | Move to system architecture |
| Long documents | Rename Documents supplied as context; record actual size separately |
| Memory | Split session state from persistent memory |
| Guardrails | Retain as synonym; display what is checked and where |
| Structured output | Specify requested format, enforced schema and observed validation separately |

### 7.4 Do not make every algorithm a default filter

Keep recognisable methods such as LoRA, QLoRA, DPO, PPO and GRPO available for specialists.

Store rapidly growing families of named variants in a method registry with:

- Method name.
- Paper/reference.
- Family.
- Version.
- Configuration.
- Implementation package.
- Relation to broader techniques.

That gives researchers precision without making non-specialists browse hundreds of near-neighbour acronyms.

***

## 8. Modality and Build method

### 8.1 Replace the underlying Modality list

Store input and output representation types:

- Text.
- Code.
- Image.
- Video.
- Speech.
- Other audio.
- Document.
- Structured data.
- 3D and spatial data.
- Sensor and time-series data.
- Actions and control signals.

This is intentionally a practical input/output vocabulary, not a claim that documents and code are independent sensory modalities.

Generate familiar browse labels from actual linked transformations:

- Text to image.
- Image to image.
- Image and text to image.
- Image to video.
- Video to text.
- Video to video.
- Audio to audio.
- Speech to speech.
- Code to code.
- Text to 3D.
- Multimodal input/output.

Hugging Face already distinguishes many of these task families, including image editing, image-to-video, audio-to-audio and any-to-any models.[14][86][87][88][89]

Do not inherit OpenRouter’s API vocabulary uncritically. Its “output modalities” include functional categories such as embeddings and reranking. That is useful API discovery, but those are not physical media types.[15][55]

### 8.2 Revised Build method values

- Chat-based assembly.
- Prompt-to-app builder.
- AI-assisted code development.
- Visual workflow assembly.
- Visual node-graph assembly.
- Code-based agent assembly.
- Direct model API integration.
- Notebook-based development.
- Template or repository adaptation.
- Design-to-code development.
- Training or evaluation configuration.

Allow several values.

Move Local models to Execution location.

Do not derive the method solely from the harness. A coding environment can be used for plain chat; a visual configuration can define agents; a notebook can combine model training, direct APIs and local inference. Google ADK, for example, documents YAML agent configuration that can include tools and subagents.[16]

“Vibe coding” should remain a search entry point to prompt-to-app and AI-assisted development, not a precise canonical method with an implied skill level.

***

## 9. AI use cases: add functions and interaction patterns, not one mixed list

### 9.1 There is no single established list matching your examples

Your proposed sequence mixes:

- Copilot: interaction relationship.
- Chatbot: interface.
- Agent: control architecture.
- RAG: implementation pattern.
- Classification: computational function.
- Forecasting: computational function.
- Recommendation: computational function.

The OECD framework separates context, model, input, task/output and autonomy. ISO’s public descriptions concern terminology and ML-system structure. The AI Act’s categories concern regulatory treatment and intended uses, not a general application taxonomy.[20][34][35][90]

Commercial use-case libraries also organise around different purposes. McKinsey’s 2026 survey distinguishes business functions and tool forms; Gartner’s public material mixes business examples, technology patterns and capability families. Neither supplies a neutral, openly inspectable universal list to copy.[91][92][93]

OpenAI’s usage studies and Anthropic’s Economic Index answer another question: what people do with particular products. Their categories should inform your Task coverage, not become your system architecture.[94][95][96]

### 9.2 Add an AI function view

Recommended values:

- Generation.
- Editing and transformation.
- Question answering.
- Search and retrieval.
- Summarisation.
- Classification.
- Information extraction.
- Regression and numeric prediction.
- Forecasting.
- Recommendation and ranking.
- Anomaly detection.
- Clustering.
- Translation.
- Transcription.
- Perception and recognition.
- Planning and optimisation.
- Action and control.

Implement this as a technical view of canonical Task/function concepts, not another card the builder must fill with duplicate answers.

For example:

```text
Task: Organise → Extract data
AI function: Information extraction
Technique: Schema-constrained output
Input: Document
Output: Structured data
```

Hugging Face’s functional tasks and the OECD task/output framework support this separation.[13][90]

### 9.3 Add AI interaction pattern separately

- Conversational assistant.
- Embedded copilot.
- Automated workflow.
- Model-directed agent.
- Batch processing.
- Search interface.
- Real-time interaction.

These are multi-valued system descriptions.

A conversational system can use a model-directed agent, RAG and tool calling. “Chatbot” must not imply low autonomy, and “agent” must not imply a chat interface. Agent guides distinguish workflow execution and model-directed control rather than simply whether the system converses.[4][84][85]

***

## 10. New facets and structured facts

### 10.1 Recommended additions

| Addition | Values or structure | Source of assignment | Placement |
|---|---|---|---|
| App pattern | List in Section 5 | Declared; suggestions | Conditional app filters |
| AI function | List in Section 9 | Task projection and typed operations | Advanced filters |
| AI interaction | List in Section 9 | Both | Advanced filters |
| ML lifecycle | Acquisition; preparation/labelling; synthetic data; pre-training; continued pre-training; adaptation; composition/compression; evaluation; packaging; serving; monitoring; reproduction | Both | Advanced ML filters |
| Project stage | Idea; worked example; prototype; pilot; regular use reported | Declared | Filters; optional card |
| Maintenance state | Maintained; archived/unmaintained; not stated | Declared | Detail/filter |
| Execution location | On-device; self-hosted; hosted; mixed; not stated | Both, scoped to route | Filters |
| Weights access | Downloadable; restricted/gated; unavailable; not stated | Model registry | Advanced filters |
| Compute | Hardware category plus exact facts | Both | Advanced filters |
| Reproduction type | Paper implementation; experiment reproduction; model-card example; benchmark result; method reimplementation | Declared plus linked target | Advanced filters |
| Architecture | Multiple axes, below | Model registry/configuration | Advanced filters |
| Deployment status | Existing separate proposal | Both | Filters, not proof |
| Commercial/use claims | Users/revenue with period and declaration | Declared | Detail only initially |

The advanced ML additions are supported by the separation of model metadata, training configurations, benchmark descriptions and compute/system evaluation in Hugging Face and MLCommons.[9][28][32]

### 10.2 Model architecture must be multi-axis

Do not make these mutually exclusive:

> Transformer, diffusion, MoE, encoder-only, vision-language.

A model can be several of them simultaneously. For example, official Transformers documentation describes models combining decoder-only Transformer structure with mixture-of-experts components.[97][98]

Use:

| Axis | Values |
|---|---|
| Backbone | Transformer; state-space/recurrent; convolutional; tree ensemble; linear/generalised linear; graph neural network; hybrid; other/not stated |
| Generative process | Autoregressive; diffusion; flow-based; adversarial generation; other/not stated |
| Parameter organisation | Dense; mixture of experts; other/not stated |
| Sequence structure | Encoder-only; decoder-only; encoder-decoder; other/not stated |
| Input/output capability | Derived from linked model capability metadata |
| Composition | Encoders, decoders, adapters and other components where known |

“Vision-language” belongs to capability/composition, not as an alternative to Transformer or MoE.

### 10.3 Size and precision

Store exact numeric facts where available:

- Total parameters.
- Active parameters per token.
- Trainable parameters.
- Weight precision.
- Quantisation scheme.
- Context limit.
- Model revision.

These counts are not interchangeable. Current model documentation explicitly distinguishes total and active parameters for MoE models.[99]

Optional size bands could be:

- Under 1 billion.
- 1 to under 3 billion.
- 3 to under 10 billion.
- 10 to under 30 billion.
- 30 to under 100 billion.
- 100 billion and above.
- Not disclosed.

Those boundaries are a proposed UI convenience, not an industry standard. Keep raw values so the bands can change.

### 10.4 Compute

Separate hardware from hosting and service arrangement.

Store:

```text
stage: training | evaluation | inference | other
device family
exact device
device count
memory per device
host RAM
runtime and drivers
precision
execution location
provider
observed resources or minimum requirement
```

Filter categories:

- CPU.
- NVIDIA GPU.
- AMD GPU.
- Apple silicon GPU.
- Other GPU.
- TPU.
- NPU or edge accelerator.
- Provider-managed, hardware unspecified.
- Not stated.

“Serverless inference API” is a service arrangement, not a processor type.

“Apple silicon” does not prove that the GPU was used. A local application does not prove that inference stayed local.

### 10.5 Reproductions

Record the target separately from the result:

```text
target paper/model card/benchmark identifier
target version
implementation scope
dataset and split
code revision
deviations
comparison procedure
result status
```

Result statuses:

- Not run.
- Partial.
- Matching within a stated tolerance.
- Different.
- Inconclusive.

An implementation of a paper is not automatically a reproduction of its reported result. Benchmark comparability depends on the specified data, metric, procedure and system conditions, as illustrated by MLCommons’ benchmark definitions.[32][100]

### 10.6 Project claims should not become a ladder of worth

“Prototype”, “launched”, “has users” and “earns money” are not consecutive levels of quality.

Record separately:

- Stage.
- Deployment.
- Launch date.
- Users reported, with period.
- Revenue reported, with currency and period.
- Maintenance.

Display “Builder reports regular use”, not “Proven in production”.

***

## 11. Tools and stack: revised grouping

### 11.1 Replace the eight broad groups

Recommended registry groups:

1. AI applications and harnesses.
2. Model families.
3. Languages.
4. Application and game frameworks.
5. App backends and identity.
6. Databases, storage and search.
7. Model and pipeline libraries.
8. ML training and numerical computing.
9. Training and adaptation.
10. Agent orchestration.
11. Workflow automation.
12. Media workflow tools.
13. Inference runtimes and servers.
14. Model APIs, gateways and inference providers.
15. Agent state and memory.
16. Prompt and programme optimisation.
17. Evaluation and observability.
18. Cloud, hosting and delivery.
19. Notebooks and demo interfaces.
20. Accelerator software.
21. Hardware and robotics.
22. Business applications and integrations.

Products can belong to more than one group. These are browsing collections, not mutually exclusive entity types.

This structure combines practical stack layers from StackShare, AI infrastructure functions from CNCF and library/model distinctions from Hugging Face.[21][22][75]

### 11.2 Important regroupings

| Current entry | Better group |
|---|---|
| Ollama, vLLM, llama.cpp | Inference runtimes and servers |
| MLX | Numerical/ML framework and local execution ecosystem, with build-specific role |
| CUDA | Accelerator software |
| LangSmith, Langfuse | Evaluation and observability |
| Grafana, Prometheus | Observability, not miscellaneous applications/hardware |
| ComfyUI | Media workflow tools |
| n8n, Zapier, Make | Workflow automation |
| Arduino, Raspberry Pi, ROS 2 | Hardware and robotics, retaining their different entity types |
| OpenRouter | Model API/gateway/provider layer |
| Letta, Mem0 | Agent state and memory |
| Supabase | Backend platform with separately recorded used roles |

Do not place a product in a role merely because it supports that role. The exact implementation must establish what it did in the build. Supabase’s architecture makes this distinction concrete.[23]

### 11.3 Missing seed coverage

Your language and application lists need at least review candidates for:

- HTML, CSS, shell/Bash, PowerShell, Ruby, PHP, Dart and Lua.
- Node.js, Vite, Tailwind CSS, component systems, additional web frameworks and small Python web frameworks.
- Classical ML libraries.
- Diffusion/media pipeline libraries.
- Embedding libraries.
- PEFT and training libraries.
- Notebooks and demo interfaces.
- Experiment tracking and evaluation.
- Alternative search/database systems.

The accompanying register names seed entries supported by the reviewed developer surveys, Hugging Face library catalogue and stack sources. These are coverage proposals, not a claim that every omitted product deserves equal prominence.[75][101][102][103][104]

The most serious omission for the ML audience is not another LLM brand. It is the thin representation of the broader ML library and data/experiment ecosystem.

### 11.4 Preserve your exact-model registry

You already record exact versions. Keep that architecture.

Derive classification filters from it:

```text
exact model → family
exact model → capabilities
exact model → architecture facts
exact model → parameter counts
artifact variant → precision/quantisation
endpoint → serving provider
licence record → permissions
```

Do not collapse exact records into family-only facts and then ask builders to enter size or openness again.

Also keep application identities separate from model-family identities:

- Claude application versus Claude model family.
- Gemini application versus Gemini model family.
- DeepSeek application versus DeepSeek model family.

### 11.5 Do not “correct” current names from old knowledge

A useful example from this check: Google’s current product page says NotebookLM became Gemini Notebook in July 2026. Therefore your “Gemini Notebook” entry should retain NotebookLM as a historical alias, not be renamed back solely because older documentation uses the old name.[105]

Conversely, ambiguous entries such as “Muse” and “Muse Code” need a publisher, product URL and surface before automated identity resolution. The supplied names alone are insufficient to establish uniqueness.

The register preserves all original names, but it does not pretend that every legacy product received an independent feature/current-availability audit.

***

## 12. Derivation rules that can be coded

### 12.1 Required evidence model

Every derived value should carry:

```text
subject_ref
scope: authoring | delivered_system | reproduction_route
fact_kind: declared | configured | observed
evidence_refs
rule_id
rule_version
vocabulary_version
checked_at
completeness
contested
```

Use separate states for:

- Mentioned.
- Configured.
- Used.
- Observed.
- Produced as a deliverable.

Do not execute imported repositories or workflows to classify them.

### 12.2 What each source can establish

| Evidence source | Relatively reliable extraction | Common misclassification |
|---|---|---|
| Harness registry | Product/surface identity; supported capabilities | Supported capability mistaken for actual use |
| Exact model registry | Known family/version/capabilities/licence metadata | Capabilities inherited by a build that never used them |
| Code language | Language of a specific file/snippet | Mention of a language treated as code use |
| Imports | Referenced libraries in analysed code | Dead imports, examples, optional branches and dynamic imports |
| `package.json` | Declared dependencies and version ranges | Development dependencies treated as runtime services |
| Lockfile | Resolved dependency versions for that environment | Installed/transitive package treated as actively used |
| `requirements.txt` / `pyproject.toml` | Python dependency declarations, extras and configuration | Broad environment mistaken for a specific operation |
| Dockerfile | Container build specification | Base-image GPU support mistaken for actual GPU use |
| Model config | Declared architecture and model parameters | Default/configured values mistaken for measured runtime behaviour |
| Model card | Publisher/author assertions, base model, task, licence, evaluations | Self-reported score treated as independently verified |
| Dataset metadata | Formats, columns, records, declared splits | CSV assumed tabular ML; JSON assumed extraction |
| Agent config | Tools, models, subagents, state and control structure | Configuration mistaken for a completed run |
| ComfyUI JSON | Nodes, links, versions and configured parameters | Disabled/bypassed nodes counted as used |
| n8n JSON | Workflow graph, node types and connection references | Trigger or credential reference mistaken for a successful action |
| Notebook metadata | Kernel and language | Kernel availability mistaken for execution |
| Notebook outputs | Shared execution evidence, with limitations | Stale outputs assumed to match current code |

The limitations are consequential. npm distinguishes production, development and optional dependencies; ComfyUI defines node/link/version structures; n8n exports can contain credential names and authentication headers; model cards combine structured metadata and descriptive assertions.[3][5][106][107]

### 12.3 Per-value derivation policy

The vocabulary register contains predicates for every proposed Technique value and assignment policies for the other values. They are specifications over a normalised fact layer, not code that can run against your existing schema unchanged.

Examples:

| Value | Predicate | What it must not infer |
|---|---|---|
| Prompt chaining | Output of AI operation A feeds AI operation B | Any two prompts |
| Few-shot examples | Task-example count in assembled request is greater than zero | A Decision tile’s adaptation label alone |
| Zero-shot | Explicit example count is zero and request evidence is complete | Missing examples in a partial export |
| RAG | Retrieval output feeds a generative operation | Any dataset or search node |
| Embedding generation | Explicit embedding operation | Any retrieval |
| Hybrid retrieval | Sparse and dense results explicitly combined | A vector database with a text field |
| Reranking | Candidate set feeds second-stage scoring/reordering | Any choice among options |
| Persistent memory | State written/read across a defined persistence boundary | Conversation history alone |
| Multi-agent coordination | Distinct agent definitions plus coordination edges | Multiple runs of one agent |
| Human approval gate | Human approver; blocking gate; covered action references | Agent started by a person |
| LoRA training | LoRA parameter updates in a training operation | Loading LoRA weights |
| QLoRA training | LoRA training plus explicit low-bit frozen base | Any quantised model use |
| DPO | Explicit training objective/configuration | Presence of preferred/rejected text alone |
| Distillation | Teacher outputs/logits supervise student training | Summarising a long prompt |
| Quantised inference | Used model artifact has explicit quantised representation | A small model or `.gguf` filename alone |
| ControlNet | Control model and conditioning input lie on active generation path | Node merely present in a saved canvas |
| Schema-constrained output | Output schema recorded, with enforcement state | Prose request saying “return JSON” |
| Model-graded evaluation | Evaluator explicitly identified as model | Any Check tile |
| Benchmark evaluation | Versioned benchmark/split/metric configuration | Benchmark name in the summary |

These distinctions are grounded in the actual composability of training methods, workflow graphs and evaluation metadata.[5][9][10][28][85]

### 12.4 Derive What was built from artifacts

Generic rule:

```text
artifact.deliverable == true
AND artifact.created_or_adapted_here == true
AND artifact.kind == canonical_result_kind
```

Supporting evidence can suggest the kind:

- Notebook file plus declared notebook deliverable.
- Adapter configuration/weights plus training lineage.
- Web-app package/interface metadata.
- Workflow JSON plus declared reusable workflow.
- MCP server implementation/interface metadata.

But:

- A live URL does not establish a web app.
- An image illustrating a report is not necessarily a media deliverable.
- A repository is not necessarily a library.
- A coding-agent team does not make the output a multi-agent product.
- A model downloaded during the build is not a model produced by the build.

MCP supports remote-only servers, so a repository must not be a necessary condition for the MCP server result type.[74][108]

### 12.5 Field is not reliably derived

Keep Field builder-declared.

Rules may suggest subjects from:

- Explicitly described goals.
- Typed operations.
- Named benchmarks.
- Model/training configuration.
- Repository content.

But using a technique or dependency must not automatically assert the subject.

### 12.6 Everything inferred should be correctable

Allow correction of every derived facet.

A correction should:

1. Preserve original evidence.
2. Preserve the old rule result.
3. Record the builder’s reason.
4. Recompute dependent summaries.
5. Show a discrepancy where contradictory evidence remains.

Do not silently let a declaration erase an observed event. Equally, do not treat an omitted event in a partial build as proof that the builder is wrong.

***

## 13. Autonomy: keep a summary, replace the inference

Recommended summaries:

- Human-directed steps.
- Approval before each action.
- Approval for selected actions.
- No routine approval required.
- Mixed controls.
- Not stated.
- Not applicable.

Underlying facts:

```text
trigger
planning authority
available action classes
permission scope
human gates
gate coverage
bypass paths
interruption mechanism
run limits
observed interventions
```

Feng and colleagues explicitly separate autonomy from capability and environment and describe user roles across five levels. Your four-value list should not be presented as that standard.[18][109]

For aggregation:

```text
For each consequential action:
    enumerate reachable execution paths
    determine human-gate coverage
    preserve unknown paths
    summarise per action
```

Do not let the least guarded read-only helper label the entire build “Fully autonomous”. Do not let one approval tile imply that every external write is gated.

Article 14’s oversight concepts concern natural persons, monitoring, intervention and control in context, not the mere existence of a check or permission setting.[20]

Keep human review separate, as in the other brief.

***

## 14. Vocabulary bridges

Implement at least four relationships:

1. Exact synonym.
2. Approximate/related expression.
3. Composite query.
4. Ambiguous expression requiring disambiguation.

Do not make them all synonym substitutions.

| Reader expression | Destination | Treatment |
|---|---|---|
| Vibe coding | Prompt-to-app builder; AI-assisted code development | Related entry point |
| Supabase auth | Supabase + Authentication role | Composite query |
| Chat with PDFs | Question answering + Document input; RAG candidate | Composite query |
| AI wrapper | Application with runtime AI dependency | Related expression |
| Train my AI | Assistant configuration, adaptation or pre-training | Disambiguate |
| PEFT | Parameter-efficient fine-tuning | Synonym |
| SFT | Supervised fine-tuning | Synonym |
| QLoRA | Quantised-base LoRA training | Synonym with precise scope |
| LoRA | Adapter artifact, training or application | Disambiguate |
| DPO | Direct preference optimisation | Synonym |
| KV cache | Key-value/attention cache | Synonym |
| Prompt cache | Prefix cache or provider prompt-cache service | Disambiguate |
| Local AI | On-device inference candidate | Related expression |
| Open-source model | Weights access plus licence conditions | Disambiguate |
| Agent team | Coordinated agents in a specified scope | Scope-sensitive |
| Chrome automation | Browser interaction | Related expression |
| MCP | Model Context Protocol | Synonym, not “agent” or “RAG” |
| RAG | Retrieval-augmented generation | Synonym |
| Fixing a loop | Debugging episode or intentional revision loop | Disambiguate |
| Paper reproduction | Reproduction target and result | Related entry point |

Two especially important non-equivalences:

- RAG does not require embeddings. Keyword retrieval can supply retrieved context.
- PEFT is not synonymous with LoRA, and DPO is not synonymous with either.

Current retrieval and training documentation supports those distinctions.[9][10][110]

Remove the arbitrary five-synonym ceiling. Store language, abbreviation type, ambiguity and relationship. A search alias can be useful without being a semantically exact synonym.

***

## 15. Depth, navigation and cards

### 15.1 Do not expose the whole registry at once

The revised register is intentionally deeper than the default interface.

Recommended interaction:

- Start with a small number of recognisable groups.
- Search within long facets.
- Show a short popular/relevant subset with expansion.
- Permit broad subject selection.
- Reveal specialist descendants progressively.
- Keep selected values visible.
- Display conditional counts.
- Make specialist terms discoverable through search without requiring navigation through their entire ancestry.

Hearst’s research supports hierarchical facets and integration with keyword search, while warning about excessive breadth, depth, clutter and dead ends. It does not establish a universal maximum depth or number of facets.[111][112][113]

Hugging Face and Kaggle provide practical precedents for multiple independent metadata filters, not proof that any particular filter count is optimal for OpenBuilds.[3][59][60]

### 15.2 Entry points are collections

Suggested entry points:

- Build an app.
- Add sign-in, data and payments.
- Fix or improve a codebase.
- Run a model locally.
- Train or adapt a model.
- Build an agent.
- Search your documents.
- Make images, video, audio or 3D.
- Evaluate or reproduce research.
- Deploy and monitor.

Each should “also offer” relevant subjects, techniques, artifacts and tools.

For example:

```text
Run a model locally
    Execution: on-device
    Subjects: inference, quantisation, hardware
    Techniques: quantised inference, caching
    Tools: relevant runtimes
    Compute: CPU/GPU/memory filters
```

That is a curated discovery route, not one Field concept with all those meanings.

### 15.3 Cards

For the two target audiences, I would test:

```text
Line 1: Primary result · Primary harness/tool · Key required component · Rebuild requirement
Line 2: Primary subject · Primary task · Stage, where useful
```

Then show conditional technical details:

- Exact model/family.
- Local inference.
- GPU/VRAM requirement.
- Model adapter.
- Paper reproduction.
- Paid service required.
- Approval required for external actions.

Do not always show the first two stack entries. Let the builder pin two relevant components from the required route.

This is an interface hypothesis supported by the prominence of compatibility and artifact metadata across workflow, model and template platforms, not by a published cross-platform card-conversion study.[3][6][69][70]

***

## 16. Maintenance and versioning

### 16.1 What established systems demonstrate

- Hugging Face combines structured metadata, repository files and supported-library/task vocabularies; it has also publicly documented metadata validation and correction.[3][75][114]
- Stack Overflow supports tag definitions and a governed synonym process.[115][116]
- GitHub permits repository topics and community contributions to featured topics. That is not the same as a controlled ontology of all topics.[42]
- AI directories expose rapidly evolving task and product categories, but their public pages do not establish a sufficiently documented governance model to copy wholesale.[61][62]

### 16.2 Process for a small site

Recommended:

1. Maintain three separately versioned registries:
   - Concepts and labels.
   - Products/models/endpoints.
   - Inference rules.
2. Give concepts persistent IDs independent of paths.
3. Keep definitions, positive examples and counterexamples.
4. Accept custom wording without immediately creating filters.
5. Review repeated custom terms, failed searches and correction reports.
6. Add a concept when it is distinct, recurrent and useful for retrieval.
7. Add a synonym when the meaning is genuinely the same.
8. Use related/composite mappings for broader language.
9. Deprecate rather than delete identifiers.
10. For splits, recompute or ask builders rather than selecting all successors.
11. Preserve the original classification version on existing builds.
12. Publish a concise change log.
13. Add regression tests before changing derivation rules.
14. Recheck volatile registry facts on a faster schedule than subject taxonomy.

SKOS provides appropriate distinctions among labels, broader/narrower/related relationships, mappings and change notes.[117][118]

A reasonable proposed cadence is monthly triage, quarterly vocabulary releases and immediate fixes for broken identities or harmful misclassification. Those intervals are operational suggestions, not an external standard.

### 16.3 What is dated or misleading now

| Item | Finding |
|---|---|
| Papers with Code treated only as a discontinued site | Incomplete after the documented 2026 revival. [25][26] |
| Original 2023 generative-AI stack maps used as current taxonomy | Useful historical architecture evidence, but too narrow and old to define the current registry alone. [48][49] |
| “AI frameworks” | Too broad for numerical libraries, serving engines, agent orchestration and observability |
| “Applications and hardware” | A miscellaneous bucket, not one coherent technical group |
| “LLM operations” as the whole operational branch | Too narrow for the intended ML audience |
| “Local models” as a build method | Wrong dimension |
| “Autonomous agent” as a count-derived result type | Misleading |
| “Long documents” | Undefined threshold and weak evidence from attachment presence |
| Models only discoverable by family | Too coarse for specialist reproduction and compatibility needs |
| Gemini Notebook | Current product page supports this name; retain NotebookLM as historical alias rather than reverting it. [105] |

***

## 17. Recommended implementation order

### First: correct the information model

Add explicit relationships for:

- Artifact designated as deliverable.
- Used versus required versus optional.
- Authoring versus delivered-system scope.
- Configured versus observed.
- Linked operation inputs and outputs.
- Training objective versus adaptation strategy.
- Agent definition versus agent run.
- Human-gate coverage.
- Model artifact versus serving endpoint.

### Second: ship the highest-value discovery additions

For app builders:

- App pattern.
- Role-aware stack.
- Website/component/template result types.
- Stage and deployment.
- Debugging episodes.

For ML practitioners:

- Lifecycle.
- Adapter/quantised/merged-model artifacts.
- Training and inference techniques.
- Compute.
- Model size/precision/access/licence.
- Reproduction targets and evaluation facts.

### Third: expand specialist browsing

Promote the deeper Field and Technique values gradually, using actual builds and failed searches.

Do not make the size of the register the measure of success.

### Fourth: test with contrasting searches

Examples:

- “A SaaS starter with Supabase auth, Stripe and email.”
- “An app exported from a builder and finished in a coding agent.”
- “QLoRA SFT on a consumer GPU.”
- “DPO with a LoRA adapter.”
- “A ComfyUI workflow that applies a LoRA but does not train one.”
- “Hybrid retrieval without an autonomous agent.”
- “A model that runs locally, including embeddings.”
- “A paper implementation that did not reproduce the original score.”

Measure whether readers find a compatible build and understand its requirements, not merely whether they click filters.

## Conclusion

The right technical depth is not “many more AI tags”. It is precise separation with progressive disclosure.

Vibe coders need product patterns, stack roles, transitions, debugging and deployment facts. ML practitioners need lifecycle, training axes, model artifacts, inference mechanisms, compute and reproducibility. Both need exact tools and models without having to understand your internal taxonomy.

Keep a deep shared concept registry, expose approachable entry points, and derive only what the recorded evidence actually establishes. The accompanying tables provide the complete proposed vocabulary and migration basis; the decisive implementation change is to make every label answer one clear question about one clearly scoped thing.

Sources
[1] ACM Computing Classification System https://dl.acm.org/ccs
[2] Category Taxonomy https://arxiv.org/category_taxonomy
[3] Model Cards https://huggingface.co/docs/hub/main/en/model-cards
[4] A Practical Guide to Building AI Agents | OpenAI https://openai.com/business/guides-and-resources/a-practical-guide-to-building-ai-agents
[5] Workflow JSON - ComfyUI https://docs.comfy.org/specs/workflow_json
[6] Templates | v0 Docs https://v0.app/docs/templates
[7] ComfyUI Workflows: Nodes, Links, and Visual Programming - ComfyUI https://docs.comfy.org/basic-concepts/workflow
[8] Resource Types - Civitai Education https://education.civitai.com/civitais-guide-to-resource-types/
[9] PEFT Integration - Hugging Face https://huggingface.co/docs/trl/main/peft_integration
[10] Quantization · Hugging Face https://huggingface.co/docs/peft/developer_guides/quantization
[11] Quantization · Hugging Face https://huggingface.co/docs/transformers/main_classes/quantization
[12] ComfyUI: English Tutorials https://docs.comfy.org/_llms/en/tutorials.txt
[13] Tasks - Hugging Face https://huggingface.co/tasks
[14] What is Any-to-Any? https://huggingface.co/tasks/any-to-any
[15] OpenRouter Models - Unified Access to 400+ AI Models https://openrouter.ai/docs/guides/overview/models
[16] Agent Development Kit https://google.github.io/adk-docs/agents/config/
[17] Introduction to workflows https://docs.llamaindex.ai/en/v0.12.15/understanding/workflows/
[18] Levels of Autonomy for AI Agents https://knightcolumbia.org/content/levels-of-autonomy-for-ai-agents-1
[19] Measuring AI agent autonomy in practice https://www.anthropic.com/research/measuring-agent-autonomy
[20] 02024R1689-20260727 - EN - EUR-Lex - European Union https://eur-lex.europa.eu/eli/reg/2024/1689/2026-07-27/eng
[21] CNCF Landscape https://l.cncf.io/?group=ai-native
[22] Best Databases Tools - Developer Survey 2024 - StackShare https://stackshare.io/databases
[23] Architecture | Supabase Docs https://supabase.com/docs/guides/getting-started/architecture
[24] The 2012 ACM Computing Classification System https://www.acm.org/publications/class-2012
[25] Relaunching PapersWithCode with new features https://huggingface.co/blog/nielsr/paperswithcode-launch
[26] pwc-archive (paperswithcode Archive) https://huggingface.co/pwc-archive
[27] Papers with Code — Trending research and open source https://paperswithcode.co
[28] Create and share Model Cards - Hugging Face https://huggingface.co/docs/huggingface_hub/guides/model-cards
[29] Artificial Intelligence https://aiindex.stanford.edu/wp-content/uploads/2023/04/HAI_AI-Index-Report-2023_CHAPTER_2.pdf
[30] CHAPTER 2: https://aiindex.stanford.edu/wp-content/uploads/2024/04/HAI_AI-Index-Report-2024_Chapter2-1.pdf
[31] 1 https://aiindex.stanford.edu/wp-content/uploads/2021/03/2021-AI-Index-Report-_Chapter-7.pdf
[32] Benchmark Work | Benchmarks MLCommons https://mlcommons.org/benchmarks/
[33] Machine Learning Research | MLCommons Research https://mlcommons.org/research/
[34] ISO/IEC 22989:2022 - Information technology — Artificial ... https://www.iso.org/standard/74296.html
[35] ISO/IEC 23053:2022 Framework for Artificial Intelligence (AI) Systems Using Machine Learning (ML) https://www.iso.org/standard/74438.html
[36] ISO/IEC JTC 1/SC 42 - Artificial intelligence https://www.iso.org/committee/6794475/x/catalogue/
[37] “Papers with Code” went offline, the knowledge doesn’t have to https://blog.tib.eu/2025/10/02/papers-with-code-went-offline-the-knowledge-doesnt-have-to/
[38] Technology 2026 | Stack Overflow Developer Survey https://survey.stackoverflow.co/2026/technology
[39] Stack Overflow Dev Survey https://questions.survey.stackoverflow.co/
[40] State of Developer Ecosystem Report 2026 https://devecosystem.jetbrains.com/
[41] Tools and trends – The State of Developer Ecosystem in 2026 https://devecosystem.jetbrains.com/tools-and-trends
[42] GitHub Docs https://docs.github.com/api/article/body?pathname=/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/classifying-your-repository-with-topics
[43] Octoverse: Commits, pushes, reach new highs in 2026 as developers build with agents https://github.blog/news-insights/octoverse/octoverse-commits-pushes-reach-new-highs-in-2026-as-developers-build-with-agents/
[44] Best Relational Databases Tools - Developer Survey 2024 ... https://stackshare.io/relational-databases
[45] Open Source & SaaS Tools https://stackshare.io/categories
[46] Cloud Native Landscape Guide https://landscape.cncf.io/guide
[47] LF AI & Data Landscape https://landscapeapp.cncf.io/lfai/
[48] Emerging Architectures for LLM Applications https://a16z.com/emerging-architectures-for-llm-applications/
[49] The New Language Model Stack | Sequoia Capital https://sequoiacap.com/article/llm-stack-perspective
[50] 2026: The State of Enterprise AI https://menlovc.com/perspective/2026-the-state-of-enterprise-ai/
[51] 5 enterprise AI trends that defined 2026: building, budgeting, and governing https://retool.com/blog/enterprise-ai-trends-2026
[52] The State of AI Governance in 2026 https://retool.com/blog/ai-governance-report-2026
[53] State of Developer Ecosystem 2026: Key Findings https://blog.jetbrains.com/research/2026/11/state-of-developer-ecosystem-2026/
[54] List all models and their properties - OpenRouter | Documentation https://openrouter.ai/docs/api/api-reference/models/list-all-models-and-their-properties
[55] Models API Reference - List, Filter, and Sort AI Models on OpenRouter https://openrouter.ai/docs/api_reference/models
[56] Chatbot Arena Categories https://newblog.lmarena.ai/chatbot-arena-categories/
[57] WebDev Arena: A Live LLM Leaderboard for Web App Development https://newblog.lmarena.ai/webdev-arena/
[58] Coding Leaderboard: Compare the Best Coding AI Models https://lmarena.ai/leaderboard/code
[59] Notebooks https://www.kaggle.com/docs/notebooks
[60] Getting Started on Kaggle | Kaggle https://www.kaggle.com/docs/datasets
[61] AI Tools - Find AI Software Categorized by Futurepedia https://www.futurepedia.io/ai-tools
[62] There's An AI For That® — The front page of AI https://theresanaiforthat.com/
[63] The best llm developer tools in 2026 | Product Hunt https://www.producthunt.com/categories/llm-developer-tools
[64] The best AI code editors in 2026 | Product Hunt https://www.producthunt.com/categories/ai-code-editors
[65] Top-rated AI infrastructure & platform tools | 2026 https://www.producthunt.com/categories/ai-infrastructure
[66] App Templates | Ready-to-Launch Builds | Lovable https://lovable.dev/templates/apps
[67] Templates: start from a proven build, free to use | Bolt https://bolt.new/resources/templates
[68] Template Categories https://v0.app/templates/categories
[69] Discover 14289 Automation Workflows from the n8n's Community https://n8n.io/workflows/
[70] Search and filter rows in different Google Sheets, send to ChatGPT and update the rows https://www.make.com/en/templates/14049-search-and-filter-rows-in-different-google-sheets-send-to-chatgpt-and-update-the-rows
[71] Workflow Automation Templates - Zapier https://zapier.com/templates
[72] AI Creator Studio for Video & Images | OpenArt https://openart.ai/workflows/jaguar_pesky_18/image-upscaling-using-tile-controlnet/0KJbMVq0N7dMaCBB19Yg
[73] The MCP Registry - Model Context Protocol https://modelcontextprotocol.io/registry/about
[74] Publishing Remote Servers - Model Context Protocol https://modelcontextprotocol.io/registry/remote-servers
[75] Libraries · Hugging Face https://huggingface.co/docs/hub/models-libraries
[76] The Supabase way to build | Supabase Docs https://supabase.com/docs/guides/getting-started/the-supabase-way-to-build
[77] ComfyUI: English Developer https://docs.comfy.org/_llms/en/developer.txt
[78] App Templates | Ready-to-Launch Builds | Lovable https://lovable.dev/templates/apps/dashboards&developer-tools&internal-tools&project-management&saas&forDesigners&forHr&forMarketers&forNonprofits&forProduct-managers
[79] Supabase Docs https://supabase.com/docs
[80] Start a project - Bolt https://support.bolt.new/building/start-project
[81] PEFT Integration · Hugging Face https://huggingface.co/docs/trl/peft_integration
[82] LoRA Models in ComfyUI: Install, Load, and Apply Styles - ComfyUI https://docs.comfy.org/tutorials/basic/lora
[83] The Prompt Report: A Systematic Survey of Prompt Engineering Techniques https://arxiv.org/abs/2406.06608
[84] Building effective agents https://www.anthropic.com/research/building-effective-agents
[85] Workflows and agents - Docs by LangChain https://docs.langchain.com/oss/python/langgraph/workflows-agents
[86] What is Image-to-Image? - Hugging Face https://huggingface.co/tasks/image-to-image
[87] What is Image-Text-to-Image? - Hugging Face https://huggingface.co/tasks/image-text-to-image
[88] What is Image-to-Video? https://huggingface.co/tasks/image-to-video
[89] What is Audio-to-Audio? - Hugging Face https://huggingface.co/tasks/audio-to-audio
[90] OECD Framework for the Classification of AI systems (EN) https://www.oecd.org/content/dam/oecd/en/publications/reports/2022/02/oecd-framework-for-the-classification-of-ai-systems_336a8b57/cb6d9eca-en.pdf
[91] The State of AI: Global Survey 2026 | McKinsey https://www.mckinsey.com/capabilities/quantumblack/our-insights/the-state-of-ai
[92] AI Strategy, Trends & Insights | Gartner AI Hub https://www.gartner.com/en/ai
[93] Enterprise Guide to Generative AI: Expert Insights on ROI, Use Cases, and Cost Management https://www.gartner.com/en/topics/generative-ai
[94] How People Use ChatGPT∗ https://cdn.openai.com/pdf/a253471f-8260-40c6-a2cc-aa93fe9f142e/economic-research-chatgpt-usage-paper.pdf
[95] From asking to doing: How the world is putting ChatGPT to work https://openai.com/index/how-the-world-is-putting-chatgpt-to-work/
[96] Anthropic Economic Index data release: December 2026 https://www.anthropic.com/research/economic-index-data-release-december-2026
[97] AFMoE · Hugging Face https://huggingface.co/docs/transformers/v5.4.0/en/model_doc/afmoe
[98] Mixtral - Hugging Face https://huggingface.co/docs/transformers/main/model_doc/mixtral
[99] Qwen3MoE · Hugging Face https://huggingface.co/docs/transformers/model_doc/qwen3_moe
[100] Science - MLCommons https://mlcommons.org/working-groups/research/science/
[101] Programming, scripting, and markup languages — Technology data 2026 | Stack Overflow Developer Survey https://survey.stackoverflow.co/2026/technology/data/languages
[102] Web frameworks and technologies — Technology data 2026 | Stack Overflow Developer Survey https://survey.stackoverflow.co/2026/technology/data/da-webframe
[103] Databases — Technology data 2026 | Stack Overflow Developer ... https://survey.stackoverflow.co/2026/technology/data/databases
[104] Using diffusers at Hugging Face https://huggingface.co/docs/hub/en/diffusers
[105] Gemini Notebook | AI Research Tool & Thinking Partner https://notebooklm.google/?hl=en
[106] package.json | npm Docs https://docs.npmjs.com/cli/v11/configuring-npm/package-json/
[107] Export and import | Build https://docs.n8n.io/build/manage-workflows/export-and-import
[108] Quickstart: Publish an MCP Server to the MCP Registry https://modelcontextprotocol.io/registry/quickstart
[109] Levels of Autonomy for AI Agents https://arxiv.org/abs/2506.12469
[110] Building RAG from Scratch (Lower-Level) https://docs.llamaindex.ai/en/v0.12.15/optimizing/building_rag_from_scratch/
[111] Integrating Navigation with Search (Ch 8) | Search User Interfaces | Marti Hearst | Cambridge University Press 2009 https://searchuserinterfaces.com/book/sui_ch8_navigation_and_search.html
[112] Design of Search User Interfaces (Ch 1) | Search User Interfaces | Marti Hearst | Cambridge University Press 2009 https://searchuserinterfaces.com/book/sui_ch1_design.html
[113] Information Visualization for Search Interfaces (Ch 10) | Search User Interfaces | Marti Hearst https://searchuserinterfaces.com/book/sui_ch10_visualization.html
[114] [Announcement] Model cards metadata automatic cleaning on the ... https://discuss.huggingface.co/t/announcement-model-cards-metadata-automatic-cleaning-on-the-hub/10267
[115] What are tags, and how should I use them? - Help Center - Stack Overflow https://meta.stackoverflow.com/help/tagging
[116] Privileges - Create tag synonyms - Stack Overflow https://stackoverflow.com/help/privileges/suggest-tag-synonyms
[117] SKOS Simple Knowledge Organization System Reference https://www.w3.org/TR/skos-reference/
[118] SKOS Simple Knowledge Organization System Primer https://www.w3.org/TR/skos-primer/
[119] What Happened to Papers With Code + What to Use Instead https://www.coursera.org/articles/papers-with-code
[120] What happened to paperswithcode? Redirects to github : r/computervision https://www.reddit.com/r/computervision/comments/1mivah8/what_happened_to_paperswithcode_redirects_to/
[121] Papers with Code is no longer maintained, Hugging Face takes over ... https://www.linkedin.com/posts/ivan-venzor_for-years-papers-with-code-was-a-go-to-source-activity-7354499502151553024-EMVC
[122] Paper With Code Shuts Down, Open-Source Community Calls for a New All-in-One Resource Hub https://hyper.ai/en/news/42900
[123] Papers with Code Shut Down: Trending Papers API Alternatives (2026) https://scispace.com/guides/papers-with-code-trending-papers-api
[124] Papers With Code Alternative: SOTA Leaderboards and Archived Data | CodeSOTA https://www.codesota.com/papers-with-code
[125] https://paperswithcode.com now redirects to huggingface. #116 https://github.com/paperswithcode/paperswithcode-data/issues/116
[126] Building a model card - Hugging Face LLM Course https://huggingface.co/learn/llm-course/en/chapter4/4
[127] Catalog of valid arguments in model cards? - Models - Hugging ... https://discuss.huggingface.co/t/catalog-of-valid-arguments-in-model-cards/154507
[128] inclusionAI / LingSante-3.1-flash Like 229 Follow inclusionAI 4.85k https://huggingface.co/inclusionAI/LingSante-3.1-flash
[129] Repository Cards https://huggingface.co/docs/huggingface_hub/main/package_reference/cards
[130] Model(s) Release Checklist https://huggingface.co/docs/hub/main/en/model-release-checklist
[131] Website Templates for AI-Powered Apps and Sites | Lovable https://lovable.dev/templates
[132] Website Templates for AI-Powered Apps and Sites | Lovable https://lovable.dev/templates&forCommunity-builders&forEngineers
[133] Website Templates | Build & Launch Fast | Lovable https://lovable.dev/templates/websites&forCommunity-builders
[134] CNCF Landscape https://landscape.cncf.io/
[135] CNCF Tech Radar Custom Survey II. Research Insights https://www.cncf.io/wp-content/uploads/2026/01/CNCF-Tech-Radar-Custom-Survey-II.-Research-Insights.pdf
[136] INTRODUCTION TO CLOUD NATIVE ARTIFICIAL INTELLIGENCE (CNAI) https://www.cncf.io/wp-content/uploads/2024/03/cloud_native_ai24_031424a-2.pdf
[137] CNCF Tech Radar Custom Survey Research Insights https://www.cncf.io/wp-content/uploads/2024/11/CNCF-Tech-Radar-Custom-Survey-Research-Insights.pdf
[138] Stats https://landscape.cncf.io/stats
[139] CNCF Cloud Native Interactive Landscape https://landscape.cncf.io/wasm?selected=artifact-hub
[140] CNCF Cloud Native AI White Paper https://tag-runtime.cncf.io/wgs/cnaiwg/whitepapers/cloudnativeai/
[141] v0 Templates - v0 by Vercel https://v0.app/templates
[142] v0 by Vercel - Build Full-Stack Web Apps with AI https://v0.app/showcase
[143] All Template Categories https://v0.app/community/categories
[144] Duplicate a Template https://v0.app/templates/top
[145] Duplicate a Template https://v0.app/templates/newest
[146] 3D Gallery Photography Template - Animations Templates - v0 ... https://v0.app/templates/3d-gallery-photography-template-JUFK37Esjlj
[147] Vercel's V0 AI: The Easiest Way to Build Web Apps https://v0.app/)%20is%20a%20generative%20AI%20tool
[148] Blog and Portfolio Templates - Editable & AI-Powered | v0 by Vercel https://v0.app/templates/blog-and-portfolio
[149] Vinyl Gallery | Carousel - Components Templates - v0 by Vercel https://v0.app/templates/vinyl-gallery-carousel-pMlLZA30bYc
[150] Recreate UI from Screenshot - Apps & Games Templates https://v0.app/templates/Vr2rLxmKBGv
[151] Website Templates - Editable & AI-Powered | v0 by Vercel https://v0.app/templates/website-templates
[152] ShopSculpt Agency Portfolio - Components Templates https://v0.app/templates/shopsculpt-agency-portfolio-flIbvyDcyY7
[153] Web design gallery https://v0.app/templates/web-design-gallery-Ja3mPJTX5Ga
[154] Working Groups, Experts in Data | MLCommons https://mlcommons.org/working-groups/
[155] Benchmark MLPerf Storage | MLCommons V3.0 Results https://mlcommons.org/benchmarks/storage/
[156] ML News, Research and Articles | MLCommons https://mlcommons.org/insights/
[157] ML News, Research and Articles | MLCommons https://mlcommons.org/insights/page/5/
[158] Join our AI Community | MLCommons https://mlcommons.org/get-involved/
[159] Medical AI - MLCommons https://mlcommons.org/working-groups/data/medical/
[160] MLPerf Storage - MLCommons https://mlcommons.org/working-groups/benchmarks/storage/
[161] OpenRouter API Reference - Complete Documentation https://openrouter.ai/docs/api_reference/overview
[162] Modality - OpenRouter | Documentation https://openrouter.ai/docs/client-sdks/go/models/components/modality
[163] Compare AI Models: Pricing, Context & Benchmarks | OpenRouter https://openrouter.ai/models
[164] RerankModel - OpenRouter | Documentation https://openrouter.ai/docs/client-sdks/python/components/rerankmodel
[165] Models https://openrouter.ai/docs/guides/overview/models.md
[166] Models https://openrouter.ai/docs/client-sdks/python/sdks/models/README.md
[167] openrouter-models skill for OpenRouter | OpenRouter https://openrouter.ai/skills/openrouter-models
[168] lmarena.ai https://lmarena.ai/api/leaderboard/text
[169] Overview Leaderboard | LMArena https://forward-testing.lmarena.ai/leaderboard
[170] Celebrating Community Impact: 3M+ votes, 400+ models, and 300+ pre-release tests https://newblog.lmarena.ai/two-year-celebration/
[171] Arena Explorer https://newblog.lmarena.ai/arena-explorer/
