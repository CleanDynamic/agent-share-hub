/**
 * VW-03 Part 2 (README Decision 5): where an HTML artifact runs, and what is said to the page that runs it.
 *
 * The page is `artifact-frame/index.html`, on a Netlify site of its own. The viewer frames it with `sandbox="allow-scripts"` and
 * nothing else, so the artifact has an origin that is nobody's: no sign-in, no storage, no way to the site's own pages.
 */

/** Everything a framed page is allowed. Never `allow-same-origin`, and never the top window. */
export const ARTIFACT_SANDBOX = "allow-scripts";

/** The one message, viewer to page. `artifact-frame/index.html` checks for it by this name. */
export const ARTIFACT_MESSAGE = "openbuilds:artifact";
export const artifactMessage = (html: string) => ({ type: ARTIFACT_MESSAGE, html }) as const;

/**
 * The page's address, from `VITE_ARTIFACT_FRAME_URL`. Null when it is not set, and when it is not an https address of another
 * origin: an artifact is never run from the site's own. (http is let through for a page on this computer, for the walks.)
 */
export function artifactFrameUrl(setting: string | undefined = import.meta.env.VITE_ARTIFACT_FRAME_URL as string | undefined, site: string = window.location.origin): string | null {
  if (!setting?.trim()) return null;
  try {
    const url = new URL(setting.trim());
    const local = url.protocol === "http:" && /^(localhost|127\.0\.0\.1)$/.test(url.hostname);
    return (url.protocol === "https:" || local) && url.origin !== site ? url.href : null;
  } catch {
    return null;
  }
}
