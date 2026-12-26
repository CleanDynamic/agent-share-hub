// RP-03: the sample community, for a walk. The fixture builds its copies with the site's own code (`sessionSnapshot`, `nestNodes`), which
// Playwright's loader can't read: it knows no `import.meta.env`. Vite reads it here as it does for the site, with the project's database
// client replaced by nothing, so no walk can reach it.
import { resolve } from "node:path";
import { createServer } from "vite";

type Sample = typeof import("../../src/dev/fixtures/reposts");

const SRC = resolve(process.cwd(), "src");
let loading: Promise<Sample> | null = null;

export const readSample = (): Promise<Sample> => (loading ??= load());

async function load(): Promise<Sample> {
  const server = await createServer({
    configFile: false,
    appType: "custom",
    logLevel: "error",
    cacheDir: `node_modules/.vite-reposts-${process.env.TEST_WORKER_INDEX ?? "0"}`,
    optimizeDeps: { noDiscovery: true, include: [] },
    server: { middlewareMode: true, hmr: false, watch: null, ws: false },
    resolve: {
      alias: [
        { find: "@/integrations/supabase/client", replacement: resolve(process.cwd(), "e2e/reposts/noClient.ts") },
        { find: "@", replacement: SRC },
      ],
    },
  });
  // Node's navigator doesn't say it is online, and the site's connection watch then starts asking.
  Object.defineProperty(navigator, "onLine", { value: true, configurable: true });
  try {
    return (await server.ssrLoadModule("/src/dev/fixtures/reposts/index.ts")) as Sample;
  } finally {
    await server.close();
  }
}
