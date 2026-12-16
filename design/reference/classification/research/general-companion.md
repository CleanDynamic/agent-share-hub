# OpenBuilds classification audit: implementation companion

Research check date: 16 December 2026.

## What these files mean

This is a review-ready design proposal, NOT an assertion that the production site or any build was tested. The user supplied a written specification, not the database, code, traffic logs, complete synonyms or the legacy ID export.

* revised_values.csv: exhaustive retained-and-revised concept register for the supplied lists plus proposed additions. Rows include browse collections, specialist subjects, registry candidates, legacy-only values and detail metadata. They are NOT all equal-status public filters and should not all be displayed or made selectable. Apply the interface placement and applicability rules in the accompanying report.
* legacy_value_migration.csv: every supplied label occurrence including navigation parents, keyed by its original facet and human-readable path. actual_old_id is deliberately blank except for IDs explicitly evidenced in the brief. Bind production IDs by exporting the actual catalogue and joining on the original facet/path. Never deploy guessed slugs. new_ids are proposed identifiers, not discovered site IDs.
* rule_counterexamples.csv: constructed realistic positive/negative counterexamples and replacement predicates for the supplied derivation families, plus gap questions. These are specifications for regression tests, not measured error rates or production test results.

## Identifier and migration contract

New IDs are opaque-in-use identifiers. Even where readable, never regenerate them from renamed labels or hierarchy paths. Keep aliases. A repeated subject can have multiple broader relationships. Catalogue parent_label is an editorial browse path, not an identifier foreign key; resolve it into separate broader-relation records before deployment.

Every mapping is a concept migration only. It does NOT validate old build assignments. Recompute rule-derived assignments under new scoped rules. 'builder_review' means no automatic conversion to affirmative new facts. Multiple new_ids in one row are candidate split targets, NOT an instruction to select all of them. Preserve the old assertion with its original version and evidence until resolved.

Deprecated legacy-age and legacy-cost-band entries must not be selectable or searchable as current claims. cost-status is record completeness, not a discovery property. interaction and architecture are detail properties. Task group roots are navigation collections. Organisation size is optional structured metadata: prefer numeric headcount to arbitrary micro/small/large boundaries. The source lists did not specify which Field parents were selectable; the proposal allows broad subject selection without forcing a leaf.

Tools originally labelled Claude, Gemini and DeepSeek are deliberately separate application and model-family IDs. All 154 original registry occurrences are preserved as candidates, NOT independently authenticated current products. Ambiguous names, vendor surface, endpoint, aliases, versions, retirement and capabilities need a separate registry audit. Product terms/pricing and model capabilities change. Record effective dates and checked dates.

## Evidence states and scopes

Assertion: facet, value, subject_ref, scope (authoring/deliverable/reproduction), route_id, phase, fact_kind (declared/configured/observed), evidence_refs, rule_id, rule_version, taxonomy_version, asserted_at, checked_at, completeness, contest_status.

completeness: stated, not_stated, not_applicable, not_shared. Conflicting evidence is separate from missing evidence. A blank is never false. A configured gate is not proof of human review; a screenshot is not an output artifact unless designated as such.

Any derived assertion may be corrected or contested. A builder declaration can supply missing purpose and reproduction facts. Contradictions retain the original evidence and disable an unsupported categorical badge. Show 'Builder says ...; recorded configuration shows ...' rather than claiming verification.

## Minimum new tile facts

Every tile: subject_ref, scope, lifecycle_state, provenance and optional run_ref.
Artifact: artifact_kind, created_or_adapted_here, deliverable, component_of, formats, supported_platforms, licence_refs.
Operation: operation_kind, actor_kind, inputs, outputs, executed/configured/planned, runtime, tool_refs, model_refs.
Model: publisher, family, exact_requested_id, exact_resolved_id if exposed, version/revision, serving_endpoint, weights_access, model_licence.
Agent: definition_ref, controller_kind, parent_definition_ref, permissions, action_classes, configuration vs run distinction.
Gate: approver_kind, blocking, covered_action_refs, scope, bypass_paths, decision, occurred_at.
Check: evaluator_kind, evaluation_target, criteria, coverage, planned_or_performed, result_ref.
Retrieval: method (keyword/vector/hybrid/graph/other), query_ref, corpus_refs, candidate_refs, downstream_model_input_refs.
Reproduction route: required/optional steps and alternatives, prerequisites, setup_actions, code_changes_required, domain_expertise, cost components and workload.
Cost component: amount/range, ISO currency, unit, quantity, period, workload, required_or_optional, fixed_or_metered, tax inclusion, dated source, existing_entitlement, cost_stage (rebuild/run/use), completeness and exclusions.

## Limits of the evidence

Interface availability is not behavioural usage evidence. No cross-platform public filter click/conversion study was established. Proposed card priorities, selection caps, reveal counts and additions are product hypotheses. No optimal universal number of facets is established. No claim that every comparator requested in the brief was exhaustively code-crosswalked is made. The report differentiates fully used comparators from supplementary comparators with gaps.

External citations in these files refer to the inline sources of the accompanying research report; design choices are proposals, not requirements imposed by those sources. The original catalogue is user-provided evidence [file:1].
