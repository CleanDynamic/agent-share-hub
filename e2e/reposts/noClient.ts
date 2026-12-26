// The project's database client, for a walk's own code: there is none (sample.ts).
export const supabase = new Proxy({}, { get: (_, name) => (name === "then" ? undefined : () => { throw new Error("A walk's own code asked the database for something."); }) });
