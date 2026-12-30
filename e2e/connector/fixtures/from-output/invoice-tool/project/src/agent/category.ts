export const CATEGORIES = ["Materials", "Travel", "Software", "Rent", "Other"];

/** Below this it is a guess. */
const SURE_ENOUGH = 0.7;

/** The question the reader answers with every invoice. */
export const CATEGORY_QUESTION =
  "Which one of these is it: Materials, Travel, Software, Rent or Other? Say how sure you are, from 0 to 1.";

/** Not sure enough, or not one of ours, is "Other" and a note. */
export function categoryOf(answer: { name: string; sure: number }): { name: string; unsure: boolean } {
  const known = CATEGORIES.includes(answer.name);
  return known && answer.sure >= SURE_ENOUGH ? { name: answer.name, unsure: false } : { name: "Other", unsure: true };
}
