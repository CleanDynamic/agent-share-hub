/* CA-16 P1: the classification lists, in one versioned module.

   THE REGISTER (CL-03). Field, Task, What was built, Techniques, Build method, Autonomy and Tools and stack are built from
   `data/register.generated.ts`, which `scripts/classify/build-register.ts` writes from `data/register.csv`. To add, rename
   or move one of their values, change the CSV and run the script; never write a value here. A renamed value shows its new
   label and keeps its old one as a search term. A row whose note says "A heading" and that has values under it is never
   chosen, and nor is a parent the register names without a row of its own. A `legacy` row, and an old id the register no
   longer holds, stays readable on old builds and is never offered, suggested or searched (`legacy: true`).

   The other lists (Setting, Role of AI, Modality, Data handled, Human oversight, Age suitability, Skill needed, Cost to use)
   are still blocks of indented text below: old builds hold them. CL-04 adds the register's new lists beside them
   (`RECORD_LISTS`, `LISTS`), which the record's answers use. One value per line;
   indent two spaces to put a value under the one above it; ` | ` starts its search terms, comma separated; `#slug` sets
   its id segment. When the lists grow, raise TAXONOMY_VERSION by one.

   IDS NEVER CHANGE (CL-01, Decision 6). Builds store ids, so once written an id is fixed. Never read a parent from an id:
   walk `parent` (and `parents`, a value's extra browse headings) with `ancestorsOf`. `frozenIds.ts` holds every id that must stay.

   Product names never appear in the Field list; they live in Tools and stack. */

import { TOOLS, spellingsOf as toolSpellingsOf, type LogoKey, type Tool } from "@/lib/tools/registry";

import { MIGRATION_ROWS, REGISTER_ROWS, type MigrationRow, type RegisterRow, type RegisterShown } from "./data/register.generated";

export const TAXONOMY_VERSION = 2;

export type Facet =
  | "field"
  | "task"
  | "setting"
  | "built"
  | "role"
  | "technique"
  | "modality"
  | "method"
  | "autonomy"
  | "stack"
  | "data"
  | "oversight"
  | "age"
  | "skill"
  | "cost";

/** CL-04: the register's lists that the record adds (Decision 5, 8, 14, 15, 16). Their keys are the register's own `list`
    names, so a facet key is `<list>:<id>` (`use-context:work`). `record.test.ts` checks this is every register list the
    15 lists above do not hold. They are not in `FACETS`: the screens that read `FACETS` stay as they are until CL-07. */
export const RECORD_LISTS = [
  "accessibility", "ai-function", "ai-interaction", "ai-making", "ai-when-used", "app-pattern", "audience", "backbone",
  "based-on", "code-changes", "compute", "content-notices", "deployment", "generative-process", "information",
  "information-route", "information-sources", "input", "lifecycle", "model-access", "organisation-type", "output",
  "parameter-organisation", "payment", "rebuild-time", "research-context", "reuse-terms", "review", "sensitive-use",
  "sequence-structure", "setup", "stage", "tool-role", "use-context", "where-it-ran",
] as const;
export type RecordList = (typeof RECORD_LISTS)[number];

/** Any list a value can sit in: the 15 lists, and the record's. */
export type List = Facet | RecordList;

export interface TaxonomyValue {
  /** A lowercase dotted slug, unique within its facet. Stored with the value and fixed once written: never read a parent from it. */
  id: string;
  label: string;
  facet: List;
  /** The id of the heading it sits under, or null for a root. */
  parent: string | null;
  /** CL-01: extra headings it can also be browsed under (Decision 1). Their ids, never its own path. */
  parents?: string[];
  /** CL-03: the terms people type for it, from the register's `search_terms` (the specialist term, the other wording, the old label). Never its label. */
  searchTerms: string[];
  /** The same array as `searchTerms`, kept so older readers work. */
  synonyms: string[];
  /** Depth under its facet's roots; 0 for a root. */
  depth: number;
  /** A heading (a group in Task, Setting and Tools and stack) is never chosen itself. */
  selectable: boolean;
  /** Field only: the ids a search for this value also offers. */
  pointsTo: string[];
  /** Field only: "general" (Area › Field) or "technical" (Domain › Subdomain › Niche). */
  branch?: "general" | "technical";
  /** LG-03, Tools and stack only: the key `ModelMark` draws before the name; null shows the name alone. */
  logo?: LogoKey | null;
  /** CL-03, register lists only: where it is offered (Decision 11). */
  shown?: RegisterShown;
  /** CL-03, register lists only: `builder` (suggestions only) or `both` (worked out from steps, and correctable). Null for a heading. */
  assigned?: RegisterRow["assigned"];
  /** CL-03, register lists only: the audit's rule for working it out. */
  rule?: string;
  /** CL-03: kept only to label old builds. Never offered, suggested or searched, and never `selectable`. */
  legacy?: true;
}

