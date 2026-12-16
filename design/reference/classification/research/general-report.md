# OpenBuilds classification audit

## Executive summary

Keep faceted classification, but change the information model and most of the derivation rules before expanding the lists.

Your central problem is not whether there should be 15 facets. It is that the current rules repeatedly confuse:

1. What someone used while building.
2. What the finished result is.
3. What the finished result needs when someone uses it.
4. What a reader must do to reproduce it.
5. What was configured, what actually happened, and what the builder says happened.

Those distinctions are necessary to interpret your own build structure correctly. For example, coding subagents can help produce a static report without making that report a multi-agent system; a deployed website need not use AI at runtime; and an AI evaluation is not human review. Your present rules allow all three mistakes.  Agent documentation independently distinguishes model-directed agents, predetermined workflows, tools and their orchestration, rather than identifying them from the mere presence or number of components.[1][2][3][4]

My principal recommendations are:

- Keep Field, Task, What was built and Tools as distinct discovery dimensions.
- Split Setting, Role of AI, Modality, Skill and Cost into separate underlying facts, even if the editor presents them in grouped sections.
- Replace “Fully autonomous” with a scoped description of action controls. Keep human review separate.
- Make every inferred classification correctable, not just four facets.
- Replace “Regulated area” with specific, non-certifying notices about sensitive uses, personal information and external actions.
- Add language, reuse terms, execution location, maturity and deployment information.
- Treat missing evidence as “Not stated” or “Not shared”, never as “No review”, “No coding”, “Free” or “Fully autonomous”.

These are design recommendations, not requirements imposed by one standard. Their foundations are the separation of dimensions in the OECD classification framework, the user-role distinction in autonomy research, human-oversight requirements in NIST and the AI Act, and faceted-search research favouring independent, comprehensible dimensions.[5][6][7][8][9]

### Deliverables accompanying this report

I have supplied four implementation companions:

| Deliverable | Contents |
|---|---|
| Revised value register | All supplied concepts retained, changed or deprecated, plus proposed additions, proposed identifiers, synonyms and source basis |
| Legacy migration table | **698** supplied label occurrences, including navigation parents, mapped to proposed destinations |
| Rule counterexample table | **74** constructed test cases covering the supplied derivation families and gap questions |
| Implementation notes | Evidence states, tile facts, migration restrictions and deployment cautions |

The migration table is intentionally not an automatic production migration. Your document does not supply the actual identifier catalogue or existing synonyms. I therefore map every supplied facet/path occurrence, leave unknown production IDs blank, and populate only identifiers explicitly evidenced in the brief. Inventing the remaining old IDs would make the migration look more complete while making it unsafe.[1]

The counterexamples are analytical regression-test specifications, not measured error rates or tests executed against your production code.

***

## 1. Overall verdict on the 15 facets

| Current facet | Verdict | What needs to change |
|---|---|---|
| Field | Keep, restructure | Make it a subject vocabulary with multiple browse parents where needed. Stop treating subject, industry, occupation and technique as interchangeable. ACM itself uses a polyhierarchy. [10][11][12][13] |
| Task | Keep, revise | Ask what the reader is trying to accomplish. Prefer action labels. Add editing, debugging, transcription, recommendations, simulation and deployment. Work-activity and AI-task schemes support keeping activity separate from subject and output. [14][15][16] |
| Setting | Split | Separate use context, intended user role, organisation type and optional organisation size. Your present list mixes these questions. Adoption surveys also distinguish populations and contexts rather than supplying one universal segment list. [1][17][18][19] |
| What was built | Keep, change derivation | Classify designated deliverables, not everything appearing in a build. Permit multiple output types. Distinguish a software component, a configured assistant, a model and a dataset. [20][21][3] |
| Role of AI | Split | Record AI involvement in making the result separately from AI dependence when using it. “Both” should be a display summary, not a foundational value. Provenance disclosure is also more specific than “Made with AI”. [22][23] |
| Techniques | Keep, reorganise | Separate prompting, retrieval, orchestration, model adaptation, execution and evaluation. Remove task labels and architecture counts from this facet. [24][2][25][4] |
| Modality | Split | Store input and output types on linked AI operations. Generate transformation labels from those relationships. Do not infer input type from output media. [16][26][27] |
| Build method | Keep, narrow | Describe how the work was assembled. Move local/cloud elsewhere. A harness registry should suggest possible methods, not assert what happened in a session. [4][28] |
| Autonomy | Change | Replace an absolute ladder with scoped action-control summaries, supported by component-level facts. Capability, permissions, triggers and human involvement are different variables. [6][29][30] |
| Tools and stack | Keep, redesign registry | Separate applications, model families, exact model versions, endpoints, libraries, runtimes, services and hardware. Record used, required, optional and created relationships. [31][32][33] |
| Data handled | Split internally, expand | Separate personal-information categories, source accessibility, confidentiality, rights and data destinations. Public information can still be personal; pseudonymised information is not automatically anonymous. [34][35][36] |
| Human oversight | Keep, replace rules | Describe actual or declared human review, its timing, coverage and scope. AI judges and automated tests must not count as humans. [7][8] |
| Age suitability | Remove in current form; replace | Separate content notices, intended audience and provider eligibility. Do not manufacture an unofficial PEGI-like rating from three ages. [37][38][39] |
| Skill needed | Split | Separate required code changes, setup demands and domain expertise. Code quantity, repository ownership and command-line use are not reliable difficulty measures. SFIA and DigComp describe broader competences, not code-length thresholds. [40][41] |
| Cost to use | Split | Separate required payment arrangement from dated cost estimates for rebuilding, operating and individual use. Store currency, workload, billing unit and exclusions. [42][43] |

### The most important overlap is not necessarily a defect

Some overlap is legitimate because facets answer different questions.

A build can be:

- Field: Education.
- Task: Assess learning.
- Result: Spreadsheet.
- Output type: Structured data.
- Technique: AI-graded evaluation.
- Method: Chat conversation.

That is useful cross-classification, not duplication.

By contrast, putting “Classification” in Techniques and “Classifying and routing” in Task without defining the distinction creates competing answers to the same question. Your “Local models” method also answers a different question from “Notebook” or “Direct API”.  The OECD framework separates context, inputs, model characteristics, tasks, outputs and autonomy precisely because a single system has properties across these dimensions.[1][5]

***

## 2. What faceted-classification theory does and does not imply

### 2.1 A facet should have one clear principle of division

Ranganathan’s work and later facet analysis support analysing a subject through distinct characteristics rather than forcing everything into one enumerative hierarchy. The literature also contains criticism of assuming that one universal list of fundamental categories can adequately describe every domain.[44][45]

For OpenBuilds, use that principle, not the literal PMEST formula.

Ask a single question behind each atomic field:

- What is this about?
- What does it do?
- What was produced?
- Which software does it require?
- What information leaves the reader’s environment?

“Setting” currently fails that test because “Lecturer”, “Small business” and “Clinical research” are respectively a role, organisation description and activity context.[1]

### 2.2 Values need not be mutually exclusive for a whole build

There is an important correction to the premise of your request.

A mutually exclusive coding scheme can be appropriate for a particular atomic variable, such as a single recorded deployment status. It is not a universal requirement that a build receive only one value within every facet.

Hearst explicitly describes assigning an item multiple labels from multiple facet hierarchies. ACM’s classification permits multiple hierarchical parents.[9][10]

A report-and-dashboard build genuinely has two deliverables. A bilingual workflow genuinely has two content languages. A hybrid application genuinely uses both local and hosted execution.

The requirement should be:

> Values have clear meanings, and combinations do not create contradictions at the same scope.

### 2.3 There is no established ideal total of 15

The reviewed research supports hierarchical facets, integration with keyword search, visible selection history and careful avoidance of clutter and dead ends. It does not establish a universal maximum number of facets or values suitable for your heterogeneous collection.[9][46][47]

My proposed initial interface policy is therefore a hypothesis to test:

- Show about six high-value filter groups initially.
- Reveal specialist filters when relevant.
- Show a short list within a group, with search or “Show more”.
- Allow broad subject selection without requiring a niche.
- Keep filter counts conditional on the other selections.
- Preserve selected values even when their current count is zero.
- Explain OR within a group and AND across groups.

Your current OR/AND arrangement is a recognised faceted Boolean pattern. Retain it as the default.[48]

However, a reader looking for “Gmail and Google Sheets” may need both tools, not either tool. Offer an explicit “Uses all selected tools” option for Tools. That is a product recommendation, not a finding that your readers already demand it.

***

## 3. Revised information model and facet specification

### 3.1 Introduce scope before adding more inference

Every classification assertion should identify its subject and scope.

```text
subject_ref
scope: authoring | deliverable | reproduction
route_id, where applicable
phase
value
fact_kind: declared | configured | observed
evidence_refs
rule_id and rule_version
taxonomy_version
checked_at
completeness
contest_status
```

Recommended meanings:

| Scope | Example |
|---|---|
| Authoring | Claude Code used three subagents to write the application |
| Deliverable | The application contains one customer-support agent |
| Reproduction | A reader can rebuild it using a supplied notebook and an API key |

This is my proposed implementation structure. It follows the distinctions between agents, workflows and execution in the official guides, and the provenance and dependency distinctions in CycloneDX.[3][4][49]

Also preserve:

- Declared: the builder states a fact.
- Configured: an instruction, permission, deployment or gate is configured.
- Observed: a shared record shows an operation or review taking place.

A configured approval gate is not proof that someone reviewed an output. A shared successful run is not proof that every future run will succeed. Human-oversight frameworks call for documented roles and processes, not the assumption that a control’s presence establishes its effectiveness.[7][8]

### 3.2 Revised specification

The following is a proposed starting policy. Selection caps are editorial constraints to test, not standards-derived limits.

“Both” means a declaration supported by rule-based suggestions or typed tile evidence. All inferred assertions can be disputed.

| Reader-facing group or atomic field | Source | Builder correction | Selection policy | Placement |
|---|---|---|---|---|
| Subject | Declared; suggestions | Yes | Up to 3, one primary | Primary subject on card; filters |
| Task | Declared; suggestions | Yes | Up to 3, one primary | Primary task on card; filters |
| Use context | Declared | Yes | Up to 2 | Filters; optional card context |
| Intended user role | Declared | Yes | Multiple where relevant | Conditional education/research filters |
| Organisation type | Declared | Yes | Multiple where relevant | Advanced filters |
| Organisation size | Declared numeric fact | Yes | One scoped headcount/range | Detail initially |
| Result type | Both | Yes | All designated deliverables; one primary | Card and filters |
| AI used in making this | Both | Yes | Yes, no reported use, not stated | Detail; optional advanced filter |
| AI needed when used | Both | Yes | Required, optional, not needed, not stated | Filters; conditional card notice |
| Techniques | Both | Yes | All evidenced values; scope-labelled | Advanced filters and detail |
| Input types | Both | Yes | All evidenced types | Conditional filters |
| Output types | Both | Yes | All evidenced types | Conditional filters |
| How it was built | Both | Yes | Multiple | Advanced filters |
| Action controls | Both | Yes | Per system/action; generated summary | Conditional card notice; filters |
| Tools | Both | Yes | No arbitrary catalogue cap; up to 2 pinned | Card and filters |
| Information handled | Declared; typed suggestions | Yes | Multiple categories | Conditional filters and detail |
| Data destinations | Both | Yes | Per relevant data flow | Prominent detail; conditional notice |
| Human review | Both | Yes | Multiple scoped practices | Conditional filters and detail |
| Content notices | Declared; moderation separate | Yes, subject to site policy | Multiple | Visible when relevant |
| Provider eligibility | Dated registry plus route facts | Correct route/registry | Per required service | Detail, not a general age badge |
| Code changes needed | Declared; suggestions | Yes | One per reproduction route | Card and filters |
| Setup needed | Declared; suggestions | Yes | One summary plus requirements | Filters and detail |
| Domain expertise | Declared | Yes | Multiple prerequisites | Detail; conditional notice |
| Payment requirements | Both | Yes | Multiple arrangements may apply | Filters; conditional card notice |
| Rebuild/run/use estimate | Declared structured record; calculated totals | Yes | Multiple dated estimates | Detail; budget filters later |
| Content language | Declared; suggestions | Yes | Multiple language tags | Filters |
| Applicable country or jurisdiction | Declared | Yes | Multiple, or not specified | Conditional filters and detail |
| Execution location | Both | Yes | Per route; summary may be mixed | Filters |
| Model access and licence | Registry plus dependency facts | Yes | Per required model | Advanced filters and detail |
| Stage of use | Declared | Yes | One primary stage | Filters; optional card |
| Deployment status | Both | Yes | Per deployable result | Filters |
| Reuse terms | Declared per artifact | Yes | Multiple licences where needed | Filters and detail |
| Rebuild time | Declared estimate | Yes | One per route with assumptions | Detail; later filter |
| Accessibility information | Declared evidence | Yes | Multiple specific provisions | Conditional filters and detail |
| Environmental measurement | Declared measurement | Yes | Multiple measurements with methods | Detail only |
| Sensitive-use context | Declared; rule-based prompts | Yes | Multiple purposes | Specific notices, not certification |

This is deliberately more underlying metadata than top-level visible filters. Do not turn every row into an always-visible sidebar section.

***

## 4. Field: retain coverage, replace the organising logic

### 4.1 What the established schemes actually classify

The most useful comparison is not “Which taxonomy should replace mine?” It is “What kind of thing does each taxonomy classify?”

| Comparator | Relevant distinction | Consequence for OpenBuilds |
|---|---|---|
| ACM CCS | Computing subjects, including applied computing and human-centred computing; polyhierarchical | Use as a technical subject crosswalk, not as the whole site’s audience taxonomy. [10] |
| arXiv | Research submission categories and cross-listing guidance | Useful research vocabulary. Its guidance distinguishes applying ML to a field from contributing to ML itself. [50] |
| OECD Frascati/FORD | Fields of research and development | Good coverage check for sciences, engineering, agriculture, health, social sciences and humanities. Not a complete everyday-use taxonomy. [11] |
| HECoS and JACS | Higher-education subjects; HECoS replaces JACS and uses a flat subject vocabulary with a separate aggregation hierarchy | Do not assume a subject must have one permanent three-level path. [51] |
| CIP | Instructional programmes and fields of study | Useful for identifying missing subjects, not for classifying a user’s occupation or software architecture. [52] |
| ISIC, NACE, SIC and NAICS | Economic activities and industries; NAICS classifies establishments | Keep industry mappings separate from subject mappings. An accounting task is not automatically a financial-services industry build. [12][53][54] |
| ESCO and O*NET | Occupations, skills, activities and worker/job characteristics | Useful for audience and activity crosswalks, not interchangeable with Field. [55][13] |
| Hugging Face tasks | Model and dataset functions, often organised around modalities | Map mostly to Task, input/output and technical subjects. [16][31] |
| Stanford AI Index | Different analytical categories for technical performance, application and societal analysis | Do not treat it as one stable universal application taxonomy. Its chapters use different categories for different measurements. [56][57][58] |

Dewey and UDC can provide broad coverage checks, but I would not base your public navigation on library shelf order. The more relevant tested interface principle is that readers should be able to approach the same item through different meaningful dimensions and hierarchies.[9][46]

I have not supplied an exhaustive code-to-code crosswalk to every one of these external schemes. The register is an OpenBuilds proposal with source-backed structural comparisons, not a claim of formal equivalence.

### 4.2 Reject “general versus technical” as a hard ontological split

Your two branches are useful as browse views, but weak as separate kinds of subject.

Examples from your lists:

- Biology and genomics overlaps Bioinformatics.
- Pharmacy and drug discovery overlaps Computational chemistry → Drug discovery.
- Trading and investing → Algorithmic trading duplicates Quantitative finance → Algorithmic trading.
- Accessibility and inclusion overlaps Accessibility engineering.
- Search optimisation overlaps Search optimisation engineering.[1]

Recommended structure:

1. One subject-concept register.
2. Multiple curated browse views.
3. Explicit broader, narrower and related relationships.
4. Separate “used a technique” from “is about that technique”.

A teacher using retrieval should not automatically receive Field → AI and machine learning → Retrieval systems. A build teaching how to construct retrieval infrastructure should.

This distinction is consistent with arXiv’s guidance that an application of ML is not necessarily a contribution whose primary category should be machine learning.[50]

### 4.3 Specific Field changes

| Current value or structure | Proposed change |
|---|---|
| Mathematics and data, with no children | Rename Mathematics and statistics; add pure mathematics, applied mathematics, statistics and probability |
| Engineering and technology with only Mechanical, Civil and Energy | Add electrical/electronic, chemical/process, aerospace, marine, biomedical, industrial and environmental engineering |
| Agriculture buried among industries | Add an agriculture, forestry and fisheries browse entry; retain relevant industry access |
| Veterinary under human health | Permit Veterinary medicine under animal/agricultural subjects, with a related health browse entry |
| Lesson planning under Primary teaching | Move to Task. It is not a narrower school phase |
| Assessment under Secondary teaching | Move to Task. Assessment is not exclusive to secondary education |
| Quantitative methods under Sociology | Move to a cross-cutting methods subject; retain related links to Sociology |
| Algorithmic trading in two branches | One concept, multiple browse parents |
| Clinical text mining | Rename Clinical text analysis; synonym: clinical text mining |
| Language (NLP) | Rename Language technology (NLP) |
| Materials | Rename Materials science |
| User-generated content | Rename Customer and community content if the intended marketing meaning is that content source |
| Property | Rename Property and real estate |
| Trades | Rename Skilled trades |
| Search optimisation engineering | Rename Technical search engine optimisation |
| Missing human-centred coverage | Add Human-computer interaction, with user experience and UX research as search terms |
| Missing information professions | Add Information and library science |
| Missing cross-cutting concerns | Add Ethics and responsible technology; Geography and mapping; Sport and exercise science |

