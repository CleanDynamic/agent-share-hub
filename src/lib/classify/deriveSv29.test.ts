// SV-29 P7: Techniques worked out from the pipeline and evaluation fields.

import { describe, expect, it } from "vitest";

import { productCategoriesTree } from "@/dev/fixtures/pipeline/product-categories";
import { supportBotEvalsTree } from "@/dev/fixtures/pipeline/support-bot-evals";
import { buildSteps } from "@/lib/build/graph";
import type { NodeTree } from "@/lib/build/types";

import { deriveClassification } from "./derive";
import { TECHNIQUE_VALUES } from "./taxonomy";

let counter = 0;
const node = (type: string, payload: Record<string, unknown> = {}): NodeTree => {
  counter += 1;
  return { id: `s${counter}`, build_id: "b1", type, title: null, payload, position: counter, parent_id: null, source_ref: null, is_gap: false, created_at: "2026-10-30T00:00:00Z", children: [] } as unknown as NodeTree;
};
const decision = (extra: Record<string, unknown> = {}, types: string[] = ["choice"]) => node("decision", { provider: "x", model: "y", questions: types.map((type, i) => ({ id: `q${i}`, type, instructions: "?", ...(type === "choice" ? { options: [{ key: "a" }, { key: "b" }] } : null) })), ...extra });
const techniques = (tree: NodeTree[]): string[] => deriveClassification(buildSteps(tree), { tree }).derived.technique?.values ?? [];

describe("the Zero-shot and Reranking values", () => {
  it("are in the taxonomy, with their alternative words", () => {
    // CL-03: the register's plain labels; the old labels are search terms.
    const labels = TECHNIQUE_VALUES.map((value) => value.label);
    expect(labels).toEqual(expect.arrayContaining(["Prompting without examples", "Reordering search results"]));
    const terms = (id: string) => TECHNIQUE_VALUES.find((value) => value.id === id)?.searchTerms.map((term) => term.toLowerCase());
    expect(terms("zero-shot")).toEqual(expect.arrayContaining(["zero-shot"]));
    expect(terms("reranking")).toEqual(expect.arrayContaining(["reranking", "rerank"]));
  });
});

describe("each row of the table", () => {
  it("a Retrieval tile with an embedding model is Embeddings (CL-10: a keyword search names none)", () => {
    expect(techniques([node("retrieval_config", { step: true, k: 5, embedding_model: "text-embedding-3-small" })])).toContain("embeddings");
    expect(techniques([node("retrieval_config", { step: true, k: 5 })])).not.toContain("embeddings");
  });
  it("a Decision with candidates_from is Reranking", () => {
    expect(techniques([decision({ candidates_from: { step: "r", k: 30 } })])).toContain("reranking");
    expect(techniques([decision()])).not.toContain("reranking");
  });
  it("a Decision's questions name no task: Classify and Extract are the builder's to say (CL-10)", () => {
    for (const type of ["choice", "multi", "extract"]) {
      const got = techniques([decision({}, [type])]);
      expect(got).not.toContain("classification");
      expect(got).not.toContain("extraction");
    }
  });
  it("a Decision is Structured output", () => {
    expect(techniques([decision({}, ["yesno"])])).toContain("structured-output");
  });
  it("adaptation zero_shot is Zero-shot, few_shot Few-shot examples and fine_tuned nothing (CL-10: it was tuned elsewhere)", () => {
    expect(techniques([decision({ adaptation: { kind: "zero_shot" }, examples: [{ input: "a", output: "b" }] })])).toEqual(expect.arrayContaining(["zero-shot"]));
    expect(techniques([decision({ adaptation: { kind: "zero_shot" }, examples: [{ input: "a", output: "b" }] })])).not.toContain("few-shot-examples");
    expect(techniques([decision({ adaptation: { kind: "few_shot", examples_in_prompt: true }, examples: [{ input: "a", output: "b" }] })])).toContain("few-shot-examples");
    expect(techniques([decision({ adaptation: { kind: "fine_tuned", base_model: "gemma" } })])).not.toContain("fine-tuning");
  });
  it("a Check with rows, graders or a CI gate is Evaluations", () => {
    expect(techniques([node("eval_run", { tested: "x", passing: "y", scoring: { how: "ab" }, rows: [{ kind: "approach", label: "A" }, { kind: "approach", label: "B" }] })])).toContain("evaluations");
    expect(techniques([node("eval_run", { tested: "x", passing: "y", graders: [{ name: "g", kind: "built_in", sees: [], covers: [] }] })])).toContain("evaluations");
    expect(techniques([node("eval_run", { tested: "x", passing: "y", gate: { runs_in: "ci", on: "merge", rule: { kind: "any_regression" }, runs: 1 } })])).toContain("evaluations");
  });
});

describe("Retrieval (RAG)", () => {
  it("is absent for the product categories fixture, whose candidates feed a Decision", () => {
    const got = techniques(productCategoriesTree);
    expect(got).toEqual(expect.arrayContaining(["embeddings", "reranking", "structured-output", "zero-shot", "evaluations"]));
    expect(got).not.toContain("retrieval-rag");
  });
  it("is derived when what a Retrieval tile finds feeds an agent that writes text", () => {
    expect(techniques(supportBotEvalsTree)).toContain("retrieval-rag");
  });
});
