// =============================================================================
// buildgallery — one set of cases for both scanners (FX-03)
// =============================================================================
// Every positive and negative case from the server's redactor tests and the
// browser's scanner tests, with the kinds each must find, in order, or none.
// Run from src/test/secretCases.test.ts (vitest: locateSecrets and
// scanForSecrets, the browser's path) and from ../redact/cases.test.ts (Deno:
// redactSecrets, the server's path). Both must agree on every case.
//
// Every key here is fake and BUILT AT RUN TIME from pieces, so no line of this
// file carries a string the scanner would flag. Pure, like ./kinds.ts: it
// imports nothing and touches no global.
// =============================================================================

export interface SecretCase {
  name: string;
  text: string;
  /** The kinds' ids it must find, in the order they appear. Empty for none. */
  kinds: string[];
}

/** A body that is clearly fake and long enough for every minimum. */
const body = (seed: string, length: number): string => {
  let out = "";
  while (out.length < length) out += seed;
  return out.slice(0, length);
};

const B64URL = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

/** base64url without padding, by hand, so this runs the same in Deno, Node and a browser. ASCII in. */
function b64url(text: string): string {
  let out = "";
  let acc = 0;
  let bits = 0;
  for (let i = 0; i < text.length; i += 1) {
    acc = ((acc << 8) | text.charCodeAt(i)) & 0xffff;
    bits += 8;
    while (bits >= 6) {
      bits -= 6;
      out += B64URL[(acc >> bits) & 63];
    }
  }
  if (bits > 0) out += B64URL[(acc << (6 - bits)) & 63];
  return out;
}

/** A fake JWT with the given payload; header and signature are fixed. */
const jwt = (payload: Record<string, unknown>): string =>
  [b64url('{"alg":"HS256","typ":"JWT"}'), b64url(JSON.stringify(payload)), body("SIGfake9", 43)].join(".");

const PRIVATE = "PRIVATE KEY-----";
const pem = (word: string, lines: string[]): string =>
  [`-----BEGIN ${word}${PRIVATE}`, ...lines, `-----END ${word}${PRIVATE}`].join("\n");

const one = (name: string, text: string, kind: string): SecretCase => ({ name, text, kinds: [kind] });
const none = (name: string, text: string): SecretCase => ({ name, text, kinds: [] });