/** What each list is called on screen: the CL series' words. An old list takes the name of the one that replaced it. */
export const FACET_LABEL: Record<Facet, string> = {
  field: "Subject",
  task: "Task",
  setting: "Use context",
  built: "Result",
  role: "AI to make it",
  technique: "Techniques",
  modality: "Inputs and outputs",
  method: "How it was built",
  autonomy: "Actions without approval",
  stack: "Tools",
  data: "Information",
  oversight: "Review",
  age: "Content notices",
  skill: "Code changes",
  cost: "Paid service",
};

export const slugOf = (label: string): string =>
  label
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

interface ParseOptions {
  /** Whether a line with children is a heading that cannot be chosen. */
  headings: boolean;
  branch?: (rootId: string) => "general" | "technical";
}

/** `Label {id}`: an id written out, kept whatever heading the line sits under. */
const EXPLICIT_ID = /\s\{([a-z0-9]+(?:-[a-z0-9]+)*(?:\.[a-z0-9]+(?:-[a-z0-9]+)*)*)\}$/;

/** Reads one block of indented text into values. Exported for the id tests only. */
export function parse(facet: Facet, block: string, options: ParseOptions): TaxonomyValue[] {
  const out: TaxonomyValue[] = [];
  const stack: TaxonomyValue[] = [];
  const lines = block.split("\n").filter((line) => line.trim() !== "");
  const indentOf = (line: string) => (line.length - line.trimStart().length) / 2;

  lines.forEach((line, index) => {
    const depth = indentOf(line);
    let body = line.trim();
    let synonyms: string[] = [];
    const bar = body.indexOf(" | ");
    if (bar >= 0) {
      synonyms = body
        .slice(bar + 3)
        .split(",")
        .map((word) => word.trim())
        .filter(Boolean);
      body = body.slice(0, bar).trim();
    }
    let explicit = "";
    const given = EXPLICIT_ID.exec(body);
    if (given) {
      explicit = given[1];
      body = body.slice(0, given.index).trim();
    }
    let slug = "";
    const hash = body.indexOf(" #");
    if (hash >= 0) {
      slug = body.slice(hash + 2).trim();
      body = body.slice(0, hash).trim();
    }
    stack.length = depth;
    const parent = depth > 0 ? stack[depth - 1] : null;
    const next = lines[index + 1];
    const hasChildren = next !== undefined && indentOf(next) > depth;
    const segment = slug || slugOf(body);
    const value: TaxonomyValue = {
      id: explicit || (parent ? `${parent.id}.${segment}` : segment),
      label: body,
      facet,
      parent: parent ? parent.id : null,
      searchTerms: synonyms,
      synonyms,
      depth,
      selectable: !(options.headings && hasChildren),
      pointsTo: [],
      ...(options.branch ? { branch: options.branch(parent ? (stack[0] as TaxonomyValue).id : segment) } : null),
    };
    stack[depth] = value;
    out.push(value);
  });

  return out;
}

/* ── Setting (Group › Setting) ── */

const SETTINGS = `
Personal | individual
  Personal use | for myself, own use
  Hobby | hobbyist, side project
  Family | family use, household
Education | learning
  School teacher | teacher, school staff
  Lecturer | university teacher, professor, academic teaching
  School student | pupil, GCSE student, A level student
  Undergraduate student | undergraduate, uni student, dissertation
  Postgraduate student | postgraduate, masters, PhD, dissertation
  Self-taught learner | self taught, autodidact, bootcamp
Research | researchers
  Academic research | university research, academia
  Clinical research | clinical trials, medical research
  Industry research and development | R&D, industry R&D
  Independent research | independent researcher, citizen science
Work | professional
  Sole trader or freelancer | freelancer, sole trader, self-employed
  Small business | SME, small company, startup
  Large organisation | enterprise, corporate, large company
  Agency | consultancy, studio
Public and community | civic
  Public sector | government, NHS, council
  Charity | nonprofit, non-profit
  Community group | club, society, volunteers
`;

const ROLE = `
Made with AI | built with AI, AI-assisted
Runs on AI | powered by AI, AI inside
Both | made with and runs on AI
`;

const MODALITY = `
Text to text | text generation, LLM
Text to code | code generation
Text to image | image generation
Image to text | image captioning, vision
Text to video | video generation
Speech to text | transcription, ASR
Text to speech | TTS, voice synthesis
Document to data | document extraction, OCR
Data to report | reporting, data summary
Multimodal | mixed media, vision and text
`;

