import { INSTRUCTIONS } from "./instructions.ts";
import { READING_SCHEMA } from "./schema.ts";
import { MAX_OUTPUT_TOKENS, MODEL, TEMPERATURE } from "./settings.ts";
import { LOOK_UP_SUPPLIER } from "./suppliers.ts";

export interface Part {
  text?: string;
  inlineData?: { mimeType: string; data: string };
  functionCall?: { name: string; args: { name: string } };
  functionResponse?: { name: string; response: unknown };
}
export interface Turn { role: "user" | "model"; parts: Part[] }

/** One request to the model. Throws when it does not answer. */
export async function ask(turns: Turn[]): Promise<Turn> {
  const answer = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": process.env.GEMINI_KEY ?? "" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: INSTRUCTIONS }] },
      contents: turns,
      tools: [{ functionDeclarations: [LOOK_UP_SUPPLIER] }],
      generationConfig: { temperature: TEMPERATURE, maxOutputTokens: MAX_OUTPUT_TOKENS, responseJsonSchema: READING_SCHEMA },
    }),
  });
  if (!answer.ok) throw new Error(`model ${answer.status}`);
  const body = await answer.json();
  return body.candidates[0].content;
}
