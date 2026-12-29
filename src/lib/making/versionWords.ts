/* RE-15: where a finished making becomes their own version, and what is said there. */

/** Nothing is made until they press the button at this address. One kept in this browser is `here`. */
export const versionAddress = (slug: string, making: string | null): string => `/rebuild/${slug}?making=${encodeURIComponent(making ?? "here")}`;

const builder = (handle: string | null) => (handle ? `@${handle}` : "the builder");

export const VERSION_COPY = {
  title: "Post your version",
  loading: "what you made",
  lead: (handle: string | null) => `What you changed goes into a draft that credits ${builder(handle)}. Nothing is posted until you press Post, and until then only you can see it.`,
  valuesTitle: "What you filled in",
  valuesLead: "Show it as you typed it, or make it a variable, which each reader fills in with their own.",
  show: "Show",
  variable: "Make a variable",
  valueOf: (name: string) => `What to do with ${name}`,
  haveDraft: "You already have a draft rebuild of this build. Use it as it is, or make another with what you recorded.",
  useDraft: "Use that draft",
  another: "Make another",
  make: "Make the draft",
  making: "Making the draft",
  failed: "The draft couldn't be made. Nothing was kept. Try again.",
  nothingLead: (handle: string | null) => `You didn't record a change. You could tell ${builder(handle)} what you got instead: your results go in a comment, and you post it or don't.`,
  comment: "Write a comment",
  anyway: "Make the draft and change it there",
  unfinishedTitle: "Not finished yet",
  unfinished: (left: number) => `${left === 1 ? "One step is" : `${left} steps are`} still to do. Post your version once they are done.`,
  carryOn: "Carry on",
  notFoundTitle: "Nothing you're making is at this address",
  notFound: "It may be another account's, or put away. You can still rebuild the build itself.",
  rebuild: "Rebuild it",
  /** On the composer's strip, after the credit. */
  since: (handle: string | null) => `${handle ? `@${handle}` : "The builder"} has changed it since you started, so this starts from the steps you followed`,
} as const;