export function secretCases(): SecretCase[] {
  const nfp = "nfp_" + "1234567890abcdefghij" + "AB4f2a";
  const serviceJwt = jwt({ iss: "supabase", ref: "zybdotagjwektucfdkri", role: "service_role", iat: 1, exp: 2 });
  const anonJwt = jwt({ iss: "supabase", ref: "zybdotagjwektucfdkri", role: "anon", iat: 1, exp: 2 });
  const png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";
  const password = "FAKE" + "passw0rd";
  const value = body("FAKEvalue0", 24);

  return [
    // ---- One per kind (the redactor's tests) -------------------------------
    one("openai_key: sk-", `key: ${"sk-" + body("FAKEaaa0", 48)}\n`, "openai_key"),
    one("openai_key: sk-proj-", `key: ${"sk-" + "proj-" + body("FAKEbbb0_", 120)}\n`, "openai_key"),
    one("openai_key: sk-svcacct-", `key: ${"sk-" + "svcacct-" + body("FAKEsvc0", 40)}\n`, "openai_key"),
    one("anthropic_key: sk-ant-", `key: ${"sk-" + "ant-api03-" + body("FAKEccc0-", 90)}\n`, "anthropic_key"),
    one("github_token: ghp_", `key: ${"ghp_" + body("FAKEgh0", 36)}\n`, "github_token"),
    one("github_token: gho_", `key: ${"gho_" + body("FAKEgo0", 36)}\n`, "github_token"),
    one("github_token: github_pat_", `key: ${"github_" + "pat_" + body("FAKEpat0_", 82)}\n`, "github_token"),
    one("aws_access_key: AKIA", `key: ${"AKIA" + body("FAKE0", 16)}\n`, "aws_access_key"),
    one("google_api_key: AIza", `key: ${"AIza" + body("FAKEddd0-", 35)}\n`, "google_api_key"),
    one("stripe_key: sk_live_", `key: ${"sk_" + "live_" + body("FAKEeee0", 24)}\n`, "stripe_key"),
    one("stripe_key: sk_test_", `key: ${"sk_" + "test_" + body("FAKEeee0", 24)}\n`, "stripe_key"),
    one("stripe_key: rk_live_", `key: ${"rk_" + "live_" + body("FAKEeee0", 24)}\n`, "stripe_key"),
    one("slack_token: xoxb-", `key: ${"xoxb-" + body("1234567890-FAKEfff", 50)}\n`, "slack_token"),
    one("supabase_secret_key: sb_secret_", `key: ${"sb_" + "secret_" + body("FAKEggg0_", 40)}\n`, "supabase_secret_key"),
    one("netlify_token: nfp_", `key: ${"nfp_" + body("FAKEnet0", 40)}\n`, "netlify_token"),
    one("service_role_jwt: role service_role", `SUPABASE_SERVICE_ROLE_KEY: ${serviceJwt}\n`, "service_role_jwt"),
    one("jwt: role authenticated", `key: ${jwt({ iss: "supabase", sub: "6d0f4a2e", role: "authenticated", iat: 1, exp: 2 })}\n`, "jwt"),
    one("jwt: no role", `key: ${jwt({ sub: "6d0f4a2e", aud: "app", iat: 1, exp: 2 })}\n`, "jwt"),
    one("private_key_block: BEGIN through END", `here is my key\n${pem("RSA ", [body("MIIEfake0", 64), body("AQIDfake1", 64), body("BBBBfake2", 20) + "="])}\ndone`, "private_key_block"),
    one("private_key_block: a PGP block", pem("PGP ", [body("lQOYBfake", 64)]).replace(/KEY-----/g, "KEY BLOCK-----"), "private_key_block"),
    one("private_key_block: a header with no END", `BEGIN -----BEGIN ${PRIVATE}`, "private_key_block"),
    ...["postgres://app:", "postgresql://app:", "mysql://root:", "mongodb+srv://app:"].map((start) =>
      one(`database_url: ${start.split(":")[0]}`, `DATABASE_URL=${start}${password}@db.example.com:5432/app?retryWrites=true\n`, "database_url"),
    ),
    one("url_with_password: https", `git clone ${"https://deploy:" + password}@git.example.com/team/app.git\n`, "url_with_password"),
    one("bearer_token: Authorization: Bearer", `curl -H "Authorization: Bearer ${body("FAKEhhh0", 40)}" https://api.example.com/v1`, "bearer_token"),
    ...["api_key=", "apikey: ", "secret=", "token = ", "password: ", "OPENAI_API_KEY=", "DB_PASSWORD=", "access_token:"].map((name) =>
      one(`generic_assignment: ${name.trim()}`, `${name}${value}\n`, "generic_assignment"),
    ),

    // ---- Counting, overlaps and wraps --------------------------------------
    {
      name: "two OpenAI keys, then a GitHub token on the next line (a wrap never swallows a line that begins a key)",
      text: `${"sk-" + body("FAKEone0", 48)} and ${"sk-" + body("FAKEtwo0", 48)}\n${"ghp_" + body("FAKEgh0", 36)}`,
      kinds: ["openai_key", "openai_key", "github_token"],
    },
    one("a service-role JWT after Bearer is the JWT", `Authorization: Bearer ${serviceJwt}`, "service_role_jwt"),
    one(
      "a key wrapped across a line break inside a code block",
      "Here is my env:\n```\nOPENAI_API_KEY=" + "sk-" + "proj-" + body("FAKEwrap0", 30) + "\n" + body("FAKEtail0", 30) + "\n```\n",
      "openai_key",
    ),
    one("a wrap is not taken when the next line is more code", "```\nconst key = \"" + "sk-" + body("FAKEline0", 48) + "\"\nconst client = makeClient(key)\n```\n", "openai_key"),

    // ---- The browser's cases ------------------------------------------------
    one("a Netlify token on its NAME_TOKEN line", `NETLIFY_AUTH_TOKEN=${nfp}`, "netlify_token"),
    one("a Netlify token in prose", `use ${nfp} now`, "netlify_token"),
    {
      name: "the provider prefixes, a JWT, a short password line and a PEM block",
      text: [
        "sk-" + "abcdefghijklmnopqrstuvwxyz",
        "ghp_" + "abcdefghijklmnopqrstuvwxyz0123456789",
        "xoxb-" + "1234567890-abcdefghij-klmnop",
        "AKIA" + "ABCDEFGHIJKLMNOP",
        ["eyJhbGciOiJIUzI1", "eyJzdWIiOiIxMjM0", "abcdefghijkl"].join("."),
        "PASSWORD=" + "hunter2hunter2",
        pem("", ["MIIEvQIBADANBg"]),
      ].join("\n"),
      kinds: ["openai_key", "github_token", "slack_token", "aws_access_key", "jwt", "generic_assignment", "private_key_block"],
    },
    one("a token on a NAME_TOKEN line is one finding", `GITHUB_TOKEN=${"ghp_" + "a".repeat(36)}`, "github_token"),
    {
      name: "a token line and a private key header",
      text: `NETLIFY_AUTH_TOKEN=${"nfp_" + "1234567890abcdefghij".repeat(2)}\nBEGIN -----BEGIN ${PRIVATE}`,
      kinds: ["netlify_token", "private_key_block"],
    },

    // ---- Negatives: long things that are not secrets ------------------------
    none("a git commit hash", "Fixed in 830ac3a1f66bc80e2a0e43d6dda0399c1d2e3f4a and reverted in e2a0e43."),
    none("a UUID", "import_id 6d0f4a2e-1c3b-4e5f-9a7b-8c9d0e1f2a3b, build 9c1d2e3f-4a5b-4c6d-8e7f-0a1b2c3d4e5f"),
    none(
      "URLs without credentials",
      "See https://github.com/CleanDynamic/agent-share-hub/blob/main/src/lib/build/intake.ts#L351-L354 " +
        "and postgres://localhost:5432/app and https://zybdotagjwektucfdkri.supabase.co/functions/v1/mcp?limit=20&offset=40",
    ),
    none("a web address in prose", "Deployed to https://crumb.netlify.app in 40s"),
    none("a base64 image", `![pixel](data:image/png;base64,${png + png + png})`),
    none(
      "a long import path",
      'import { materialiseProposal } from "../../../../src/lib/build/intake/materialise/proposal/writer/index.ts";\n' +
        'import token from "@/lib/auth/token/refresh/access-token-provider";\n',
    ),
    none(
      "ordinary code",
      "```ts\n" +
        "const token = await refreshAccessToken(session);\n" +
        "const password = process.env.DATABASE_PASSWORD;\n" +
        "const apiKey = getApiKeyForTenant(tenantId, { rotateIfExpired: true });\n" +
        "headers.Authorization = `Bearer ${token}`;\n" +
        "const secret: string | undefined = undefined;\n" +
        "const token = someVeryLongVariableName;\n" +
        "password = DEFAULT_LOCAL_PASSWORD_SETTING\n" +
        "const task-runner = 'task-1234567890abcdefghijklmnop';\n" +
        "```\n",
    ),
    none("the anon key and a publishable key", `SUPABASE_ANON_KEY=${anonJwt}\nSUPABASE_PUBLISHABLE_KEY=${"sb_" + "publishable_" + body("FAKEpub0", 30)}\n`),
    none("the anon key alone", anonJwt),
    none("placeholders and template references", "api_key=<your-api-key-here>\ntoken=${GITHUB_TOKEN_FROM_ENV}\npassword: {{ vault.db_password }}\n"),
    none("a variable named for itself", "export NETLIFY_AUTH_TOKEN=$NETLIFY_AUTH_TOKEN"),
    none("a placeholder password", "PASSWORD=<your password>"),
    none("a setting named in prose", "Set GITHUB_TOKEN in your settings"),
    none("a prefix inside a word", "the task-force skipped nfp"),
    none("a prefix too short to be a key", "sk-short"),
    none("a command", "npm run build"),
    none("plain words", "A plain conversation about a build.\n\n```ts\nconst answer = 42;\n```\n"),
  ];
}
