export const MODEL = "gemini-3.1-pro";
export const TEMPERATURE = 0.2;
export const MAX_OUTPUT_TOKENS = 2048;

/** Four turns: asking, looking a supplier up, and one more go at the JSON. After this the file has failed. */
export const MAX_TURNS = 4;

/** The first five pages. Terms and conditions start after that. */
export const MAX_PAGES = 5;
