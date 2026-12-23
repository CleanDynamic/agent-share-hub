// UX-12 P5: what the 404 page says about the address. Pure.

/** The longest address the page shows. */
export const SHOWN_PATH_MAX = 60;

export const NOT_FOUND_TITLE = "This page isn't here";
export const NOT_FOUND_LINE = "The link may be old, or the page may have been removed.";

/** The project line, which ProjectDetail's own not-found state says too. */
export const PROJECT_HINT = "If you were looking for a project, it may have been removed.";

/** A second sentence for an address that looks like one of the site's own kinds (a build, a profile, a project); null for any other. */
export function hintFor(pathname: string): string | null {
  if (pathname.startsWith("/b/")) return "If you were looking for a build, it may have been made private or deleted.";
  if (pathname.startsWith("/u/")) return "If you were looking for a profile, the username may have changed.";
  if (pathname.startsWith("/project/")) return PROJECT_HINT;
  return null;
}

/** The parts of an address that say what kind of page it was, not which one. */
const ROUTE_WORDS = new Set(["b", "b2", "u", "s", "builds", "build", "project", "projects", "openbuilds", "topics", "topic", "post", "posts", "gallery", "library", "drafts", "compose", "rebuild", "compare", "profile", "index", "html"]);

/** CN-12: the words in the address, for the search field: `/b/bakery-landing-page-3f9a1c2d` is "bakery landing page". Ids and route names are left out. */
export function wordsOf(pathname: string): string {
  let path = pathname;
  try {
    path = decodeURIComponent(pathname);
  } catch {
    /* read as it is written */
  }
  return path
    .split(/[^\p{L}\p{N}]+/u)
    // An id: hex of six or more with a digit in it, or a long run of digits.
    .filter((word) => word.length > 1 && !ROUTE_WORDS.has(word.toLowerCase()) && !(/\d/.test(word) && /^[0-9a-f]{4,}$/i.test(word)))
    .slice(0, 6)
    .join(" ");
}

/** The address, cut to 60 characters. */
export function shownPath(pathname: string): string {
  const chars = [...pathname];
  return chars.length > SHOWN_PATH_MAX ? `${chars.slice(0, SHOWN_PATH_MAX - 1).join("")}…` : pathname;
}
