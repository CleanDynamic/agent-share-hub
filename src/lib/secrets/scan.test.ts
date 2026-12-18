import { describe, expect, it } from "vitest";

import { isReadableAsText, scanForSecrets } from "./scan";

describe("scanForSecrets", () => {
  it("finds kinds, never values", () => {
    // FX-03: built from pieces, so no file holds a key. The token on its NAME_TOKEN line is one finding, the token.
    const found = scanForSecrets(`NETLIFY_AUTH_TOKEN=${"nfp_" + "1234567890abcdefghij".repeat(2)}\nBEGIN -----BEGIN ${"PRIVATE KEY"}-----`);
    expect(found.map((f) => f.kind)).toEqual(["a private key", "a Netlify token"]);
    expect(JSON.stringify(found)).not.toContain("nfp_");
  });
  it("lets ordinary text through", () => {
    expect(scanForSecrets("Deployed to https://crumb.netlify.app in 40s")).toEqual([]);
    expect(scanForSecrets("")).toEqual([]);
  });
  it("reads text files only, and small ones", () => {
    expect(isReadableAsText({ name: "log.txt", type: "", size: 10 })).toBe(true);
    expect(isReadableAsText({ name: "a.png", type: "image/png", size: 10 })).toBe(false);
    expect(isReadableAsText({ name: "big.txt", type: "text/plain", size: 3 * 1024 * 1024 })).toBe(false);
  });
});
