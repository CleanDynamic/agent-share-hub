/* The sample community for design/reference/community (CM-00 Part 2). Copy to e2e/community/support/world.ts. */
import { addReplies, newWorld, type World } from "../../tier3/support/openbuildsWorld";
import { ME } from "../../tier2/support/supabaseStub";

const who = (id: string, username: string, display_name: string) => ({ id, username, display_name, avatar_url: null });
export const MAYA = who("00000000-0000-4000-8000-0000000000a1", "maya", "Maya Chen");
export const SAM = who("00000000-0000-4000-8000-0000000000a2", "sam", "Sam Okafor");
export const ANA = who("00000000-0000-4000-8000-0000000000a3", "ana", "Ana Reyes");
export const LEE = who("00000000-0000-4000-8000-0000000000a4", "lee", "Lee Park");
export const KIT = { id: "00000000-0000-4000-8000-0000000000cc", username: "kit", display_name: "Kit Ward", avatar_url: null };

export function obWorld(): World {
  const w = newWorld();
  const space = (id: string, slug: string, name: string, description: string, extra: Record<string, unknown> = {}) => ({ id, slug, name, description, rules: "Share the step you are stuck on. Remove keys before posting.", creator_id: KIT.id, who_can_post: "anyone", post_order: "newest", default_view: "thread", rewards_allowed: false, reactions: [], created_at: "2026-10-01T00:00:00Z", ...extra });
  w.spaces = [
    space("s-apps", "apps-and-coding", "Apps and coding", "Build, debug and improve apps with AI", { post_order: "most_replied", reactions: ["dislike", "rating"] }),
    space("s-claude", "claude-code", "Claude Code", "Work made with Claude Code"),
    space("s-design", "design-systems", "Design systems", "Keeping generated pages consistent"),
    space("s-evals", "prompt-evals", "Prompt evals", "Testing prompts before you share them"),
  ];
  w.members = [
    { space_id: "s-apps", user_id: KIT.id, role: "moderator" },
    { space_id: "s-apps", user_id: ME.id, role: "member" },
    { space_id: "s-claude", user_id: ME.id, role: "member" },
    { space_id: "s-evals", user_id: ME.id, role: "member" },
  ];
  w.builds = [
    { ...w.builds[0], id: "b1", slug: "dance-studio-bookings", title: "Dance studio bookings", made_with: ["lovable"], creator_id: MAYA.id, session_count: 2 },
    { ...w.builds[0], id: "b2", slug: "supabase-auth-starter", title: "Supabase auth starter", made_with: ["claude-code"], creator_id: KIT.id, session_count: 1 },
  ];
  w.nodes = [
    { id: "n1", build_id: "b1", parent_id: null, type: "prompt", title: "Set up Supabase sign-in", position: 0, is_gap: false, payload: { text: "Add email sign-up and sign-in with Supabase Auth. Keep users on the bookings page after they sign in." }, source_ref: null, note: null },
    { id: "n2", build_id: "b1", parent_id: null, type: "prompt", title: "Add the redirect URL", position: 1, is_gap: false, payload: { text: "After sign-in, send people back to /bookings." }, source_ref: null, note: null },
    { id: "n3", build_id: "b1", parent_id: null, type: "prompt", title: "Deploy to Vercel", position: 2, is_gap: false, payload: { text: "Deploy this app to Vercel and connect the Supabase project." }, source_ref: null, note: null },
    { id: "n4", build_id: "b2", parent_id: null, type: "prompt", title: "Auth with redirect URLs per environment", position: 0, is_gap: false, payload: { text: "Set Site URL and redirect URLs for local, preview and production." }, source_ref: null, note: null },
  ];
  const base = w.posts[0];
  const post = (id: string, author: Record<string, unknown>, hoursAgo: number, body: string, spaceId: string, extra: Record<string, unknown> = {}) => {
    const s = w.spaces.find((x) => x.id === spaceId)!;
    return { ...base, id, root_id: id, author_id: author.id, author, body, still_open: false, reply_count: 0, like_count: 0, created_at: new Date(Date.parse("2026-12-16T12:00:00Z") - hoursAgo * 3_600_000).toISOString(), post_spaces: [{ space: { id: s.id, slug: s.slug, name: s.name } }], attachments: [], ...extra };
  };
  w.posts = [
    post("p1", MAYA, 3, "My Lovable app signs in locally but not after deployment\nOn localhost, sign-up works. On the Vercel deploy it goes back to the sign-in page with no error. I attached the sign-in step, with the keys removed. I haven't tried much yet, I don't know where to start.", "s-apps", { still_open: true, about_build_id: "b1", about_node_id: "n2", attachments: [{ position: 0, kind: "step", build_id: "b1", node_id: "n2", part_key: null, session_key: null, media_path: null, media_kind: null, snapshot: null }] }),
    post("p2", SAM, 5, "Fitting a QLoRA adapter in 24 GB\nI'm adapting an 8B model on one 24 GB card and run out of memory at batch size 4. Which part of this configuration would you change first?", "s-apps", { still_open: true }),
    post("p3", ANA, 9, "A prompt for pupils comparing two historical accounts\nI want pupils to compare two accounts of the same event. This prompt gives me a summary of each instead. How could I change it?", "s-evals", { still_open: false }),
    post("p4", LEE, 26, "Claude Code or Cursor for refactoring a large repo?\nI'm choosing between them for a 200-file TypeScript repo. What mattered for you?", "s-claude"),
  ];
  addReplies(w, "p1", [
    { id: "r1", body: "Check Site URL and Redirect URLs in Supabase Auth settings. Localhost is allowed by default; your Vercel address isn't.", minutesAgo: 150 },
    { id: "r2", body: "Here's the step I use. It sets the redirect for local, preview and production.", minutesAgo: 120, build: "b2" },
    { id: "r3", parent: "r1", body: "Where do I find Redirect URLs?", author: "me", minutesAgo: 100 },
    { id: "r5", body: "My checklist for the first deploy, with the Supabase settings.", minutesAgo: 60 },
    { id: "r4", body: "I changed your step so it reads the address from the environment instead of a fixed path.", author: "me", minutesAgo: 80, step: "n2" },
  ]);
  const r5 = w.posts.find((x) => x.id === "r5"); if (r5) { r5.author = ANA; r5.author_id = ANA.id; }
  const p1 = Date.parse(w.posts.find((x) => x.id === "p1")!.created_at);
  for (const r of w.posts) if (r.root_id === "p1" && r.parent_id) r.created_at = new Date(p1 + (200 - (r.id === "r1" ? 150 : r.id === "r2" ? 120 : r.id === "r3" ? 100 : r.id === "r5" ? 60 : 80)) * 60_000).toISOString();
  return w;
}