/* ── Data and oversight, and practicalities ── */

const DATA = `
Public data only | open data, no personal data
Anonymised personal data | anonymised data, de-identified
Personal data | PII, personal information
Health data | medical data, patient data
Student or child data | pupil data, children's data
Financial data | financial records, bank data
Confidential business data | confidential, commercial data, trade secrets
`;

const OVERSIGHT = `
Every output reviewed | all reviewed, human reviewed
Spot checks | sampling, spot-checked
No review | unreviewed, unsupervised
Approved before continuing | approval step, sign-off
`;

const AGE = `
All ages | any age, everyone
13 and over | 13+, teens
18 and over | 18+, adults only
`;

const SKILL = `
No coding | no-code, non-technical
Some setup | light setup, configuration
Writing code | developer, programming needed
`;

const COST = `
Free plans are enough | free, no cost, free tier
Needs a paid plan | paid, subscription
Extra usage under £10 a month | under 10 pounds, cheap
Extra usage £10 to £50 a month | 10 to 50 pounds
Extra usage over £50 a month | over 50 pounds, expensive
Cost not stated | unknown cost
`;

/* ── The lists the register holds (CL-03) ── */

/** The lists built from `register.generated.ts`. The others keep their text above until CL-04 splits them into the register's new lists. */
export const REGISTER_FACETS: readonly Facet[] = ["field", "task", "built", "technique", "method", "autonomy", "stack"];

/** Field entry points: a search for the first also offers the values named. Kept from the text lists, which the register has no column for. */
const ENTRY_POINTS: Readonly<Record<string, readonly string[] | "technical-roots">> = {
  "maths-data": ["data", "sci-computing", "formal"],
  engineering: "technical-roots",
};

/** Lower case with spaces, dots, dashes and underscores removed: how two spellings of one product are matched. */
const squash = (raw: string): string => raw.toLowerCase().replace(/[\s._-]+/g, "");

/** A label for a heading the register names only as a parent: its children's note says `Group: <label>`. */
const GROUP_NOTE = /^Group:\s*(.+)$/;
/** A value also browsed under another heading: `Also under: <heading label>`. */
const ALSO_UNDER = /^Also under:\s*(.+)$/;

/** The old labels of today's ids, by list and id: a renamed value's old label becomes a search term. */
const OLD_LABEL: ReadonlyMap<string, string> = new Map(MIGRATION_ROWS.map((row) => [`${row.list}:${row.oldId}`, row.oldLabel]));

/** True for an old id that is kept only to label old builds: a split, a move to another list, an old heading, an old band. */
export const isReadableOnly = (row: MigrationRow): boolean => !/^(kept|regrouped|moved|added)$|^renamed: |^label changes;/.test(row.outcome);

/** Every value of one list from the register, then the old ids the register no longer holds, kept to label old builds. */
function registerValues(facet: List): TaxonomyValue[] {
  const rows = REGISTER_ROWS.filter((row) => row.list === facet);
  const ids = new Set(rows.map((row) => row.id));
  const hasChildren = new Set(rows.flatMap((row) => (row.parent ? [row.parent] : [])));
  const out: TaxonomyValue[] = [];
  const implied = new Set<string>();
  for (const row of rows) {
    // A parent with no row of its own is a heading; it goes in just before its first child.
    if (row.parent && !ids.has(row.parent) && !implied.has(row.parent)) {
      implied.add(row.parent);
      const named = rows.find((one) => one.parent === row.parent && GROUP_NOTE.test(one.note));
      const none: string[] = [];
      out.push({ id: row.parent, label: named ? GROUP_NOTE.exec(named.note)![1].trim() : row.parent, facet, parent: null, searchTerms: none, synonyms: none, depth: 0, selectable: false, pointsTo: [], shown: row.shown, assigned: null });
    }
    const old = OLD_LABEL.get(`${facet}:${row.id}`);
    const searchTerms = [...row.searchTerms];
    if (old && old.toLowerCase() !== row.label.toLowerCase() && !searchTerms.some((term) => term.toLowerCase() === old.toLowerCase())) searchTerms.push(old);
    const heading = (facet === "stack" && row.parent === null) || (row.note.startsWith("A heading") && hasChildren.has(row.id));
    const legacy = row.shown === "legacy";
    out.push({
      id: row.id,
      label: row.label,
      facet,
      parent: row.parent,
      searchTerms,
      synonyms: searchTerms,
      depth: 0,
      selectable: !heading && !legacy,
      pointsTo: [],
      shown: row.shown,
      assigned: row.assigned,
      rule: row.rule,
      ...(legacy ? { legacy: true as const } : null),
    });
  }
  // Extra browse headings, named by label in the note.
  for (const row of rows) {
    const also = ALSO_UNDER.exec(row.note);
    if (!also) continue;
    const heading = out.find((value) => value.label === also[1].trim() && !value.selectable);
    const value = out.find((one) => one.id === row.id);
    if (heading && value) value.parents = [heading.id];
  }
  // Old ids the register no longer holds in this list: readable on old builds, never offered (Decision 6 and 7).
  for (const row of MIGRATION_ROWS) {
    if (row.list !== facet || ids.has(row.oldId) || implied.has(row.oldId) || !isReadableOnly(row)) continue;
    const successor = row.newIds.find((one) => !one.includes(":") && ids.has(one));
    const parent = successor ? (rows.find((one) => one.id === successor)?.parent ?? null) : null;
    const none: string[] = [];
    out.push({ id: row.oldId, label: row.oldLabel, facet, parent, searchTerms: none, synonyms: none, depth: 0, selectable: false, pointsTo: [], shown: "legacy", assigned: null, legacy: true });
  }
  const byId = new Map(out.map((value) => [value.id, value]));
  for (const value of out) {
    let depth = 0;
    let at = value.parent ? byId.get(value.parent) : undefined;
    while (at && depth < 10) {
      depth += 1;
      at = at.parent ? byId.get(at.parent) : undefined;
    }
    value.depth = depth;
  }
  return out;
}

