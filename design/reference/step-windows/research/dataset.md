# Dataset step window for OpenBuilds: research and recommendations

## Executive summary

Make the dataset window **source-led**, not description-led—but never require a file. The primary action should identify the data used: a link, an earlier build step, a locally inspected file, or an explicit “Data not shared” record. Then ask the builder for the things a file cannot explain: its role in this build, how it was selected or changed, and what a reader should be careful about.

That division matches documentation frameworks and mature products: automate structural facts, preserve references and versions, and prompt for human context. It is not the result of a controlled experiment proving that this particular interface outperforms a description box. The strongest relevant evidence is observational research, qualitative practitioner studies, and established documentation conventions. See [Heger et al.](https://arxiv.org/abs/2206.02923), [Data Cards](https://dl.acm.org/doi/fullHtml/10.1145/3531146.3533231), and [LangSmith documentation](https://docs.langchain.com/langsmith/manage-datasets-in-application).

For OpenBuilds, make four things prominent:

1. What data was used, and where did it come from?
2. What did this step use it for?
3. Which exact version, subset or transformation was used?
4. Can readers obtain it—and, if not, what can they inspect or substitute?

Keep schema, size and examples close together as a preview, not as separate form chores. Move chunking under conditional preparation details. Treat “unknown,” “not recorded,” “not applicable” and “withheld” as different states.

### Evidence labels

- **[Controlled]**: an experiment supporting a causal comparison.
- **[Observation]**: repository analysis, interviews, case studies or human ratings.
- **[Convention]**: a framework, specification or documented product pattern.
- **[Recommendation]**: synthesis for OpenBuilds, not an experimentally validated interface.

No controlled study directly comparing a single description box with a file/link-first, guided dataset-documentation interface was verified. None of the recommendations below should be read as that claim.

## 1. What do the documentation frameworks ask for?

Distinguish “information worth documenting” from “fields technically required by a specification.” These frameworks do not share one universal minimum.

| Framework | What it asks people to record | What “essential” means |
|---|---|---|
| [Datasheets for Datasets](https://arxiv.org/html/1803.09010v8) | Motivation; composition; collection; preprocessing, cleaning and labelling; uses; distribution; maintenance. Includes missingness, confidentiality, sensitive information, restrictions and recommended splits. | A reflective questionnaire, not a universal validation schema. Questions are contextual; examples explicitly allow unknown answers. [Convention] |
| [Data Statements](https://aclanthology.org/Q18-1041/) | Curation rationale; language variety; speaker and annotator demographics; speech situation; text characteristics; recording quality where relevant; provenance. | A reporting practice especially suited to language data and limits on generalisation—not a generic file-metadata minimum. [Convention] |
| [Data Cards](https://dl.acm.org/doi/fullHtml/10.1145/3531146.3533231) | Origins, intended uses, access restrictions, versions, features, collection, transformations, examples, statistics, risks and evaluations. | Adaptable structured summaries. Blocks combine a title, prompting question and choices or suggested answer structures; no universal mandatory field list. [Convention] |
| [Hugging Face dataset cards](https://huggingface.co/docs/hub/datasets-cards) | Human-readable README plus structured YAML: licence, language, task and discovery tags, configuration; guidance also covers structure, creation, uses, biases and limitations. | Documentation is encouraged; a recommended template is not a publication requirement that every narrative section be completed. [Convention] |
| [Croissant](https://github.com/mlcommons/croissant/blob/main/docs/croissant-spec.md) | Dataset identity plus resources, record sets, fields, types and extraction relationships; adds machine-readable loading semantics. | The verified 1.0 specification requires dataset-level name, description, licence, URL and JSON-LD/conformance declarations. Resource-level requirements also apply. Do not silently substitute “unknown” for a valid licence when exporting. [Convention] |
| [schema.org Dataset](https://schema.org/Dataset) | Name, description, identifiers, creator, licence, distributions, coverage, variables and relationships, among many available properties. | A vocabulary, not one universal required-fields form. [Google Dataset Search](https://developers.google.com/search/docs/appearance/structured-data/dataset) requires name and description; its description must be 50–5,000 characters. [Convention] |
| [DCAT 3](https://www.w3.org/TR/vocab-dcat-3/) | Catalogue discovery, dataset/distribution/service distinctions, access and download locations, rights, provenance, coverage, versions and relationships. | Application profiles supply context-specific constraints. DCAT separately recommends a minimum for citation: identifier, creators, title, publisher and release date. That is not a complete reuse checklist. [Convention] |
| [Kaggle](https://kaggle.com/docs/datasets) | Dataset title and description, licence, provenance and update context; file and column descriptions alongside generated column metrics. | Its [Usability Rating](https://www.kaggle.com/discussions/product-feedback/93922) rewards documentation and metadata coverage. That is a product completeness signal, not independent evidence that data is correct or suitable. [Convention] |
| [Frictionless Data Package](https://specs.frictionlessdata.io/data-package/) | Package metadata; resource locations; formats; optional table schemas, fields, types and constraints; sources, licences and version. | In the verified v1 specification, `resources` with at least one resource is required. Name, identifier and licences are recommended; description and version are optional package properties. Other profiles add constraints. [Convention] |

### What can actually be derived?

Separate three classes:

- **Mechanically extracted or calculated:** filename, bytes, parsed record count, field names, declared types in typed formats, checksum, selected statistics.
- **Inferred and reviewable:** CSV types, header detection, delimiter, likely date columns, suggested name.
- **Not recoverable reliably from ordinary file contents:** purpose, lawful reuse terms, original collection method, whether a subset is representative, why records were excluded, and what happened before the export.

[Data Cards](https://dl.acm.org/doi/fullHtml/10.1145/3531146.3533231) distinguishes computable factual information from explanations and rationales requiring human knowledge. [Airtable’s import workflow](https://support.airtable.com/articles/9412806945-importing-third-party-data-into-airtable) makes inferred types reviewable rather than unquestionable. [Convention]

For OpenBuilds, “derived” should mean “observed in this inspected file,” not “verified truth about the original dataset.”

## 2. What evidence exists about how people complete documentation?

### Hugging Face: adoption is not completeness

[Yang, Liang and Zou](https://arxiv.org/html/2401.13822v1) analysed a snapshot of 24,065 Hugging Face dataset repositories as of March 16, 2023:

- 58.2% contained a README dataset card.
- Only 30.9%—7,433 repositories—contained a non-empty card.
- Among analysed cards, 86.0% of the top 100 most-downloaded datasets completed all five template sections, compared with 7.9% of cards with no downloads.
- In the top 100, description and structure occupied 36.2% and 33.6% of card text; considerations covering impacts, biases and limitations occupied only 2.1%. [Observation]

These are historical repository measurements, not current Hub-wide rates or the percentage of people who finish a form they start. Section completion relied on matching template headings and checking content: it measures template adherence more directly than factual accuracy. Popularity and documentation were correlated; the study does not establish that completing a card causes downloads.

### Across repositories: missing information is often upstream

[A separate empirical investigation](https://arxiv.org/html/2503.13463v1) examined 100 popular datasets across Hugging Face, Kaggle, OpenML and UCI using a literature-derived Documentation Test Sheet:

| Information present | Across its sample |
|---|---:|
| Description of instances | 92% |
| Number of instances | 90% |
| Licence and terms | 79% |
| Collection/acquisition process | 53% |
| Sampling, preprocessing, cleaning or labelling procedures | 39% |
| Errors, noise or redundancies | 13% |
| Uses not recommended | 2% |
| Management of older versions | 0% |

These describe presence under that study’s rubric, not accuracy or universal prevalence. Its broader conclusion was that documentation favoured utilisation over collection and processing context. [Observation]

### Practitioners: prompts help only when questions fit the work

[Heger and colleagues](https://arxiv.org/abs/2206.02923) interviewed 14 ML practitioners at one large technology company and asked them to answer datasheet questions. Participants wanted context-adaptable documentation, workflow integration and automation. They struggled with audience, answer depth and responsible-AI implications; they also found it difficult to anticipate what outsiders needed. [Observation]

[Chang and Custis](https://conference2022.eaamo.org/papers/chang-17.pdf) interviewed 24 practitioners and found documentation burdens, incentive problems, fragmented knowledge and tool/workflow challenges. [Observation]

[Data Cards](https://dl.acm.org/doi/fullHtml/10.1145/3531146.3533231) supports combining choices, guided questions and prose, but its evaluation is qualitative and case-based—not a randomized test against one free-text box. [Observation + Convention]

### Documentation debt and retrospective builders

The [BookCorpus retrospective datasheet](https://datasets-benchmarks-proceedings.neurips.cc/paper/2021/file/54229abfcfa5649e7003b83dd4755294-Paper-round1.pdf) uncovered duplication, genre skews and evidence of copyright restrictions that earlier documentation had not adequately surfaced. It also left questions unresolved: reconstruction did not completely repay documentation debt. [Observation]

For OpenBuilds, make incomplete recollection publishable but visible. “About 200 cases, recalled by builder” is more honest than forcing an exact count or encouraging invented collection details. [Recommendation]

## 3. Which facts matter most for reproduction or reuse?

There is no verified universal ranking covering both a 20-case prompt evaluation and a scraped retrieval corpus. The following task-based priority order draws on reproducibility research and documentation frameworks.

| Reader’s question | Most important facts | Why |
|---|---|---|
| Can I obtain the same input? | Source; immutable version/revision; exact files; subset/configuration; access conditions | A dataset name or mutable landing page does not specify the exact input. Versioned artifacts and lineage address this. [Convention] |
| Can I reconstruct what entered this step? | Selection/filtering; preprocessing code; labelling; joins; upstream step; relevant parameters | Collection and transformation history explains how the source became the actual input. [Convention] |
| Can I interpret it? | What one record represents; schema; field meanings and units; input/expected-output mapping; examples | Structural compatibility alone does not communicate semantics. [Convention] |
| Can I trust the reported evaluation? | Exact cases/version; splits or membership; split method; duplication/overlap; label origin; preprocessing order | Leakage can invalidate results even when a dataset is accessible. [Observation] |
| Can I reuse it responsibly? | Licence/terms; access restrictions; personal/confidential content; population and domain coverage; known gaps | Access, permission and fitness are different questions. [Convention] |
| How much data was involved? | Record count with unit; bytes where useful; counts per split, source or label | A count needs a denominator: pages, tickets, conversations, cases and chunks are not interchangeable. [Convention + Recommendation] |

Sources: [W&B lineage](https://docs.wandb.ai/models/artifacts/explore-and-traverse-an-artifact-graph.md), [artifact versions](https://docs.wandb.ai/guides/artifacts/create-a-new-artifact-version/), [Datasheets](https://arxiv.org/html/1803.09010v8), [Data Cards](https://dl.acm.org/doi/fullHtml/10.1145/3531146.3533231), [Data Statements](https://aclanthology.org/Q18-1041/), and [LangSmith datasets](https://docs.langchain.com/langsmith/manage-datasets-in-application).

[Kapoor and Narayanan](https://pubmed.ncbi.nlm.nih.gov/37720327/) identified leakage across 294 papers in 17 fields. Their reproduction study showed that correcting errors removed an apparent advantage of complex models over logistic regression in civil-war prediction. This supports substantive attention to split construction and preprocessing—not merely recording “80/20.” [Observation]

For small OpenBuilds evaluations, “the same 50 cases with the same expected answers” may be more useful than a generic train/validation/test form. For retrieval, record source-document count separately from generated chunk count, and point to the chunking transformation. [Recommendation]

## 4. What interface patterns do mature products use?

These are documented product precedents, not comparative usability findings.

| Product | Collection and presentation pattern | What to borrow |
|---|---|---|
| [Hugging Face](https://huggingface.co/docs/hub/datasets-cards) | README narrative plus YAML metadata and file/configuration information. | Separate human explanation from structured metadata; link to the original card rather than requiring it to be rewritten. |
| [Kaggle](https://kaggle.com/docs/datasets) | File-oriented datasets; long-form description; editable column descriptions; generated column metadata and metrics. | Let the file supply structure; let the builder supply meaning. |
| [W&B Artifacts](https://docs.wandb.ai/models/artifacts/explore-and-traverse-an-artifact-graph.md) | Versioned artifacts, descriptions, key–value metadata, files and input/output lineage graphs. [Reference artifacts](https://docs.wandb.ai/models/artifacts/data-privacy-and-compliance.md) track external private files without sending contents. | Capture exact identity and “produced by / used by” relationships. |
| [LangSmith](https://docs.langchain.com/langsmith/manage-datasets-in-application) | CSV/JSONL import, manual examples, examples captured from traces, input/output mapping, optional JSON Schema and synthetic examples. The [changelog](https://docs.langchain.com/langsmith/changelog) documents automatic schema inference and mapping/renaming during import. | Use role-specific structure for evaluation data instead of a generic prose description. |
| [Airtable](https://support.airtable.com/articles/9412806945-importing-third-party-data-into-airtable) | File import → header/type detection → review and mapping → [sample-record preview](https://support.airtable.com/articles/3067164948-csv-import-extension). | Show inferred facts with a correction path; preview before commitment. |
| [Observable](https://talk.observablehq.com/t/officially-announcing-the-new-observable/10782) | Files and code-driven inspection; historical data-table cells supported column summaries and direct manipulation. | Borrow inspectability, but distinguish generations: the September 2026 announcement says new Observable does not retain those non-code cell modes. Do not cite the older wizard as current UI. |
| [Google Dataset Search](https://developers.google.com/search/docs/appearance/structured-data/dataset) | Harvests structured metadata from dataset landing pages; not primarily a dataset-entry form or raw-data host. | Publish discoverable metadata and canonical-source relationships. |
| [Atlan](https://docs.atlan.com/product/capabilities/governance/access-control/data-policy) | Asset profiles, metadata/lineage, profiling, and permission-controlled sample data; data policies are distinct from metadata policies. | Keep “may view metadata” distinct from “may see sample records.” |
| [DataHub](https://docs.datahub.com/docs/generated/ingestion/sources/snowflake.md) | Ingested schema and lineage; optional table/column profiling, with controls for statistics, sampling and sample values. | Make profiling and sample collection explicit and separable. |

The recurring pattern is a hybrid: data/reference first, generated inspection second, human interpretation alongside it. None of these precedents justifies making data disclosure mandatory for OpenBuilds.

## 5. What should be recorded when data cannot be shared?

Document the dataset without pretending to distribute it.

[Datasheets](https://arxiv.org/html/1803.09010v8) asks about confidentiality, identifiability, sensitive information, external dependencies and restrictions. [Data Cards](https://dl.acm.org/doi/fullHtml/10.1145/3531146.3533231) includes access policies and absent attributes. These support recording why access is restricted and what readers can learn without raw records. They do not establish a universal requirement to publish synthetic examples. [Convention]

### Recommended fallback

| What can safely be shared? | What OpenBuilds should offer |
|---|---|
| A public source, but not the builder’s copy | Source link; revision/date; selection and transformation recipe; clear statement that the exact copy is not supplied. |
| Structure only | Field names/types and safe field descriptions; explicitly “Schema only.” |
| Aggregates | Approved counts or summaries; explain scope and whether approximate. |
| Illustrative examples | Builder-authored synthetic examples, labelled “Synthetic—illustrates structure, not actual records.” |
| Redacted real examples | Label them redacted; state what changed and that these are not exact replay inputs. |
| No contents or structure | A named dataset record, purpose, safe provenance, restriction reason and reconstruction/substitution guidance if possible. |

These fallback options are recommendations, not universally mandated framework fields.

Use two independent statuses:

- **Data access:** public link / restricted access / not shared / no longer available / unknown.
- **Example disclosure:** actual / redacted / synthetic / none.

“Restricted” does not mean “unlicensed,” and “publicly accessible” should not be used as a licence value. Keep access and reuse terms separate. [Recommendation informed by convention]

Local inspection must not silently turn into publication. Keep sample values off by default; review schema names and statistics before saving them too. Explain exactly which metadata will leave the browser. [Atlan’s separation of metadata and actual data access](https://docs.atlan.com/product/capabilities/governance/access-control/data-policy), and [W&B’s metadata-only references](https://docs.wandb.ai/models/artifacts/data-privacy-and-compliance.md), are useful precedents—not guarantees that all metadata is harmless.

## 6. Can natural language be the main input?

Yes as an optional capture route; no as the only authoritative record.

### The case for prose

Prose communicates purpose, collection context, assumptions, decisions and caveats that are difficult to express as dropdowns. [Data Cards](https://dl.acm.org/doi/fullHtml/10.1145/3531146.3533231) argues for human-written rationales and reports reader resistance to automating these explanations. [Practitioner research](https://arxiv.org/abs/2206.02923) argues for adaptation rather than one rigid questionnaire. [Observation + Convention]

For a builder returning months later, “Describe what you remember” is a defensible escape hatch. [Recommendation]

### The case against prose alone

A description can omit facts readers need while still sounding complete. Repository studies find absent collection, transformation and limitation information. Structured identity and machine-readable resource descriptions also support loading, version resolution, schema validation and consistent discovery. See [Yang et al.](https://arxiv.org/html/2401.13822v1), the [cross-repository audit](https://arxiv.org/html/2503.13463v1), and [Croissant](https://github.com/mlcommons/croissant/blob/main/docs/croissant-spec.md). [Observation + Convention]

Recommendation:

- Primary route: identify the dataset or declare that it is unavailable.
- Main authored sentence: “What is this data, and what did you use it for here?”
- Two short guided questions: “How was it selected or changed?” and “What should someone know before reusing it?”
- Optional memory route: paste notes; turn them into suggested fields for builder review.
- Never infer a licence, exact version, collection method or absence of sensitive data from a plausible-sounding description.

There is no verified evidence here that 600 characters is an optimal limit. Keep it as a summary budget if it suits the tile/window, not as the total capacity for provenance and caveats.

## Recommended field list

This proposed OpenBuilds model separates dataset facts from facts of its use in this particular step.

### A. Derived from the file

| Field | Why / qualification |
|---|---|
| Filename and format | Identify the inspected resource; filename supplies a suggested, editable name. |
| File size | Cheap mechanical fact; secondary to record count for many small datasets. |
| Record count plus unit | Communicate scale; distinguish rows, cases, documents and chunks. Mark partial scans or estimates. |
| Schema: field/path, type, optionality | Show what downstream tools consumed. Mark inferred types as inferred. |
| Local sample preview | Helps the builder verify parsing. Publishing examples is a separate explicit action. |
| Optional profile | Missing values, label counts or relevant summaries; record whether computed over all data or a sample. |
| Optional checksum | Identifies exact inspected bytes; does not supply missing data or explain history. |
| Inspection metadata | When inspected, parsing scope and parser/inference status; supports honest presentation. |

These follow file-inspection and profiling conventions; not all formats support every field. Sources: [Airtable import](https://support.airtable.com/articles/9412806945-importing-third-party-data-into-airtable), [preview](https://support.airtable.com/articles/3067164948-csv-import-extension), and [DataHub profiling](https://docs.datahub.com/docs/metadata-ingestion/docs/dev_guides/sql_profiles).

### B. Pointed to

| Field | Why |
|---|---|
| Canonical source / dataset ID | Establish origin without duplicating external documentation. |
| Exact revision/version or snapshot | Distinguish the resource used from its current mutable state. |
| Files, sheet, configuration, subset or split | Specify the actual portion used. |
| Earlier build step or artifact | Preserve generated-data lineage. |
| Preparation code/query/step | Prefer an executable recipe over retyped transformation prose. |
| Dataset card / data dictionary | Reuse existing authoritative context. |
| Licence or terms URL | Preserve the source of the reuse claim. |
| Access instructions | Explain legitimate retrieval when restricted. |

Resource relationships, versions, provenance and external references are established in [Croissant](https://github.com/mlcommons/croissant/blob/main/docs/croissant-spec.md), [DCAT](https://www.w3.org/TR/vocab-dcat-3/), and [artifact systems](https://docs.wandb.ai/models/artifacts/explore-and-traverse-an-artifact-graph.md).

### C. Written or confirmed by the builder

| Field | Why / suggested prompt |
|---|---|
| Name | Human-recognisable identity; editable suggestion, not another mandatory transcription task. |
| Contents + role here | “What does one record represent, and what did this step use it for?” |
| Access state | Prevent a local filename from implying a download exists. |
| Version/date used, if unresolved | Accept “not recorded”; an access date is not an immutable version. |
| Selection and preparation | “What did you keep, remove, generate, label or change?” Link to other steps where possible. |
| Field meanings | Add where names/types are insufficient: units, labels, expected outputs, IDs. |
| Evaluation/split details, conditional | Case membership, split method, overlap checks and expected-answer source. |
| Known gaps and caveats | “What is missing, unrepresentative, noisy, or unsuitable?” Allow “not assessed.” |
| Licence/terms status | Confirm linked terms or record unknown/restricted; never manufacture a licence. |
| Example disclosure status | Actual, redacted, synthetic or no examples. |
| Evidence origin | Imported from export / inspected locally / entered from memory; attach per fact where useful. |

Content categories come from [Datasheets](https://arxiv.org/html/1803.09010v8), [Data Cards](https://dl.acm.org/doi/fullHtml/10.1145/3531146.3533231), and [empirical gaps](https://arxiv.org/html/2503.13463v1); the prompts and evidence-origin treatment are OpenBuilds-specific recommendations.

### Minimum to save versus minimum to claim reproducibility

Allow saving with a name, a dataset locator or explicit unavailability state, and a short role statement. Do not require complete schema, licence or provenance to record a historical build.

Show specific missing facts: “Version not recorded,” “Terms unknown,” or “Exact data not shared.” Avoid a single “reproducible” badge: obtaining the same data, understanding the recipe and being permitted to reuse it are different achievements. [Recommendation]

## Recommended order and grouping for a 448 px window

This is a design proposal informed by the evidence above, not a tested optimum for 448 px.

### Builder mode

Use one vertical scrolling surface and four groups—not nine unrelated closed rows.

#### 1. Dataset

- Editable name.
- Source options, stacked or wrapping:
  - Add a link
  - Choose an earlier step
  - Inspect a local file
  - Record without sharing data
- Helper text: “The file stays in your browser. Review the metadata you want to publish.”
- Source/version summary after identification.

Separate the public source locator from the local-inspection action. They serve different jobs.

#### 2. Use in this build

Keep this open:

- “What is this data, and what did you use it for here?”
- Optional role choices: evaluation / retrieval / examples / training / analysis / other.

Use the existing 600-character field here as a compact summary if desired. Do not make it hold the whole documentation record.

#### 3. Structure and preview

After inspection, show an immediate compact summary:

> CSV · 240 cases · 4 fields  
> Inspected locally · examples not published

Then:

- A short schema preview.
- A few local example records, clearly distinguished from saved reader-visible examples.
- “Review examples to publish.”
- Expand for all fields, statistics or parsing details.

At 448 px, put field name, type and meaning on short stacked rows. Keep horizontal scrolling inside the sample table only; offer a per-record expanded view for long ticket text or nested JSON. These are layout recommendations, not empirically established dimensions.

#### 4. Rebuild and reuse

Show concise summary rows that open inline:

- Exact version and subset
- Selection and preparation
- Access and terms
- Known gaps

Each row should display its current value or state, not just its label:

> Preparation — 3 filters; linked to step 8  
> Access — Not shared: customer data  
> Version — Not recorded

Reveal conditional details only when relevant:

- **Evaluation:** input/expected-output mapping, case selection, splits.
- **Retrieval:** original documents, chunking method, chunk size/overlap and code reference.
- **Generated data:** originating model/prompt/step and validation.
- **Language/person-related data:** coverage and relevant sensitivity context.

### Reader mode

Use the same conceptual hierarchy, but remove form chrome:

1. Name, role, access state and source/version.
2. Builder’s short explanation of use.
3. Scale, schema and approved examples.
4. Selection/preparation and upstream links.
5. Terms, access instructions and caveats.
6. Recorded-fact provenance where material.

Promote consequential caveats into the summary rather than burying them: “Synthetic examples only” or “Exact evaluation cases unavailable.”

For the list tile, a sufficient proposed summary is:

> Support-ticket evaluation set  
> 120 cases · evaluation · private

A reader can distinguish “I understand how this worked” from “I can rerun it exactly.”

## Source guide

### Frameworks and specifications

- [Datasheets for Datasets — Gebru et al.](https://arxiv.org/html/1803.09010v8): lifecycle questions, sensitive data and explicit unknowns.
- [Data Statements — Bender and Friedman](https://aclanthology.org/Q18-1041/): language, populations, curation and generalisation.
- [Data Cards — Pushkarna, Zaldivar and Kjartansson](https://dl.acm.org/doi/fullHtml/10.1145/3531146.3533231): guided blocks, factual versus interpretive content, qualitative evaluation.
- [Hugging Face dataset-card documentation](https://huggingface.co/docs/hub/datasets-cards): README and structured metadata.
- [Croissant specification](https://github.com/mlcommons/croissant/blob/main/docs/croissant-spec.md): dataset/resource/field structure and requirements; requirements above refer to the verified 1.0 document.
- [schema.org Dataset](https://schema.org/Dataset), [DCAT 3](https://www.w3.org/TR/vocab-dcat-3/), and [Google Dataset structured-data guidance](https://developers.google.com/search/docs/appearance/structured-data/dataset): distinguish vocabulary, catalogue model and search-specific requirements.
- [Frictionless Data Package v1](https://specs.frictionlessdata.io/data-package/): verified required/recommended/optional package properties; not a claim about every later profile.

### Empirical research

- [Navigating Dataset Documentations in AI — Yang, Liang and Zou](https://arxiv.org/html/2401.13822v1): historical Hugging Face adoption, template completion and content analysis.
- [Completeness of Datasets Documentation on ML/AI Repositories](https://arxiv.org/html/2503.13463v1): 100-dataset cross-repository audit.
- [Understanding ML Practitioners’ Data Documentation… — Heger et al.](https://arxiv.org/abs/2206.02923): 14-practitioner qualitative study.
- [Understanding Implementation Challenges — Chang and Custis](https://conference2022.eaamo.org/papers/chang-17.pdf): 24-practitioner interview study.
- [Retrospective Datasheet for BookCorpus — Bandy and Vincent](https://datasets-benchmarks-proceedings.neurips.cc/paper/2021/file/54229abfcfa5649e7003b83dd4755294-Paper-round1.pdf): documentation-debt case study.
- [Dataset Debt in Biomedical Language Modeling — Fries et al.](https://aclanthology.org/2022.bigscience-1.10/): 167-dataset curation effort; access and licensing gaps.
- [Leakage and the Reproducibility Crisis — Kapoor and Narayanan](https://www.cell.com/patterns/fulltext/S2666-3899(23)00159-9): literature review and reproduction study.

### Product documentation

- [Kaggle datasets](https://kaggle.com/docs/datasets) and [Usability Rating announcement](https://www.kaggle.com/discussions/product-feedback/93922).
- [W&B artifact lineage](https://docs.wandb.ai/models/artifacts/explore-and-traverse-an-artifact-graph.md) and [privacy/reference artifacts](https://docs.wandb.ai/models/artifacts/data-privacy-and-compliance.md).
- [LangSmith dataset UI](https://docs.langchain.com/langsmith/manage-datasets-in-application) and [changelog](https://docs.langchain.com/langsmith/changelog).
- [Airtable import](https://support.airtable.com/articles/9412806945-importing-third-party-data-into-airtable) and [CSV mapping/preview](https://support.airtable.com/articles/3067164948-csv-import-extension).
- [Observable’s September 2026 interface announcement](https://talk.observablehq.com/t/officially-announcing-the-new-observable/10782): qualification to older data-table-cell examples.
- [Atlan access policies](https://docs.atlan.com/product/capabilities/governance/access-control/data-policy) and [DataHub profiling](https://docs.datahub.com/docs/metadata-ingestion/docs/dev_guides/sql_profiles).

## Conclusion and limits

The most defensible design is a **hybrid record**: reference the actual input, derive its inspectable structure, and ask narrowly prompted questions about purpose, transformations and caveats. Retain free text for context and imperfect memory; do not make it carry exact identity, access state and every technical fact.

The evidence does not establish the best field order, disclosure defaults, character limit or completion rate for OpenBuilds. The live openbuilds.ai site could not be inspected successfully, so this is not an audit of its live interface. Product findings come from official documentation rather than hands-on testing. The proposed 448 px grouping, minimum-to-save rule and missing-state vocabulary should be validated with retrospective builders and readers attempting an actual rebuild.
