// RP-10: how a read says "a post's work" and "the post a piece is on".
//
// Since RP-02 a row of `post_attachments` points at `openbuild_posts` twice: the post it is on (`post_id`) and, on a repost, the post it
// passes on (`ref_post_id`). PostgREST won't guess between them: a read that names neither is refused whole (300, PGRST201), and every page
// that reads posts goes with it. So every embed of one in the other names the key, by the name it has always had, which a database without
// RP-02 answers to as well. workOfPost.test.ts holds every read in `src/` and `supabase/functions/` to this.

/** From a post, its pieces of work: `attachments:${WORK_OF_POST}(position, kind)`. */
export const WORK_OF_POST = "post_attachments!post_attachments_post_id_fkey";
/** From a piece of work, the post it is on: `post:${POST_OF_WORK}!inner(author_id)`. */
export const POST_OF_WORK = "openbuild_posts!post_attachments_post_id_fkey";