function fieldValues(): TaxonomyValue[] {
  const values = registerValues("field");
  const byId = new Map(values.map((value) => [value.id, value]));
  const rootOfValue = (value: TaxonomyValue) => {
    let at = value;
    while (at.parent && byId.get(at.parent)) at = byId.get(at.parent)!;
    return at;
  };
  // A root's source says which branch it heads: the technical audit's domains, or the general areas.
  const source = new Map(REGISTER_ROWS.filter((row) => row.list === "field").map((row) => [row.id, row.source]));
  for (const value of values) value.branch = source.get(rootOfValue(value).id) === "technical" ? "technical" : "general";
  const technicalRoots = values.filter((value) => value.parent === null && value.branch === "technical" && !value.legacy).map((value) => value.id);
  for (const [id, targets] of Object.entries(ENTRY_POINTS)) {
    const value = byId.get(id);
    if (value) value.pointsTo = (targets === "technical-roots" ? technicalRoots : [...targets]).filter((target) => byId.has(target));
  }
  return values;
}

/* ── Tools and stack: the registry's own apps and models, under the heading that fits ── */

/** A registry group's heading in the register, and the old group its ids were made under (an id, once written, stays). */
const HEADING_OF_TOOL_GROUP: Readonly<Record<string, { heading: string; idGroup: string }>> = {
  chat: { heading: "ai-applications-and-harnesses", idGroup: "ai-applications" },
  coding: { heading: "ai-applications-and-harnesses", idGroup: "ai-applications" },
  builders: { heading: "ai-applications-and-harnesses", idGroup: "ai-applications" },
  agents: { heading: "ai-applications-and-harnesses", idGroup: "ai-applications" },
  image: { heading: "ai-applications-and-harnesses", idGroup: "ai-applications" },
  video: { heading: "ai-applications-and-harnesses", idGroup: "ai-applications" },
  audio: { heading: "ai-applications-and-harnesses", idGroup: "ai-applications" },
  notes: { heading: "ai-applications-and-harnesses", idGroup: "ai-applications" },
  design: { heading: "ai-applications-and-harnesses", idGroup: "ai-applications" },
  automation: { heading: "workflow-automation", idGroup: "applications" },
  other: { heading: "business-applications-and-integrations", idGroup: "applications" },
  services: { heading: "business-applications-and-integrations", idGroup: "applications" },
  "runtime-decisions": { heading: "decision-and-extraction-services", idGroup: "ai-frameworks" },
  "runtime-context": { heading: "context-management", idGroup: "ai-frameworks" },
  "runtime-frameworks": { heading: "ai-libraries-and-orchestration", idGroup: "ai-frameworks" },
  "runtime-tracing": { heading: "evaluation-and-observability", idGroup: "ai-frameworks" },
};
const OTHER_TOOLS = HEADING_OF_TOOL_GROUP.other;
/** RT-09: an app or service that serves models (jobs 2 and 6) goes under the register's own heading for those. */
const MODEL_SERVICES = { heading: "model-apis-gateways-and-inference-providers", idGroup: "applications" };
const headingOf = (tool: Tool) => (tool.group === "services" && tool.jobs.some(({ job }) => job === 2 || job === 6) ? MODEL_SERVICES : (HEADING_OF_TOOL_GROUP[tool.group] ?? OTHER_TOOLS));