The engineering and agricultural additions are strongly supported as coverage gaps by Frascati. Human-centred computing is explicitly represented in ACM. The exact OpenBuilds labels and browse placements remain editorial proposals.[10][11]

### 4.4 Does AI deserve more depth?

Possibly, but not simply because this is an AI site.

Depth is useful when it separates substantively different builds readers seek. It is less useful when it reproduces every implementation detail in the Field hierarchy.

Retain detailed AI subjects for builds about:

- Model training and adaptation.
- Inference and serving.
- Retrieval infrastructure.
- Agent architecture.
- Evaluation.
- Safety.
- Language, vision, speech and recommendation systems.

But do not automatically add these subjects merely because the implementation uses those capabilities. Use Techniques for that.

Neither the reviewed standards nor your supplied information establishes that your current AI branch has the optimal depth. Decide expansion using your collection, search failures and classification consistency, rather than equalising every branch’s number of levels. Hierarchical-facet research supports careful control of breadth and depth, not uniform depth.[9]

### 4.5 Entry points

Keep entry points, but label their function internally as browse collections.

“Engineering and technology” can offer software, hardware, robotics and conventional engineering subjects without becoming the asserted parent of every technical concept.

For filters, distinguish:

- A subject concept with descendants.
- A curated collection containing selected subjects.
- A synonym pointing to one concept.

Those relationships should not all be implemented as synonym expansion. SKOS provides separate hierarchical, associative and mapping relationships precisely for these distinctions.[59][60]

***

## 5. Task and Setting

### 5.1 Revised Task vocabulary

Keep your broad action groups as navigation headings, not selectable leaf tasks.

The revised register retains your existing task coverage, changes noun labels into actions where useful, and adds the following gaps.

| Group | Revised task coverage |
|---|---|
| Create and change | Write text; Edit or rewrite text; Brainstorm ideas; Create presentations; Create images; Create video; Create audio and music; Write code; Create designs; Create social media content; Generate synthetic data; Improve or transform media |
| Analyse | Analyse numbers and statistics; Code qualitative research; Analyse text; Analyse images; Make forecasts; Summarise; Compare options; Simulate or model; Optimise a solution |
| Assess | Mark and grade; Assess learning; Review and critique; Score and rank; Check compliance; Test |
| Find and maintain knowledge | Search and research; Review research literature; Monitor and send alerts; Collect data; Manage or retrieve knowledge |
| Organise | Classify and route; Extract data; Plan and schedule; Plan lessons; Clean data |
| Communicate and learn | Answer questions; Handle customer conversations; Translate; Teach and explain; Contact people; Transcribe speech; Describe images or video; Provide personal support |
| Build and operate | Find and fix software faults; Improve existing code; Deploy or maintain a system; Train or adapt a model; Protect or investigate security |
| Act | Carry out transactions; Update other systems; Run a complete workflow; Control devices |

These are proposed human-facing categories, not a copied external taxonomy. O*NET supports activity-based classification; Hugging Face identifies missing technical functions; and observed-use studies establish that editing, information seeking, learning and validation should not be reduced to content creation.[14][16][61][62]

The December 2026 Anthropic data release also makes broader work-activity levels available alongside individual tasks, which is more useful for your broad audience than importing thousands of occupation-specific statements. Its evidence is still evidence about Claude use, not all AI use or your readers’ browsing behaviour.[15][63]

Bloom’s taxonomy can inform optional educational-purpose metadata, but should not replace this Task facet. “Evaluate” as a learning objective and “Mark pupils’ work” as a teacher’s activity are different classification questions.

### 5.2 Revised Setting structure

Replace the current combined list with:

| Atomic question | Proposed values |
|---|---|
| Use context | Personal and household; Hobbies; Teaching and learning; Research; Work; Public and community services |
| Intended education audience | School teacher; Lecturer; School pupil; Undergraduate student; Postgraduate student; Independent learner |
| Research context | Academic research; Clinical research; Industry research and development; Independent research |
| Organisation type | Sole trader or freelancer; Agency; Public sector; Charity; Community group |
| Organisation size | Optional headcount/range, rather than an unexplained small/large judgement |

Do not force these into mutually exclusive segments. A lecturer can use a build for academic research and teaching. A sole trader can work for a charity.

Pew, Ofcom, Reuters and the Microsoft/LinkedIn Work Trend Index measure different populations and uses. In particular, Microsoft’s cited study covers employed or self-employed knowledge workers, whereas Ofcom separately studies children and adults. Those samples should not be treated as interchangeable evidence for one universal user segmentation.[17][18][19][64]

Add intended beneficiaries separately where important. The builder, person operating the system and person affected by its output may be different people.

***

## 6. What was built and Role of AI

### 6.1 Revised result-type list

Keep result types multi-valued and require one designated primary result.

| Treatment | Values |
|---|---|
| Keep | Web app; Mobile app; Browser extension; Script or tool; Game; Chatbot or assistant; Multi-agent system; Automation workflow; Dataset; Evaluation suite; Document or report; Presentation; Video; Audio |
| Rename | API or service → API or background service; Configured assistant → Assistant configuration; Autonomous agent → AI agent; AI feature in a product → Product feature; MCP server → Tool connection server (MCP); Fine-tuned model → Trained or adapted model; Image set → Image or image collection; Prompt library → Prompt or prompt collection |
| Split | Spreadsheet or data model → Spreadsheet; Data schema or analytical model |
| Add | Website or published page; Computational notebook; Dashboard or visualisation; Library or software package; Agent instruction pack; 3D model or design file; Hardware or physical object; Other result |

“AI agent” is deliberately not a claim about unrestricted autonomy.

An assistant configuration deserves a separate value: Google describes Gems as reusable instructions/customisations, while OpenAI distinguishes single-agent and multi-agent execution systems. Those are not automatically the same artifact category.[3][21]

“Agent instruction pack” also addresses a gap in your reusable output types. Anthropic documents agent skills as folders of instructions, scripts and resources.[65]

CycloneDX is useful for component/dependency representation, particularly models and datasets, but it is not a consumer-facing taxonomy of reports, presentations, workflows and apps. Use a crosswalk rather than replacing your result types with BOM component types.[20][49]

### 6.2 Split Role of AI

Use two records:

| Question | Values |
|---|---|
| Was AI used in making this? | AI used in making this; No AI use reported in making this; Not stated |
| Does the result need AI when used? | AI needed when used; AI optional when used; No AI needed when used; Not stated |

You may display “Made with AI and uses AI” when both facts are affirmative.

Do not infer a negative from absence of a prompt or model tile.

For media provenance, record AI-generated and AI-edited operations at artifact level when supplied. C2PA’s user-experience guidance specifically warns that “Made with AI” does not distinguish full generation from a small edit. It also distinguishes provenance assertions from judgments that the content is true.[22][66]

These fields do not establish compliance with platform labels or Article 50. The AI Act’s disclosure obligations depend on the kind of system, interaction and content, not merely a generic “Both” tag.[8][23]

***

## 7. Techniques, input/output types and build method

### 7.1 Revised Techniques structure

The Prompt Report alone identifies a much richer prompting landscape than your current list. But copying every research term into the default interface would not be justified. Use a layered technical vocabulary with plain labels and specialist synonyms.[24][67]

The revised register groups the following concepts.

| Group | Values and changes |
|---|---|
| Prompt construction | System instructions; Examples in the prompt; Prompting without examples; Reusable prompt fields; Linked prompts |
| Reasoning and improvement | Step-by-step reasoning prompt; Reasoning budget setting; Compare several generated answers; Review and revise; Task planning; Prompt testing and improvement |
| Context | Documents supplied as context; Stored memory; Context shortening |
| Search and retrieval | Search-backed answers (RAG); Search using keywords; Search using vectors; Combined keyword and vector search; Knowledge graph retrieval; Reordering search results; Vector representations (embeddings) |
| Tools and execution | AI tool calling; Tool connections with MCP; Browser interaction; Desktop interaction; Running code |
| Orchestration | Agent loop; Coordinating AI agents; Conditional routing; Parallel processing; Human approval gates; Reusable agent instructions |
| Output constraints and checks | Fixed output format; Testing AI outputs; AI-graded evaluation; Input, output or action checks; Checks against malicious instructions |
| Model and data preparation | Model fine-tuning; Model distillation; Reduced-precision model weights; Synthetic data generation; Training with feedback or rewards |
| Efficiency | Saved responses or computations; Prompt context caching |
| Document processing | Text recognition in images |

Important removals or moves:

- Classification → Task.
- Extraction → Task.
- Single agent → architecture detail.
- Long documents → Documents supplied as context, with size recorded separately.

Anthropic, OpenAI and LangChain distinguish chaining, routing, parallel work, coordinated agents and human intervention. LlamaIndex separately documents ingestion, retrieval, synthesis, evaluation and more advanced retrieval strategies. Those distinctions support the reorganisation above.[2][3][4][25]

Do not collapse these pairs:

- A request to reason step by step versus an API reasoning-budget setting.
- An AI critique versus a human review.
- A model’s claimed reasoning ability versus evidence of a technique used.
- A prompt instruction to return JSON versus an enforced schema.
- Generic safety checks versus a documented prompt-injection defence.

The new labels describe mechanisms, not guarantees that they work.

### 7.2 Modality should become inputs and outputs

Use the same type vocabulary on both sides:

- Text.
- Code.
- Images.
- Video.
- Speech.
- Other audio.
- Documents.
- Tables and structured data.
- 3D or spatial data.
- Sensor and time-series data.
- Actions or control signals.

Strictly, this is a practical representation-type vocabulary rather than a scientifically pure modality taxonomy. Documents and code are useful reader distinctions even though both may contain text.

Generate “Image to image”, “Code to code” and similar labels only when an actual linked operation supports them.

This resolves the missing transformations without maintaining an ever-expanding hand-written cross-product. Hugging Face already distinguishes image-to-image, image-and-text-to-image, image-to-video, audio-to-audio and any-to-any tasks.[26][27][68][69][70]

Two images attached to a build do not establish multimodal processing. Nor do a report and a screenshot in unrelated steps.

### 7.3 Revised Build method list

- Chat conversation.
- Visual app builder.
- AI-assisted coding.
- Visual workflow builder.
- Agent programming framework.
- Direct model API.
- Computational notebook.

Move “Local models” to execution location.

Permit multiple methods. A notebook can call a model API; a visual workflow can contain custom code; an agent framework can use local or hosted inference. Workflow documentation explicitly allows steps that range from simple functions to agents, rather than equating a framework or interface with one kind of behaviour.[28][71]

“Vibe coding” can be a search synonym or optional builder description. I would not make it the canonical label for a durable method because it does not, by itself, specify what the reader must install, understand or change.

***

## 8. Autonomy and human oversight

### 8.1 Do not present your four values as an established autonomy standard

Feng, McDonald and Zhang propose five levels centred on user roles: operator, collaborator, consultant, approver and observer. They explicitly separate autonomy as a design decision from capability and environment.[6][72]

DeepMind’s Levels of AGI considers performance, generality and autonomy in a broader framework. It is not a ready-made catalogue scale for community build cards.[30]

Your four values can be a useful interface simplification, but not a direct implementation of either framework.

The SAE analogy should remain an analogy. Do not imply that your labels have the operational definitions or sector-specific authority of a driving-automation standard.

### 8.2 Replace the ladder with action-control summaries

Recommended display values:

- You direct each step.
- Approval before each action.
- Approval for selected actions.
- No routine approval required.
- Mixed controls.
- Not stated.
- Not applicable.

Underneath, store independently:

```text
trigger
who_plans_next_steps
allowed_action_classes
permission_scope
human_gate_coverage
ability_to_interrupt
run_limits
observed_human_interventions
```

“Full access” describes permissions. “Scheduled” describes initiation. Neither establishes the actual degree of human direction.

A manually started agent can continue for hours without approval. A scheduled workflow can stop before every consequential write. These are counterexamples to your supplied rules, not speculative edge cases requiring a new taxonomy.  Official agent guidance likewise describes agents beginning from a human command and then operating independently.[1][2]

### 8.3 “Least guarded agent wins” is wrong as a global rule

Consider:

```text
Research subagent: no per-tool approvals, read-only
Drafting agent: no per-token approvals
Human gate: must approve final email
Email sender: cannot bypass gate
```

Calling the whole build “Fully autonomous” hides the control that matters to sending.

Now consider:

```text
Human approves the report
Parallel agent transfers money without approval
```

Calling the whole build “AI acts with approval gates” hides the uncontrolled payment path.

The replacement is action-path analysis:

1. Identify model-influenced actions in the selected system.
2. Identify human gates that cover each action.
3. Check all reachable paths to that action.
4. Treat an unrelated, optional or bypassable gate as not covering it.
5. Produce per-action summaries.
6. Use “Mixed controls” if the system has materially different controls.
7. Show a specific notice for consequential ungated actions.

This is my implementation recommendation. It aligns with the emphasis on explicit, context-dependent human roles and controls in NIST and Article 14, rather than claiming that any single gate provides system-wide oversight.[7][8]

### 8.4 Revised Human review values

- Every final output reviewed.
- Sampled output review.
- Human monitoring with intervention.
- Human approval before continuing.
- Review after completion.
- Exceptions reviewed.
- No human review reported.
- Not stated.
- Not applicable.

These may coexist if their scopes differ.

Human-in-the-loop, on-the-loop and out-of-the-loop are useful search terms, but too ambiguous as the only reader-facing labels. Specify what a person reviews, when they can intervene and whether their decision blocks an action.

Article 14 refers to oversight by natural persons and includes understanding limitations, monitoring, overriding outputs and interrupting operation. It does not equate oversight with the presence of an automated reviewer.[8]

Therefore:

- AI reviewer → AI-graded evaluation.
- Automated Check → automated evaluation.
- Human sampling → sampled human review.
- Human action approval → a gate.
- No shared review tile → review not stated.

***

## 9. Tools, data, age, skill and cost

### 9.1 Tools and stack

Retain every supplied product-name occurrence as a legacy registry candidate, but do not assume every name is a verified, current, uniquely identified product. Your list includes names that require publisher, surface or product-family disambiguation.[1]

The revised catalogue deliberately separates, for example:

- Claude application.
- Claude model family.

The same applies to Gemini and DeepSeek.

Use registry entity kinds rather than one rigid grouping:

| Entity kind | Required distinguishing facts |
|---|---|
| Application or harness | Publisher, product, surface, version where known |
| Model family | Publisher and family |
| Exact model | Requested ID, resolved ID if exposed, version/revision |
| Serving endpoint | Provider, endpoint/deployment, region where relevant |
| Library/framework | Package identity and version |
| Runtime/inference engine | Runtime identity and version |
| Hosted service/integration | Service identity and role |
| Language | Language identity |
| Hardware | Device or accelerator identity |

Model family is useful for broad browsing but insufficient for reproduction, capability comparisons or costs. Hugging Face model metadata separately records base-model relationships, libraries, licences, datasets and languages; MCP registry metadata separately records server identity, version and installation/access information.[31][32]

Add relationship qualifiers:

- Used while building.
- Required to reproduce.
- Required when used.
- Optional alternative.
- Created by this build.
- Mentioned only.

This prevents a prompt saying “Do not use Python” from becoming evidence that Python is in the stack.

The developer-survey comparison supports grouping technologies into languages, databases, development environments, model providers and cloud platforms. It does not justify copying survey popularity rankings into OpenBuilds cards.[33][73]

### 9.2 Data handled

Your existing list mixes several dimensions:

- Availability: public.
- Identifiability: anonymous or personal.
- Subject matter: health, financial, education.
- Confidentiality: confidential business.
- Age of data subject: children.[1]

Replace this with a grouped information record.

#### Information categories

- Personal information.
- Personal health information.
- Special-category personal information.
- Children’s information.
- Education records.
- Criminal allegations or convictions.
- Financial information.
- Payment card information.
- Confidential business information.
- Passwords or access secrets.
- Copyright-protected material.
- Synthetic information about people.
- Anonymised data.
- No personal information reported.
- Not stated.

#### Separate properties

- Public, restricted or mixed sources.
- Identifiability and transformations.
- Whether personal information is sent to an external provider.
- Which component/provider receives it.
- Whether the shared build contains real examples or substitutes.
- Retention/training-use terms, when actually known.

GDPR special categories include more than health: racial or ethnic origin, political opinions, religion, trade-union membership, genetic data, identification biometrics, health, sex life and sexual orientation. Criminal-offence information has a separate status rather than being included in that list.[34]

“Student or child data” must split because an adult student is not a child.

“Financial data” must not stand in for PCI account data. PCI distinguishes cardholder information and sensitive authentication data.[74]

“Health data” must not automatically become “HIPAA PHI”. HIPAA’s scope depends on identifiable health information and covered entities/business associates.[75][76]

Finally, pseudonymisation is not a safe synonym for anonymisation. Removing names or replacing them with identifiers does not necessarily remove personal-data status.[35][36]

### 9.3 Age suitability

Remove the current three-value facet.

