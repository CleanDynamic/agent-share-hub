// LG-01: the logo files and their keys. Every key in LOGO_KEYS resolves to a file on disk, through ModelMark alone; every
// new file is fetched only when drawn (`?no-inline`); a `-mono` file draws as a mask; and LICENCES.md names every file.

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

import { act, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { LOGO_KEYS, type LogoKey } from "@/lib/tools/registry";

import { ModelMark } from "./ModelMark";

const ROOT = resolve(__dirname, "../../..");
const SRC = join(ROOT, "src");
const OWNER = join(SRC, "components/brand/ModelMark.tsx");
const LOGOS = join(SRC, "assets/tool-logos");
const source = readFileSync(OWNER, "utf8");

/** Each import of an SVG in ModelMark: the name it binds, the file on disk, and whether it is fetched only when drawn. */
const imports = [...source.matchAll(/^import (\w+) from "([^"]+\.svg)(\?no-inline)?";$/gm)].map(([, name, spec, lazy]) => ({
  name,
  spec,
  lazy: Boolean(lazy),
  path: spec.startsWith("@/") ? join(SRC, spec.slice(2)) : join(ROOT, "node_modules", spec),
}));

/** The FILES record: key to the name it uses. */
const files = (() => {
  const start = source.indexOf("const FILES");
  const body = source.slice(start, source.indexOf("};", start));
  return new Map([...body.matchAll(/^\s+"?([\w-]+)"?(?::\s*(\w+))?,$/gm)].map(([, key, name]) => [key, name ?? key]));
})();

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });

/** The keys from `logos.csv`'s `logo` column whose file is a `-mono` file in `src/assets/tool-logos/`. */
const MONO_FILE_KEYS = readdirSync(LOGOS)
  .filter((file) => file.endsWith("-mono.svg"))
  .map((file) => file.replace(/-mono\.svg$/, "") as LogoKey);

describe("LG-01: every key resolves to a file", () => {
  it("gives every key but mail a file in ModelMark, and every file exists", () => {
    for (const key of LOGO_KEYS) {
      if (key === "mail") continue;
      const name = files.get(key);
      expect(name, key).toBeDefined();
      const found = imports.find((entry) => entry.name === name);
      expect(found, key).toBeDefined();
      expect(existsSync(found!.path), `${key}: ${found!.path}`).toBe(true);
    }
    expect(files.size).toBe(LOGO_KEYS.length - 1);
  });

  it("draws every key", () => {
    for (const key of LOGO_KEYS) {
      const { container, unmount } = render(<ModelMark mark={key} size={16} />);
      expect(container.querySelector(`[data-mark="${key}"]`), key).not.toBeNull();
      unmount();
    }
  });

  it("imports every file in src/assets/tool-logos/ with ?no-inline, and every file there is used", () => {
    const own = imports.filter((entry) => entry.spec.startsWith("@/assets/tool-logos/"));
    for (const entry of own) expect(entry.lazy, entry.spec).toBe(true);
    const svgs = readdirSync(LOGOS).filter((file) => file.endsWith(".svg"));
    expect(svgs).toHaveLength(85);
    expect(svgs).not.toContain("raspberry-pi.svg");
    expect(new Set(own.map((entry) => entry.spec.replace("@/assets/tool-logos/", "")))).toEqual(new Set(svgs));
  });

  it("keeps the eleven inlined files and no more", () => {
    expect(imports.filter((entry) => !entry.lazy)).toHaveLength(11);
  });
});

describe("LG-01: one owner", () => {
  it("imports no logo file outside ModelMark", () => {
    const offenders = walk(SRC)
      .filter((file) => /\.(ts|tsx)$/.test(file) && file !== OWNER && !file.endsWith(".test.ts") && !file.endsWith(".test.tsx"))
      .filter((file) => /from\s+["'][^"']*(tool-logos\/|@lobehub\/icons-static-svg)[^"']*["']|import\(\s*["'][^"']*(tool-logos\/|@lobehub\/icons-static-svg)/.test(readFileSync(file, "utf8")))
      .map((file) => file.slice(ROOT.length + 1));
    expect(offenders).toEqual([]);
  });
});

