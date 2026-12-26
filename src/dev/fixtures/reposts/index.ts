// RP-00: the reposts sample community (design/reference/reposts/README.md, "Sample data"), one import for the dev page, the tests and
// the walk. `REPOSTS_SEED` is the whole of it as tables, the way e2e/a11y/fakeDb.ts takes a database. DEV ONLY.
import { buildSessions, nodeTypes } from "../../../../e2e/build-page/build";
import { ATTACHMENTS, POSTS, REPOSTS, SPACE, POST } from "./posts";
import { COMMENTS, COMMENT_WORK } from "./comments";
import { KIT, KIT_FOLLOWS, PEOPLE } from "./people";
import { BUILDS, NODES, calculatorMedia } from "./work";

export * from "./answers";
export * from "./comments";
export * from "./feed";
export * from "./people";
export * from "./posts";
export * from "./rules";
export * from "./states";
export * from "./work";

const FOLLOWS = KIT_FOLLOWS.map((person, i) => ({ id: `f1000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`, follower_id: KIT.id, following_id: person.id }));

export const REPOSTS_SEED: Record<string, unknown[]> = {
  profiles: [...PEOPLE],
  follows: FOLLOWS,
  user_blocks: [],
  builds: [...BUILDS],
  build_nodes: [...NODES],
  build_sessions: [...buildSessions],
  build_media: [...calculatorMedia],
  node_types: [...nodeTypes],
  spaces: [{ ...SPACE, description: "", rules: "", creator_id: PEOPLE[5].id, who_can_post: "anyone", post_order: "newest", default_view: "thread" }],
  post_spaces: [{ post_id: POST.help, space_id: SPACE.id }],
  openbuild_posts: [...POSTS],
  post_attachments: [...ATTACHMENTS],
  reposts: [...REPOSTS],
  build_comments: [...COMMENTS],
  build_comment_work: [...COMMENT_WORK],
};