It conflates at least four questions:

1. Is the shared material suitable for children to view?
2. Who is the output intended for?
3. Who may hold an account with the required provider?
4. Is a particular deployment appropriate for children?

PEGI rates content suitability, not difficulty. Apple separately records content ratings, capabilities, parental controls and intended children’s age bands. COPPA concerns specified operators’ collection of children’s personal information; it is not a universal “13+ content” rating.[37][38][39][77]

Use content notices instead:

- Violence or disturbing content.
- Sexual content or nudity.
- Self-harm or suicide discussion.
- Discriminatory or abusive material.
- Drugs or gambling.
- Strong language.
- No content warnings reported.
- Not assessed.

“No content warnings reported” is deliberately weaker than “All ages”.

Provider eligibility belongs in the dated tool registry and required route. Checked on 16 December 2026, OpenAI’s terms specify at least 13 or the applicable local minimum, with parental permission below 18; Anthropic’s UK consumer terms specify 18. Those are different service terms, not universal classifications of the resulting build.[78][79]

A teacher may use an adult-only account to create a worksheet for young children. That does not make the worksheet adult content or authorise pupils to use the account.

### 9.4 Skill needed

Use two primary fields and one prerequisite record.

| Field | Values |
|---|---|
| Code changes needed | No code changes needed; Change supplied code; Write or change code; Not stated |
| Setup needed | No setup beyond an account; Account or connection setup; Install or configure software; Specialist infrastructure setup; Not stated |
| Domain expertise | Free-text or controlled prerequisites, such as clinical interpretation, statistics or legal knowledge |

Ask about the reader’s required route, not how difficult the builder’s original work was.

Examples:

- Running supplied code is not necessarily writing code.
- A one-line SQL expression may require more knowledge than copying a long script.
- A repository link proves neither that the reader must program nor that the build is difficult.
- A no-code clinical workflow can require substantial professional expertise.

SFIA describes responsibility, complexity, knowledge and professional behaviour; DigComp addresses broader digital competences. Neither supports your code-length threshold.[40][41]

Do not claim equivalence to “beginner/intermediate/advanced” labels on sharing or learning sites without defining the assumed reader and required actions.

### 9.5 Cost

Replace the current facet with payment requirements and structured estimates.

#### Payment requirements

- No paid service required.
- Paid subscription required.
- Usage charges apply.
- One-off purchase required.
- Existing institutional access.
- Not stated.

Multiple values may apply.

#### Cost estimate record

```text
stage: rebuild | operate | individual_use
amount or range
currency
billing_unit
quantity
workload
required_or_optional
existing_entitlement
tax_included
price_source
price_checked_at
exclusions
completeness
```

Keep these separate:

- What the builder paid.
- What a new reader must pay.
- Additional cost for someone with existing subscriptions.
- Fixed operating costs.
- Usage-dependent charges.

Current API pricing distinguishes input, cached input, output and processing arrangements. A single monthly amount without workload assumptions cannot represent that reliably.[42][43]

Do not convert an hourly rate into a monthly estimate unless the builder specifies hours used. Do not treat a named paid plan as mandatory if a free route works.

GBP bands can be an optional localised display. They should not be canonical international classification values. Store original currency and date; show conversion as a presentation calculation with an explicit exchange-rate basis.

***

## 10. Replacement derivation rules

The accompanying counterexample table gives false-positive and false-negative examples for every supplied rule family. The tables below specify the main replacements.

### 10.1 Global rules

Apply these before facet-specific rules:

```text
1. Select the classification scope and subject.
2. Exclude mention-only and illustrative tiles.
3. Distinguish required and optional routes.
4. Distinguish planned, configured and observed facts.
5. Follow typed relationships, not simple tile co-occurrence.
6. Use absence only when completeness is explicitly established.
7. Otherwise emit Not stated, Not applicable or Not shared.
8. Preserve source facts and rule version.
```

Exact title/prompt matches may generate suggestions, not factual classifications.

A prompt mentioning banking may concern a fictional story. A dataset containing patient records may be used in a privacy demonstration. A Python tutorial request is not evidence that code was produced or executed.

### 10.2 What was built

| Current rule | Realistic failure | Replacement |
|---|---|---|
| Live link → Web app | Link opens a PDF, video, repository or static page | Require a designated web-app deliverable; keep URL and deployment separate |
| Media result → Image/Video/Audio | Screenshot illustrates the build rather than being its output | Require `deliverable=true` and typed artifact kind |
| Text-only result → Document | Result is an error message, JSON response or short answer | Require document/report purpose; use MIME only as supporting evidence |
| Metric → Spreadsheet/data model | Metric is evaluation accuracy | Split spreadsheet from data model; require artifact type |
| Trained model result → Fine-tuned model | Existing fine-tuned model is only downloaded | Require created/adapted-here lineage; distinguish adapters |
| Dataset made → Dataset | Intermediate data is not offered as a reusable result | Require dataset designated as deliverable |
| Any team/multiple agents → Multi-agent system | Coding workers produce a poster | Count coordinated agents in the delivered system only |
| Exactly one agent → Autonomous agent | Agent proposes actions and waits | Rename AI agent; classify controls independently |
| Decision tile → AI feature | Decision records the builder choosing a design | Require product-component relationship and explicit function |
| MCP tool plus owned repository → MCP server | Build is an MCP client with an unrelated repository | Require implemented MCP server role/interface |
| Scheduled agents plus tools → Workflow | Tiles are unrelated | Require linked executable workflow; trigger is separate |
| Only prompts/results → Prompt library | Ordinary conversation produces a report | Require reusable prompts designated as deliverables |
| Code and no deployment → Script/tool | Code is supporting material; deployed script is excluded | Require script/tool artifact; deployment does not disqualify |
| No rule for several types | Mobile app, extension, slides or evaluation bundle omitted | Add explicit artifact kinds and supporting platform/package/interface facts |

The MCP correction is especially important: official documentation supports remote-only servers and explicitly separates metadata, packages and remote access. A source repository is not a necessary condition for being an MCP server.[32][80][81]

### 10.3 Techniques

| Technique | Required evidence |
|---|---|
| Linked prompts | At least two AI operations connected by output-to-input dependency |
| System instructions | Explicit system/developer or equivalent persistent instruction role |
| Examples in prompt | Examples in the assembled request, not merely an adaptation label |
| Prompting without examples | Explicitly known example count of zero; not absence in a partial export |
| Reusable prompt fields | Typed variable declarations or confirmed substitution bindings |
| Search-backed answers | Retrieved material feeds a generative operation for that task |
| Embeddings | Embedding operation or used precomputed vector artifact |
| Reordering search results | Initial candidate set feeds an explicit second-stage scoring/reordering operation |
| Documents as context | Document content is consumed by the model |
| Stored memory | Defined state storage/retrieval boundary and persistence span |
| AI tool calling | Model invocation or configured model access to a tool, labelled accordingly |
| MCP | Typed connection with client/server role and scope |
| Coordinating agents | Distinct agents plus delegation, handoff or coordination relationships |
| Human approval gates | Human approver, blocking gate and specified covered actions |
| Fixed output format | Separate requested format, enforced schema and observed validation |
| Fine-tuning | Parameter/adaptor training here, not use of an already fine-tuned model |
| Testing AI outputs | AI target, criteria, evaluator and planned/performed status |
| Safety/action checks | Explicit input/output/action policy and target |
| Browser interaction | AI-directed browser operations, not a URL |
| Desktop interaction | AI-directed desktop-interface operations |
| Running code | Execution event, runtime, submitted command/code and result |
| AI-graded evaluation | Evaluator explicitly identified as AI |
| Reasoning-budget setting | Explicit supported configuration |
| Step-by-step reasoning prompt | Explicit prompting instruction, not a claim about hidden internal reasoning |
| Caching/distillation/quantisation | Typed operation or configuration identifying the particular mechanism |

These predicates reflect distinctions in prompting and system-design documentation. They do not establish that the technique improved quality or safety.[2][3][4][24][25]

### 10.4 Modality

Replace all existing modality heuristics with one relationship rule:

```text
For each scoped AI operation:
    collect actual/configured input representations
    collect linked output representations
    retain evidence state
    generate supported input-to-output descriptions
```

Fixes include:

- Text-to-code is not inferred just because code exists.
- Text-to-image is not inferred just because an image exists.
- Speech-to-text requires transcription, not merely audio input.
- Document-to-data requires the document and structured output to belong to the same transformation.
- Data-to-report requires a traceable relationship.
- Combined media requires joint processing, not two unrelated file types.

Hugging Face distinguishes transcription, audio understanding, audio generation and combined-media tasks, supporting the need for more than attachment inspection.[27][70][82][83]

### 10.5 Build method and Tools

For Build method:

```text
explicit interaction/assembly mode
+ operation facts
+ builder confirmation where necessary
```

For Direct model API:

```text
explicit invocation of a model API
```

Not:

```text
no harness
OR any custom-code tool
```

A custom-code weather connector is not a model API.

For Tools:

```text
resolved registry entity
+ relationship: mentioned / used / required / optional / created
+ scope
+ version where supplied
```

Registry capability can suggest classification. It cannot prove the capability was used.

### 10.6 Autonomy and oversight

Use the action-path method in Section 8.

Additional rules:

- An agent’s initiation mode never establishes approval coverage.
- An AI reviewer never establishes human approval.
- A gate in one branch never covers another branch without an explicit relationship.
- A command-level approval does not prove that every action inside the command was separately approved.
- A scheduled run with no shared gate is not automatically ungated.
- A static artifact has no runtime autonomy to classify.
- Every-output review requires explicit human-review coverage of final outputs.
- “No human review reported” requires an affirmative declaration, not missing Checks.

### 10.7 Skill and cost

Do not derive either from generic tile presence.

Generate suggestions from required reproduction steps:

```text
required_step.action = edit_code
required_step.action = install_software
required_step.action = connect_account
required_step.action = provision_server
```

The builder confirms the summary and assumed reader baseline.

For cost, calculate only from structured, compatible components with explicit quantities and workload assumptions. Keep partially known totals marked partial.

### 10.8 Agent definitions, runs and subagents

Count distinct agent definitions in a selected architecture, not runs or top-level tile count.

| Situation | Classification |
|---|---|
| Ten runs of the same agent | One agent definition, ten runs |
| Coding harness spawns workers to make a website | Authoring technique may be coordinating agents; delivered website is not thereby multi-agent |
| One top-level agent coordinates specialist children in the delivered product | Delivered multi-agent system |
| Team tile is a plan that never ran | Configured/planned architecture, not observed execution |
| Scheduled helper produces a static report | Authoring/runtime workflow facts; report remains a report |
| Agent definition is the reusable output | AI agent or assistant configuration, depending on actual structure |

Official guides explicitly include manager/worker and subagent architectures, so top-level-only counting would miss genuine coordination.[3][84][85]

***

## 11. Evidence, disputes and gap questions

### 11.1 All derived values should be correctable

Restricting disputes to four facets is not defensible when a false RAG, modality, autonomy or tool label can be just as misleading as a false result-type label.

Use three layers:

1. Source fact.
2. Derived assertion.
3. Builder correction or dispute.

A builder’s declaration can establish purpose and intended reproduction requirements that tiles cannot reveal. It should not erase a contradictory recorded event.

Suggested display:

> Builder says all final outputs were reviewed. The shared record does not include those reviews.

For a genuine contradiction:

> Builder says emails require approval. The recorded configuration includes an email path without a human gate.

Do not compress either case into a verification tick.

C2PA’s guidance is relevant by analogy: distinguish assertion sources and empower readers to inspect provenance rather than implying that a label establishes truth.[22][66]

### 11.2 Replace the current gap questions

| Current question | Problem | Better question |
|---|---|---|
| Deployed but no code/tool/repository | Valid no-code builds trigger it | “How can a reader access or reproduce this deployed result?” |
| Scheduled agent but nothing shows it worked | Punishes openly shared plans | “Is this a plan, a configured workflow, or an example that has run?” |
| Paid plan named but no cost | Used plan may be optional | “Does a reader need this plan, or was it simply the plan you used?” |
| Python mentioned but no Code tile | May request explanation, not code | Ask only when an explicit code-generation/execution operation references a missing artifact |

Keep these dismissible. Record dismissal reason so the same irrelevant suggestion does not return on every edit.

Do not make “shared work” conditional on evidence completeness. Make the incompleteness understandable.

***

## 12. What platform evidence says about discovery

### 12.1 Separate interface evidence from behaviour evidence

A platform offering a filter proves that the platform exposes that metadata. It does not prove that people use it frequently, that it improves decisions, or that it belongs on OpenBuilds cards.

I did not establish a public, comparable cross-platform dataset of filter clicks, successful reuse or abandonment for prompts, workflows, agents and notebooks.

That is a material evidence gap.

### 12.2 Observed platform patterns

Product documentation and interface facts in this table were checked on 16 December 2026. Historical documentation is identified where applicable.

| Platform | Supported observation | Implication |
|---|---|---|
| GPT Store | Current help describes task-specific categories including writing, coding, productivity and education. Launch documentation also used categories mixing function and use area. [86][87] | Useful plain-language entry points, not a clean ontology to copy |
| Gems | Google documents reusable instructions and premade topical helpers. [21][88] | Assistant configuration is a meaningful result type; do not assume an equivalent public marketplace taxonomy |
| Hugging Face | Model cards expose task, language, licence, library, dataset and base-model metadata; dataset discovery supports language, task and licence filtering. [31][89] | Compatibility and reuse metadata matter alongside subject |
| Kaggle | Notebook documentation separates topic/technique tags, language and script/notebook type; model discovery exposes task, framework and other model properties. [90][91][92] | Keep artifact type, task and technology distinct |
| n8n | Gallery offers functional categories and “Start with your stack”; integration combinations are searchable/filterable. [93][94] | Tools plus practical task are strong candidate entry points |
| Zapier | Templates expose use cases and separate product types such as agents, chatbots, forms and tables. [95] | Product form and business purpose should not share one category list |
| Make | Templates explicitly identify apps used and describe triggers/actions. [96][97] | Integration compatibility and workflow behaviour are actionable metadata |
| PromptBase | Its October 2026 changelog documents category links and quick model filters; other entries distinguish prompt/media kinds and model versions. [98] | Model compatibility and output type are relevant, but no public usage share was established |
| GitHub | Repository search supports topic and licence qualifiers; topics can describe purpose, subject and other qualities. [99][100] | Preserve flexible search, but do not mistake loose topics for a controlled facet model |
| MCP Registry | Metadata describes identity, version, installation/access and server capabilities. [32][80] | Installation and compatibility information may matter more than broad Field |

The evidence supports testing task, tools, result type, language and reuse terms as discoverability dimensions. It does not establish a universal ranking of their importance for your audience.

### 12.3 What current use studies add

Current studies strengthen the case for broad, non-developer coverage:

- Pew’s 2026 US survey distinguishes information seeking, work, entertainment, media creation, health information and personal support.[17]
- Ofcom’s November 2026 work includes children’s homework, interests, roleplay and companionship, and adults’ personal, health and relationship uses.[18]
- Reuters’ 2026 study separates general information seeking from news use, rather than treating all “research” as one activity.[64]
- Anthropic’s December release includes administrative activities such as maintaining databases and checking documents, not just writing code.[15]

These studies inform coverage. They do not tell you which filters OpenBuilds readers click.

### 12.4 What to measure on OpenBuilds

Recommended research:

- First query and first filter.
- Filter combinations.
- Zero-result rates.
- Query reformulation.
- Opening a build.
- Copying a prompt or configuration.
- Starting a rebuild.
- Abandoning after discovering a prerequisite.
- Corrections to suggested classifications.
- Custom terms that repeatedly express the same unmet need.

Test novice and specialist readers separately, and include realistic tasks such as:

- “Find a workflow I can use with the accounts I already have.”
- “Find a teaching example that does not require pupils to hold AI accounts.”
- “Find a local transcription setup that does not send recordings to a provider.”
- “Find an agent that drafts emails but cannot send them without approval.”

Evaluate completion, effort and satisfaction rather than filter clicks alone. Those are established dimensions in search-interface evaluation.[101]

***

## 13. Redesign the two card lines

### 13.1 The present line-one rule is internally inconsistent

Your rule asks for two Tools values, What was built, Role of AI and Skill, but caps the line at four items. That is five candidate items without a clear priority policy. “First two” also makes insertion order carry an importance it may not deserve.[1]

### 13.2 Proposed card

Keep the title and short summary responsible for explaining the actual outcome.

Then use:

```text
Line 1: Primary result type · Primary required tool · Second required tool · Code changes needed
Line 2: Primary subject · Primary task · Use context, where informative
```

Example:

```text
Automation workflow · n8n · Google Sheets · No code changes needed
School administration · Extract data · Work
```

Rules:

- Tools are builder-pinned from the required reproduction route.
- Do not let an incidental language or model family displace the actual harness.
- Omit empty slots.
- Show the most specific useful subject, not automatically the deepest one.
- Avoid repeating the title.
- On narrow screens, truncate predictably rather than changing semantic priority.

### 13.3 Conditional notices

Use a small, specific notice when it changes feasibility or consequences:

- Paid service required.
- Personal information sent to an external provider.
- Can send messages without approval.
- Sensitive use: hiring decisions.
- Content notice.
- Prototype.
- AI needed when used.

Do not display all of them on every card. Put remaining detail in a preview or build header.

