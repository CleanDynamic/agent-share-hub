// VW-03 Part 2 (Decision 5): an artifact runs on another origin, in a sandbox, with no way out.
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

import { ARTIFACT_MESSAGE, ARTIFACT_SANDBOX, artifactFrameUrl, artifactMessage } from "./artifactFrame";

const TOML = readFileSync("artifact-frame/netlify.toml", "utf8");
const PAGE = readFileSync("artifact-frame/index.html", "utf8");
const policy = new Map((/Content-Security-Policy = "([^"]+)"/.exec(TOML)?.[1] ?? "").split(";").map((part) => part.trim().split(/\s+/)).map(([name, ...rest]) => [name, rest] as const));

describe("the page's policy", () => {
  it("runs inline scripts and nothing fetched", () => {
    expect(policy.get("script-src")).toEqual(["'unsafe-inline'"]);
    expect(policy.get("default-src")).toEqual(["'none'"]);
    for (const name of ["connect-src", "form-action", "base-uri", "object-src", "frame-src", "worker-src"]) expect(policy.get(name), name).toEqual(["'none'"]);
    for (const [name, sources] of policy) if (name !== "frame-ancestors") expect(sources.filter((source) => /\*|https?:/.test(source)), name).toEqual([]);
  });
  it("has no origin of its own and no way to the top window", () => expect(policy.get("sandbox")).toEqual(["allow-scripts"]));
  it("is framed by OpenBuilds alone", () => {
    expect(policy.get("frame-ancestors")).toEqual(["https://openbuilds.ai", "https://www.openbuilds.ai"]);
    expect(TOML).not.toMatch(/^\s*X-Frame-Options/m);
  });
});

describe("the page", () => {
  const written: string[] = [];
  const listener = () => {
    const script = /<script>([\s\S]*?)<\/script>/.exec(PAGE)![1];
    let heard: (event: unknown) => void = () => undefined;
    const parent = {};
    const win = { parent } as { parent: unknown };
    const doc = { open: vi.fn(), write: (html: string) => written.push(html), close: vi.fn() };
    new Function("window", "document", "addEventListener", script)(win, doc, (_: string, hear: typeof heard) => (heard = hear));
    return { heard, parent, win };
  };
  it("takes the artifact from the page that frames it", () => {
    written.length = 0;
    const { heard, parent } = listener();
    heard({ source: parent, data: artifactMessage("<b>hi</b>") });
    expect(written).toEqual(["<b>hi</b>"]);
  });
  it("takes nothing from anybody else, and nothing of another shape", () => {
    written.length = 0;
    const { heard, parent, win } = listener();
    heard({ source: {}, data: artifactMessage("<b>no</b>") });
    heard({ source: parent, data: { type: "other", html: "<b>no</b>" } });
    heard({ source: parent, data: { type: ARTIFACT_MESSAGE, html: 1 } });
    win.parent = win;
    heard({ source: win, data: artifactMessage("<b>no</b>") });
    expect(written).toEqual([]);
  });
});

describe("the setting", () => {
  const site = "https://openbuilds.ai";
  it("is null when unset, and for anything that is not https on another origin", () => {
    for (const setting of ["", "  ", "not an address", site, `${site}/artifact`, "http://artifacts.example", "javascript:alert(1)", "data:text/html,x"]) expect(artifactFrameUrl(setting, site), setting).toBeNull();
  });
  it("is the page's address when it is set", () => {
    expect(artifactFrameUrl("https://artifacts.example", site)).toBe("https://artifacts.example/");
    expect(artifactFrameUrl("http://localhost:4400", "http://localhost:5173")).toBe("http://localhost:4400/");
  });
});

describe("the sandbox", () => {
  it("is allow-scripts and nothing else", () => expect(ARTIFACT_SANDBOX).toBe("allow-scripts"));
  it("is the only way the viewers frame anything, and none of them makes a page out of a file", () => {
    const folders = ["src/components/build/pieceViewer", "src/components/build/outputViewer", "src/components/build/resultViewer", "src/components/build/codeViewer"];
    const files = folders.flatMap((folder) => {
      try {
        return readdirSync(folder).filter((name) => /\.tsx?$/.test(name) && !/\.test\./.test(name)).map((name) => [`${folder}/${name}`, readFileSync(`${folder}/${name}`, "utf8")] as const);
      } catch {
        return [];
      }
    });
    files.push(["src/lib/build/outputSource.ts", readFileSync("src/lib/build/outputSource.ts", "utf8")]);
    for (const [name, code] of files) {
      expect(code, name).not.toMatch(/srcDoc|srcdoc|createObjectURL|blob:|allow-same-origin|allow-top|dangerouslySetInnerHTML|text\/html/);
      for (const [frame] of code.matchAll(/<iframe[\s\S]*?\/>/g)) expect(frame, name).toContain("sandbox={ARTIFACT_SANDBOX}");
    }
    // The download is bytes to the browser, never a page.
    expect(files.at(-1)![1]).toContain('type: "application/octet-stream"');
  });
});