/** The heading the register files model families under: a registry app with a model's name is still its own entry. */
const MODEL_HEADING = "model-families";

/** LG-03: the base list's logos, from `design/reference/logos/logos.csv` (one row per label; Claude and Gemini share theirs across
    groups). `null` is a row marked missing: its name stands alone. Any other value takes the logo of the registry tool of its name. */
const STACK_LOGOS: Readonly<Record<string, LogoKey | null>> = {
  ChatGPT: "openai", Claude: "claude-color", Gemini: "gemini-color", Lovable: "lovable-color", Cursor: "cursor",
  "Claude Code": "claudecode-color", v0: "v0", Bolt: "bolt-color", GPT: "openai", Llama: "meta-color",
  Mistral: "mistral-color", Qwen: "qwen-color", DeepSeek: "deepseek-color", Whisper: "openai",
  "Stable Diffusion": "stability-color", Flux: "flux", Python: "python", TypeScript: "typescript-icon",
  JavaScript: "javascript", Rust: "rust", Go: "go", Java: "java", Kotlin: "kotlin-icon", Swift: "swift", C: "c",
  "C++": "c-plusplus", "C#": "c-sharp", R: "r-lang", SQL: null, Julia: "julia", Solidity: "solidity", React: "react",
  "Next.js": "nextjs-icon", Vue: "vue", Svelte: "svelte-icon", "React Native": "react", Flutter: "flutter-icon",
  Django: "django-icon", FastAPI: "fastapi-icon", Rails: "rubyonrails", Laravel: "laravel", Unity: "unity",
  "Unreal Engine": "unrealengine-icon", Godot: "godot-icon", PyTorch: "pytorch-icon", TensorFlow: "tensorflow",
  JAX: "jax", Transformers: "huggingface-color", LangChain: "langchain-color", LangGraph: "langgraph-color",
  LlamaIndex: "llamaindex-color", DSPy: "dspy", CrewAI: "crewai-color", Ollama: "ollama", vLLM: "vllm-color",
  PostgreSQL: "postgresql", Supabase: "supabase-icon", MongoDB: "mongodb-icon", Redis: "redis", SQLite: "sqlite",
  DuckDB: "duckdb-icon", BigQuery: "googlebigquery", Snowflake: "snowflake-color", pgvector: null,
  Pinecone: "pinecone-icon", Qdrant: "qdrant-icon", AWS: "aws-color", "Google Cloud": "googlecloud-color",
  Azure: "azure-color", Vercel: "vercel", Cloudflare: "cloudflare-color", Docker: "docker-icon",
  Kubernetes: "kubernetes", Terraform: "terraform-icon", "GitHub Actions": "github-actions", n8n: "n8n-color",
  Zapier: "zapier-color", Make: "make-color", Shopify: "shopify", Stata: null, Excel: "microsoft-color",
  "Google Classroom": "googleclassroom", Arduino: "arduino", "Raspberry Pi": null, "ROS 2": "ros", CUDA: "nvidia-color",
};

const spellingsOf = (tool: Tool): string[] => [tool.id, ...toolSpellingsOf(tool)].map(squash);

function stackValues(): TaxonomyValue[] {
  const toolOf = (label: string) => TOOLS.find((tool) => spellingsOf(tool).includes(squash(label)));
  const base = registerValues("stack").map((value) => (value.selectable ? { ...value, logo: value.label in STACK_LOGOS ? STACK_LOGOS[value.label] : (toolOf(value.label)?.logo ?? null) } : value));
  const named = base.filter((value) => value.parent !== null && !value.legacy);
  const extra: TaxonomyValue[] = [];
  for (const tool of TOOLS) {
    const spellings = spellingsOf(tool);
    // Already listed under any heading but the model families: the registry entry is that product.
    if (named.some((value) => value.parent !== MODEL_HEADING && spellings.includes(squash(value.label)))) continue;
    const { heading, idGroup } = headingOf(tool);
    const id = `${idGroup}.${tool.id}`;
    if (base.some((value) => value.id === id) || extra.some((value) => value.id === id)) continue;
    const searchTerms = toolSpellingsOf(tool).slice(1).filter((alias) => alias.toLowerCase() !== tool.name.toLowerCase());
    extra.push({ id, label: tool.name, facet: "stack", parent: heading, searchTerms, synonyms: searchTerms, depth: 1, selectable: true, pointsTo: [], logo: tool.logo, shown: "first", assigned: "both" });
  }
  return [...base, ...extra];
}

