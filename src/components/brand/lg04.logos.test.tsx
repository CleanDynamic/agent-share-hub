// LG-04: every logo can be seen in both rooms. Near-black files take the ink on Dusk; a full-colour pack file that cannot be seen in one
// room draws, there only, as the pack's own one-colour file of the same mark; Julia and Arduino are their icons, drawn in the ink.
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import type { LogoKey } from "@/lib/tools/registry";

import { ModelMark } from "./ModelMark";

const setRoom = (room: "noon" | "dusk") => act(() => { document.documentElement.dataset.theme = room; });
afterEach(() => {
  cleanup();
  delete document.documentElement.dataset.theme;
});

const draw = (key: LogoKey) => render(<ModelMark mark={key} size={16} />).container.querySelector(`[data-mark="${key}"]`) as HTMLElement;
const isMask = (el: HTMLElement) => el.tagName === "SPAN" && /background-color:\s*currentcolor/i.test(el.getAttribute("style") ?? "");

describe("LG-04: every logo can be seen in both rooms", () => {
  it.each(["mem0-icon", "pinecone-icon", "tailscale"] as const)("draws %s as an image on Noon and in the ink on Dusk", (key) => {
    setRoom("noon");
    expect(draw(key).tagName).toBe("IMG");
    cleanup();
    setRoom("dusk");
    expect(isMask(draw(key))).toBe(true);
  });

  it.each([
    ["aws-color", "dusk", "aws.svg"],
    ["poe-color", "dusk", "poe.svg"],
    ["langgraph-color", "dusk", "langgraph.svg"],
    ["langsmith-color", "dusk", "langsmith.svg"],
    ["crewai-color", "dusk", "crewai.svg"],
    ["kimi-color", "dusk", "kimi.svg"],
    ["llamaindex-color", "noon", "llamaindex.svg"],
    ["langchain-color", "noon", "langchain.svg"],
    ["comfyui-color", "noon", "comfyui.svg"],
    ["nanobanana-color", "noon", "nanobanana.svg"],
    ["openrouter-color", "noon", "openrouter.svg"],
  ] as const)("draws %s in its one-colour file on %s, and as its own image in the other room", (key, room, file) => {
    setRoom(room);
    const one = draw(key);
    expect(isMask(one)).toBe(true);
    expect(one.getAttribute("style")).toContain(file);
    cleanup();
    setRoom(room === "dusk" ? "noon" : "dusk");
    const own = draw(key);
    expect(own.tagName).toBe("IMG");
    expect(own.getAttribute("src")).toContain(`${key}.svg`);
  });

  it.each(["julia", "arduino"] as const)("draws %s as its icon, in the ink, in both rooms", (key) => {
    for (const room of ["noon", "dusk"] as const) {
      setRoom(room);
      const el = draw(key);
      expect(isMask(el), room).toBe(true);
      expect(el.getAttribute("style")).toContain(`${key}-mono.svg`);
      cleanup();
    }
  });
});
