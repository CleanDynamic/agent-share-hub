import { existsSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");
if (existsSync(join(root, ".env"))) process.loadEnvFile(join(root, ".env"));

export const PORT = Number(process.env.PORT ?? 4310);
export const DATA = join(root, "data");
export const SAMPLES = join(root, "samples");

export const FIRM = "Harbour Lane Studio";

/** Files at once, and how big each may be. */
export const MAX_FILES = 10;
export const MAX_MB = 8;

/** The original is deleted after 30 days. The row stays. */
export const KEEP_DAYS = 30;

/** An invoice dated after this day goes on the next month's tab. */
export const MONTH_TURNS_ON = 25;