const plain = (facet: Facet, block: string) => parse(facet, block, { headings: false });

export const FIELD_VALUES: readonly TaxonomyValue[] = fieldValues();
export const TASK_VALUES: readonly TaxonomyValue[] = registerValues("task");
export const SETTING_VALUES: readonly TaxonomyValue[] = parse("setting", SETTINGS, { headings: true });
export const BUILT_VALUES: readonly TaxonomyValue[] = registerValues("built");
export const ROLE_VALUES: readonly TaxonomyValue[] = plain("role", ROLE);
export const TECHNIQUE_VALUES: readonly TaxonomyValue[] = registerValues("technique");
export const MODALITY_VALUES: readonly TaxonomyValue[] = plain("modality", MODALITY);
export const METHOD_VALUES: readonly TaxonomyValue[] = registerValues("method");
export const AUTONOMY_VALUES: readonly TaxonomyValue[] = registerValues("autonomy");
export const STACK_VALUES: readonly TaxonomyValue[] = stackValues();
export const DATA_VALUES: readonly TaxonomyValue[] = plain("data", DATA);
export const OVERSIGHT_VALUES: readonly TaxonomyValue[] = plain("oversight", OVERSIGHT);
export const AGE_VALUES: readonly TaxonomyValue[] = plain("age", AGE);
export const SKILL_VALUES: readonly TaxonomyValue[] = plain("skill", SKILL);
export const COST_VALUES: readonly TaxonomyValue[] = plain("cost", COST);

/** Every list, by facet. */
export const TAXONOMY: Readonly<Record<Facet, readonly TaxonomyValue[]>> = {
  field: FIELD_VALUES,
  task: TASK_VALUES,
  setting: SETTING_VALUES,
  built: BUILT_VALUES,
  role: ROLE_VALUES,
  technique: TECHNIQUE_VALUES,
  modality: MODALITY_VALUES,
  method: METHOD_VALUES,
  autonomy: AUTONOMY_VALUES,
  stack: STACK_VALUES,
  data: DATA_VALUES,
  oversight: OVERSIGHT_VALUES,
  age: AGE_VALUES,
  skill: SKILL_VALUES,
  cost: COST_VALUES,
};

export const FACETS = Object.keys(TAXONOMY) as Facet[];

/** CL-04: a list's name where no word for it is written yet: its key in sentence case, with the series' words where they differ. */
const RECORD_LIST_WORDS: Readonly<Partial<Record<RecordList, string>>> = {
  "ai-function": "AI function",
  "ai-interaction": "AI interaction",
  "ai-making": "AI to make it",
  "ai-when-used": "AI when used",
  input: "Inputs",
  output: "Outputs",
  payment: "Paid service",
  "model-access": "Weights access",
};

/** CL-04: the record's lists, read from the register. */
export const RECORD_TAXONOMY: Readonly<Record<RecordList, readonly TaxonomyValue[]>> = Object.fromEntries(RECORD_LISTS.map((list) => [list, registerValues(list)])) as unknown as Record<RecordList, readonly TaxonomyValue[]>;

/** Every list, the 15 and the record's. */
export const LISTS: Readonly<Record<List, readonly TaxonomyValue[]>> = { ...TAXONOMY, ...RECORD_TAXONOMY };

/** The name of any list. */
export const LIST_LABEL: Readonly<Record<List, string>> = {
  ...FACET_LABEL,
  ...(Object.fromEntries(RECORD_LISTS.map((list) => [list, RECORD_LIST_WORDS[list] ?? list.charAt(0).toUpperCase() + list.slice(1).replace(/-/g, " ")])) as Record<RecordList, string>),
};

export const isList = (key: string): key is List => Object.prototype.hasOwnProperty.call(LISTS, key);

/** The facets the maker sets in the Card; the rest are read from the build (and the maker can dispute some). */
export const DECLARED_FACETS: readonly Facet[] = ["field", "task", "setting", "data", "age", "stack"];
/** The facets that are worked out from the build. */
export const DERIVED_FACETS: readonly Facet[] = ["built", "role", "technique", "modality", "method", "autonomy", "stack", "oversight", "skill", "cost"];
/* CL-04 (Decision 10): every worked-out list can be corrected, with a reason. `DISPUTABLE_FACETS` is gone. */

const BY_KEY: ReadonlyMap<string, TaxonomyValue> = new Map((Object.keys(LISTS) as List[]).flatMap((list) => LISTS[list].map((value) => [`${list}:${value.id}`, value] as const)));