This ordering is a product hypothesis grounded in the compatibility-oriented metadata exposed by workflow, notebook and model platforms. It is not established by comparative card-conversion research.[31][90][93][96]

***

## 14. Risk, regulation and honest wording

### 14.1 “Regulated area” is not defined well

The current rule over-flags broad topics and misses consequential uses.

False positives include:

- A public-health history report.
- A law-school revision guide.
- A financial chart using public market data.
- A veterinary illustration.

Potential misses include:

- Recruitment screening under HR.
- Educational admissions or learning assessment.
- Public-benefit eligibility.
- Biometric identification.
- Critical infrastructure.
- Certain law-enforcement and migration uses.[1][8]

The AI Act does not define high risk as “anything in Medicine, Law or Finance”. It uses intended purposes, specific Annex III uses, regulated-product conditions and qualifications/exceptions.[8]

### 14.2 Use sensitive-use contexts, not inferred legal status

Proposed values:

- Health or care decisions.
- Legal rights or legal advice.
- Finance, credit or insurance decisions.
- Education admissions or assessment.
- Employment or recruitment decisions.
- Public benefits or essential services.
- Biometrics or emotion inference.
- Critical infrastructure or physical safety.
- Law enforcement, migration or justice.
- Children or vulnerable people.
- External actions or transactions.
- Other sensitive use.

Keep data notices separate. Handling health information and making a clinical decision are different facts.

### 14.3 Current EU timing needs explicit versioning

Checked against the consolidated legal text and Commission material on 16 December 2026:

- The Act generally applies from 2 August 2026, subject to exceptions.
- The reviewed consolidated text sets 2 December 2027 for the relevant Annex III high-risk provisions.
- It sets 2 August 2028 for the relevant Annex I regulated-product provisions.[8][102]

Do not reuse an old implementation timeline without checking its legal version.

The reviewed Commission classification guidance page still describes draft guidance and consultation stages. Do not silently present draft examples as final binding classifications.[103]

### 14.4 Sector regulation also turns on purpose and activity

- MHRA guidance emphasises an adequately specified intended purpose, users, population and use environment for medical-device software.[104]
- The UK Government’s October 2026 response describes further proposed medical-software qualification/classification changes, with consultation intended for 2027. Announced reform should not be labelled current law.[105]
- FCA material is technology-neutral and activity/outcome-focused; its November 2026 agentic-AI guidance specifically discusses transactions, money movement, borrowing and investment decisions.[106][107]
- SRA guidance retains responsibility and accountability with the regulated firm when using AI.[108]
- ICO requirements depend on the information and processing context, not merely a Field tag.[34][109]

### 14.5 Recommended wording

Replace:

> Regulated area

With specific wording such as:

> Sensitive use: education assessment

Expanded text:

> The builder describes a use that may affect people’s opportunities, rights, health or finances. Requirements depend on the purpose, location and deployment. OpenBuilds has not assessed regulatory status.

For information handling:

> Personal information is sent to an external provider in the shared configuration.

For legal declarations:

> Builder-reported regulatory assessment

Accompany it with:

- Jurisdiction.
- Exact system/version.
- Intended purpose.
- Assessor and date.
- Linked assessment.
- Status and limitations.

Do not derive “Low risk”, “Compliant”, “Approved”, “Safe” or “Medical device” from the taxonomy.

Also, the statement that OpenBuilds never runs shared work does not by itself establish the site’s legal obligations. Avoid using classification wording as a substitute for assessing the site’s own role.

***

## 15. Missing information worth adding

| Candidate | Recommendation |
|---|---|
| Content language | Add now. Keep separate from programming language and interface language. Hugging Face uses language metadata in discovery. [31][89] |
| Country/jurisdiction | Add conditionally, particularly for legal, financial, education and health uses. Do not infer it from spelling or currency |
| Maturity | Add builder-reported stage, not a quality score |
| Deployment | Add separately from maturity and result type |
| Rebuild time | Add optional estimate with prerequisites and route |
| Reuse terms | Add now, per artifact. Public availability is not a software licence. [110] |
| Accessibility | Add specific provisions and linked assessments, not a generic accessible badge |
| Environmental cost | Optional measurement record only; no green score derived from local/cloud or model size |
| EU AI Act status | Optional linked assessment, not an automatically assigned legal facet |
| Open/closed model | Split downloadable weights, licence permissions and hosting location |
| Local/cloud | Add execution-location facts per route |
| Hardware requirements | Add where needed for reproduction |
| Permissions | Add action classes such as read files, write files, send messages, transact and control devices |
| Shared completeness | Add what is omitted or substituted, without treating partial sharing as invalid |
| Evaluation evidence | Add criteria, dataset, evaluator, date and result, without collapsing them into maturity |
| Maintenance and compatibility | Add last-tested date and known compatible versions |
| External data transfer | Add prominently where personal/confidential information is involved |

### Suggested additional value lists

For maturity:

- Idea or plan.
- Worked example.
- Prototype.
- Trial use.
- Regular use reported.
- Archived or no longer maintained.
- Not stated.

For deployment:

- Not deployed.
- Publicly accessible.
- Private or restricted deployment.
- Previously deployed.
- Not applicable.
- Not stated.

For execution location:

- On your device.
- Your own server or private environment.
- External hosted services.
- Mixed local and hosted.
- Not applicable.
- Not stated.

For model access:

- Weights downloadable.
- Hosted access only.
- Mixed model access.
- Not applicable.
- Not stated.

For reuse status:

- Reuse terms stated.
- Different terms for different parts.
- Permission required.
- No reuse terms stated.

These are editorial proposals. In particular, “Regular use reported” is not evidence of quality, and “Weights downloadable” is not a claim that every use is permitted by the licence.

***

## 16. Wording, synonyms and taxonomy evolution

### 16.1 Plain-language rules

Use a plain label with the specialist term available for search:

| Label | Search terms |
|---|---|
| Search-backed answers (RAG) | retrieval-augmented generation; retrieval |
| Reordering search results | reranking; reranker |
| Reusable prompt fields | prompt variables; placeholders |
| Examples in the prompt | few-shot; in-context examples |
| Fixed output format | structured output; JSON schema |
| AI-graded evaluation | LLM as judge; model-graded evaluation |
| Checks against malicious instructions | prompt-injection defence |
| Reduced-precision model weights | quantisation; low-bit weights |
| Agent instruction pack | agent skill; SKILL.md |
| No code changes needed | no coding; copy and run |
| On your device | local; on-device |
| Weights downloadable | open-weight; downloadable model |

Do not use “open source” as an unconditional synonym for downloadable weights. Record licence permissions separately.

Technical subject pickers can retain recognised specialist names. Explain them in scope notes and do not expose unexplained niche labels as default navigation for non-programmers.

### 16.2 Stop deriving permanent IDs from paths

A path is a display relationship, not a durable identity.

If Hybrid search changes parent, its identity should not change. If a concept has two parents, it should not acquire two identities.

Use:

```text
concept_id
preferred_label
alternative_labels
definition
scope_note
broader_relations[]
related_relations[]
external_mappings[]
status
introduced_version
deprecated_version
replacement_relations[]
change_note
```

SKOS supports preferred/alternative labels, hierarchical and related relationships, notations, change notes and several strengths of external mapping. In particular, exact equivalence is stronger than relatedness or approximate mapping.[59][60]

### 16.3 Small-site governance

Recommended process:

1. Keep custom entries searchable as builder wording, clearly distinguished from controlled filters.
2. Review recurring custom entries and failed searches periodically.
3. Merge genuine synonyms into existing concepts.
4. Add a new concept only when it has a distinct definition and improves retrieval.
5. Record a scope note and examples/non-examples.
6. Keep deprecated IDs resolvable.
7. Never reuse an ID for a different meaning.
8. For splits, ask builders or recompute from adequate evidence.
9. Publish a concise change log.
10. Version inference rules separately from vocabularies and product registries.

The process is my recommendation. It uses the kinds of explicit terminology, mappings and change documentation supported by SKOS and ESCO’s concept/term approach.[59][111]

Do not impose a one-to-five-synonym limit. Some concepts need none; multilingual or commonly abbreviated concepts may need more. Synonyms should represent language variation, not unrelated browse expansion.

### 16.4 What dates quickly

Keep these in dated registries, not the durable subject taxonomy:

- Product names and rebrands.
- Model aliases and exact versions.
- Plan requirements and prices.
- Provider age/access terms.
- Supported regions.
- Export/import capabilities.
- Context limits and feature availability.
- MCP transport/install details.
- “Vibe coding” and similar changing descriptions.
- Regulatory implementation dates.

The source material itself illustrates change: MCP documentation distinguishes current and legacy transport arrangements; model and pricing documentation exposes version-specific properties; and the reviewed AI Act text has an amended application timetable.[8][43][80]

***

## 17. Migration and implementation priorities

### Priority 1: stop the most misleading labels

Before any catalogue expansion:

- Stop “live URL → Web app”.
- Stop “Decision → AI feature”.
- Stop “one Agent → Autonomous agent”.
- Stop “any Check/AI reviewer → human review”.
- Stop “no Agent → manual”.
- Stop “missing code evidence → No coding”.
- Stop “no visible gate → Fully autonomous”.
- Stop aggregating authoring agents into delivered architecture.
- Replace the regulatory badge.

These are direct logical failures of the supplied predicates, demonstrated in the counterexample table.[1]

### Priority 2: add the minimum facts

Add:

- Designated deliverables.
- Subject/scope references.
- Used/required/optional/created relationships.
- Planned/configured/observed states.
- Linked inputs and outputs.
- Human versus AI approver/evaluator.
- Gate coverage.
- Reproduction routes and prerequisites.
- Structured costs.
- Missing/not-shared/not-applicable states.

Without these, several requested derivations cannot be made reliable using only your current tile facts.

### Priority 3: migrate concepts, then assignments

Do not treat a vocabulary migration as validation of old build labels.

For example:

```text
Old concept:
Autonomous agent

New concept candidate:
AI agent

Old build assignment:
May have come only from exactly-one-agent heuristic
```

The concept can be renamed while the assignment still needs review.

Likewise:

- Student or child data must not automatically select both children’s information and education records.
- Spreadsheet or data model must not automatically select both new result types.
- Old age labels must remain historical until their meaning is clarified.
- Old monthly cost bands need structured cost facts before recalculation.

### Priority 4: validate with people and a build corpus

Use a deliberately varied corpus:

- Teacher-created worksheet.
- Clinical research notebook.
- Small-business automation.
- Static AI-made website.
- Runtime AI feature.
- Local transcription system.
- Prompt collection.
- MCP client and MCP server.
- Single agent with human approval.
- Multi-agent authoring process producing a non-agent result.
- Delivered multi-agent system.
- Partially shared or unrun plan.

Have builders and readers classify the same examples. Measure disagreement by facet and inspect the reasons.

That will tell you which distinctions your audience understands and which metadata genuinely helps them rebuild. Search-interface research supports evaluating realistic task completion rather than assuming that a larger taxonomy is a better one.[9][101]

***

## 18. Evidence limitations

The strongest conclusions in this report concern structural distinctions and logically invalid derivations. The weaker conclusions concern the precise public vocabulary and card priorities.

Specifically:

- No production code, existing build corpus, filter logs or complete ID/synonym export was supplied.
- The rule tests are constructed counterexamples, not empirical failure-rate measurements.
- Platform documentation establishes available metadata and navigation, not which facets users value most.
- Claude-use studies are not representative of all AI products; knowledge-worker surveys are not representative of all your users.[19][63]
- A complete external-code crosswalk to ACM, FORD, HECoS, CIP, industry classifications, ESCO and O*NET would be a separate mapping exercise.
- I did not establish a current, independently verified identity/capability record for every product name in your Tools list.
- The proposed selection caps, reveal counts, new labels and display order require OpenBuilds testing.
- Additional requested comparators, including exhaustive PEGI/ESRB equivalence, Product Hunt category mapping, and full StackShare/JetBrains comparisons, are not represented here as completed equivalence audits.
- Legal classifications remain purpose-, jurisdiction-, version- and deployment-dependent.

The supplied register therefore preserves uncertain legacy concepts rather than pretending that every retained label is proven optimal.

## Conclusion

Keep the broad ambition of your classification system. Replace its present assumption that tile presence can reliably establish purpose, deliverables, autonomy, human review, skill or cost.

The durable model is:

> Classify a specified thing, at a specified scope, from a declared or recorded fact, with its source and uncertainty visible.

That lets a reader distinguish “AI helped make this report”, “this application needs AI”, and “this agent can send messages without asking”. It also lets OpenBuilds remain what you intend: a place to share and understand work, without turning a classification label into a claim of verification.

