/* CL-01 Part 3: what an old id becomes (Decision 6 and 7). Nothing reads these yet.

   A hand list of the 77 rows of `design/reference/classification/register/migration.csv` whose id does not simply carry
   on: the splits, the values moved to another list, and the values kept only to label old builds. CL-03 replaces it with
   the generated data, read from that file. The other 626 rows keep their id (kept, regrouped, renamed or moved within
   their list), so they are neither legacy nor have successors.

   A successor in another list is written `<list>:<id>` there; here it is split into its list and id. Lists the code
   does not have yet (`payment`, `ai-function`, `execution`) are plain strings until CL-03 and CL-04 make them. */

import type { Facet } from "./taxonomy";

/** Where an old value may go: a list (today's facet, or a list CL-03 adds) and an id in it. */
export interface Successor {
  list: string;
  id: string;
}

/** [list, old id, successors as the register writes them]. Every row is kept only to label old builds. */
const CHANGED: readonly (readonly [Facet, string, readonly string[]])[] = [
  ["field", "software.backend-and-apis.rest-and-graphql-apis", ["software.backend-and-apis.rest-apis", "software.backend-and-apis.graphql-apis"]],
  ["field", "ai-ml.inference.batching-and-caching", ["ai-ml.inference.batching-and-scheduling", "ai-ml.inference.inference-caching"]],
  ["field", "blockchain.consensus-and-distributed-systems", ["infra.distributed-systems"]],
  ["built", "spreadsheet-or-data-model", ["spreadsheet", "data-schema-or-analytical-model"]],
  ["technique", "single-agent", []],
  ["technique", "classification", ["ai-function:classification"]],
  ["technique", "extraction", ["ai-function:information-extraction"]],
  ["modality", "text-to-text", []],
  ["modality", "text-to-code", []],
  ["modality", "text-to-image", []],
  ["modality", "image-to-text", []],
  ["modality", "text-to-video", []],
  ["modality", "speech-to-text", []],
  ["modality", "text-to-speech", []],
  ["modality", "document-to-data", []],
  ["modality", "data-to-report", []],
  ["modality", "multimodal", []],
  ["method", "local-models", ["execution:on-your-device"]],
  ["setting", "personal", []],
  ["setting", "personal.personal-use", []],
  ["setting", "personal.hobby", []],
  ["setting", "personal.family", []],
  ["setting", "education", []],
  ["setting", "education.school-teacher", []],
  ["setting", "education.lecturer", []],
  ["setting", "education.school-student", []],
  ["setting", "education.undergraduate-student", []],
  ["setting", "education.postgraduate-student", []],
  ["setting", "education.self-taught-learner", []],
  ["setting", "research", []],
  ["setting", "research.academic-research", []],
  ["setting", "research.clinical-research", []],
  ["setting", "research.industry-research-and-development", []],
  ["setting", "research.independent-research", []],
  ["setting", "work", []],
  ["setting", "work.sole-trader-or-freelancer", []],
  ["setting", "work.small-business", []],
  ["setting", "work.large-organisation", []],
  ["setting", "work.agency", []],
  ["setting", "public-and-community", []],
  ["setting", "public-and-community.public-sector", []],
  ["setting", "public-and-community.charity", []],
  ["setting", "public-and-community.community-group", []],
  ["role", "made-with-ai", []],
  ["role", "runs-on-ai", []],
  ["role", "both", []],
  ["skill", "no-coding", []],
  ["skill", "some-setup", []],
  ["skill", "writing-code", []],
  ["data", "public-data-only", []],
  ["data", "anonymised-personal-data", []],
  ["data", "personal-data", []],
  ["data", "health-data", []],
  ["data", "student-or-child-data", []],
  ["data", "financial-data", []],
  ["data", "confidential-business-data", []],
  ["oversight", "every-output-reviewed", []],
  ["oversight", "spot-checks", []],
  ["oversight", "no-review", []],
  ["oversight", "approved-before-continuing", []],
  ["age", "all-ages", []],
  ["age", "13-and-over", []],
  ["age", "18-and-over", []],
  ["cost", "free-plans-are-enough", ["payment:no-paid-service-required"]],
  ["cost", "needs-a-paid-plan", ["payment:paid-subscription-required"]],
  ["cost", "extra-usage-under-10-a-month", []],
  ["cost", "extra-usage-10-to-50-a-month", []],
  ["cost", "extra-usage-over-50-a-month", []],
  ["cost", "cost-not-stated", []],
  ["stack", "ai-applications", []],
  ["stack", "models", []],
  ["stack", "languages", []],
  ["stack", "frameworks", []],
  ["stack", "ai-frameworks", []],
  ["stack", "data-storage", []],
  ["stack", "cloud", []],
  ["stack", "applications", []],
];

const key = (list: string, id: string) => `${list}:${id}`;

const BY_KEY: ReadonlyMap<string, readonly Successor[]> = new Map(
  CHANGED.map(([list, id, next]) => [
    key(list, id),
    next.map((one) => {
      const colon = one.indexOf(":");
      return colon >= 0 ? { list: one.slice(0, colon), id: one.slice(colon + 1) } : { list, id: one };
    }),
  ]),
);

/**
 * The values a split or moved old value may become, for the builder to choose from (a split never selects them all).
 * Empty for an id that carries on as it is, and for one whose successor is worked out again rather than chosen.
 */
export function successorsOf(list: Facet, id: string): Successor[] {
  return [...(BY_KEY.get(key(list, id)) ?? [])];
}

/** True for a value kept only to label old builds: never offered, suggested or searched (Decision 7, and every split). */
export function isLegacy(list: Facet, id: string): boolean {
  return BY_KEY.has(key(list, id));
}