/** The value with this id in this facet, or null. */
export function valueOf(facet: List, id: string): TaxonomyValue | null {
  return BY_KEY.get(`${facet}:${id}`) ?? null;
}

export function isKnown(facet: List, id: string): boolean {
  return BY_KEY.has(`${facet}:${id}`);
}

/** The value whose label (or a synonym) is exactly this, ignoring case; null when none. */
export function valueByLabel(facet: List, text: string): TaxonomyValue | null {
  const key = text.trim().toLowerCase();
  if (!key) return null;
  return LISTS[facet].find((value) => value.label.toLowerCase() === key) ?? null;
}

/**
 * CL-01: the ids above `id` in a list, found by walking `parent` and then `parents` through `lookup`, never by reading
 * the id. Nearest first: its main parent's line up to the root, then each extra parent and its line. Each id once.
 */
export function ancestorsWithin(id: string, lookup: (id: string) => Pick<TaxonomyValue, "parent" | "parents"> | null | undefined): string[] {
  const out: string[] = [];
  const seen = new Set<string>([id]);
  const queue: string[] = [];
  const climb = (from: string) => {
    let current = lookup(from);
    while (current?.parent && !seen.has(current.parent)) {
      seen.add(current.parent);
      out.push(current.parent);
      queue.push(current.parent);
      current = lookup(current.parent);
    }
  };
  climb(id);
  queue.unshift(id);
  for (let at = 0; at < queue.length; at += 1) {
    for (const extra of lookup(queue[at])?.parents ?? []) {
      if (seen.has(extra)) continue;
      seen.add(extra);
      out.push(extra);
      queue.push(extra);
      climb(extra);
    }
  }
  return out;
}

/** The ids above this one, nearest first: its parent, then that one's parent, then any extra browse parents and theirs. */
export function ancestorsOf(id: string, facet: List = "field"): string[] {
  return ancestorsWithin(id, (one) => valueOf(facet, one));
}

/** The ids on the main line above this one only (`parent`, never `parents`), nearest first. */
function mainLineOf(id: string, facet: List): string[] {
  const out: string[] = [];
  let current = valueOf(facet, id);
  while (current?.parent && !out.includes(current.parent)) {
    out.push(current.parent);
    current = valueOf(facet, current.parent);
  }
  return out;
}

/** CL-01: the root a value sits under on its main line (itself for a root), or null for an id the list doesn't know. */
export function rootOf(id: string, facet: List = "field"): string | null {
  if (!isKnown(facet, id)) return null;
  return mainLineOf(id, facet).at(-1) ?? id;
}

/** "Area › Field › Specialism": the labels from the top down, along the main line. */
export function pathOf(id: string, facet: List = "field"): string {
  const value = valueOf(facet, id);
  if (!value) return id;
  return [...mainLineOf(id, facet).reverse(), id].map((part) => valueOf(facet, part)?.label ?? part).join(" › ");
}

/** The facet a bare id belongs to is not known from the id; callers pass it. This finds the label for display. */
export function labelOf(facet: List, id: string): string {
  return valueOf(facet, id)?.label ?? id;
}

const norm = (text: string): string => text.trim().toLowerCase().replace(/\s+/g, " ");

/**
 * Matches labels and search terms, case-insensitive: values whose label starts with the text first, then whose search term
 * does, then whose label contains it, then a synonym. An entry point also offers the values it points to, straight
 * after it. Only values that can be chosen are returned.
 */
export function findValues(facet: List, text: string, limit?: number): TaxonomyValue[] {
  const q = norm(text);
  if (!q) return [];
  const tiers: TaxonomyValue[][] = [[], [], [], []];
  for (const value of LISTS[facet]) {
    if (!value.selectable) continue;
    const label = value.label.toLowerCase();
    const synonyms = value.searchTerms.map((term) => term.toLowerCase());
    if (label.startsWith(q)) tiers[0].push(value);
    else if (synonyms.some((synonym) => synonym.startsWith(q))) tiers[1].push(value);
    else if (label.includes(q)) tiers[2].push(value);
    else if (synonyms.some((synonym) => synonym.includes(q))) tiers[3].push(value);
  }
  const out: TaxonomyValue[] = [];
  const seen = new Set<string>();
  const add = (value: TaxonomyValue) => {
    if (seen.has(value.id)) return;
    seen.add(value.id);
    out.push(value);
  };
  for (const value of tiers.flat()) {
    add(value);
    for (const target of value.pointsTo) {
      const pointed = valueOf(facet, target);
      if (pointed) add(pointed);
    }
  }
  return limit === undefined ? out : out.slice(0, limit);
}