Sources
[1] pasted_text_1797429717.txt (signed download link removed)
[2] Building effective agents https://www.anthropic.com/research/building-effective-agents
[3] A Practical Guide to Building AI Agents | OpenAI https://openai.com/business/guides-and-resources/a-practical-guide-to-building-ai-agents
[4] Workflows and agents - Docs by LangChain https://docs.langchain.com/oss/python/langgraph/workflows-agents
[5] OECD Framework for the Classification of AI systems (EN) https://www.oecd.org/content/dam/oecd/en/publications/reports/2022/02/oecd-framework-for-the-classification-of-ai-systems_336a8b57/cb6d9eca-en.pdf
[6] Levels of Autonomy for AI Agents | Knight First Amendment ... https://knightcolumbia.org/content/levels-of-autonomy-for-ai-agents-1
[7] Artificial Intelligence Risk Management Framework (AI RMF 1.0) https://nvlpubs.nist.gov/nistpubs/AI/NIST.AI.100-1.pdf
[8] 02024R1689-20260727 - EN - EUR-Lex - European Union https://eur-lex.europa.eu/eli/reg/2024/1689/2026-07-27/eng
[9] Integrating Navigation with Search (Ch 8) | Search User Interfaces | Marti Hearst | Cambridge University Press 2009 https://searchuserinterfaces.com/book/sui_ch8_navigation_and_search.html
[10] ACM Computing Classification System https://dl.acm.org/ccs
[11] Frascati Manual 2015 https://www.oecd.org/content/dam/oecd/en/publications/reports/2015/10/frascati-manual-2015_g1g57dcb/9789264239012-en.pdf
[12] NORTH AMERICAN INDUSTRY CLASSIFICATION SYSTEM - United States, 2022 https://www.census.gov/naics/reference_files_tools/2022_NAICS_Manual.pdf
[13] The ESCO Classification https://esco.ec.europa.eu/en/classification
[14] Work Activities Competencies https://www.onetcenter.org/dl_files/frameworks/Work_Activities_Competencies.xlsx
[15] Anthropic Economic Index data release: December 2026 https://www.anthropic.com/research/economic-index-data-release-december-2026
[16] Tasks - Hugging Face https://huggingface.co/tasks
[17] Americans and AI 2026: Chatbots, Smart Devices and Views on Impact https://www.pewresearch.org/internet/2026/06/17/americans-and-ai-2026-chatbots-smart-devices-and-views-on-impact/
[18] Eight in 10 UK children now using AI chatbots vs. two thirds of adults https://www.ofcom.org.uk/online-safety/protecting-children/eight-in-10-uk-children-now-using-ai-chatbots-vs.-two-thirds-of-adults
[19] AI at Work Is Here. Now Comes the Hard Part https://www.microsoft.com/en-us/worklab/work-trend-index/ai-at-work-is-here-now-comes-the-hard-part
[20] Machine Learning Bill of Materials (AI/ML-BOM) | CycloneDX https://cyclonedx.org/capabilities/mlbom/
[21] How to use Gems - Gemini Apps Help https://support.google.com/gemini/answer/15236405?hl=en
[22] C2PA User Experience Guidance for Implementers https://spec.c2pa.org/specifications/specifications/2.2/ux/UX_Recommendations.html
[23] Guidelines on transparency obligations for providers and deployers of AI systems https://digital-strategy.ec.europa.eu/en/library/guidelines-transparency-obligations-providers-and-deployers-ai-systems
[24] The Prompt Report: A Systematic Survey of Prompt Engineering Techniques https://arxiv.org/abs/2406.06608
[25] Building RAG from Scratch (Lower-Level) https://docs.llamaindex.ai/en/v0.12.15/optimizing/building_rag_from_scratch/
[26] What is Image-Text-to-Image? - Hugging Face https://huggingface.co/tasks/image-text-to-image
[27] What is Any-to-Any? https://huggingface.co/tasks/any-to-any
[28] Introduction to workflows https://docs.llamaindex.ai/en/v0.12.15/understanding/workflows/
[29] Measuring AI agent autonomy in practice https://www.anthropic.com/research/measuring-agent-autonomy
[30] Levels of AGI for Operationalizing Progress on the Path to AGI https://deepmind.google/research/publications/66938/
[31] Model Cards · Hugging Face https://huggingface.co/docs/hub/model-cards
[32] The MCP Registry - Model Context Protocol https://modelcontextprotocol.io/registry/about
[33] Technology 2026 | Stack Overflow Developer Survey https://survey.stackoverflow.co/2026/technology
[34] Special category data https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/lawful-basis/a-guide-to-lawful-basis/special-category-data
[35] Pseudonymisation https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/data-sharing/anonymisation/pseudonymisation
[36] Introduction to anonymisation | ICO https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/data-sharing/anonymisation/introduction-to-anonymisation/
[37] PEGI age ratings | Pegi Public Site https://pegi.info/page/pegi-age-ratings
[38] Age ratings values and definitions - App information - Reference - App Store Connect - Help https://developer.apple.com/help/app-store-connect/reference/age-ratings
[39] Children's Online Privacy Protection Rule ("COPPA") | Federal Trade Commission https://www.ftc.gov/legal-library/browse/rules/childrens-online-privacy-protection-rule-coppa
[40] How SFIA works - Levels of responsibility and skills https://sfia-online.org/en/about-sfia/how-sfia-works
[41] PDF SFIA and Digcomp https://sfia-online.org/en/news/sfia-week-2025/sfia-week-2025-slides-pdfs/sfia-and-digcomp-v1.pdf
[42] Business Pricing https://openai.com/api/pricing/
[43] Pricing | OpenAI API https://developers.openai.com/api/docs/pricing
[44] Ranganathan and the faceted classification theory1 https://www.scielo.br/j/tinf/a/wryGwvScyzgqcbLh76ZkxSd/?lang=en
[45] Facet analysis (IEKO) https://www.isko.org/cyclo/facet_analysis
[46] Design of Search User Interfaces (Ch 1) | Search User Interfaces | Marti Hearst | Cambridge University Press 2009 https://searchuserinterfaces.com/book/sui_ch1_design.html
[47] Information Visualization for Search Interfaces (Ch 10) | Search User Interfaces | Marti Hearst https://searchuserinterfaces.com/book/sui_ch10_visualization.html
[48] 4: Query Specification https://www.searchuserinterfaces.com/book/sui_ch4_query_specification.html
[49] Authoritative Guide to ML-BOM - cyclonedx.org https://cyclonedx.org/guides/OWASP_CycloneDX-Authoritative-Guide-to-AI-ML-BOM-en.pdf
[50] arXiv Machine Learning Classification Guide – News from arXiv https://blog.arxiv.org/2019/12/05/arxiv-machine-learning-classification-guide/
[51] The Higher Education Classification of Subjects (HECoS) https://www.hesa.ac.uk/innovation/hecos
[52] Introduction to the Classification of Instructional Programs: 2020 Edition (CIP-2020) https://nces.ed.gov/ipeds/cipcode/Files/2020_CIP_Introduction.pdf
[53] ISIC https://unstats.un.org/unsd/classifications/econ/isic
[54] ISIC Revision 5 Introduction - UN Statistics Division https://unstats.un.org/unsd/classifications/Econ/Download/ISIC_Rev5_Publication-white_over_version.pdf
[55] Crosswalk between O*NET and ESCO | European Skills, Competences, Qualifications and Occupations (ESCO) https://esco.ec.europa.eu/en/about-esco/escopedia/escopedia/crosswalk-between-onet-and-esco
[56] Artificial Intelligence https://aiindex.stanford.edu/wp-content/uploads/2023/04/HAI_AI-Index-Report-2023_CHAPTER_2.pdf
[57] CHAPTER 2: https://aiindex.stanford.edu/wp-content/uploads/2024/04/HAI_AI-Index-Report-2024_Chapter2-1.pdf
[58] 1 https://aiindex.stanford.edu/wp-content/uploads/2021/03/2021-AI-Index-Report-_Chapter-7.pdf
[59] SKOS Simple Knowledge Organization System Reference https://www.w3.org/TR/skos-reference/
[60] SKOS Simple Knowledge Organization System Primer https://www.w3.org/TR/skos-primer/
[61] 3. Workers’ experience with AI chatbots in their jobs https://www.pewresearch.org/social-trends/2025/02/25/workers-experience-with-ai-chatbots-in-their-jobs/
[62] Introducing the Anthropic Economic Index https://www.anthropic.com/research/the-anthropic-economic-index
[63] The Anthropic Economic Index https://www.anthropic.com/economic-index
[64] Generative AI and News Report 2026: From standalone tools to information infrastructure | Reuters Institute for the Study of Journalism https://reutersinstitute.politics.ox.ac.uk/generative-ai-and-news-report-2026-standalone-tools-information-infrastructure
[65] Equipping agents for the real world with Agent Skills https://www.anthropic.com/research/equipping-agents-for-the-real-world-with-agent-skills
[66] C2PA and Content Credentials Explainer :: C2PA Specifications https://spec.c2pa.org/specifications/specifications/2.4/explainer/Explainer.html
[67] The Prompt Report: A Systematic Survey of Prompting Techniques https://trigaten.github.io/Prompt_Survey_Site/
[68] What is Image-to-Image? - Hugging Face https://huggingface.co/tasks/image-to-image
[69] What is Image-to-Video? https://huggingface.co/tasks/image-to-video
[70] What is Audio-to-Audio? - Hugging Face https://huggingface.co/tasks/audio-to-audio
[71] Custom workflow - Docs by LangChain https://docs.langchain.com/oss/python/langchain/multi-agent/custom-workflow
[72] Levels of Autonomy for AI Agents https://arxiv.org/abs/2506.12469
[73] Stack Overflow Dev Survey https://questions.survey.stackoverflow.co/
[74] PCI Security Standards Council – Protect Payment Data with Industry-driven Security Standards, Training, and Programs https://www.pcisecuritystandards.org/glossary/
[75] Guidance Regarding Methods for De-identification of Protected Health Information in Accordance with the Health Insurance Portability and Accountability Act (HIPAA) Privacy Rule https://www.hhs.gov/hipaa/for-professionals/special-topics/de-identification/index.html
[76] Covered Entities and Business Associates https://www.hhs.gov/hipaa/for-professionals/covered-entities/index.html
[77] Categories and Discoverability - App Store - Apple Developer https://developer.apple.com/app-store/categories/
[78] Terms of Use https://openai.com/en-GB/policies/terms-of-use/
[79] Consumer Terms of Service https://www.anthropic.com/legal/consumer-terms/GB
[80] Publishing Remote Servers - Model Context Protocol https://modelcontextprotocol.io/registry/remote-servers
[81] Quickstart: Publish an MCP Server to the MCP Registry https://modelcontextprotocol.io/registry/quickstart
[82] What is Automatic Speech Recognition? https://huggingface.co/tasks/automatic-speech-recognition
[83] What is Audio-Text-to-Text? https://huggingface.co/tasks/audio-text-to-text
[84] How we built our multi-agent research system https://www.anthropic.com/research/multi-agent-research-system
[85] Multi-agent - Docs by LangChain https://docs.langchain.com/oss/python/langchain/multi-agent
[86] ChatGPT capabilities overview | OpenAI Help Center https://help.openai.com/en/articles/9260256
[87] Introducing the GPT Store https://openai.com/index/introducing-the-gpt-store/
[88] Get a quick start with premade Gems - Android - Gemini Apps Help https://support.google.com/gemini/answer/15235907?hl=en&co=GENIE.Platform=Android
[89] Datasets Overview · Hugging Face https://huggingface.co/docs/hub/datasets-overview
[90] Kaggle https://www.kaggle.com/docs/notebooks.md
[91] Getting Started on Kaggle | Kaggle https://www.kaggle.com/docs/models
[92] Find Pre-trained Models | Kaggle https://www.kaggle.com/models
[93] Discover 14289 Automation Workflows from the n8n's Community https://n8n.io/workflows/
[94] Discover 9694 AI Automation Workflows from the n8n's Community https://n8n.io/workflows/categories/ai/?integrations=Google+Drive,AI+Agent
[95] Workflow Automation Templates - Zapier https://zapier.com/templates
[96] Search and filter rows in different Google Sheets, send to ChatGPT and update the rows https://www.make.com/en/templates/14049-search-and-filter-rows-in-different-google-sheets-send-to-chatgpt-and-update-the-rows
[97] Add new Airtable record as Shopify product draft https://www.make.com/en/templates/3592-add-new-airtable-record-as-shopify-product-draft
[98] Changelog | PromptBase https://promptbase.com/changelog
[99] Searching for repositories - GitHub Docs https://docs.github.com/en/search-github/searching-on-github/searching-for-repositories
[100] Classifying your repository with topics - GitHub Docs https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/classifying-your-repository-with-topics
[101] Evaluation of Search User Interfaces (Ch 2) | Search User Interfaces | Marti Hearst | Cambridge University Press 2009 https://searchuserinterfaces.com/book/sui_ch2_evaluation.html
[102] AI Act | Shaping Europe’s digital future https://digital-strategy.ec.europa.eu/en/policies/regulatory-framework-ai
[103] Guidelines for providers and deployers of AI high-risk systems https://digital-strategy.ec.europa.eu/en/policies/guidelines-ai-high-risk-systems
[104] Crafting an intended purpose in the context of software as a medical device (SaMD) https://www.gov.uk/government/publications/crafting-an-intended-purpose-in-the-context-of-software-as-a-medical-device-samd/crafting-an-intended-purpose-in-the-context-of-software-as-a-medical-device-samd
[105] Government Response to the National Commission's Recommendations on the Regulation of AI in Healthcare. https://www.gov.uk/government/publications/government-response-to-the-national-commissions-recommendations-on-the-regulation-of-ai-in-healthcare/government-response-to-the-national-commissions-recommendations-on-the-regulation-of-ai-in-healthcare
[106] AI and the FCA: our approach https://www.fca.org.uk/firms/innovation/ai-approach
[107] Our approach to agentic AI https://www.fca.org.uk/firms/innovation/ai-approach/agentic-ai
[108] Risk Outlook report: The use of artificial intelligence in the legal market https://epistaging.sra.org.uk/sra/research-publications/artificial-intelligence-legal-market/
[109] Using children’s information: a guide https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/childrens-information/using-children-s-information-a-guide
[110] Licensing a repository - GitHub Docs https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository
[111] European Skills, Competences, Qualifications and Occupations* *ESCO handbook https://esco.ec.europa.eu/system/files/2021-07/Handbook.pdf
[112] How Faceted Search Improves Customer Experience [+Best Practices Guide] https://www.coveo.com/blog/faceted-search/
[113] OECD Framework for the Classification of AI systems https://www.oecd.org/en/publications/oecd-framework-for-the-classification-of-ai-systems_cb6d9eca-en.html
[114] 1. OECD work to operationalise trustworthy AI https://lisboncouncil.net/wp-content/uploads/2022/03/220322_OECDSlides_AIClassification.pdf
[115] intentional-arrangement-skos/docs/skos-reference.md at main · jesstalisman-ia/intentional-arrangement-skos https://github.com/jesstalisman-ia/intentional-arrangement-skos/blob/main/docs/skos-reference.md
[116] SKOS Simple Knowledge Organization System Reference https://www.w3.org/2006/07/SWD/SKOS/reference/20080118
[117] What is AI system classification? Explained | Levellers.ai https://www.levellers.ai/what-is/ai-system-classification
[118] OECD Framework for the Classification of AI Systems: a tool for effective AI policies https://rasgateway.com.au/resource-hub/oecd-framework-for-the-classification-of-ai-systems-a-tool-for-effective-ai-policies/
[119] SKOS Simple Knowledge Organization System Namespace Document https://www.w3.org/2004/02/skos/core
[120] Defining AI Models and AI Systems:A Framework to Resolve the Boundary ... https://arxiv.org/html/2603.10023v2
[121] Simple Knowledge Organization System https://en.wikipedia.org/wiki/Simple_Knowledge_Organization_System
[122] What Is SKOS? Simple Knowledge Organization System Explained https://tesseractsemantics.com/downloads/what-is-skos.pdf
[123] (PDF) Paradigm Extension of Faceted Search Techniques: A Review https://www.researchgate.net/publication/325815375_Paradigm_Extension_of_Faceted_Search_Techniques_A_Review
[124] Ch. 5: Presentation of Search Results - Search User Interfaces https://searchuserinterfaces.com/book/sui_ch5_retrieval_results.html
[125] Models of the Information Seeking Process (Ch 3) | Search User Interfaces | Marti Hearst | Cambridge University Press 2009 https://searchuserinterfaces.com/book/sui_ch3_models_of_information_seeking.html
[126] Emerging Trends in Search Interfaces (Ch 12) | Marti Hearst https://searchuserinterfaces.com/book/sui_ch12_emerging.html
[127] Search User Interfaces https://searchuserinterfaces.com/book/
[128] www.searchuserinterfaces.com › book › sui_ch7_searchCh. 7: Supporting the Search Process - Search User Interfaces https://www.searchuserinterfaces.com/book/sui_ch7_search_process_tools.html
[129] Preface (Ch 0) | Marti Hearst | Cambridge University Press 2009 https://searchuserinterfaces.com/book/sui_ch0_preface.html
[130] Author Bio https://searchuserinterfaces.com/bio.html
[131] Query Reformulation (Ch 6) | Search User Interfaces | Marti Hearst | Cambridge University Press 2009 https://www.searchuserinterfaces.com/book/sui_ch6_reformulation.html
[132] Search User Interfaces https://searchuserinterfaces.com/
[133] Search User Interfaces: Bibliographic References https://searchuserinterfaces.com/book/sui_references.html
[134] Economic Index: New building blocks for AI use https://www.anthropic.com/research/economic-index-primitives
[135] Anthropic Economic Index report: Undercurrents https://www.anthropic.com/research/economic-index-december-2026-report
[136] Scenarios for our Economic Future \ Anthropic https://www.anthropic.com/institute/econ-scenarios
[137] Anthropic Economic Index report: Uneven geographic and enterprise AI adoption https://www.anthropic.com/research/anthropic-economic-index-september-2025-report
[138] Labor market impacts of AI: A new measure https://www.anthropic.com/research/labor-market-impacts
[139] Anthropic Economic Index report: Economic primitives https://www.anthropic.com/research/anthropic-economic-index-january-2026-report
[140] Anthropic Economic Index: Tracking AI’s role in the US and global economy https://www.anthropic.com/research/economic-index-geography
[141] Anthropic Economic Index: Insights from Claude 3.7 Sonnet https://www.anthropic.com/research/anthropic-economic-index-insights-from-claude-sonnet-3-7
[142] What work can robots do? https://www.anthropic.com/research/what-work-can-robots-do
[143] Agentic coding and persistent returns to expertise https://www.anthropic.com/research/claude-code-expertise
[144] Introducing the Anthropic Economic Index https://www.anthropic.com/news/the-anthropic-economic-index?hsa_acc=4274135664&hsa_ad=670851261305&hsa_cam=18419792792&hsa_grp=143270969922&hsa_kw=astronomer+astro&hsa_mt=e&hsa_net=adwords&hsa_src=g&hsa_tgt=kwd-1777215822168&hsa_ver=3&wtime=3526s
[145] Article 3: Definitions | EU Artificial Intelligence Act https://artificialintelligenceact.eu/article/3/
[146] Article 6: Classification Rules for High-Risk AI Systems https://artificialintelligenceact.eu/article/6/
[147] Annex III: High-Risk AI Systems Referred to in Article 6(2) https://artificialintelligenceact.eu/annex/3/
[148] Recital 50 - EU Artificial Intelligence Act https://artificialintelligenceact.eu/recital/50/
[149] Chapter III: High-Risk AI Systems | EU Artificial Intelligence ... https://artificialintelligenceact.eu/chapter/3/
[150] Article 50: Transparency Obligations for Providers and ... https://artificialintelligenceact.eu/article/50/
[151] 2021/0106 (COD) https://artificialintelligenceact.eu/wp-content/uploads/2024/01/AI-Act-FullText.pdf
[152] Recital 176 | EU Artificial Intelligence Act https://artificialintelligenceact.eu/recital/176/
[153] AIA-CZ-Draft-General-Approach-11-Nov-22.pdf https://artificialintelligenceact.eu/wp-content/uploads/2022/11/AIA-CZ-Draft-General-Approach-11-Nov-22.pdf
[154] Article 14: Human Oversight | EU Artificial Intelligence Act https://artificialintelligenceact.eu/article/14/
[155] EUROPEAN COMMISSION Brussels, 21.4.2021 ... - EUR-Lex https://artificialintelligenceact.eu/wp-content/uploads/2021/08/The-AI-Act.pdf
[156] Annex VII: Conformity Based on an Assessment of the ... https://artificialintelligenceact.eu/annex/7/
[157] AI Therapy under the EU AI Act | EU Artificial Intelligence Act https://artificialintelligenceact.eu/ai-therapy-under-the-eu-ai-act/
[158] Annex I: List of Union Harmonisation Legislation https://artificialintelligenceact.eu/annex/1/
[159] European Parliament https://artificialintelligenceact.eu/wp-content/uploads/2024/04/TA-9-2024-0138_EN.pdf
[160] How do the lawful bases apply to children’s personal information? https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/childrens-information/children-and-the-uk-gdpr/how-do-the-lawful-bases-apply-to-children-s-personal-information
[161] Annex C: Lawful basis for processing https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/childrens-information/childrens-code-guidance-and-resources/age-appropriate-design-a-code-of-practice-for-online-services/annex-c-lawful-basis-for-processing
[162] A 10 step guide to sharing information to safeguard children https://ico.org.uk/10steps
[163] Children and the UK GDPR https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/childrens-information/children-and-the-uk-gdpr
[164] Using children’s information: a guide https://cy.ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/childrens-information/using-children-s-information-a-guide/
[165] Detailed Findings https://ico.org.uk/action-weve-taken/outcome-reports/children-s-data-in-financial-services/detailed-findings/
[166] Data Protection and PECR Training Supporting notes and further reading Module 4: Processing special category data https://ico.org.uk/media2/cv5mfnjh/module-4-processing-special-category-data.pdf
[167] Information Commissioner’s Office - Edtech examined - Key findings from our audits https://ico.org.uk/media2/13yfm55z/edtech-examined-key-findings-from-our-audits.pdf
[168] Plan direct marketing https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/direct-marketing-guidance/plan-direct-marketing
[169] Response of the Information Commissioner’s Office to the consultation on the Online Advertising Programme https://ico.org.uk/media2/migrated/4020721/ico-response-to-the-dcms-consultation-on-the-online-advertising-programme.pdf
[170] Case study: North Ayrshire Council schools - use of facial recognition technology https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/cctv-and-video-surveillance/guidance-on-video-surveillance-including-cctv/case-study/
[171] Case studies https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/data-sharing/sharing-information-to-safeguard-children-and-young-people-education-sector/case-studies/
[172] Cover note – First Meeting with Secretary of State https://ico.org.uk/media2/b3dh5qk4/ic-403418-w1s8-disclosure.pdf
[173] What is Text-to-Speech? - Hugging Face https://huggingface.co/tasks/text-to-speech
[174] What is Image-to-Text? - Hugging Face https://huggingface.co/tasks/image-to-text
[175] What is Video-to-Video? - Hugging Face https://huggingface.co/tasks/video-to-video
[176] What is Image-Text-to-Text? https://huggingface.co/tasks/image-text-to-text
[177] What is Audio Classification? - Hugging Face https://api-inference.huggingface.co/tasks/audio-classification
[178] What is Text-to-Video? https://huggingface.co/tasks/text-to-video
[179] What is Text Generation? - Hugging Face https://huggingface.co/tasks/text-generation
[180] Engineering \ Anthropic https://www.anthropic.com/engineering
[181] Building Effective AI Agents: Architecture Patterns and Implementation Frameworks https://resources.anthropic.com/hubfs/FINAL-Claude-Building-Effective-AI-Agents-Architecture-Patterns-and-Implementation-Frameworks.pdf
[182] Building Effective AI Agents https://resources.anthropic.com/building-effective-ai-agents
[183] The 2026 State of AI https://resources.anthropic.com/hubfs/The%202026%20State%20of%20AI%20Agents%20Report.pdf
[184] Effective context engineering for AI agents https://www.anthropic.com/research/effective-context-engineering-for-ai-agents
[185] Introducing advanced tool use on the Claude Developer ... https://www.anthropic.com/engineering/advanced-tool-use?e45d281a_page=3&939688b5_page=1
[186] Building Effective AI Agents: Architecture Patterns and Implementation Frameworks https://resources.anthropic.com/hubfs/Building%20Effective%20AI%20Agents-%20Architecture%20Patterns%20and%20Implementation%20Frameworks.pdf
[187] Building Effective AI Agents https://resources.anthropic.com/ty-building-effective-ai-agents
[188] Effective harnesses for long-running agents https://www.anthropic.com/research/effective-harnesses-for-long-running-agents
[189] Anthropic Academy: Claude API Development Guide https://www.anthropic.com/learn/build-with-claude?e45d281a_page=4
[190] Scaling Managed Agents: Decoupling the brain from the hands https://www.anthropic.com/research/managed-agents
[191] The Prompt Report: A Systematic Survey of Prompt Engineering Techniques - ADS https://ui.adsabs.harvard.edu/abs/2024arXiv240606608S/abstract
[192] The Prompt Report: A Systematic Survey of Prompt Engineering Techniques https://askrally.com/paper/the-prompt-report-a-systematic-survey-of-prompt-engineering-techniques
[193] The Prompt Report Part 1: A Systematic Survey of Prompting Techniques https://www.oxen.ai/blog/the-prompt-report-part-1-a-systematic-survey-of-prompting-techniques
[194] The Prompt Report: A Systematic Survey of... (arXiv:2406.06608) | Agentic AI Library https://agenticlibrary.net/library/the-prompt-report-a-systematic-survey-of-prompting-techniques-arxiv-2406-06608
[195] A comprehensive taxonomy of prompt engineering techniques for large ... https://link.springer.com/article/10.1007/s11704-025-50058-z
[196] A Systematic Survey of Prompting Techniques | Shyamal Hitesh Anadkat https://www.linkedin.com/posts/zostale_the-prompt-report-a-systematic-survey-of-activity-7206919796037218304-3mfx
[197] The Prompt Report: A Systematic Survey of Prompting Techniques : r/LocalLLaMA https://www.reddit.com/r/LocalLLaMA/comments/1ea8l75/the_prompt_report_a_systematic_survey_of/
[198] The Prompt Report: Insights from The Most Comprehensive Study of Prompting Ever Done https://learnprompting.org/blog/the_prompt_report
[199] Levels of Autonomy for AI Agents | Knight Institute https://knightcolumbia.org/research/levels-of-autonomy-for-ai-agents
[200] Levels of autonomy for AI agents: how often it asks, and who ... https://ortelian.com/notes/levels-of-autonomy-for-ai-agents/
[201] Levels of autonomy for AI agents | AIM Consulting https://www.aim-consulting.co.uk/blog/levels-of-autonomy-for-ai-agents
[202] Levels of Autonomy for AI Agents.md - GitHub https://github.com/kandaiiskandar/research-plan/blob/main/notes/Levels%20of%20Autonomy%20for%20AI%20Agents.md
[203] dblp: Levels of Autonomy for AI Agents. https://dblp.org/rec/journals/corr/abs-2506-12469.html
[204] Levels of Autonomy for AI Agents - Scholar Inbox https://www.scholar-inbox.com/paper/Feng2025ARXIV_Levels_of_Autonomy_for.pdf
[205] Levels of Autonomy for AI Agents - Paper Summary https://papers.lunadong.com/paper/6708
[206] Levels of Autonomy for AI Agents | Cool Papers https://papers.cool/arxiv/2506.12469v2
[207] CycloneDX Bill of Materials Standard https://cyclonedx.org/schema/bom-1.6.xsd
[208] CycloneDX Software Bill of Materials Standard https://cyclonedx.org/schema/bom-1.5.schema.json
[209] CycloneDX v1.7 XML Reference https://cyclonedx.org/docs/1.7/xml/
[210] cyclonedx.org https://cyclonedx.org/schema/bom-1.7.proto
[211] CycloneDX Software Bill of Materials Standard https://cyclonedx.org/schema/bom-1.5.xsd
[212] Authoritative Guide to SBOM - CycloneDX https://cyclonedx.org/guides/OWASP_CycloneDX-Authoritative-Guide-to-SBOM-en.pdf
[213] Inventory Management Use Case: AI Models and Model Cards | CycloneDX https://cyclonedx.org/use-cases/ai-models-and-model-cards/
[214] CycloneDX v1.7 JSON Reference https://www.cyclonedx.org/docs/1.7/json/
[215] Software and artificial intelligence (AI) as a medical device https://www.gov.uk/government/publications/software-and-artificial-intelligence-ai-as-a-medical-device/software-and-artificial-intelligence-ai-as-a-medical-device
[216] Crafting an intended purpose in the context of Software as a Medical Device (SaMD) https://www.gov.uk/government/publications/crafting-an-intended-purpose-in-the-context-of-software-as-a-medical-device-samd
[217] Impact of AI on the regulation of medical products https://www.gov.uk/government/publications/impact-of-ai-on-the-regulation-of-medical-products/impact-of-ai-on-the-regulation-of-medical-products
[218] Medical devices: software and artificial intelligence (AI) https://www.gov.uk/government/publications/software-and-artificial-intelligence-ai-as-a-medical-device
[219] Medical devices: software applications https://www.gov.uk/government/publications/medical-devices-software-applications-apps
[220] Software and AI as a Medical Device Change Programme roadmap https://www.gov.uk/government/publications/software-and-ai-as-a-medical-device-change-programme/software-and-ai-as-a-medical-device-change-programme-roadmap
[221] MHRA Innovation Office: guidance and support https://www.gov.uk/government/publications/mhra-innovation-office-guidance-and-support/mhra-innovation-office-guidance-and-support
[222] The regulation of artificial intelligence as a medical device: government response to the Regulatory Horizons Council https://www.gov.uk/government/publications/the-regulation-of-artificial-intelligence-as-a-medical-device-government-response-to-the-rhc/the-regulation-of-artificial-intelligence-as-a-medical-device-government-response-to-the-regulatory-horizons-council
[223] The enforcement framework of the AI Act https://digital-strategy.ec.europa.eu/en/policies/enforcement-ai-act
[224] AI Omnibus enters into force | Shaping Europe’s digital future https://digital-strategy.ec.europa.eu/en/news/ai-omnibus-enters-force
[225] Navigating the AI Act | Shaping Europe's digital future https://digital-strategy.ec.europa.eu/en/faqs/navigating-ai-act
[226] Commission seeks feedback on draft template for the fundamental rights impact assessment under the AI Act https://digital-strategy.ec.europa.eu/en/news/commission-seeks-feedback-draft-template-fundamental-rights-impact-assessment-under-ai-act
[227] Digital Package https://digital-strategy.ec.europa.eu/en/faqs/digital-package
[228] Standardisation of the AI Act | Shaping Europe’s digital future https://digital-strategy.ec.europa.eu/en/policies/ai-act-standardisation
[229] Report on the review of prohibitions and high-risk AI https://digital-strategy.ec.europa.eu/en/library/report-review-prohibitions-and-high-risk-ai
[230] Discover 2071 Other Automation Workflows from the n8n's Community https://n8n.io/workflows/categories/other/?integrations=Google+Drive,AI+Agent
[231] Discover 148 Automation Workflows from the n8n's Community https://n8n.io/workflows/categories/product/?integrations=Slack
[232] The 2012 ACM Computing Classification System https://www.acm.org/publications/class-2012
[233] ACM 2012 Classification Codes - The Comprehensive R Archive ... https://cran.r-project.org/web/classifications/ACM-2012.html
[234] The 2012 ACM Computing Classification System - Introduction http://acm.org/publications/class-2012-intro
[235] ACM CCS Concepts: Guide for Authors and LaTeX — CASRAI https://casrai.org/guides/ccs-concepts
[236] OECD Category Schema – InCites Benchmarking & Analytics https://incites.zendesk.com/hc/en-gb/articles/22516984338321-OECD-Category-Schema
[237] Human-centered computing Human computer interaction (HCI) https://academic.oup.com/DocumentLibrary/IWC/acmccs2.pdf
[238] ACM Computing Classification System https://msi.dublincore.org/standards/acm-ccs/
[239] HOW TO CLASSIFY WORKS USING ACM’S COMPUTING CLASSIFICATION SYSTEM - The 2012 CCS involves a six-level tree. https://www.acm.org/binaries/content/assets/publications/article-templates/ccs-howto-v6-12jan2015.docx
[240] Introducing GPTs https://openai.com/index/introducing-gpts/
[241] ChatGPT for research - OpenAI https://openai.com/academy/research/
[242] All models | OpenAI API https://developers.openai.com/api/docs/models/all
[243] ChatGPT release notes | OpenAI Help Center https://help.openai.com/en/articles/6825453
[244] The GPT store is live today! - Plugins / Actions builders ... https://community.openai.com/t/the-gpt-store-is-live-today/581170
[245] ChatGPT release notes | OpenAI Help Center https://help.openai.com/en/articles/6825453-chatgpt-release-notes
[246] GPT Store - OpenAI Help Center https://help.openai.com/en/collections/7835277-gpt-store
[247] ChatGPT Business release notes | OpenAI Help Center https://help.openai.com/en/articles/11391654-chatgpt-business-release-notes
[248] ChatGPT — Notes de version | OpenAI Help Center https://help.openai.com/fr-ca/articles/6825453-chatgpt-notes-de-version
[249] ChatGPT — Versjonsnotater | OpenAI Help Center https://help.openai.com/nb-no/articles/6825453-chatgpt-release-notes
[250] ChatGPT — julkaisutiedot | OpenAI Help Center https://help.openai.com/fi-fi/articles/6825453-chatgpt-julkaisutiedot
[251] ChatGPT — Release Notes | OpenAI Help Center https://help.openai.com/am-et/articles/6825453-supported-countries-for-chatgpt
[252] OpenAI Platform https://platform.openai.com/gpt-store
[253] Searching the Hub · Hugging Face https://huggingface.co/docs/huggingface_hub/v0.12.0/en/searching-the-hub
[254] Searching the Hub https://huggingface.co/docs/huggingface_hub/v0.12.0/searching-the-hub
[255] Hugging Face Hub documentation https://huggingface.co/docs/hub/index
[256] Search the Hub · Hugging Face https://huggingface.co/docs/huggingface_hub/guides/search
[257] Search the Hub - Hugging Face https://huggingface.co/docs/huggingface_hub/v0.17.1/en/guides/search
[258] Uploading models · Hugging Face https://huggingface.co/docs/hub/models-uploading
[259] Search the Hub https://huggingface.co/docs/huggingface_hub/v0.14.0.rc0/en/guides/search
[260] Search https://huggingface.co/docs/huggingface_hub/v0.16.2/guides/search
[261] Search the Hub · Hugging Face https://huggingface.co/docs/huggingface_hub/v0.14.0.rc1/en/guides/search
[262] Hugging Face Hub documentation https://huggingface.co/docs/hub/llms-full.txt
[263] Model Cards · Hugging Face https://huggingface.co/docs/hub/main/model-cards
[264] Search the Hub - Hugging Face https://huggingface.co/docs/huggingface_hub/main/en/guides/search
[265] Hugging Face Hub documentation https://huggingface.co/docs/hub/main/index
[266] static.modelcontextprotocol.io https://static.modelcontextprotocol.io/schemas/2025-07-09/server.schema.json
[267] registry.modelcontextprotocol.io https://registry.modelcontextprotocol.io/v0.1/servers?search=filesystem
[268] Official MCP Registry https://registry.modelcontextprotocol.io/
[269] Transports | MCP C# SDK https://csharp.sdk.modelcontextprotocol.io/v1/concepts/transports/transports.html
[270] Class McpServerSkillPackageDiscoveryOptions | MCP C# SDK https://csharp.sdk.modelcontextprotocol.io/v2/api/ModelContextProtocol.Extensions.Skills.McpServerSkillPackageDiscoveryOptions.html
[271] registry.modelcontextprotocol.io https://registry.modelcontextprotocol.io/openapi.yaml
[272] SEP-2127: MCP Server Cards - HTTP Server Discovery https://modelcontextprotocol.io/seps/2127-mcp-server-cards.md
[273] Levels of responsibility https://sfia-online.org/en/sfia-8/responsibilities
[274] The SFIA Foundation is the global not-for-profit organisation which owns the Skills Framework for the https://sfia-online.org/en/tools-and-resources/images-for-resources-guidance/procurement-a3-chart.pdf/@@download/file/Procurement%20A3%20chart.pdf
[275] Levels of responsibility: Level 2 - Assist https://sfia-online.org/en/sfia-9/responsibilities/level-2
[276] CyBOK SFIA mapping https://sfia-online.org/en/tools-and-resources/standard-industry-skills-profiles/ukcsc-and-cybok/cybok-sfia-mapping
[277] Levels of responsibility: Level 3 - Apply https://sfia-online.org/en/sfia-9/responsibilities/level-3
[278] Understanding professional behaviours at work https://sfia-online.org/en/tools-and-resources/sfia-for/sfia-for-students/understanding-professional-behaviours-at-work
[279] Levels of responsibility: Level 3 - Apply https://sfia-online.org/en/sfia-8/responsibilities/level-3
[280] Alternative layout of behavioural factors - sfia-online.org https://sfia-online.org/en/sfia-9/responsibilities/sfia-9-alternative-presentation-of-behavioural-factors.pdf
[281] Harms, Misuse and Abuse Assessment (Latest & Public) https://spec.c2pa.org/specifications/specifications/2.0/security/_attachments/Due_Diligence_Actions.pdf
[282] C2PA Content Credentials Explained: Addressing Common Questions and Updates https://c2pa.org/wp-content/uploads/sites/33/2025/10/content_credentials_wp_0925.pdf
[283] C2PA Harms Modelling :: C2PA Specifications https://spec.c2pa.org/specifications/specifications/2.4/security/Harms_Modelling.html
[284] C2PA Explainer https://spec.c2pa.org/specifications/specifications/1.3/explainer/_attachments/Explainer.pdf
[285] Content Credentials :: C2PA Specifications https://spec.c2pa.org/specifications/specifications/2.5/specs/ContentCredentials.html
[286] Use of Content Credentials to identity synthetic and non-synthetic content https://c2pa.org/wp-content/uploads/sites/33/2026/07/Use-of-Content-Credentials-to-Identify-Synthetic-and-Non-Synthetic-Content.pdf
[287] Guidance for Artificial Intelligence and Machine Learning https://spec.c2pa.org/specifications/specifications/2.4/ai-ml/ai_ml.html
[288] C2PA FAQ https://c2pa.org/faqs/
[289] What do the labels mean? | Pegi Public Site https://pegi.info/what-do-the-labels-mean
[290] How we rate games https://pegi.info/uk/node/47
[291] How we rate games https://pegi.info/index.php/uk/node/47
[292] The PEGI Code of Conduct | Pegi Public Site https://pegi.info/pegi-code-of-conduct
[293] The PEGI App https://pegi.info/app
[294] | Pegi Public Site https://pegi.info/
[295] Le Code de conduite PEGI https://pegi.info/fr/page/le-code-de-conduite-pegi
[296] The PEGI Code of Conduct https://pegi.info/uk/node/48
[297] PEGI Launches Localised App To Inform Consumers About ... https://pegi.info/news/app
[298] How People Around the World View AI https://www.pewresearch.org/wp-content/uploads/sites/20/2025/10/pg_2025.10.15_ai_report.pdf
[299] Artificial Intelligence https://www.pewresearch.org/topic/internet-technology/emerging-technology/artificial-intelligence/page/3/
[300] How Americans View AI and Its Impact on People and Society https://www.pewresearch.org/science/2025/09/17/how-americans-view-ai-and-its-impact-on-people-and-society/
[301] Half of workers say their employer neither encourages nor discourages the use of AI chatbots at work https://www.pewresearch.org/social-trends/2025/02/25/workers-experience-with-ai-chatbots-in-their-jobs/st_2024-2-24_ai-workers_3-06/
[302] Young workers and those with more education are more likely to use AI chatbots at work https://www.pewresearch.org/social-trends/2025/02/25/workers-experience-with-ai-chatbots-in-their-jobs/st_2024-2-24_ai-workers_3-01/
[303] Workers see AI chatbots as more helpful in speeding up their work than in improving its quality https://www.pewresearch.org/social-trends/2025/02/25/workers-exposure-to-ai/st_2024-2-24_ai-workers_1-01/
[304] Future of Work - Research and data from Pew Research Center https://www.pewresearch.org/topic/economy-work/business-workplace/future-of-work/
[305] AI users are younger and more educated compared with other workers https://www.pewresearch.org/social-trends/2025/02/25/workers-exposure-to-ai/st_2024-2-24_ai-workers_1-03/
[306] Complying with COPPA: Frequently Asked Questions | Federal Trade Commission https://www.ftc.gov/business-guidance/resources/complying-coppa-frequently-asked-questions
[307] Children's Online Privacy Protection Rule ("COPPA") | Federal Trade Commission https://search.ftc.gov/legal-library/browse/rules/childrens-online-privacy-protection-rule-coppa
[308] Kids' Privacy (COPPA) - Federal Trade Commission https://www.ftc.gov/news-events/topics/protecting-consumer-privacy-security/kids-privacy-coppa
[309] Complying with COPPA: Frequently Asked Questions | Federal Trade Commission https://search.ftc.gov/business-guidance/resources/complying-coppa-frequently-asked-questions
[310] Protecting Your Child’s Privacy Online | Consumer Advice https://consumer.ftc.gov/articles/protecting-your-childs-privacy-online
[311] Children's Online Privacy Protection Rule: Not Just for Kids' Sites | Federal Trade Commission https://search.ftc.gov/business-guidance/resources/childrens-online-privacy-protection-rule-not-just-kids-sites
[312] Children’s Online Privacy Protection Rule: A Six-Step Compliance Plan for Your Business https://www.ftc.gov/business-guidance/resources/childrens-online-privacy-protection-rule-six-step-compliance-plan-your-business
[313] Kids' Privacy (COPPA) | Federal Trade Commission https://search.ftc.gov/news-events/topics/protecting-consumer-privacy-security/kids-privacy-coppa
[314] Children's Online Privacy Protection Rule: Not Just for Kids' Sites | Federal Trade Commission https://www.ftc.gov/business-guidance/resources/childrens-online-privacy-protection-rule-not-just-kids-sites
[315] Send placement performance stats from Google Ads in an ... https://www.make.com/en/templates/9165-send-placement-performance-stats-from-google-ads-in-an-email
[316] Create Chrome notifications for new Microsoft To Do tasks https://www.make.com/en/templates/3603-create-chrome-notifications-for-new-microsoft-to-do-tasks
[317] Filter rows in Google Sheets and upsert records in Airtable https://www.make.com/en/templates/13617-filter-rows-in-google-sheets-and-upsert-records-in-airtable
[318] Analyze new GCS objects with Google Natural Language and save the results in Firestore https://www.make.com/en/templates/4664-analyze-new-gcs-objects-with-google-natural-language-and-save-the-results-in-firestore
[319] Filter rows in Google Sheets and send a message to Slack with updates https://www.make.com/en/templates/13533-filter-rows-in-google-sheets-and-send-a-message-to-slack-with-updates
[320] Create Google Calendar events from Clockify time entries | Workflow Template https://www.make.com/en/templates/12394-create-google-calendar-events-from-clockify-time-entries
[321] Automate Google Analytics data sharing to Google Sheets and Slack https://www.make.com/en/templates/11894-send-total-users-and-sessions-of-your-website-from-google-analytics-to-google-sheets-and-share-on-slack
[322] Save new Dropbox media to Restdb.io | Workflow Template https://www.make.com/en/templates/8532-save-new-dropbox-media-to-restdb-io
[323] Apps – Zapier https://help.zapier.com/hc/en-us/categories/8495901804429-Apps
[324] Integrations, App and Software Automation | Automate With Zapier https://zapier.com/apps
[325] The software categories guide: What work apps do https://zapier.com/blog/business-software-categories-explained/
[326] Top Filters Apps & Software | Zapier https://zapier.com/apps/categories/filters
[327] Zapier — docs.zapier.com https://docs.zapier.com/llms.txt
[328] Top Zapier products Apps & Software | Zapier https://zapier.com/apps/categories/zapier-products
[329] Top App Families Apps & Software | Zapier https://zapier.com/apps/categories/app-families
[330] Top Devices Apps & Software | Zapier https://zapier.com/apps/categories/devices?filter=deals
[331] Prompt Store Builder | PromptBase Blog https://promptbase.com/blog/store-builder
[332] Prompt Marketplace | PromptBase https://promptbase.com/marketplace
[333] AI Prompts | PromptBase: The #1 Marketplace for AI Prompts https://promptbase.com/
[334] Getting Started on Kaggle | Kaggle https://www.kaggle.com/docs
[335] Sell your Prompts | PromptBase https://promptbase.com/sell
[336] Evaluating what works at AI’s frontier https://www.kaggle.com/
[337] Frascati Manual 2015 https://www.oecd.org/en/publications/2015/10/frascati-manual-2015_g1g57dcb.html
[338] Frascati Manual: Science Classification | PDF https://www.scribd.com/document/398319489/Frascati-INDEX
[339] Fields of science and technology classifications https://edutechwiki.unige.ch/en/Fields_of_science_and_technology_classifications
[340] Frascati Manual - Wikipedia https://en.wikipedia.org/wiki/Frascati_Manual
[341] FRASCATI MANUAL FIELDS OF DISCIPLINE https://www.zu.ac.ae/main/files/contents/research/cfp/frascati%20manual%20fields%20of%20discipline.pdf
[342] Frascati Manual https://www.liaa.gov.lv/lv/media/751/download?attachment
[343] Revised Field of Science and Technology Classification in the ... https://www.britishcouncil.cl/sites/default/files/oecd_disciplines_british_council.pdf
[344] Frascati Manual 2015 https://www.oecd-ilibrary.org/docserver/9789264239012-11-en.pdf?accname=guest&checksum=0779BF174FF9971C848ED6685358B2A0&expires=1709737466&id=id
[345] Crosswalk between O*NET and ESCO https://esco.ec.europa.eu/is/node/519
[346] Crosswalk between O*NET and ESCO | European Skills, Competences, Qualifications and Occupations (ESCO) https://esco.ec.europa.eu/uk/node/519?title=2027
[347] 30_3_migration_reference.xlsx https://www.onetcenter.org/dl_files/30_3_migration_reference.xlsx
[348] Skills pillar | European Skills, Competences, Qualifications and Occupations (ESCO) https://esco.ec.europa.eu/en/about-esco/escopedia/escopedia/skills-pillar
[349] Skills & competences https://esco.ec.europa.eu/en/classification/skill-main
[350] Skills pillar https://esco.ec.europa.eu/et/node/111
[351] UNSD — Classifications on economic statistics https://unstats.un.org/unsd/classifications/econ
[352] ISIC - NAICS - United Nations Statistics Division https://unstats.un.org/unsd/classifications/Econ/tables/ISIC/ISIC31_NAICS2002US/Readme.htm
[353] North American Industry Classification System: United States, 2017 https://www2.census.gov/library/reference/naics/publications/2017-NAICS-Manual.pdf
[354] ISIC Rev. 4 - UNSD — Classification Detail https://unstats.un.org/unsd/classifications/Family/Detail/27
[355] ISIC 4 to NAICS 2022 technical https://www.census.gov/naics/concordances/ISIC_Rev_4_to_2022_NAICS.xlsx
[356] NAICS Update Process Fact Sheet https://www.census.gov/naics/reference_files_tools/NAICS_Update_Process_Fact_Sheet.pdf
[357] [PDF] ATTACHMENT 1--NAICS STRUCTURE - Census.gov https://www2.census.gov/library/reference/naics/federal-register/naics-agreements/naics_23.pdf
[358] Guidance on De-identification of Protected Health Information https://www.hhs.gov/sites/default/files/ocr/privacy/hipaa/understanding/coveredentities/De-identification/hhs_deid_guidance.pdf
[359] Workshop on the HIPAA Privacy Rule's De-Identification Standard https://www.hhs.gov/hipaa/for-professionals/privacy/special-topics/de-identification/2010-de-identification-workshop/index.html
[360] HIPAA Guidance Materials https://www.hhs.gov/hipaa/for-professionals/privacy/guidance/index.html
[361] Recommendations on De-identification of Protected Health ... https://www.ncvhs.hhs.gov/wp-content/uploads/2013/12/2017-Ltr-Privacy-DeIdentification-Feb-23-Final-w-sig.pdf
[362] DRAFT - Recommendations on De-identification of Protected ... http://www.ncvhs.hhs.gov/wp-content/uploads/2017/02/5.1-De-id-DRAFT-4-for-ebook-to-Committee-clean.pdf
[363] Summary of the HIPAA Privacy Rule https://www.hhs.gov/hipaa/for-professionals/privacy/laws-regulations/index.html
[364] Guidance Regarding Methods for De-identification of Protected Health Information in Accordance with the Health Insurance Portability and Accountability Act (HIPAA) Privacy Rule https://www.hhs.gov/guidance/document/guidance-regarding-methods-de-identification-protected-health-information-accordance
[365] HIPAA privacy rule https://www.hhs.gov/sites/default/files/ocr/privacy/hipaa/administrative/privacyrule/privrulepd.pdf
[366] Account Data https://www.pcisecuritystandards.org/glossary/account-data/
[367] Navigating PCI DSS https://listings.pcisecuritystandards.org/minisite/en/docs/Navigating_DSS_v2.pdf
[368] For use with PCI DSS Version 4.0 https://listings.pcisecuritystandards.org/documents/PCI-DSS-v4-0-SAQ-A.docx
[369] Payment Card Industry (PCI) - Data Security Standard (DSS) and Payment Application https://www.pcisecuritystandards.org/wp-content/uploads/2022/04/PCI_DSS_Glossary_v3-2.pdf
[370] Payment Card Industry (PCI) Data Security Standard https://listings.pcisecuritystandards.org/minisite/en/docs/pci_dss_v2-0.pdf
[371] PCI DSS v4 0 SAQ P2PE https://listings.pcisecuritystandards.org/documents/PCI-DSS-v4-0-SAQ-P2PE.docx
[372] Point-to-Point Encryption - Glossary of Terms, Abbreviations, and Acronyms https://listings.pcisecuritystandards.org/documents/P2PE_v3.0_Glossary.pdf
[373] PCI DSS v4 0 SAQ B IP https://listings.pcisecuritystandards.org/documents/PCI-DSS-v4-0-SAQ-B-IP.docx
[374] Glossary of Terms, Abbreviations, and Acronyms https://listings.pcisecuritystandards.org/documents/pci_glossary_v20.pdf
[375] Compare models | OpenAI API https://developers.openai.com/api/docs/models/compare
[376] developers.openai.com https://developers.openai.com/api/docs/pricing.md
[377] GPT-6.2 Astra Model | OpenAI API https://developers.openai.com/api/docs/models/gpt-6.2-astra
[378] Fast mode for API Customers | OpenAI https://openai.com/api-fast-mode/
[379] ChatGPT rate card for Enterprise (USD pricing) | OpenAI Help Center https://help.openai.com/en/articles/20001415
[380] GPT-6.1 Terra Model | OpenAI API https://developers.openai.com/api/docs/models/gpt-6.1-terra
[381] GPT-6 Luna Model | OpenAI API https://developers.openai.com/api/docs/models/gpt-6-luna
[382] (PDF) Ranganathan and the faceted classification theory https://www.researchgate.net/publication/321840994_Ranganathan_and_the_faceted_classification_theory
[383] Faceted Classification Analysis (Ranganathan) | UXDB https://uxbri.org/uxdb/methods/faceted-classification-analysis-ranganathan-91298937/
[384] Faceted classification - Wikipedia https://en.wikipedia.org/wiki/Faceted_classification
[385] Faceted Classification - an overview https://www.sciencedirect.com/topics/computer-science/faceted-classification
[386] Ranganathan's principles and a fully “freely faceted” classification https://or.niscpr.res.in/index.php/ALIS/article/download/8996/2674/35760
[387] SR Ranganathan Develops Colon Classification (CC), the First Faceted ... https://www.historyofinformation.com/detail.php?id=4384
[388] Faceted classification in support of diversity: the role of concepts and terms ... https://www.liverpooluniversitypress.co.uk/doi/10.3828/indexer.2020.25
[389] Colon classification - Wikipedia https://en.wikipedia.org/wiki/Colon_classification
[390] Appendix C: AI Risk Management and Human-AI Interaction https://airc.nist.gov/airmf-resources/airmf/appendices/app-c-ai-risk-management-and-human-ai-interaction/
[391] AI RMF PLAYBOOK - PLAYBOOK https://airc.nist.gov/docs/AI_RMF_Playbook.pdf
[392] Govern https://airc.nist.gov/airmf-resources/playbook/govern/
[393] Map https://airc.nist.gov/airmf-resources/playbook/map/
[394] 5 AI RMF Core https://airc.nist.gov/airmf-resources/airmf/5-sec-core/
[395] Measure https://airc.nist.gov/airmf-resources/playbook/measure/
[396] SI Risk Management Framework 2.0: Initial Public Draft https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.2400-101.ipd.pdf
[397] Artificial Intelligence Risk Management Framework: Generative Artificial Intelligence Profile https://tsapps.nist.gov/publication/get_pdf.cfm?pub_id=958388
[398] RFI - NIST Artificial Intelligence Risk Management Framework v1 (Final Rel) https://www.nist.gov/system/files/documents/2021/08/18/ai-rmf-rfi-0010-attachment1.pdf
[399] Taking a responsible path to AGI https://deepmind.google/blog/taking-a-responsible-path-to-agi/
[400] Publications — Google DeepMind https://deepmind.google/research/publications/page/4/
[401] Google DeepMind https://deepmind.google/
[402] Google DeepMind at ICML 2024 https://deepmind.google/blog/google-deepmind-at-icml-2024/
[403] The ethics of advanced AI assistants https://deepmind.google/blog/the-ethics-of-advanced-ai-assistants/
[404] From AGI to ASI https://deepmind.google/research/publications/239142/
[405] Google DeepMind: The Podcast — Google DeepMind https://deepmind.google/the-podcast/
[406] Gemini Robotics-ER 1.6: Powering real-world robotics tasks through enhanced embodied reasoning https://deepmind.google/blog/gemini-robotics-er-1-6/
[407] Introducing the Frontier Safety Framework https://deepmind.google/blog/introducing-the-frontier-safety-framework/
[408] Strengthening our Frontier Safety Framework https://deepmind.google/blog/strengthening-our-frontier-safety-framework/
[409] Research — Google DeepMind https://deepmind.google/research/
[410] Projects — Google DeepMind https://deepmind.google/research/projects/
[411] About Google DeepMind — Google DeepMind https://deepmind.google/about/
[412] Use Gems in Gemini Apps - Computer https://support.google.com/gemini/answer/15146780?hl=en-PH&co=GENIE.Platform=Desktop
[413] Get started with Gems in Gemini Apps https://support.google.com/gemini/answer/15236321?hl=en
[414] Tips for creating custom Gems - Gemini Apps Help https://support.google.com/gemini/answer/15235603?hl=en
[415] Related resources - Gemini Apps Help https://support.google.com/gemini/answer/15271174?hl=en
[416] No access to Gems - Gemini Apps Community https://support.google.com/gemini/thread/354100939/no-access-to-gems?hl=en
[417] Sharing Gems - Gemini Apps Community https://support.google.com/gemini/thread/337663496/sharing-gems?hl=en
[418] How to pin and edit shared Gems - Gemini Apps Community https://support.google.com/gemini/thread/390666176/how-to-pin-and-edit-shared-gems?hl=en
[419] Searching topics - GitHub Docs https://docs.github.com/en/search-github/searching-on-github/searching-topics
[420] Searching on GitHub - GitHub Docs https://docs.github.com/en/search-github/searching-on-github
[421] Viewing all repositories - GitHub Docs https://docs.github.com/en/repositories/creating-and-managing-repositories/viewing-all-your-repositories
[422] Search on GitHub documentation - GitHub Docs https://docs.github.com/en/search-github
[423] Searching for repositories - GitHub Help https://docs.github.com/en/enterprise/2.15/user/articles/searching-for-repositories
[424] Searching for repositories https://docs.github.com/api/article/body?pathname=/en/enterprise-server@3.20/search-github/searching-on-github/searching-for-repositories
[425] Searching for repositories - GitHub Docs https://docs.github.com/en/enterprise-server@2.19/github/searching-for-information-on-github/searching-for-repositories
[426] AI Update - Contents - 3 Foreword https://www.fca.org.uk/publication/corporate/ai-update.pdf
[427] AI: Flipping the coin in financial services https://www.fca.org.uk/news/speeches/ai-flipping-coin-financial-services
[428] AI in financial services: good practice and areas for improvement https://www.fca.org.uk/publications/good-poor-practice/ai-financial-services
[429] The Mills Review: AI and the future of retail financial services https://www.fca.org.uk/publication/corporate/the-mills-review.pdf
[430] The FCA’s long term review into AI and retail financial services: designing for the unknown https://www.fca.org.uk/news/speeches/fca-long-term-review-ai-retail-financial-services-designing-unknown
[431] Our emerging regulatory approach to Big Tech and Artificial Intelligence https://www.fca.org.uk/news/speeches/our-emerging-regulatory-approach-big-tech-and-artificial-intelligence
[432] Review into the long-term impact of AI on retail financial services (The Mills Review) https://www.fca.org.uk/publications/calls-input/review-long-term-impact-ai-retail-financial-services-mills-review
[433] [2603.05778] Tutor Move Taxonomy: A Theory-Aligned Framework ... https://arxiv.org/abs/2603.05778
[434] arXiv.org https://arxiv.org/pdf/2612.22338.pdf
[435] Attention Authors: updated endorsement policy – News from arXiv https://blog.arxiv.org/2026/01/21/attention-authors-updated-endorsement-policy/
[436] arXiv.org https://arxiv.org/pdf/2612.16442v2.pdf
[437] arXiv.org https://arxiv.org/pdf/2612.21257.pdf
[438] IESNCES http://www.nces.ed.gov/training/datauser/CIP_01.html
[439] Introduction to the Classification of Instructional Programs: 2010 Edition (CIP-2010) https://nces.ed.gov/ipeds/cipcode/Files/Introduction_CIP2010.pdf
[440] CIP_Revision_2020.docx - National Center for Education Statistics (NCES) https://nces.ed.gov/ipeds/cipcode/files/CIP_Revision_2020.docx
[441] Technology | 2025 Stack Overflow Developer Survey https://survey.stackoverflow.co/2025/technology
[442] Technology data 2026 | Stack Overflow Developer Survey https://survey.stackoverflow.co/2026/technology/data
[443] Programming, scripting, and markup languages — Technology data 2026 | Stack Overflow Developer Survey https://survey.stackoverflow.co/2026/technology/data/languages
[444] Web frameworks and technologies — Technology data 2026 | Stack Overflow Developer Survey https://survey.stackoverflow.co/2026/technology/data/da-webframe
[445] Databases — Technology data 2026 | Stack Overflow Developer ... https://survey.stackoverflow.co/2026/technology/data/databases
[446] survey.stackoverflow.co https://survey.stackoverflow.co/2026/technology.md
[447] Users using technology — Technology data 2026 | Stack Overflow Developer Survey https://survey.stackoverflow.co/2026/technology/data/tech-drop-down
[448] 2024 Stack Overflow Developer Survey https://survey.stackoverflow.co/2024/
[449] Artificial Intelligence https://aiindex.stanford.edu/wp-content/uploads/2023/04/HAI_AI-Index-Report-2023_CHAPTER_3.pdf
[450] Artificial Intelligence https://aiindex.stanford.edu/wp-content/uploads/2022/03/2022-AI-Index-Report_Chapter-2.pdf
[451] AI Index | Stanford HAI https://aiindex.stanford.edu/wp-content/uploads/2023/04/HAI_AI-Index-Report_2023.pdf
[452] CHAPTER 6: https://aiindex.stanford.edu/wp-content/uploads/2024/04/HAI_AI-Index-Report-2024_Chapter6-1.pdf
[453] Chapter 7 Preview https://aiindex.stanford.edu/wp-content/uploads/2023/04/HAI_AI-Index-Report-2023_CHAPTER_7.pdf
[454] 1 https://aiindex.stanford.edu/wp-content/uploads/2023/04/HAI_AI-Index-Report-2023_CHAPTER_6.pdf
[455] App information - App information - Reference - App Store Connect - Help https://developer.apple.com/help/app-store-connect/reference/app-information/app-information/
[456] App Categories | Apple Developer Documentation https://developer.apple.com/documentation/appstoreconnectapi/app-categories
[457] Design Age-appropriate Experiences - Apple Developer https://developer.apple.com/app-store/kids-apps/
[458] App Store search - App Store - Apple Developer https://developer.apple.com/app-store/search/
[459] Creating Your Product Page - App Store - Apple Developer https://developer.apple.com/app-store/product-page/
[460] App Infos https://developer.apple.com/documentation/appstoreconnectapi/app_store/app_metadata/app_infos?changes=_1__8
[461] Discovery on the App Store and Mac App Store https://developer.apple.com/app-store/discoverability/
[462] What’s New - App Store - Apple Developer https://developer.apple.com/app-store/whats-new/
[463] Anonymisation https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/data-sharing/anonymisation/
[464] Case studies on pseudonymisation and anonymisation techniques https://cy.ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/data-sharing/anonymisation/case-studies-on-pseudonymisation-and-anonymisation-techniques/?search=mapping+the+concept+of+the+spectrum
[465] Data sharing | ICO https://cy.ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/data-sharing/
[466] Anonymisation, pseudonymisation and research https://ico.org.uk/media2/goaamspg/draft-guidance-on-the-use-of-anonymisation-and-pseudonymisation-for-research-purposes.pdf
[467] Chapter 3: pseudonymisation https://ico.org.uk/media2/migrated/4019579/chapter-3-anonymisation-guidance.pdf
[468] ICO guidance on anonymisation and pseudonymisation https://ico.org.uk/media2/oftl3cto/slides-for-anonymisation-guidance-webinar.pdf
[469] About this guidance https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/data-sharing/anonymisation/about-this-guidance
[470] Data Controller Study 2025 Qualitative findings report https://ico.org.uk/media2/gvufq450/data-controller-study-year-2-qualitative-summary.pdf
[471] Terms of Use | OpenAI https://openai.com/policies/row-terms-of-use/
[472] Europe Terms of Use | OpenAI https://openai.com/policies/eu-terms-of-use/
[473] Consumer Terms of Service https://www.anthropic.com/legal/consumer-terms
[474] Terms of use | OpenAI https://openai.com/en-GB/policies/oct-2024-row-terms/
[475] Terms of use - March 2023 https://openai.com/policies/mar-2023-terms/
[476] EU terms of use | OpenAI https://openai.com/policies/oct-2024-eu-terms/
[477] Europe Terms of Use | OpenAI https://openai.com/policies/eu-terms-of-use/revisions/2025-04-29/
[478] Europe Terms of Use https://openai.com/policies/eu-terms-of-use/revisions/2024-12-11/
[479] Regulation - EU - 2024/1689 - EN - EUR-Lex https://eur-lex.europa.eu/eli/reg/2024/1689/oj/eng
[480] Regulation - EU - 2024/1689 - EN - EUR-Lex https://eur-lex.europa.eu/legal-content/EN/ALL/?uri=CELEX:32024R1689
[481] L_202401689EN.000101.fmx.xml https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32024R1689
[482] Reglamento - EU - 2024/1689 - EN - EUR-Lex https://eur-lex.europa.eu/legal-content/EN-ES/TXT/?from=ES&uri=CELEX:32024R1689
[483] Regulation - EU - 2024/1689 - EN - EUR-Lex - European Union https://eur-lex.europa.eu/legal-content/EN-FR/TXT/?from=EN&uri=CELEX:32024R1689
[484] Regulation - EU - 2024/1689 - GA - EUR-Lex https://eur-lex.europa.eu/eli/reg/2016/679/oj/eng?eliuri=eli:reg:2024:1689:oj&locale=ga
[485] Regulation (EU) 2024/1689 of the European Parliament and of the Council of 13 June 2024 laying down harmonised rules on artificial intelligence and amending Regulations (EC) No 300/2008, (EU) No 167/2013, (EU) No 168/2013, (EU) 2018/858, (EU) 2018/1139 and (EU) 2019/2144 and Directives 2014/90/EU, (EU) 2016/797 and (EU) 2020/1828 (Artificial Intelligence Act)Text with EEA relevance. https://eur-lex.europa.eu/legal-content/EN/TXT/PDF/?uri=OJ:L_202401689
[486] Regulation (EU) 2024/1689 of the European Parliament and of the Council of 13 June 2024 laying down harmonised rules on artificial intelligence and amending Regulations (EC) No 300/2008, (EU) No 167/2013, (EU) No 168/2013, (EU) 2018/858, (EU) 2018/1139 and (EU) 2019/2144 and Directives 2014/90/EU, (EU) 2016/797 and (EU) 2020/1828 (Artificial Intelligence Act) (Text with EEA relevance) https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:02024R1689-20260727
[487] Log in - Read the Docs Business https://docs.llamaindex.ai/en/v0.10.39/examples/query_engine/RouterQueryEngine.html
[488] Controllable Agents for RAG - LlamaIndex https://docs.llamaindex.ai/en/v0.10.33/examples/agent/agent_runner/agent_runner_rag/
[489] A Guide to Extracting Terms and Definitions - LlamaIndex https://www.docs.llamaindex.ai/en/v0.10.23/understanding/putting_it_all_together/q_and_a/terms_definitions_tutorial/
[490] Text generation inference - LlamaIndex https://www.docs.llamaindex.ai/en/logan-llama_deploy_docs/api_reference/llms/text_generation_inference/
[491] Using with Langchain 🦜🔗 https://docs.llamaindex.ai/en/v0.9.14.post3/community/integrations/using_with_langchain.html
[492] 🚀 DeepEval - Open Source Evals with Tracing¶ https://docs.llamaindex.ai/en/latest/examples/evaluation/Deepeval/
[493] Building Retrieval Augmented Generation (RAG) ... https://docs.llamaindex.ai/en/stable/examples/cookbooks/oreilly_course_cookbooks/
[494] Agents# https://docs.llamaindex.ai/en/latest/api_reference/agents.html
[495] A practical guide to building agents - Contents https://cdn.openai.com/business-guides-and-resources/a-practical-guide-to-building-agents.pdf
[496] OpenAI Learning Hub: AI Guides, Tutorials & Resources https://openai.com/business/guides-and-resources/
[497] Building with the GPT-5 model series https://cdn.openai.com/pdf/47c0215b-8976-4f60-8e13-d69c2ddbc15e/a-practical-guide-to-building-with-gpt-5.pdf
[498] Identifying and Scaling AI Use Cases: A Practical Guide https://openai.com/business/learn/identifying-and-scaling-ai-use-cases/
[499] Cookbook Archive https://developers.openai.com/cookbook/archive
[500] Multi-Agent Portfolio Collaboration with OpenAI Agents SDK https://developers.openai.com/cookbook/examples/agents_sdk/multi-agent-portfolio-collaboration/multi_agent_portfolio_collaboration
[501] A model guide for the GPT-6 family https://openai.com/index/practical-guide-building-gpt-6/
[502] A business leader’s guide to working with agents - Preparing your teams for the shift to agents https://cdn.openai.com/business-guides-and-resources/a-business-leaders-guide-to-working-with-agents.pdf
[503] Solutions for agentic workflows | OpenAI https://openai.com/solutions/use-case/agents/
[504] Workflows and agents - Docs by LangChain https://docs.langchain.com/oss/javascript/langgraph/workflows-agents
[505] Workflows and agents https://docs.langchain.com/oss/python/langgraph/workflows-agents.md
[506] Build a multi-source knowledge base with routing - Docs by LangChain https://docs.langchain.com/oss/python/langchain/multi-agent/router-knowledge-base
[507] Router - Docs by LangChain https://docs.langchain.com/oss/python/langchain/multi-agent/router
[508] Build a multi-source knowledge base with routing - Docs by LangChain https://docs.langchain.com/oss/javascript/langchain/multi-agent/router-knowledge-base
[509] Graph API overview - Docs by LangChain https://docs.langchain.com/oss/python/langgraph/graph-api
[510] Multi-agent https://docs.langchain.com/oss/python/langchain/multi-agent.md
[511] Generative AI and News Report 2025: How People Think about … https://reutersinstitute.politics.ox.ac.uk/sites/default/files/2025-10/Gen_AI_and_News_Report_2025.pdf
[512] Generative AI and news report 2025: How people think about AI ... https://reutersinstitute.politics.ox.ac.uk/generative-ai-and-news-report-2025-how-people-think-about-ais-role-journalism-and-society
[513] Generative AI and News Report 2026: From Standalone Tools to ... https://reutersinstitute.politics.ox.ac.uk/sites/default/files/2026-10/Simon%20et%20al%20-%20Generative%20AI%20and%20News%20Report%202026%20FINAL.pdf
[514] AI and journalism | Reuters Institute for the Study of Journalism https://reutersinstitute.politics.ox.ac.uk/taxonomy/term/296
[515] Emerging uses of AI chatbots for news and what it means for journalism https://reutersinstitute.politics.ox.ac.uk/digital-news-report/2026/emerging-uses-ai-chatbots-news-and-what-it-means-journalism
[516] Reuters Institute for the Study of Journalism https://reutersinstitute.politics.ox.ac.uk/
[517] AI and the Future of News | Reuters Institute for the Study of Journalism https://reutersinstitute.politics.ox.ac.uk/ai-journalism-future-news
[518] United States | Reuters Institute for the Study of Journalism https://reutersinstitute.politics.ox.ac.uk/taxonomy/term/108
[519] United Kingdom | Reuters Institute for the Study of Journalism https://reutersinstitute.politics.ox.ac.uk/taxonomy/term/92
[520] Gen Z driving early adoption of Gen AI, our latest research shows https://www.ofcom.org.uk/internet-based-services/technology/gen-z-driving-early-adoption-of-gen-ai?language=en
[521] www.ofcom.org.uk · media-use-and-attitudes · onlineFrom apps to AI search: how the UK goes online in 2025 - Ofcom https://www.ofcom.org.uk/media-use-and-attitudes/online-habits/from-apps-to-ai-search-how-the-uk-goes-online-in-2025?language=en
[522] Top trends from our latest look at people's online lives https://www.ofcom.org.uk/media-use-and-attitudes/online-habits/top-trends-from-our-latest-look-at-peoples-online-lives
[523] Open data https://www.ofcom.org.uk/about-ofcom/our-research/opendata
[524] Media Literacy Bulletin: September 2026 https://www.ofcom.org.uk/cy/media-use-and-attitudes/media-literacy/bulletin
[525] UK usage of AI chat services since 2020 https://www.ofcom.org.uk/siteassets/resources/documents/about-ofcom/foi/2026/october/uk-usage-of-ai-chat-services-since-2020.pdf?v=427376
[526] Childrens Media literacy report 2024 https://www.ofcom.org.uk/__data/assets/pdf_file/0025/283048/Childrens-Media-Literacy-Report-2024.pdf
[527] One in five Brits using AI to keep up with news https://www.ofcom.org.uk/media-use-and-attitudes/attitudes-to-news/one-in-five-brits-using-ai-to-keep-up-with-news
[528] News Report 2026 https://www.ofcom.org.uk/siteassets/resources/documents/research-and-data/online-research/adult-and-childrens-news-consumption-survey-2026/news-consumption-in-the-uk-2026_research-findings.pdf?v=425341
[529] 2024 Annual Work Trend Index from Microsoft and LinkedIn https://news.microsoft.com/annual-wti-2024/
[530] Microsoft and LinkedIn release the 2024 Work Trend Index on the state of AI at work https://blogs.microsoft.com/blog/2024/05/08/microsoft-and-linkedin-release-the-2024-work-trend-index-on-the-state-of-ai-at-work/
[531] Microsoft and LinkedIn release the 2024 Work Trend Index on the State of AI at Work in Asia Pacific https://news.microsoft.com/apac/2024/05/09/microsoft-and-linkedin-release-the-2024-work-trend-index-on-the-state-of-ai-at-work-in-asia-pacific/
[532] AI leadership: Elevating productivity, privacy, and security https://www.microsoft.com/en-us/microsoft-cloud/blog/2024/10/16/ai-leadership-elevating-productivity-privacy-and-security/
[533] Microsoft's 2024 Work Trend Index Report showcases increased ... https://news.microsoft.com/en-xm/2024/07/01/microsofts-2024-work-trend-index-report-showcases-increased-appetite-for-ai-at-work-highlights-opportunity-for-leaders-to-transform-enthusiasm-into-productivity-gains/
[534] Microsoft and LinkedIn released 2024 Work Trend Index: three out of four ... https://news.microsoft.com/en-cee/2024/05/13/microsoft-and-linkedin-released-2024-work-trend-index-three-out-of-four-people-use-ai-at-work/
[535] Not Using AI at Work? Your Co-Workers Are https://www.microsoft.com/en-us/worklab/your-coworkers-are-using-ai-work
[536] Microsoft and LinkedIn Release the 2024 Work Trend Index on the ... https://news.microsoft.com/source/asia/2024/06/19/wti2024-en/?lang=th
[537] Microsoft's Work Trend Index 2024: Swiss Knowledge Workers Outpace ... https://news.microsoft.com/de-ch/2024/05/08/microsofts-work-trend-index-2024-swiss-knowledge-workers-outpace-global-ai-adoption-trend/
