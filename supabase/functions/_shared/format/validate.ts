// =============================================================================
// openbuilds-build: the schema's keywords, read (MC-04)
// =============================================================================
// A JSON Schema 2020-12 reader for the keywords `schema.json` uses, and only
// those. No dependency: the repository has no 2020-12 validator, and adding one
// is proposed, never done in a step. `KNOWN_KEYWORDS` is the list; a test fails
// if the schema uses a keyword outside it, so the schema can never say more
// than this file checks.
//
// NO CONTENT IN WHAT IT SAYS. A problem is a path and a fixed sentence. A path
// is built from the schema's own property names and array indexes only: a
// property the schema does not define is reported on its parent, never by its
// name, because a name is the document's text and the document can hold a key.
//
// PURE. No I/O, no Deno or browser API, no imports.
// =============================================================================

export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
export type Schema = boolean | { [keyword: string]: unknown };

export interface SchemaProblem {
  /** "/sessions/0/steps/2/pieces/1/kind". "" is the document. */
  path: string;
  message: string;
}

/** Every keyword this file reads, and the annotations it ignores. */
export const KNOWN_KEYWORDS: ReadonlySet<string> = new Set([
  // read
  "$ref", "type", "enum", "const", "properties", "required", "additionalProperties", "items",
  "minItems", "maxItems", "minLength", "maxLength", "minimum", "pattern", "allOf", "anyOf", "if", "then", "else",
  // annotations, ignored
  "$schema", "$id", "$defs", "title", "description",
]);

const isObject = (value: unknown): value is Record<string, Json> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function typeOf(value: Json): string {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  if (typeof value === "number") return Number.isInteger(value) ? "integer" : "number";
  return typeof value;
}

const matchesType = (value: Json, type: string): boolean => {
  const actual = typeOf(value);
  return actual === type || (type === "number" && actual === "integer");
};

const TYPE_WORDS: Record<string, string> = {
  string: "text", number: "a number", integer: "a whole number", boolean: "true or false", object: "an object", array: "a list", null: "null",
};

const sameJson = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** Checks `value` against `schema`, whose `$ref`s point into `root`. Problems in document order. */
export function validateJson(value: Json, schema: Schema, root: Schema = schema): SchemaProblem[] {
  const problems: SchemaProblem[] = [];
  walk(value, schema, root, "", problems);
  return problems;
}

/** Whether `value` passes, without collecting why. */
const passes = (value: Json, schema: Schema, root: Schema): boolean => validateJson(value, schema, root).length === 0;

function resolve(ref: string, root: Schema): Schema {
  if (!ref.startsWith("#/")) throw new Error("only local references are read");
  let at: unknown = root;
  for (const part of ref.slice(2).split("/")) at = (at as Record<string, unknown>)[part];
  if (at === undefined) throw new Error("a reference names nothing");
  return at as Schema;
}

function walk(value: Json, schema: Schema, root: Schema, path: string, out: SchemaProblem[]): void {
  if (schema === true) return;
  if (schema === false) {
    out.push({ path, message: "is not allowed here" });
    return;
  }
  const s = schema;

  if (typeof s.$ref === "string") walk(value, resolve(s.$ref, root), root, path, out);

  if (s.type !== undefined) {
    const types = Array.isArray(s.type) ? (s.type as string[]) : [s.type as string];
    if (!types.some((type) => matchesType(value, type))) {
      out.push({ path, message: `must be ${types.map((t) => TYPE_WORDS[t] ?? t).join(" or ")}` });
      return;
    }
  }
  if (Array.isArray(s.enum) && !s.enum.some((option) => sameJson(option, value))) {
    out.push({ path, message: `must be one of: ${(s.enum as Json[]).map((o) => JSON.stringify(o)).join(", ")}` });
  }
  if ("const" in s && !sameJson(s.const, value)) out.push({ path, message: `must be ${JSON.stringify(s.const)}` });

  if (typeof value === "string") {
    if (typeof s.minLength === "number" && [...value].length < s.minLength) out.push({ path, message: s.minLength === 1 ? "must not be empty" : `must be at least ${s.minLength} characters` });
    if (typeof s.maxLength === "number" && [...value].length > s.maxLength) out.push({ path, message: `must be at most ${s.maxLength} characters` });
    if (typeof s.pattern === "string" && !new RegExp(s.pattern, "u").test(value)) out.push({ path, message: "is not in the form a key takes: letters, digits, '.', '_', ':' or '-', at most 80" });
  }
  if (typeof value === "number" && typeof s.minimum === "number" && value < s.minimum) out.push({ path, message: `must be at least ${s.minimum}` });

  if (Array.isArray(value)) {
    if (typeof s.minItems === "number" && value.length < s.minItems) out.push({ path, message: s.minItems === 1 ? "must not be empty" : `must hold at least ${s.minItems} entries` });
    if (typeof s.maxItems === "number" && value.length > s.maxItems) out.push({ path, message: `must hold at most ${s.maxItems} entries` });
    if (s.items !== undefined) value.forEach((item, at) => walk(item, s.items as Schema, root, `${path}/${at}`, out));
  }

  if (isObject(value)) {
    const props = (isObject(s.properties) ? s.properties : {}) as Record<string, Schema>;
    if (Array.isArray(s.required)) {
      for (const name of s.required as string[]) if (!(name in value)) out.push({ path: `${path}/${name}`, message: "is required" });
    }
    for (const [name, sub] of Object.entries(props)) if (name in value) walk(value[name], sub, root, `${path}/${name}`, out);
    if (s.additionalProperties !== undefined) {
      const extra = Object.keys(value).filter((name) => !(name in props));
      if (s.additionalProperties === false && extra.length > 0) {
        out.push({ path, message: extra.length === 1 ? "has 1 property the format does not define" : `has ${extra.length} properties the format does not define` });
      } else if (isObject(s.additionalProperties)) {
        // Named by position among the extras, never by the name the document gave it.
        extra.forEach((name, at) => walk(value[name], s.additionalProperties as Schema, root, `${path}/(extra ${at + 1})`, out));
      }
    }
  }

  if (Array.isArray(s.allOf)) for (const sub of s.allOf as Schema[]) walk(value, sub, root, path, out);
  if (Array.isArray(s.anyOf) && !(s.anyOf as Schema[]).some((sub) => passes(value, sub, root))) {
    out.push({ path, message: "matches none of the shapes allowed here" });
  }
  if (s.if !== undefined) {
    const branch = passes(value, s.if as Schema, root) ? s.then : s.else;
    if (branch !== undefined) walk(value, branch as Schema, root, path, out);
  }
}

/** Every keyword a schema uses, for the test that holds it to `KNOWN_KEYWORDS`. */
export function keywordsIn(schema: Schema): Set<string> {
  const found = new Set<string>();
  const visit = (s: unknown, isPropertyMap: boolean): void => {
    if (!isObject(s)) return;
    for (const [key, sub] of Object.entries(s)) {
      if (isPropertyMap) {
        visit(sub, false);
        continue;
      }
      found.add(key);
      if (key === "properties" || key === "$defs") visit(sub, true);
      else if (Array.isArray(sub)) sub.forEach((item) => visit(item, false));
      else if (key !== "const" && key !== "enum") visit(sub, false);
    }
  };
  visit(schema, false);
  return found;
}
