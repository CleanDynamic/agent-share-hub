// RP-00 Part 3: one dev state for each picture in design/reference/reposts/pictures/, and the prompt that draws it. The walk and the dev
// page read this one list, so a picture can't be left without a state. `drawn` turns true in the prompt that draws it.
export type RepostsTheme = "dusk" | "noon";
export interface RepostsShot {
  /** The picture's name, without its width: `01-feed` is `01-feed-desktop.jpg` and `01-feed-phone.jpg`. */
  picture: string;
  /** The theme the picture was taken in. Every state is checked in both. */
  theme: RepostsTheme;
  shows: string;
  prompt: string;
  drawn: boolean;
}

/** The pictures the site draws so far. The walk takes each on the site itself (e2e/reposts/scenes.ts). */
const DRAWN: readonly string[] = ["01-feed", "02-feed-light", "03-stacking-step", "04-stacking-session", "05-stacking-build", "06-window", "07-window-switch", "08-window-session", "09-window-to", "10-window-leave", "11-thread-writing", "12-attach-menu", "13-thread-open-in-feed", "14-thread-add-later", "15-thread-page", "16-thread-page-light", "17-reply-with-draft-step", "18-copy-open", "19-repost-one-post", "20-step-viewer", "21-session-top", "22-session-jump", "23-session-step-comments", "24-session-end", "25-states"];
const shot = (picture: string, prompt: string, shows: string, theme: RepostsTheme = "dusk"): RepostsShot => ({ picture, theme, shows, prompt, drawn: DRAWN.includes(picture) });

export const REPOSTS_SHOTS: readonly RepostsShot[] = [
  shot("01-feed", "RP-03, RP-04, RP-06", "Following, with everything the people Kit follows passed on"),
  shot("02-feed-light", "RP-03, RP-04, RP-06", "The same feed in the light theme", "noon"),
  shot("03-stacking-step", "RP-04", "Step 4 passed on five ways"),
  shot("04-stacking-session", "RP-04", "Session 3 passed on five ways"),
  shot("05-stacking-build", "RP-04", "The whole build passed on five ways"),
  shot("06-window", "RP-03", "The repost window"),
  shot("07-window-switch", "RP-04", "Choosing what is reposted: the step, its session or the build"),
  shot("08-window-session", "RP-04", "The window over a session"),
  shot("09-window-to", "RP-04", "Choosing who it goes to"),
  shot("10-window-leave", "RP-04", "Leaving with words written"),
  shot("11-thread-writing", "RP-05, RP-06", "A repost with a second post, carrying a step from a draft"),
  shot("12-attach-menu", "RP-05", "Attach work, open on a draft"),
  shot("13-thread-open-in-feed", "RP-06", "A thread unfolded in the feed"),
  shot("14-thread-add-later", "RP-06", "Adding to a thread on its page"),
  shot("15-thread-page", "RP-05, RP-06", "A thread's page, with a reply that carries a session from a draft"),
  shot("16-thread-page-light", "RP-05, RP-06", "The same page in the light theme", "noon"),
  shot("17-reply-with-draft-step", "RP-05", "A reply being written with a step from a draft"),
  shot("18-copy-open", "RP-05", "A session shared from a draft, opened"),
  shot("19-repost-one-post", "RP-06", "One post of a thread, reposted"),
  shot("20-step-viewer", "RP-08", "Repost in the step viewer"),
  shot("21-session-top", "RP-07", "A whole session in the viewer"),
  shot("22-session-jump", "RP-07", "The list of its steps"),
  shot("23-session-step-comments", "RP-08", "One step's comments beside the session"),
  shot("24-session-end", "RP-07", "The end of a session"),
  shot("25-states", "RP-09", "Changed, removed, deleted and blocked"),
];