/** Every facet's values that this whole term names (a label or synonym equal to it, or an entry that starts with it at 3+ letters). */
export function findAcross(text: string): { facet: Facet; value: TaxonomyValue }[] {
  const q = norm(text);
  if (q.length < 2) return [];
  const out: { facet: Facet; value: TaxonomyValue }[] = [];
  for (const facet of FACETS) {
    for (const value of TAXONOMY[facet]) {
      if (!value.selectable) continue;
      const names = [value.label, ...value.searchTerms].map((name) => name.toLowerCase());
      if (names.some((name) => name === q)) out.push({ facet, value });
    }
  }
  return out;
}

/** Whether a Field id sits in the technical branch. */
export const isTechnicalField = (id: string): boolean => valueOf("field", id)?.branch === "technical";

export const FIELD_MAX = 3;
export const TASK_MAX = 3;
export const SETTING_MAX = 2;
export const CUSTOM_MAX_LENGTH = 60;

/* ── matching a name against Tools and stack ── */

const STACK_INDEX: ReadonlyMap<string, TaxonomyValue[]> = (() => {
  const map = new Map<string, TaxonomyValue[]>();
  for (const value of STACK_VALUES) {
    if (!value.selectable) continue;
    for (const spelling of [value.label, ...value.searchTerms]) {
      const key = squash(spelling);
      if (!key) continue;
      const list = map.get(key) ?? [];
      if (!list.includes(value)) list.push(value);
      map.set(key, list);
    }
  }
  return map;
})();

/* The register's headings in the order each kind of name prefers them; a heading not named here comes last. */
const APP_HEADINGS = ["ai-applications-and-harnesses", "business-applications-and-integrations", "workflow-automation", "media-workflow-tools", "notebooks-and-demo-interfaces", "cloud-hosting-and-delivery", "app-backends-and-identity", "databases-storage-and-search", "hardware-and-robotics"];
const AI_LIBRARY_HEADINGS = ["ai-libraries-and-orchestration", "agent-orchestration", "model-and-pipeline-libraries", "ml-training-and-numerical-computing", "training-and-adaptation", "inference-runtimes-and-servers", "model-apis-gateways-and-inference-providers", "decision-and-extraction-services", "context-management", "agent-state-and-memory", "evaluation-and-observability", "prompt-and-programme-optimisation", "accelerator-software"];
const GROUP_ORDER: Record<"app" | "model" | "language", string[]> = {
  app: [...APP_HEADINGS, ...AI_LIBRARY_HEADINGS, "application-and-game-frameworks", "languages", "model-families"],
  model: ["model-families", "ai-applications-and-harnesses", ...AI_LIBRARY_HEADINGS, ...APP_HEADINGS.slice(1), "application-and-game-frameworks", "languages"],
  language: ["languages", "application-and-game-frameworks", ...AI_LIBRARY_HEADINGS, ...APP_HEADINGS],
};
const placeIn = (order: readonly string[], parent: string | null) => {
  const at = order.indexOf(parent ?? "");
  return at < 0 ? order.length : at;
};

/** A model's own name ("claude-sonnet-4", "gpt-5-6-sol") read as the model family the lists name. */
const MODEL_FAMILIES: readonly [RegExp, string][] = [
  [/claude|sonnet|opus|haiku/i, "models.claude"],
  [/\bgpt|chatgpt|\bo[1-9]\b/i, "models.gpt"],
  [/gemini|nano-banana|veo/i, "models.gemini"],
  [/llama/i, "models.llama"],
  [/mistral|mixtral/i, "models.mistral"],
  [/qwen/i, "models.qwen"],
  [/deepseek/i, "models.deepseek"],
  [/whisper/i, "models.whisper"],
  [/stable.?diffusion|sdxl/i, "models.stable-diffusion"],
  [/flux/i, "models.flux"],
];

/**
 * The Tools and stack value a name belongs to, or null. A name is matched by label and synonym with spaces, dots and dashes
 * ignored. `prefer` settles a name that two groups share ("Claude" is an app and a model): an app by default, the model
 * for a model's own name, which is also read as its family.
 */
export function stackFor(name: string, prefer: "app" | "model" | "language" = "app"): TaxonomyValue | null {
  const key = squash(name);
  if (!key) return null;
  const hits = STACK_INDEX.get(key);
  if (hits && hits.length > 0) {
    const order = GROUP_ORDER[prefer];
    return [...hits].sort((a, b) => placeIn(order, a.parent) - placeIn(order, b.parent))[0];
  }
  if (prefer === "model") {
    const family = MODEL_FAMILIES.find(([pattern]) => pattern.test(name));
    if (family) return valueOf("stack", family[1]);
  }
  return null;
}
