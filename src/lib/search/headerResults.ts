/* CN-08 H32: what the header's search finds as it is typed: a few builds, steps, posts and people, in that order. Its own chunk, loaded
   on the first search. One kind failing is reported and leaves the others; a kind with nothing draws nothing. */

import { listBuildsTable } from "@/lib/build/gallery";
import { searchSteps } from "@/lib/build/stepSearch";
import { reportError } from "@/lib/errors/report";
import { searchPeople, searchTopics } from "@/lib/search/phoneSearch";

/** The rows a kind shows in the panel; Enter opens every build. */
export const HEADER_GROUP_ROWS = 3;
const HEADER_STEP_ROWS = 4;

export interface FoundRow {
  label: string;
  line: string | null;
  href: string;
}
export interface FoundGroup {
  heading: "Builds" | "Steps" | "Posts" | "People";
  rows: FoundRow[];
}

/** `query` is tidied (`normaliseQuery`). */
export async function findHeaderResults(query: string): Promise<FoundGroup[]> {
  const group = async (heading: FoundGroup["heading"], read: () => Promise<FoundRow[]>): Promise<FoundGroup> => {
    try {
      return { heading, rows: await read() };
    } catch (error) {
      reportError(error, { source: "query", context: `headerSearch ${heading}` });
      return { heading, rows: [] };
    }
  };
  const groups = await Promise.all([
    group("Builds", async () => (await listBuildsTable({ query, limit: HEADER_GROUP_ROWS })).builds.map((build) => ({ label: build.title, line: build.maker.handle ? `@${build.maker.handle}` : null, href: `/b2/${build.slug}` }))),
    group("Steps", async () => (await searchSteps(query)).rows.slice(0, HEADER_STEP_ROWS).map((step) => ({ label: step.title, line: step.line, href: step.href }))),
    group("Posts", async () => (await searchTopics(query)).rows.slice(0, HEADER_GROUP_ROWS).map((post) => ({ label: post.title, line: post.by, href: `/openbuilds/topics/${post.id}` }))),
    group("People", async () => (await searchPeople(query)).rows.slice(0, HEADER_GROUP_ROWS).map((person) => ({ label: person.name, line: `@${person.handle}`, href: `/profile/${person.handle}` }))),
  ]);
  return groups.filter((entry) => entry.rows.length > 0);
}
