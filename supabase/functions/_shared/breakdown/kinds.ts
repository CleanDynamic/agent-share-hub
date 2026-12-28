/* RE-02: the subjects that don't apply to a kind of output, so nothing waits for them. Everything else is expected in every area,
 * and "there is none here" is an answer. PURE. */
import { type OutputKind, type Subject, SUBJECTS } from "./types.ts";

export const DOES_NOT_APPLY: Record<OutputKind, readonly Subject[]> = {
  software: [],
  automation: ["looks"],
  agent: ["looks"],
  document: ["ai", "connects"],
  spreadsheet: ["ai"],
  image: ["data", "ai", "connects"],
  video_audio: ["data", "ai", "connects"],
  dataset_model: ["looks"],
  physical: ["ai", "connects"],
  other: [],
};

export const subjectsFor = (kind: OutputKind): Subject[] => SUBJECTS.filter((subject) => !DOES_NOT_APPLY[kind].includes(subject));
