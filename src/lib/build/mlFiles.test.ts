import { describe, expect, it } from "vitest";

import { factsInFile } from "./mlFiles";

const NOTHING = { dependencies: [], loadsAdapter: false, baseModel: null };
const comfy = (mode: number, linked = true) =>
  JSON.stringify({ nodes: [{ id: 1, type: "CheckpointLoaderSimple", mode: 0 }, { id: 2, type: "LoraLoader", mode }, { id: 3, type: "KSampler", mode: 0 }, { id: 4, type: "SaveImage", mode: 0 }], links: [[1, 1, 0, 2, 0, "MODEL"], ...(linked ? [[2, 2, 0, 3, 0, "MODEL"]] : []), [3, 3, 0, 4, 0, "IMAGE"]] });

describe("CL-10: an imported file is read as text", () => {
  it("lists the packages requirements.txt and package.json name", () => {
    expect(factsInFile("requirements.txt", "# tools\ntorch==2.4\ntransformers[torch]>=4\n-r other.txt\ngit+https://github.com/a/b\n./local\n\npeft ; python_version > '3'").dependencies).toEqual(["torch", "transformers", "peft"]);
    expect(factsInFile("app/package.json", '{"dependencies":{"react":"18"},"devDependencies":{"vite":"5"}}').dependencies).toEqual(["react", "vite"]);
  });

  it("finds a LoRA loader only when it is on and leads to an output", () => {
    expect(factsInFile("poster.json", comfy(0)).loadsAdapter).toBe(true);
    expect(factsInFile("poster.json", comfy(2)).loadsAdapter).toBe(false);
    expect(factsInFile("poster.json", comfy(4)).loadsAdapter).toBe(false);
    expect(factsInFile("poster.json", comfy(0, false)).loadsAdapter).toBe(false);
    const api = { "1": { class_type: "LoraLoader", inputs: { lora_name: "x.safetensors" } }, "2": { class_type: "KSampler", inputs: { model: ["1", 0] } }, "3": { class_type: "SaveImage", inputs: { images: ["2", 0] } } };
    expect(factsInFile("api.json", JSON.stringify(api)).loadsAdapter).toBe(true);
  });

  it("leaves out an n8n node that is turned off", () => {
    const flow = { nodes: [{ type: "n8n-nodes-base.slack" }, { type: "n8n-nodes-base.googleSheets", disabled: true }], connections: {} };
    expect(factsInFile("flow.json", JSON.stringify(flow)).dependencies).toEqual(["slack"]);
  });

  it("reads the base model a card or an adapter config names", () => {
    expect(factsInFile("README.md", "---\nlicense: mit\nbase_model: openai/gpt-oss-120b\n---\n# Hi").baseModel).toBe("openai/gpt-oss-120b");
    expect(factsInFile("README.md", "---\nbase_model:\n  - a/b\n---\n").baseModel).toBe("a/b");
    expect(factsInFile("README.md", "# base_model: a/b").baseModel).toBeNull();
    expect(factsInFile("adapter_config.json", '{"base_model_name_or_path":"a/b","peft_type":"LORA"}').baseModel).toBe("a/b");
  });

  it("says nothing about a notebook's kernel, broken JSON or an empty file", () => {
    expect(factsInFile("train.ipynb", JSON.stringify({ nbformat: 4, metadata: { kernelspec: { name: "python3" } }, cells: [] }))).toEqual(NOTHING);
    for (const source of ["{ not json", "", null, "[1,2]"]) expect(factsInFile("x.json", source)).toEqual(NOTHING);
  });
});
