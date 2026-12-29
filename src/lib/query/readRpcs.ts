// G1: which database functions are reads.
//
// A table read is a GET or a HEAD, so the method says what it is. A database function is called with a POST whatever
// it does, so the method cannot tell its reads from its writes, and the read limit (readLimit.ts) needs to know which
// is which. Every function the app calls is named here, once, as one or the other; readRpcs.test.ts reads every
// `.rpc(` call site in src and fails on a name that is in neither list.

/** Functions that only read: their calls get the read limit. */
export const READ_RPCS: ReadonlySet<string> = new Set([
  "builds_count_spread",
  "classification_facets",
  "collection_saved_by_count",
  "gallery_facets",
  "get_build_feed",
  "get_profile_feed",
  "get_profile_side",
  "get_most_used_step",
  "get_repost_cards",
  "get_repost_state",
  "is_admin",
  "is_blocked_between",
  "list_filter_set_groups",
  "list_makings",
  "list_profile_follows",
  "making_state",
  "suggestions_on",
  "rebuild_tree",
  "saved_items_used_in",
  "search_build_ids",
  "published_search",
  "site_hidden_posts_of",
]);

/** Functions that change something: never cut by the read limit. */
export const WRITE_RPCS: ReadonlySet<string> = new Set([
  "accept_legal_terms",
  "admin_set_curator",
  "block_connector",
  "create_post",
  "delete_build_comment",
  "increment_content_view_count",
  "increment_download_count",
  "increment_project_view_count",
  "use_build_suggestion",
  "resolve_report",
  "save_profile",
  "set_build_post_media",
  "set_draft_writing",
  "set_notification_preference",
  "settle_composed_rebuilt",
  "soft_delete_primitive_comment",
  "suggest_source_groups",
  // MC-14: Post from a prepared post, its edits and discard, and a draft file moved into its build.
  "post_from_proposal",
  "revise_post_proposal",
  "discard_post_proposal",
  "send_suggestion",
  "release_draft_file",
  // RE-12: starting to make a build, a step read as it was (which keeps it theirs), what was done with one, and the values they use.
  "start_making",
  "making_step_copies",
  "record_making_step",
  "set_making",
  "mark_caught_up",
  // RP-02: reposting and taking back, a repost with words, one more post on it, deleting one, and taking your own work out of a post.
  "toggle_repost",
  "create_repost",
  "add_to_thread",
  "delete_own_post",
  "remove_my_work",
  // RP-08: a comment with the writer's own work on it.
  "add_build_comment",
]);
