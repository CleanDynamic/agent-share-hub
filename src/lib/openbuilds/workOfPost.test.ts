// RP-10: every read that puts a post's work in a post, or a post in its work, names the key it means. Since RP-02 there are two, and
// PostgREST refuses the whole read when neither is named (PGRST201), which no fake database here would notice.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { attachmentsEmbed, THREAD_COLUMNS } from "./postColumns";
import { POST_OF_WORK, WORK_OF_POST } from "./workOfPost";

const files = (dir: string): string[] => readdirSync(dir).flatMap((name) => (statSync(join(dir, name)).isDirectory() ? files(join(dir, name)) : /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [join(dir, name)] : []));
/** An embed of one of the two that says no more than `!inner`: `post_attachments(…)`, `post:openbuild_posts!inner(…)`. */
const unnamed = (source: string): string[] => source.replace(/^\s*(\/\/|\*|\/\*).*$/gm, "").match(/(?<![\w!.])(?:post_attachments|openbuild_posts)(?:!(?:inner|left))?\((?!\))/g) ?? [];

describe("a post and its work, embedded", () => {
  it("name the key everywhere in the site and in its functions", () => {
    const found = [...files("src"), ...files("supabase/functions")].flatMap((file) => unnamed(readFileSync(file, "utf8")).map((embed) => `${file}: ${embed}`));
    expect(found).toEqual([]);
  });

  it("would be found if one didn't", () => {
    expect(unnamed('db.from("post_attachments").select("post:openbuild_posts!inner(id)")')).toEqual(["openbuild_posts!inner("]);
    expect(unnamed('"id, attachments:post_attachments(kind)"')).toEqual(["post_attachments("]);
    expect(unnamed(`\`post:${POST_OF_WORK}!inner(id), attachments:${WORK_OF_POST}(kind), replies:openbuild_posts!parent_id(id)\``)).toEqual([]);
  });

  it("use the key post_id has had since the table was made, so a database without RP-02 answers too", () => {
    const types = readFileSync("src/integrations/supabase/types.ts", "utf8");
    expect(types).toContain('foreignKeyName: "post_attachments_post_id_fkey"');
    expect(types).toContain('foreignKeyName: "post_attachments_ref_post_id_fkey"');
    for (const columns of ["id", `id${THREAD_COLUMNS}`]) expect(attachmentsEmbed(columns)).toMatch(/^attachments:post_attachments!post_attachments_post_id_fkey\(/);
  });
});
