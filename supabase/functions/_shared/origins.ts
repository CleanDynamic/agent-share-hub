// The addresses that may call these functions from a browser. One list, read by
// cors.ts. (CS-14 deleted the Stripe checkout functions, the only other reader.)
//
// UX-13: buildgallery.ai and neoscaleai.com were removed. Nobody here owns
// either domain, so whoever bought one could call these functions from a
// browser. Only addresses the project controls belong in this list.
//
// Pure TypeScript with no imports, so Deno and the repo's Vitest run both load it.

export const ALLOWED_ORIGINS: readonly string[] = [
  "https://openbuilds.ai",
  "https://www.openbuilds.ai",
  // The Lovable published domain, until the custom domain is the only one.
  "https://agent-share-hub.lovable.app",
  // This project's Lovable preview (the id is the one in index.html's og:image).
  "https://id-preview--6ef15597-ce5e-4a28-b61c-f6583cb5d718.lovable.app",
  // Development.
  "http://localhost:8080",
];

export function isAllowedOrigin(origin: string | null | undefined): boolean {
  return !!origin && ALLOWED_ORIGINS.includes(origin);
}