describe("LG-01: how a file draws", () => {
  it("draws each -mono file as a mask over currentColor", () => {
    /* LG-04: Julia and Arduino joined the ten from LG-01. */
    expect(MONO_FILE_KEYS).toHaveLength(12);
    for (const key of MONO_FILE_KEYS) {
      expect(LOGO_KEYS, key).toContain(key);
      const { container, unmount } = render(<ModelMark mark={key} size={16} />);
      const el = container.querySelector(`[data-mark="${key}"]`) as HTMLElement;
      expect(el.tagName, key).toBe("SPAN");
      const css = el.getAttribute("style") ?? "";
      expect(css, key).toMatch(/background-color:\s*currentcolor/i);
      expect(css, key).toMatch(/mask-image:\s*url\(/i);
      unmount();
    }
  });

  it("draws a full-colour file and a new -color key as an unaltered image", () => {
    for (const key of ["python", "apple", "postgresql", "muse-color", "alibaba-color"] as const) {
      const { container, unmount } = render(<ModelMark mark={key} size={20} />);
      const img = container.querySelector("img");
      expect(img?.dataset.mark, key).toBe(key);
      expect(img?.getAttribute("style") ?? "", key).not.toMatch(/mask|filter/i);
      unmount();
    }
  });

  it("draws a new one-colour pack key as a mask", () => {
    const { container } = render(<ModelMark mark="typesafeai" size={16} />);
    expect((container.querySelector("[data-mark]") as HTMLElement).tagName).toBe("SPAN");
  });
});

describe("LG-01 follow-up: near-black logos on Dusk", () => {
  const DUSK_INK = ["apple", "flowise", "gpt4all", "hume-icon", "linear-icon", "localai", "pipedream", "resend-icon", "rust", "solidity", "unity", "unrealengine-icon"] as const;
  const setRoom = (room: "noon" | "dusk") => act(() => { document.documentElement.dataset.theme = room; });
  afterEach(() => { delete document.documentElement.dataset.theme; });

  it("draws each as an unaltered image on Noon and as a mask over currentColor on Dusk", () => {
    for (const key of DUSK_INK) {
      setRoom("noon");
      const noon = render(<ModelMark mark={key} size={16} />);
      expect(noon.container.querySelector("img")?.dataset.mark, key).toBe(key);
      noon.unmount();
      setRoom("dusk");
      const dusk = render(<ModelMark mark={key} size={16} />);
      const el = dusk.container.querySelector(`[data-mark="${key}"]`) as HTMLElement;
      expect(el.tagName, key).toBe("SPAN");
      expect(el.getAttribute("style") ?? "", key).toMatch(/background-color:\s*currentcolor/i);
      dusk.unmount();
    }
  });

  it("follows the room when it changes, with no new render from the caller", async () => {
    setRoom("noon");
    const { container } = render(<ModelMark mark="rust" size={16} />);
    expect(container.querySelector("img")).not.toBeNull();
    /* useRoom hears the attribute through a MutationObserver, which reports after the change. */
    await act(async () => {
      document.documentElement.dataset.theme = "dusk";
    });
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector('[data-mark="rust"]')?.tagName).toBe("SPAN");
  });

  it("draws Next.js as an image on Noon and as a disc with its N cut out on Dusk", () => {
    setRoom("noon");
    const noon = render(<ModelMark mark="nextjs-icon" size={20} />);
    expect(noon.container.querySelector("img")?.dataset.mark).toBe("nextjs-icon");
    noon.unmount();
    setRoom("dusk");
    const dusk = render(<ModelMark mark="nextjs-icon" size={20} />);
    const el = dusk.container.querySelector('[data-mark="nextjs-icon"]') as HTMLElement;
    expect(el.dataset.roomInk).toBe("cut-out");
    const css = el.getAttribute("style") ?? "";
    expect(css).toMatch(/background-color:\s*currentcolor/i);
    expect(css).toMatch(/mask-composite:\s*subtract/i);
  });

  it("leaves every other full-colour file an image on Dusk", () => {
    setRoom("dusk");
    for (const key of ["python", "postgresql", "claude-color"] as const) {
      const { container, unmount } = render(<ModelMark mark={key} size={16} />);
      expect(container.querySelector("img")?.dataset.mark, key).toBe(key);
      unmount();
    }
  });

  it("has no Raspberry Pi logo", () => {
    expect(LOGO_KEYS as readonly string[]).not.toContain("raspberry-pi");
  });
});

describe("LG-01: the files are safe and licensed", () => {
  const svgs = readdirSync(LOGOS).filter((file) => file.endsWith(".svg"));

  it("gives every file a viewBox, and no script, foreign object or external reference", () => {
    for (const file of svgs) {
      const text = readFileSync(join(LOGOS, file), "utf8");
      expect(text, file).toMatch(/viewBox=/);
      expect(text, file).not.toMatch(/<script|<foreignObject|\son\w+=|(?:xlink:)?href="(?!#)|url\((?!["']?#)/i);
    }
  });

  it("names every file in LICENCES.md", () => {
    const licences = readFileSync(join(LOGOS, "LICENCES.md"), "utf8");
    for (const file of svgs) expect(licences, file).toContain(`| \`${file}\` |`);
  });
});
