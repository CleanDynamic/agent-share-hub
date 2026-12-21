// RT-00: the nine jobs a product can do, in the numbering of `design/reference/routes/README.md`. RT-01 fills each tool's
// `jobs` with them; RT-00's real cases name the jobs each setup uses. Words for code and prompts; RT-02 draws them.

/** A job's number, 1 to 9, as the reference and its research tables number them. */
export type JobNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

/** The nine jobs in order, each with the reference's own words. */
export const JOBS: readonly { job: JobNumber; key: JobKey; means: string }[] = [
  { job: 1, key: "sessions", means: "Holds sessions" },
  { job: 2, key: "models", means: "Offers models" },
  { job: 3, key: "mcp-client", means: "MCP client: connects to MCP servers" },
  { job: 4, key: "mcp-server", means: "MCP server: has an official server that lets another harness operate it" },
  { job: 5, key: "connection", means: "Other connection: API, CLI, plugin, extension, SDK" },
  { job: 6, key: "routes", means: "Routes to other companies' models" },
  { job: 7, key: "runs-work", means: "Runs work for others: sandbox, browser, container, GPU inference" },
  { job: 8, key: "hosts", means: "Hosts finished results" },
  { job: 9, key: "part-of-product", means: "Part of a finished product" },
];

export type JobKey =
  | "sessions" | "models" | "mcp-client" | "mcp-server" | "connection" | "routes" | "runs-work" | "hosts" | "part-of-product";

/** A job number's key. */
export const jobKeyOf = (job: JobNumber): JobKey => JOBS[job - 1].key;
